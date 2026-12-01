// Usage: node render.js <outDir> <startFrame> <endFrame(excl)> [fps]
//        node render.js --shots <outDir> t1 t2 ...   (QA stills)
//        node render.js --cues <out.json>
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const args = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--force-color-profile=srgb', '--font-render-hinting=none'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error') console.error('[page]', m.text()); });
  page.on('pageerror', e => console.error('[pageerror]', e.message));
  await page.goto('file://' + path.join(__dirname, 'index.html'));
  await page.evaluate(() => window.ready);
  const stage = await page.$('#stage');

  if (args[0] === '--cues') {
    const cues = await page.evaluate(() => ({ dur: window.DUR, cues: window.CUES }));
    fs.writeFileSync(args[1], JSON.stringify(cues, null, 1));
  } else if (args[0] === '--shots') {
    const out = args[1]; fs.mkdirSync(out, { recursive: true });
    for (const t of args.slice(2)) {
      await page.evaluate(tt => window.render(tt), +t);
      await stage.screenshot({ path: path.join(out, `t${(+t).toFixed(2)}.png`) });
    }
  } else {
    const [out, s, e, fpsArg] = args; const fps = +(fpsArg || 30);
    fs.mkdirSync(out, { recursive: true });
    for (let f = +s; f < +e; f++) {
      await page.evaluate(tt => window.render(tt), f / fps);
      await stage.screenshot({ path: path.join(out, String(f).padStart(5, '0') + '.png') });
      if (f % 60 === 0) console.log('frame', f);
    }
  }
  await browser.close();
})();
