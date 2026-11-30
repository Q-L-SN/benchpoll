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
const [wordmark, manrope, newsreader, newsreaderItalic] = await Promise.all([
    embedded('assets/benchpoll-logo.svg', 'image/svg+xml'),
    embedded('assets/fonts/manrope-800.woff2', 'font/woff2'),
    embedded('assets/fonts/newsreader.ttf', 'font/ttf'),
    embedded('assets/fonts/newsreader-display-italic.woff2', 'font/woff2')
]);

// The treemap is an abstract illustration. All the artwork is local type and CSS geometry.
const treemap = style => `<div class="treemap ${style}" aria-hidden="true"><i class="chosen"></i><i class="north"></i><i class="middle"></i><i class="right"></i><i class="base"></i></div>`;
const html = (format, openingLine) => `<!doctype html><html lang="en"><meta charset="utf-8">
<title>BenchPoll</title>
<style>
@font-face { font-family: Manrope; src: url('${manrope}') format('woff2'); font-weight: 800; }
@font-face { font-family: Newsreader; src: url('${newsreader}') format('truetype'); font-weight: 200 800; }
@font-face { font-family: Newsreader; src: url('${newsreaderItalic}') format('woff2'); font-style: italic; font-weight: 450; }
* { box-sizing: border-box; }
body {
    --paper: #faf5eb; --ink: #1e302f; --accent: #aa420e;
    --tile: #b9cfbd; --tile-light: #ead6ab; --tile-deep: #406761; --selected: #ee924e;
    margin: 0; height: 100vh; display: grid; place-items: center; background: var(--paper);
}
body.banner {
    --paper: #f8f6f0; --ink: #292d28; --accent: #a44827;
}
main {
    width: 950px; display: grid; align-items: center;
    grid-template-columns: minmax(0,1fr) 244px; gap: 48px;
}
.banner main { width: 1184px; grid-template-columns: 64px minmax(0,1fr) 64px; gap: 28px; }
.banner .copy { grid-area: 1 / 2; justify-self: center; }
.wordmark { display: block; width: 166px; margin-bottom: 34px; }
h1 { margin: 0; font: 800 61px/1.13 Manrope, sans-serif; letter-spacing: -.052em; color: var(--ink); }
h1 span { display: block; width: max-content; white-space: nowrap; }
h1 span:last-child { color: var(--accent); }
.banner h1 {
    display: flex; align-items: baseline; gap: .29em; width: max-content;
    font: 480 55px/1 Newsreader, serif; letter-spacing: -.04em; font-synthesis: none;
}
.banner h1 span:last-child { font-style: italic; font-weight: 450; letter-spacing: -.025em; }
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
.banner .treemap { height: 60px; aspect-ratio: auto; gap: 2px; }
.banner .treemap > i { background: transparent; border: 1px solid #b8b4a7; border-radius: 0; }
.banner .chosen::after { content: none; }
.banner .before { grid-area: 1 / 1; }
.banner .after { grid-area: 1 / 3; }
.banner .after .chosen { background: #c88461; border-color: #c88461; }
</style>
<body class="${format}"><main>
<div class="copy">${format === 'card' ? `<img class="wordmark" src="${wordmark}" alt="BenchPoll">` : ''}<h1><span>${openingLine}</span> <span>Question the selection.</span></h1></div>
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
        const headline = await page.locator('h1').textContent();
        assert.equal(headline, `${openingLine} Question the selection.`);
        const { phrases, maps, logos } = await page.evaluate(() => {
            const bounds = selector => Array.from(document.querySelectorAll(selector), node => node.getBoundingClientRect().toJSON());
            return { phrases: bounds('h1 span'), maps: bounds('.treemap'), logos: bounds('.wordmark') };
        });
        for (const box of [...phrases, ...maps, ...logos]) {
            assert.ok(box.left >= width * .1 && box.right <= width * .9, 'Keep the sides clear');
            assert.ok(box.top >= height * .13 && box.bottom <= height * .87, 'Keep the top and base clear');
        }
        const [first, second] = phrases;
        assert.ok(Math.max(first.right, second.right) + 20 <= maps.at(-1).left, 'Keep the headline clear of the treemap');
        if (name === 'banner') {
            assert.equal(logos.length, 0);
            assert.ok(await page.evaluate(() => document.fonts.check('480 55px Newsreader') && document.fonts.check('italic 450 55px Newsreader')));
            assert.ok(first.right < second.left && Math.abs(first.top - second.top) <= 2, 'Keep both phrases on one line');
            assert.ok(Math.abs((first.left + second.right) / 2 - width / 2) <= 1, 'Center the entire headline horizontally');
            assert.ok(Math.abs((first.top + first.bottom) / 2 - height / 2) <= 2, 'Center the headline vertically');
            assert.ok(maps[0].right + 20 <= first.left, 'Keep the outline clear of the headline');
        } else {
            assert.ok(await page.locator('.wordmark').evaluate(img => img.complete && img.naturalWidth > 0));
            assert.ok(SITE_SOCIAL_IMAGE_ALT.includes(headline));
        }
        await page.screenshot({ path: fileURLToPath(destination) });
        await page.close();
        console.log(`Built ${destination.pathname.split('/').pop()} (${width} × ${height})`);
    }
} finally {
    await browser.close();
}
