// Builds the Zambian demo company and writes it into books/app.js (line 1), books/sample.json and books/sample_books.json.
//   node harness/mkdemo.js          → report only          node harness/mkdemo.js write   → also write the files
// Needs the test preview (bash /tmp/claude-0/sm/static.sh) built from a books/app.js that still has the original demo
// on line 1: the original is kept in harness/demo/sample-1.29.6.json and put back in place for the conversion.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); p.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await p.clock.install({ time: new Date('2026-11-18T08:00:00Z') });
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1200);
  const orig = fs.readFileSync('/home/claude/harness/demo/sample-1.29.6.json', 'utf8');
  await p.evaluate(o => { Object.keys(SAMPLE).forEach(k => delete SAMPLE[k]); Object.assign(SAMPLE, JSON.parse(o)); }, orig);
  let out = null;
  for (const f of fs.readdirSync('/home/claude/harness/demo').filter(f => /^convert.*\.js$/.test(f)).sort()) { const r = await p.evaluate(fs.readFileSync('/home/claude/harness/demo/' + f, 'utf8')); console.log('== ' + f); r.report.forEach(x => console.log('  ' + x.slice(0, 1500))); out = r.state; }
  await b.close();
  delete out.isSample; const txt = JSON.stringify(out);
  fs.writeFileSync('/tmp/claude-0/demo-new.json', txt); console.log('demo', txt.length, 'bytes');
  if (process.argv[2] === 'write') { const app = '/home/claude/books/app.js'; const s = fs.readFileSync(app, 'utf8'); const nl = s.indexOf('\n'); if (!s.startsWith('const SAMPLE=')) throw new Error('line 1 of app.js is not the demo');
    fs.writeFileSync(app, 'const SAMPLE=' + txt + ';' + s.slice(nl)); fs.writeFileSync('/home/claude/books/sample.json', txt); fs.writeFileSync('/home/claude/books/sample_books.json', txt); console.log('written to app.js, sample.json and sample_books.json'); }
})().catch(e => { console.error(e); process.exit(1); });
