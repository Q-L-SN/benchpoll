import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { buildSharePreviews } from './build-share-previews.mjs';

const root = new URL('../public/', import.meta.url);
const destination = new URL('assets/beta-20261129/profile-banner.png', root);
const embedded = async (file, type) =>
    `data:${type};base64,${(await readFile(new URL(file, root))).toString('base64')}`;
const [newsreader, newsreaderItalic] = await Promise.all([
    embedded('assets/fonts/newsreader.ttf', 'font/ttf'),
    embedded('assets/fonts/newsreader-display-italic.woff2', 'font/woff2')
]);
const treemap = style => `<div class="treemap ${style}" aria-hidden="true"><i class="chosen"></i><i class="north"></i><i class="middle"></i><i class="right"></i><i class="base"></i></div>`;
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>BenchPoll</title>
<style>
@font-face { font-family: Newsreader; src: url('${newsreader}') format('truetype'); font-weight: 200 800; }
@font-face { font-family: Newsreader; src: url('${newsreaderItalic}') format('woff2'); font-style: italic; font-weight: 450; }
* { box-sizing: border-box; }
body { margin: 0; height: 100vh; background: #f8f6f0; }
main {
    position: absolute; top: 75.4%; left: 50%; transform: translate(-50%, -50%);
    display: grid; align-items: center; grid-template-columns: 32px max-content 32px; gap: 12px;
}
h1 {
    grid-area: 1 / 2; justify-self: center; margin: 0; display: flex; align-items: baseline;
    gap: .29em; width: max-content; font: 500 46px/1 Newsreader, serif;
    letter-spacing: -.04em; font-synthesis: none; color: #292d28;
}
h1 span { display: block; width: max-content; white-space: nowrap; }
h1 span:last-child { font-style: italic; font-weight: 450; letter-spacing: -.025em; color: #a44827; }
.treemap {
    width: 100%; height: 30px; display: grid; gap: 1px;
    grid-template-columns: 1fr .48fr .72fr; grid-template-rows: 1.16fr .53fr .58fr;
}
.treemap > i { display: block; border: 1px solid #b8b4a7; }
.chosen { grid-area: 1 / 1 / 3 / 2; }
.north { grid-area: 1 / 2 / 2 / 4; }
.middle { grid-area: 2 / 2 / 3 / 3; }
.right { grid-area: 2 / 3 / 4 / 4; }
.base { grid-area: 3 / 1 / 4 / 3; }
.before { grid-area: 1 / 1; }
.after { grid-area: 1 / 3; }
.after .chosen { background: #c88461; border-color: #c88461; }
</style><body><main>
<h1><span>Believe in benchmarks.</span> <span>Question the selection.</span></h1>
${treemap('before')}${treemap('after')}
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
    assert.ok(await page.evaluate(() => document.fonts.check('500 46px Newsreader') && document.fonts.check('italic 450 46px Newsreader')));
    const boxes = await page.locator('h1 span, .treemap').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
    const [first, second, left, right] = boxes;
    // On the supplied X screenshots the centered crop shows roughly 1180 × 472
    // source pixels. The visitor's extra menu shares the back/search button row.
    const mobileWidth = 589, mobileHeight = 236, scale = .5;
    for (const box of boxes) {
        const top = (box.top - height / 2) * scale + mobileHeight / 2;
        const bottom = (box.bottom - height / 2) * scale + mobileHeight / 2;
        const left = (box.left - width / 2) * scale + mobileWidth / 2;
        const right = (box.right - width / 2) * scale + mobileWidth / 2;
        assert.ok(top >= 163 + 6 && bottom <= 213 - 6, 'Keep all artwork between the X buttons and the avatar');
        assert.ok(left >= 24 && right <= mobileWidth - 24, 'Keep the entire line and both treemaps inside the phone crop');
    }
    assert.ok(first.right < second.left && Math.abs(first.top - second.top) <= 2, 'Keep both phrases on one line');
    assert.ok(Math.abs((first.left + second.right) / 2 - width / 2) <= 1, 'Center the headline horizontally');
    assert.ok(left.right + 10 <= first.left && second.right + 10 <= right.left, 'Keep the outlines clear of the headline');
    const banner = await page.screenshot({ path: fileURLToPath(destination) });
    const avatar = await embedded('assets/benchpoll-mark.svg', 'image/svg+xml');
    // The simulated visitor view is a separate proof. Upload the bare banner to X.
    await page.setViewportSize({ width: mobileWidth, height: 338 });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:white}svg{display:block}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="${mobileWidth}" height="338">
  <defs><linearGradient id="shade" x2="0" y2="1" gradientUnits="objectBoundingBox">
    <stop stop-opacity=".23"/><stop offset="1" stop-opacity="0"/>
  </linearGradient></defs>
  <svg width="${mobileWidth}" height="${mobileHeight}">
    <image href="data:image/png;base64,${banner.toString('base64')}" x="${(mobileWidth - width * scale) / 2}" y="${(mobileHeight - height * scale) / 2}" width="${width * scale}" height="${height * scale}"/>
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
    await page.close();
    await buildSharePreviews(browser);
} finally {
    await browser.close();
}
