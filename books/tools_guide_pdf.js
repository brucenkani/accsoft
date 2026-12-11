// Makes the user guide PDF from server/api/guide-page.txt (served from the built site on :8851).
// Usage: node tools_guide_pdf.js <out.pdf>
const fs = require('fs');
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => {
  const out = process.argv[2] || '/home/claude/bizmanager-guide.pdf';
  fs.copyFileSync('/home/claude/server/api/guide-page.txt', '/home/claude/site/public_html/guide-print.html');
  const b = await chromium.launch(); const p = await b.newPage();
  await p.emulateMedia({ media: 'print', colorScheme: 'light' });
  await p.goto('http://localhost:8851/guide-print.html', { waitUntil: 'networkidle' });
  await p.evaluate(async () => { document.querySelectorAll('img[loading=lazy]').forEach(i => i.loading = 'eager'); await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))); });
  const bad = await p.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.getAttribute('src')));
  if (bad.length) console.log('MISSING IMAGES', bad.join(' '));
  await p.pdf({ path: out, printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#5C6963">BizManager user guide · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>' });
  await b.close(); fs.unlinkSync('/home/claude/site/public_html/guide-print.html'); console.log('pdf', out, fs.statSync(out).size);
})();
