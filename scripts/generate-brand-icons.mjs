import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const publicDir = resolve('frontend/public');
const svg = await readFile(resolve(publicDir, 'favicon.svg'), 'utf8');
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  for (const size of [32, 48, 180]) {
    await page.setViewportSize({ width: size, height: size });
    const data = Buffer.from(svg).toString('base64');
    await page.setContent(`<html><body style="margin:0;width:${size}px;height:${size}px"><img style="display:block;width:${size}px;height:${size}px" src="data:image/svg+xml;base64,${data}"></body></html>`);
    const file = size === 180 ? 'apple-touch-icon.png' : `favicon-${size}.png`;
    await page.locator('img').screenshot({ path: resolve(publicDir, file), omitBackground: true });
  }
} finally {
  await browser.close();
}

const png = await readFile(resolve(publicDir, 'favicon-48.png'));
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2); // ICO directory and one image.
header.writeUInt16LE(1, 4);
header.writeUInt8(48, 6);
header.writeUInt8(48, 7);
header.writeUInt16LE(1, 10);
header.writeUInt16LE(32, 12);
header.writeUInt32LE(png.length, 14);
header.writeUInt32LE(header.length, 18);
await writeFile(resolve(publicDir, 'favicon.ico'), Buffer.concat([header, png]));
console.log('Generated favicon.ico, favicon-32.png, favicon-48.png, apple-touch-icon.png');
