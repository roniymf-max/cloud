// Render many stills with one bundle + one browser: node scripts/stills.mjs <comp> <outdir> <sec,sec,...>
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition, openBrowser} from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const [comp, outdir, list, propsJson] = process.argv.slice(2);
const inputProps = propsJson ? JSON.parse(propsJson) : {};
fs.mkdirSync(outdir, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const browser = await openBrowser('chrome', {
  browserExecutable: '/opt/pw-browsers/chromium_headless_shell',
  chromiumOptions: {gl: 'swangle'},
});
const composition = await selectComposition({serveUrl, id: comp, inputProps, puppeteerInstance: browser, chromiumOptions: {gl: 'swangle'}, browserExecutable: '/opt/pw-browsers/chromium_headless_shell'});
for (const sec of list.split(',').map(Number)) {
  const frame = Math.round(sec * composition.fps);
  const t0 = Date.now();
  await renderStill({
    composition, serveUrl, frame, inputProps, output: path.join(outdir, `s${sec.toFixed(2)}.png`), puppeteerInstance: browser,
    chromiumOptions: {gl: 'swangle'}, browserExecutable: '/opt/pw-browsers/chromium_headless_shell', timeoutInMilliseconds: 600000,
    onBrowserLog: process.env.BLOG ? (l) => console.log('B', l.text) : undefined,
  });
  console.log(sec, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
await browser.close({silent: true});
process.exit(0);
