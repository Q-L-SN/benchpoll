import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { SITE_SOCIAL_IMAGE, SITE_SOCIAL_IMAGE_ALT } from '../public/js/shared/search-metadata.js';

const root = new URL('../public/', import.meta.url);
const card = new URL(SITE_SOCIAL_IMAGE.slice(1), root);
const artwork = [
    { name: 'card', openingLine: 'Trust benchmarks.', width: 1200, height: 630, destination: card },
    { name: 'banner', openingLine: 'Believe in benchmarks.', width: 1500, height: 500, destination: new URL('profile-banner.png', card) }
];
const embedded = async (file, type) =>
    `data:${type};base64,${(await readFile(new URL(file, root))).toString('base64')}`;
const [wordmark, font] = await Promise.all([
    embedded('assets/benchpoll-logo.svg', 'image/svg+xml'),
    embedded('assets/fonts/manrope-800.woff2', 'font/woff2')
]);

// The treemap is an abstract illustration. All the artwork is local type and CSS geometry.
const treemap = style => `<div class="treemap ${style}" aria-hidden="true"><i class="chosen"></i><i class="north"></i><i class="middle"></i><i class="right"></i><i class="base"></i></div>`;
const html = (format, openingLine) => `<!doctype html><html lang="en"><meta charset="utf-8">
<title>BenchPoll</title>
<style>
@font-face { font-family: Manrope; src: url('${font}') format('woff2'); font-weight: 800; }
* { box-sizing: border-box; }
body {
    --paper: #faf5eb; --ink: #1e302f; --accent: #aa420e;
    --tile: #b9cfbd; --tile-light: #ead6ab; --tile-deep: #406761; --selected: #ee924e;
    margin: 0; height: 100vh; display: grid; place-items: center; background: var(--paper);
}
body.banner {
    --paper: #1d302e; --ink: #fff9eb; --accent: #ffad76;
    --tile: #62827a; --tile-light: #d1be91; --tile-deep: #395c53; --selected: #ffad76;
}
main {
    width: 950px; display: grid; align-items: center;
    grid-template-columns: minmax(0,1fr) 244px; gap: 48px;
}
.banner main { width: 1144px; grid-template-columns: 136px minmax(0,1fr) 136px; gap: 30px; }
.banner .copy { grid-area: 1 / 2; position: relative; text-align: center; }
.wordmark { display: block; width: 166px; margin-bottom: 34px; }
.banner .wordmark {
    position: absolute; left: 50%; bottom: calc(100% + 26px); width: 150px; margin: 0;
    transform: translateX(-50%); filter: brightness(0) invert(1);
}
h1 { margin: 0; font: 800 61px/1.13 Manrope, sans-serif; letter-spacing: -.052em; color: var(--ink); }
.banner h1 { font-size: 67px; }
h1 span { display: block; width: max-content; white-space: nowrap; }
h1 span:last-child { color: var(--accent); }
.banner h1 span { margin-inline: auto; }
.treemap {
    position: relative; width: 100%; aspect-ratio: 1; display: grid;
    grid-template-columns: 1fr .48fr .72fr; grid-template-rows: 1.16fr .53fr .58fr; gap: 7px;
}
.treemap > i { display: block; border-radius: 5px; }
.chosen { position: relative; grid-area: 1 / 1 / 3 / 2; background: var(--selected); }
.chosen::after {
    content: ''; width: 38px; height: 19px; position: absolute; left: 50%; top: 50%;
    border: solid #243b36; border-width: 0 0 8px 8px;
    transform: translate(-50%, -70%) rotate(-45deg); border-radius: 2px;
}
.north { grid-area: 1 / 2 / 2 / 4; background: var(--tile); }
.middle { grid-area: 2 / 2 / 3 / 3; background: var(--tile-light); }
.right { grid-area: 2 / 3 / 4 / 4; background: var(--tile-deep); }
.base { grid-area: 3 / 1 / 4 / 3; background: var(--tile-light); }
.banner .treemap { gap: 5px; }
.banner .treemap > i { border-radius: 3px; }
.banner .before { grid-area: 1 / 1; }
.banner .after { grid-area: 1 / 3; }
.banner .before > i { background: transparent; border: 2px solid #688178; }
.banner .before .chosen::after { display: none; }
.banner .after .chosen::after { width: 24px; height: 12px; border-width: 0 0 5px 5px; }
</style>
<body class="${format}"><main>
<div class="copy"><img class="wordmark" src="${wordmark}" alt="BenchPoll"><h1><span>${openingLine}</span> <span>Question the selection.</span></h1></div>
${format === 'banner' ? treemap('before') : ''}
${treemap('after')}
</main></body></html>`;

await mkdir(new URL('./', card), { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
    for (const { name, openingLine, width, height, destination } of artwork) {
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
        await page.route('**/*', route => route.abort());
        await page.setContent(html(name, openingLine));
        await page.evaluate(() => document.fonts.ready);
        assert.ok(await page.locator('img').evaluate(img => img.complete && img.naturalWidth > 0));
        const headline = await page.locator('h1').textContent();
        assert.equal(headline, `${openingLine} Question the selection.`);
        const boxes = await page.locator('h1 span, .wordmark, .treemap').evaluateAll(nodes =>
            nodes.map(node => node.getBoundingClientRect().toJSON()));
        for (const box of boxes) {
            assert.ok(box.left >= width * .1 && box.right <= width * .9, 'Keep the sides clear');
            assert.ok(box.top >= height * .13 && box.bottom <= height * .87, 'Keep the top and base clear');
        }
        const [logoBox, firstLine, secondLine] = boxes;
        const rightGraphic = boxes.at(-1);
        assert.ok(Math.max(firstLine.right, secondLine.right) + 20 <= rightGraphic.left, 'Keep the headline clear of the treemap');
        if (name === 'banner') {
            for (const box of [logoBox, firstLine, secondLine]) {
                assert.ok(Math.abs((box.left + box.right) / 2 - width / 2) <= 1, 'Center each line and the wordmark on the entire banner');
            }
            assert.ok(Math.abs((firstLine.top + secondLine.bottom) / 2 - height / 2) <= 1, 'Center the two-line headline vertically');
            assert.ok(boxes[3].right + 20 <= Math.min(firstLine.left, secondLine.left), 'Keep the outline clear of the headline');
        } else {
            assert.ok(SITE_SOCIAL_IMAGE_ALT.includes(headline));
        }
        await page.screenshot({ path: fileURLToPath(destination) });
        await page.close();
        console.log(`Built ${destination.pathname.split('/').pop()} (${width} × ${height})`);
    }
} finally {
    await browser.close();
}
