import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { buildSharePreviews } from './build-share-previews.mjs';

const root = new URL('../public/', import.meta.url);
const destination = new URL('assets/beta-20261129/profile-banner.png', root);
const fonts = new URL('../design-reference/profile-banner-fonts/', import.meta.url);
const embedded = async (file, type) =>
    `data:${type};base64,${(await readFile(file)).toString('base64')}`;
const [bricolage, instrumentItalic] = await Promise.all([
    embedded(new URL('bricolage-grotesque.ttf', fonts), 'font/ttf'),
    embedded(new URL('instrument-serif-italic.ttf', fonts), 'font/ttf')
]);
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>BenchPoll</title>
<style>
@font-face {
    font-family: Bricolage Grotesque; src: url('${bricolage}') format('truetype');
    font-weight: 200 800; font-stretch: 75% 100%;
}
@font-face { font-family: Instrument Serif; src: url('${instrumentItalic}') format('truetype'); font-style: italic; }
body { margin: 0; height: 100vh; display: grid; place-items: center; background: #f8f6f0; }
h1 { margin: 0; display: grid; justify-items: center; row-gap: 18px; font-synthesis: none; }
h1 > span { display: block; width: max-content; white-space: nowrap; }
h1 > span:first-child {
    font: 570 66px/1 'Bricolage Grotesque', sans-serif;
    font-variation-settings: 'wdth' 75, 'opsz' 85;
    letter-spacing: -.014em; word-spacing: .025em; color: #242a27;
}
h1 strong { font-weight: 730; }
h1 > span:last-child {
    font: italic 70px/.89 'Instrument Serif', serif;
    letter-spacing: -.032em; color: #a44827;
}
</style><body><main>
<h1><span>Believe in <strong>benchmarks.</strong></span> <span>Question the selection.</span></h1>
</main></body></html>`;

await mkdir(new URL('./', destination), { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
    const width = 1500, height = 500;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.route('**/*', route => route.abort());
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('h1').textContent(), 'Believe in benchmarks. Question the selection.');
    assert.equal(await page.locator('img').count(), 0);
    assert.ok(await page.evaluate(() => document.fonts.check('570 66px "Bricolage Grotesque"') &&
        document.fonts.check('italic 70px "Instrument Serif"')));
    const boxes = await page.locator('h1 > span').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
    const [first, second] = boxes;
    for (const line of boxes) {
        assert.ok(Math.abs((line.left + line.right) / 2 - width / 2) <= 1, 'Center each phrase horizontally');
    }
    assert.ok(first.bottom + 7 <= second.top, 'Put each phrase on its own line');
    assert.ok(Math.abs((first.top + second.bottom) / 2 - height / 2) <= 1, 'Center the two-line block vertically');

    // The supplied phone screenshot shows a centered crop of about 1180 × 472.
    // The desktop avatar overlaps almost half the banner height in this proof.
    const mobileWidth = 589, mobileHeight = 236, scale = .5;
    const desktopWidth = 600, desktopHeight = 200;
    const desktopAvatar = { x: 98, y: 186, radius: 82 };
    const frames = [
        { width: mobileWidth, height: mobileHeight, scale, top: 70, clearance: 6,
            circles: [[50, 135, 28], [471, 135, 28], [539, 135, 28], [70, 274, 61]] },
        { width: 320, height: 128, scale: .27, top: 22, clearance: 2,
            circles: [[30, 53, 18], [244, 53, 18], [288, 53, 18], [45, 146, 34]] },
        { width: desktopWidth, height: desktopHeight, scale: desktopWidth / width, top: 0, clearance: 10,
            circles: [[desktopAvatar.x, desktopAvatar.y, desktopAvatar.radius]] }
    ];
    for (const frame of frames) {
        for (const box of boxes) {
            const x0 = (box.left - width / 2) * frame.scale + frame.width / 2;
            const x1 = x0 + box.width * frame.scale;
            const y0 = (box.top - height / 2) * frame.scale + frame.height / 2;
            const y1 = y0 + box.height * frame.scale;
            assert.ok(x0 >= frame.clearance && x1 <= frame.width - frame.clearance &&
                y0 >= frame.top + frame.clearance && y1 <= frame.height - frame.clearance, 'Keep the artwork inside the visible crop');
            for (const [cx, cy, radius] of frame.circles) {
                const dx = Math.max(x0 - cx, cx - x1, 0);
                const dy = Math.max(y0 - cy, cy - y1, 0);
                assert.ok(Math.hypot(dx, dy) >= radius + frame.clearance, `Keep the ${frame.width}px profile controls clear`);
            }
        }
    }
    const banner = await page.screenshot({ path: fileURLToPath(destination) });
    const bannerURL = 'data:image/png;base64,' + banner.toString('base64');
    const avatar = await embedded(new URL('assets/benchpoll-mark.svg', root), 'image/svg+xml');
    // The simulated visitor view is a separate proof. Upload the bare banner to X.
    await page.setViewportSize({ width: mobileWidth, height: 338 });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:white}svg{display:block}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="${mobileWidth}" height="338">
  <defs><linearGradient id="shade" x2="0" y2="1" gradientUnits="objectBoundingBox">
    <stop stop-opacity=".23"/><stop offset="1" stop-opacity="0"/>
  </linearGradient></defs>
  <svg width="${mobileWidth}" height="${mobileHeight}">
    <image href="${bannerURL}" x="${(mobileWidth - width * scale) / 2}" y="${(mobileHeight - height * scale) / 2}" width="${width * scale}" height="${height * scale}"/>
    <rect width="100%" height="100%" fill="url(#shade)"/>
    <text x="61" y="64" fill="white" font-family="system-ui,sans-serif" font-weight="600" font-size="25">23:33</text>
    <g fill="white"><rect x="417" y="56" width="5" height="7" rx="1"/><rect x="425" y="52" width="5" height="11" rx="1"/><rect x="433" y="48" width="5" height="15" rx="1"/><rect x="441" y="44" width="5" height="19" rx="1"/></g>
    <g fill="none" stroke="white" stroke-width="3" stroke-linecap="round"><path d="M460 50q12-10 24 0m-20 5q8-7 16 0m-12 4q4-3 8 0"/><rect x="497" y="45" width="37" height="18" rx="5"/></g>
    <rect x="500" y="48" width="5" height="12" rx="2" fill="#e86566"/>
    <g fill="#222" fill-opacity=".50"><circle cx="50" cy="135" r="28"/><circle cx="471" cy="135" r="28"/><circle cx="539" cy="135" r="28"/></g>
    <g fill="none" stroke="white" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"><path d="m54 126-9 9 9 9"/><circle cx="537" cy="133" r="9"/><path d="m544 140 7 7"/></g>
    <g fill="white"><circle cx="462" cy="135" r="2.5"/><circle cx="471" cy="135" r="2.5"/><circle cx="480" cy="135" r="2.5"/></g>
  </svg>
  <circle cx="70" cy="274" r="61" fill="white"/><circle cx="70" cy="274" r="56" fill="none" stroke="#f0f0f0"/>
  <image href="${avatar}" x="28" y="232" width="84" height="84"/>
</svg>`);
    await page.screenshot({ path: fileURLToPath(new URL('../docs/beta-kit/x-profile-mobile-preview.png', import.meta.url)) });
    const { x, y, radius } = desktopAvatar;
    const desktopPreviewHeight = y + radius + 8;
    await page.setViewportSize({ width: desktopWidth, height: desktopPreviewHeight });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:white}svg{display:block}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="${desktopWidth}" height="${desktopPreviewHeight}">
  <image href="${bannerURL}" width="${desktopWidth}" height="${desktopHeight}"/>
  <circle cx="${x}" cy="${y}" r="${radius}" fill="white"/>
  <circle cx="${x}" cy="${y}" r="${radius - 5}" fill="none" stroke="#f0f0f0"/>
  <image href="${avatar}" x="${x - 56}" y="${y - 56}" width="112" height="112"/>
</svg>`);
    await page.screenshot({ path: fileURLToPath(new URL('../docs/beta-kit/x-profile-desktop-preview.png', import.meta.url)) });
    await page.close();
    await buildSharePreviews(browser);
} finally {
    await browser.close();
}
