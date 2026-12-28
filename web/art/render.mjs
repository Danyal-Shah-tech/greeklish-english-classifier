// Draws the things on the table with a headless browser and saves them as transparent WebP pictures.
//   npm run art              everything
//   npm run art -- tin lid   only these
//   DRAFT=1 npm run art      quick and rough
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

import { chromium } from '@playwright/test';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'public/table');
const types = { '.js': 'text/javascript', '.html': 'text/html' };
const server = http.createServer((request, reply) => {
  const file = path.join(root, new URL(request.url, 'http://x').pathname);
  fs.readFile(file, (error, data) => {
    reply.writeHead(error ? 404 : 200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
    reply.end(data);
  });
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage();
page.on('pageerror', (error) => console.error(error.message));
await page.goto(`http://127.0.0.1:${server.address().port}/art/index.html`);

fs.mkdirSync(out, { recursive: true });
const draft = Boolean(process.env.DRAFT);
const all = await page.evaluate(async () => (await import('/art/scene.js')).names);
const wanted = process.argv.slice(2);
for (const name of all.filter((n) => !wanted.length || wanted.includes(n))) {
  const url = await page.evaluate(async (options) => (await import('/art/scene.js')).draw(options), { name, samples: draft ? 4 : 32, scale: draft ? 1 : 2 });
  const file = path.join(out, `${name}.webp`);
  await sharp(Buffer.from(url.split(',')[1], 'base64'))
    .webp({ quality: 84, alphaQuality: 90, effort: 6, smartSubsample: true })
    .toFile(file);
  console.log(name, `${Math.round(fs.statSync(file).size / 1024)} KB`);
}
await browser.close();
server.close();
