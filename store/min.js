// Packs the engine for release: comments out, names inside functions shortened, white space removed. The names the
// pages share (top-level functions and variables) are left alone, so behaviour is unchanged.
//   node store/min.js <in.js> <out.js>
const { minify } = require('terser'); const fs = require('fs');
(async () => { const src = fs.readFileSync(process.argv[2], 'utf8');
  const r = await minify(src, { compress: false, mangle: { toplevel: false, keep_fnames: false }, format: { comments: false, ascii_only: true }, parse: { bare_returns: false } });
  if (!r.code) { console.error('minify failed'); process.exit(1); }
  fs.writeFileSync(process.argv[3], r.code); console.log('packed', src.length, '->', r.code.length); })().catch(e => { console.error(e.message || e); process.exit(1); });
