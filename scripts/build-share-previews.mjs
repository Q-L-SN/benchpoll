import assert from 'node:assert/strict';
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { SITE_SOCIAL_IMAGE } from '../public/js/shared/search-metadata.js';

const publicRoot = new URL('../public/', import.meta.url);
const sources = new URL('../design-reference/share-cards-20261130-v2/', import.meta.url);
const output = new URL('assets/share-cards-20261130-v2/', publicRoot);
const size = { width: 1200, height: 630, logoWidth: 624 };

async function renderWordmark(page) {
    const svg = await readFile(new URL('assets/benchpoll-logo.svg', publicRoot), 'utf8');
    await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
    const logo = page.locator('svg');
    const height = await logo.evaluate((element, width) => {
        const bounds = element.getBBox();
        element.setAttribute('viewBox', [bounds.x, bounds.y, bounds.width, bounds.height].join(' '));
        const height = Math.round(width * bounds.height / bounds.width);
        element.setAttribute('width', String(width));
        element.setAttribute('height', String(height));
        return height;
    }, size.logoWidth);
    const mask = await logo.screenshot({ omitBackground: true });
    return { data: 'data:image/png;base64,' + mask.toString('base64'), width: size.logoWidth, height };
}

// Runs in Chromium. Sample the photograph or illustration beneath the opaque
// strokes of the original SVG so an empty counter cannot influence the ink.
async function compose({ background, logo, width, height, logoWidth, logoOffsetY }) {
    async function decode(src) {
        const image = new Image();
        image.src = src;
        await image.decode();
        return image;
    }
    const [scene, mask] = await Promise.all([decode(background), decode(logo.data)]);
    if (scene.naturalWidth !== width || scene.naturalHeight !== height) throw new Error('Unexpected scene crop');
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(scene, 0, 0);

    const mark = document.createElement('canvas');
    mark.width = logoWidth;
    mark.height = Math.round(logo.height * logoWidth / logo.width);
    const ink = mark.getContext('2d');
    ink.imageSmoothingQuality = 'high';
    ink.drawImage(mask, 0, 0, mark.width, mark.height);
    const x = Math.round((width - mark.width) / 2);
    const y = Math.round((height - mark.height) / 2) + logoOffsetY;
    const pixels = ctx.getImageData(x, y, mark.width, mark.height).data;
    const alpha = ink.getImageData(0, 0, mark.width, mark.height).data;
    const linear = Array.from({ length: 256 }, (_, value) => {
        const c = value / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const light = [];
    for (let i = 0; i < alpha.length; i += 4) {
        if (alpha[i + 3] >= 224) {
            light.push(0.2126 * linear[pixels[i]] + 0.7152 * linear[pixels[i + 1]] + 0.0722 * linear[pixels[i + 2]]);
        }
    }
    if (!light.length) throw new Error('Empty wordmark mask');
    light.sort((a, b) => a - b);
    // Maximize the lower tenth percentile of contrast across the letter strokes.
    const black = (light[Math.floor((light.length - 1) * 0.1)] + 0.05) / 0.05;
    const white = 1.05 / (light[Math.ceil((light.length - 1) * 0.9)] + 0.05);
    const color = black >= white ? 'black' : 'white';
    ink.globalCompositeOperation = 'source-in';
    ink.fillStyle = color;
    ink.fillRect(0, 0, mark.width, mark.height);
    ctx.drawImage(mark, x, y);
    return { png: canvas.toDataURL('image/png').split(',')[1], color, contrast: Math.max(black, white) };
}

async function renderCard(page, logo, source, destination, logoWidth, logoOffsetY = 0) {
    const data = await readFile(source);
    const background = 'data:image/webp;base64,' + data.toString('base64');
    const { png, color, contrast } = await page.evaluate(compose, {
        background, logo, ...size, logoWidth, logoOffsetY
    });
    const name = destination.pathname.split('/').pop();
    assert.ok(contrast >= 4.5, `Inspect wordmark contrast on ${name}: ${contrast.toFixed(2)}`);
    await writeFile(destination, Buffer.from(png, 'base64'));
    console.log(`${name}: ${color} wordmark, contrast ${contrast.toFixed(2)}:1`);
}

export async function buildSharePreviews(browser) {
    const files = (await readdir(sources)).filter(file => file.endsWith('.webp')).sort();
    assert.equal(files.length, 13, 'Expected ten puzzle backgrounds and three potion backgrounds');
    await mkdir(output, { recursive: true });
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 3 });
    try {
        const logo = await renderWordmark(page);
        for (const file of files) {
            // Give the closest bottle and stream outlines a little room around the mark.
            const comicInk = file === '01-comic-ink-20261201.webp';
            const destination = new URL(file.replace(/\.webp$/, '.png'), output);
            await renderCard(page, logo, new URL(file, sources), destination, comicInk ? 600 : size.logoWidth, comicInk ? -6 : 0);
        }
        const siteCard = new URL(SITE_SOCIAL_IMAGE.slice(1), publicRoot);
        await renderCard(page, logo, new URL('../design-reference/share-card-lemon-20261204.webp', import.meta.url), siteCard, 744);
        // Previously published pages also identify the site card by this stable asset path.
        await copyFile(siteCard, new URL('assets/benchpoll-social-si-20261102.png', publicRoot));
        await copyFile(siteCard, new URL('assets/beta-20261129/share-card.png', publicRoot));
    } finally {
        await page.close();
    }
}
