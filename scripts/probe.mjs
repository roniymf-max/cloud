// node scripts/probe.mjs <comp> <outdir> <json file: [{name, frame, props}]>
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition, openBrowser} from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const [comp, outdir, jf] = process.argv.slice(2);
fs.mkdirSync(outdir, {recursive: true});
const jobs = JSON.parse(fs.readFileSync(jf, 'utf8'));
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const opts = {chromiumOptions: {gl: 'swangle'}, browserExecutable: '/opt/pw-browsers/chromium_headless_shell'};
const browser = await openBrowser('chrome', opts);
for (const j of jobs) {
  const composition = await selectComposition({serveUrl, id: comp, puppeteerInstance: browser, inputProps: j.props ?? {}, ...opts});
  const t0 = Date.now();
  await renderStill({composition, serveUrl, frame: j.frame ?? 0, output: path.join(outdir, `${j.name}.png`), puppeteerInstance: browser, inputProps: j.props ?? {}, timeoutInMilliseconds: 600000, ...opts});
  console.log(j.name, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
await browser.close({silent: true});
process.exit(0);
