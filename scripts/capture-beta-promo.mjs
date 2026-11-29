import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const output = resolve(process.argv[2] ?? 'artifacts/beta-capture');
const scene = 'https://benchpoll.com/3/1';
const browser = await chromium.launch({ headless: true });
const images = new Map();
const capturedAt = new Date().toISOString();
const blocked = [];

async function openScene(width, height, touch = false) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2,
        isMobile: touch, hasTouch: touch, locale: 'en-US', reducedMotion: 'reduce', colorScheme: 'light',
        serviceWorkers: 'block' });
    await context.route('**/*', route => {
        const request = route.request(), url = new URL(request.url());
        if (url.origin !== new URL(scene).origin) return route.abort();
        if (!['GET', 'HEAD'].includes(request.method()) && !/^\/api\/(?:get_|preview_|locate_|search_)/.test(url.pathname)) {
            blocked.push(url.pathname);
            return route.abort();
        }
        return route.continue();
    });
    const page = await context.newPage();
    await page.goto(scene, { waitUntil: 'domcontentloaded' });
    await page.locator('#weight-pie [data-object-id]').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
}

async function settle(page) {
    await page.mouse.move(0, 0);
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
}

const weights = page => page.locator('#weight-pie [data-object-id]').evaluateAll(nodes =>
    nodes.map(node => node.getAttribute('aria-label')));

async function through(page, first, last) {
    const start = await first.boundingBox(), end = await last.boundingBox();
    assert.ok(start && end && end.y + end.height > start.y);
    const viewport = page.viewportSize();
    const x = Math.floor(start.x), y = Math.floor(start.y);
    const right = Math.ceil(start.x + start.width), bottom = Math.ceil(end.y + end.height);
    assert.ok(x >= 0 && y >= 0 && right <= viewport.width && bottom <= viewport.height, 'Crop must be fully visible');
    return page.screenshot({ clip: { x, y, width: right - x, height: bottom - y }, animations: 'disabled' });
}

// Frame complete UI crops inside a solid gutter. Captions and attribution travel separately.
async function frame(page, file, crops, width, height) {
    const parts = crops.map(crop => crop.toString('base64'));
    const result = await page.evaluate(async ({ parts, width, height }) => {
        const sources = await Promise.all(parts.map(async data => {
            const img = new Image();
            img.src = 'data:image/png;base64,' + data;
            await img.decode();
            return img;
        }));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#f1eee6';
        ctx.fillRect(0, 0, width, height);
        const gap = parts.length > 1 ? 28 : 0;
        const sourceWidth = sources.reduce((sum, img) => sum + img.width, 0);
        const sourceHeight = Math.max(...sources.map(img => img.height));
        const factor = Math.min((width * .80 - gap * (parts.length - 1)) / sourceWidth, height * .80 / sourceHeight);
        let x = (width - sourceWidth * factor - gap * (parts.length - 1)) / 2;
        ctx.imageSmoothingQuality = 'high';
        for (const img of sources) {
            const w = img.width * factor, h = img.height * factor;
            ctx.drawImage(img, Math.round(x), Math.round((height - h) / 2), Math.round(w), Math.round(h));
            x += w + gap;
        }
        return canvas.toDataURL('image/png').split(',')[1];
    }, { parts, width, height });
    images.set(file, Buffer.from(result, 'base64'));
}

try {
    const desktop = await openScene(1440, 940);
    const canvas = await browser.newPage();
    const chart = desktop.locator('#pie-card');
    const rankings = desktop.locator('#model-card');
    const rows = desktop.locator('#model-rows .bp-model-row');
    await rows.nth(4).waitFor();
    await settle(desktop);
    const publicWeights = await weights(desktop);
    const publicChart = await chart.screenshot({ animations: 'disabled' });
    const publicRanks = await through(desktop, rankings, rows.nth(4));
    await frame(canvas, 'coding-public.png', [publicChart, publicRanks], 1600, 1000);

    await desktop.locator('#personal-pie-create').click();
    await desktop.locator('#personal-pie-start-public').click();
    const target = desktop.locator('#weight-pie [data-object-id]').filter({ hasText: 'DeepSWE 1.1' });
    await target.click();
    await target.hover();
    const initialWeight = Number(await target.getAttribute('data-weight'));
    assert.ok(initialWeight > 0 && initialWeight < 8000);
    for (let step = 0; step < 8; step++) {
        const before = Number(await target.getAttribute('data-weight'));
        await desktop.mouse.wheel(0, -160);
        await desktop.waitForFunction(before => Array.from(document.querySelectorAll('#weight-pie [aria-pressed="true"]'))
            .some(tile => Number(tile.dataset.weight) > before), before);
    }
    await desktop.waitForFunction(() => document.querySelector('#model-card h2')?.textContent.includes('Personal'));
    await desktop.waitForFunction(() => document.querySelector('#guest-draft-message')?.textContent.includes('temporary')
        && !document.querySelector('#workspace-undo')?.disabled);
    await settle(desktop);
    const personalWeights = await weights(desktop);
    const personalChart = await chart.screenshot({ animations: 'disabled' });
    const personalRanks = await through(desktop, rankings, rows.nth(5));
    await frame(canvas, 'coding-personal.png', [personalChart, personalRanks], 1600, 1100);

    await desktop.setViewportSize({ width: 390, height: 1160 });
    await settle(desktop);
    await frame(canvas, 'coding-mobile.png', [await chart.screenshot({ animations: 'disabled' })], 1080, 1350);

    const mobile = await openScene(390, 1120, true);
    await mobile.locator('#model-index-tab').click();
    await mobile.locator('#model-rows .bp-model-row').first().waitFor();
    const candidate = mobile.locator('#model-rows .bp-model-row').filter({ has: mobile.locator('.bp-model-coverage') });
    const evidenceRow = await candidate.evaluateAll(nodes => nodes.find(node => {
        const match = node.getAttribute('aria-label')?.match(/cover ([\d.]+)%/);
        return match && Number(match[1]) > 0 && Number(match[1]) < 100;
    })?.getAttribute('aria-label'));
    assert.ok(evidenceRow, 'A measured and estimated example must be visible');
    const model = mobile.getByRole('button', { name: evidenceRow, exact: true });
    await model.click();
    const figure = mobile.locator('#model-scores-list .bp-model-coverage-figure svg');
    await figure.waitFor();
    await settle(mobile);
    const dialog = mobile.locator('#model-scores-dialog');
    const evidence = await through(mobile, dialog, figure);
    await frame(canvas, 'coding-evidence.png', [evidence], 1080, 1350);
    const manifest = { capturedAt, source: scene, account: 'Anonymous browser', publicWeights, personalWeights,
        personalExample: 'Temporary guest preview. The same draft was displayed at desktop and mobile widths.',
        publicAndPersonalDesktop: 'The composition panel and leading complete ranking rows from the same view are displayed side by side.',
        evidence: { model: await mobile.locator('#model-scores-title').innerText(),
            summary: await mobile.locator('#model-scores-summary').innerText() } };
    assert.deepEqual(blocked, []);
    await mkdir(output, { recursive: true });
    for (const [name, data] of images) await writeFile(join(output, name), data);
    await writeFile(join(output, 'capture.json'), JSON.stringify(manifest, null, 2) + '\n');
    console.log(manifest);
} finally {
    await browser.close();
}
