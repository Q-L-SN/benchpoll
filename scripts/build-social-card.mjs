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
body { margin: 0; height: 100vh; display: grid; place-items: center; background: #f8f6f0; }
main { width: 1184px; display: grid; align-items: center; grid-template-columns: 64px minmax(0,1fr) 64px; gap: 28px; }
h1 {
    grid-area: 1 / 2; justify-self: center; margin: 0; display: flex; align-items: baseline;
    gap: .29em; width: max-content; font: 480 55px/1 Newsreader, serif;
    letter-spacing: -.04em; font-synthesis: none; color: #292d28;
}
h1 span { display: block; width: max-content; white-space: nowrap; }
h1 span:last-child { font-style: italic; font-weight: 450; letter-spacing: -.025em; color: #a44827; }
.treemap {
    width: 100%; height: 60px; display: grid; gap: 2px;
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
    assert.ok(await page.evaluate(() => document.fonts.check('480 55px Newsreader') && document.fonts.check('italic 450 55px Newsreader')));
    const boxes = await page.locator('h1 span, .treemap').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
    const [first, second, left, right] = boxes;
    for (const box of boxes) {
        assert.ok(box.left >= width * .1 && box.right <= width * .9 && box.top >= height * .13 && box.bottom <= height * .87);
    }
    assert.ok(first.right < second.left && Math.abs(first.top - second.top) <= 2, 'Keep both phrases on one line');
    assert.ok(Math.abs((first.left + second.right) / 2 - width / 2) <= 1, 'Center the headline horizontally');
    assert.ok(Math.abs((first.top + first.bottom) / 2 - height / 2) <= 2, 'Center the headline vertically');
    assert.ok(left.right + 20 <= first.left && second.right + 20 <= right.left, 'Keep the outline clear of the headline');
    await page.screenshot({ path: fileURLToPath(destination) });
    await page.close();
    await buildSharePreviews(browser);
} finally {
    await browser.close();
}
