// Removes code that can no longer run now that every company is Zambian: folds comparisons with country codes
// (country === 'ZA' is false, country === 'ZM' is true), the conditions built on them, and the branches they guard.
// Text outside the folded expressions is left exactly as it is.   node fold.js [--dry]   (APP=path to work on another file)
const ts = require(require('child_process').execSync('npm root -g').toString().trim() + '/typescript'); const fs = require('fs');
const F = process.env.APP || '/home/claude/books/app.js'; const src = fs.readFileSync(F, 'utf8'); const dry = process.argv.includes('--dry');
const host = ts.createCompilerHost({ allowJs: true, noLib: true, noResolve: true }); const _rf = host.getSourceFile.bind(host);
host.getSourceFile = (n, v) => n === F ? ts.createSourceFile(n, src, v, true, ts.ScriptKind.JS) : _rf(n, v);
const program = ts.createProgram([F], { allowJs: true, noLib: true, noResolve: true, checkJs: false, noEmit: true }, host); const checker = program.getTypeChecker(); const sf = program.getSourceFile(F);
const K = ts.SyntaxKind; const NON = new Set(['ZA', 'ZW', 'BW', 'NA', 'LS', 'SZ', 'KE', 'NG', 'GB', 'IE', 'OTHER']);
const COUNTRY = /(^|\.)country$|Country\([^()]*\)$|^cty$|^country$|^pmcCty\(\)$|^c$|^k$|^ADMR_C$/;                         // what holds a company's country
const ALWAYS = new Set((process.env.ALWAYS || '').split(',').filter(Boolean));
const NEVER = new Set((process.env.NEVER || '').split(',').filter(Boolean));
const CALLS = Object.assign({ isZA: false, isZM: true, isIntl: false, csZA: false, sarsZA: false }, JSON.parse(process.env.CALLS || '{}'));
const txt = n => src.slice(n.getStart(sf), n.getEnd()); const stats = { cmp: 0, call: 0, ident: 0, cond: 0, ifs: 0, logic: 0 };
const memo = new Map();
// value of an expression if it is certainly true or false, else undefined
function val(n) { if (memo.has(n)) return memo.get(n); memo.set(n, undefined); const v = val0(n); memo.set(n, v); return v; }
function val0(n) {
  if (!n) return undefined;
  if (n.kind === K.TrueKeyword) return true; if (n.kind === K.FalseKeyword) return false;
  if (ts.isParenthesizedExpression(n)) return val(n.expression);
  if (ts.isPrefixUnaryExpression(n) && n.operator === K.ExclamationToken) { const v = val(n.operand); return v === undefined ? undefined : !v; }
  if (ts.isBinaryExpression(n)) { const op = n.operatorToken.kind;
    if ([K.EqualsEqualsEqualsToken, K.EqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.ExclamationEqualsToken].includes(op)) {
      const [a, b] = ts.isStringLiteral(n.right) ? [n.left, n.right] : ts.isStringLiteral(n.left) ? [n.right, n.left] : [null, null]; if (!a) return undefined;
      if (ALWAYS.has(b.text)) return (op === K.EqualsEqualsEqualsToken || op === K.EqualsEqualsToken);                  // the only value left (e.g. the fiscal system is always 'zra')
      if (NEVER.has(b.text)) return !(op === K.EqualsEqualsEqualsToken || op === K.EqualsEqualsToken);                // a value that no longer exists (e.g. 'zimra')
      if (!(NON.has(b.text) || b.text === 'ZM') || !COUNTRY.test(txt(a).replace(/\s/g, ''))) return undefined;
      const eq = b.text === 'ZM'; return (op === K.EqualsEqualsEqualsToken || op === K.EqualsEqualsToken) ? eq : !eq; }
    if (op === K.AmpersandAmpersandToken) { const l = val(n.left), r = val(n.right); if (l === false) return false; if (l === true && r !== undefined) return r; if (r === false && pure(n.left)) return false; return undefined; }
    if (op === K.BarBarToken) { const l = val(n.left), r = val(n.right); if (l === true) return true; if (l === false && r !== undefined) return r; if (r === true && pure(n.left)) return true; return undefined; }
    return undefined; }
  if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text in CALLS) { const s = checker.getSymbolAtLocation(n.expression); const d = s && s.valueDeclaration; if (d && d.getSourceFile() === sf && isTop(d)) return CALLS[n.expression.text]; return undefined; }
  if (ts.isCallExpression(n) && txt(n.expression) === 'INTL.includes') return false;
  if (ts.isIdentifier(n)) { const s = checker.getSymbolAtLocation(n); const d = s && s.valueDeclaration; if (d && ts.isVariableDeclaration(d) && d.initializer && d.parent && (d.parent.flags & ts.NodeFlags.Const) && ts.isIdentifier(d.name)) { const v = val(d.initializer); return v; } return undefined; }
  if (ts.isConditionalExpression(n)) { const t = val(n.condition); if (t === undefined) return undefined; return val(t ? n.whenTrue : n.whenFalse); }
  return undefined; }
const isTop = d => { let p = d; while (p.parent && !ts.isSourceFile(p.parent)) { if (ts.isFunctionLike(p.parent) && p.parent !== d) return false; p = p.parent; } return true; };
function pure(n) { let ok = true; const w = x => { if (ts.isCallExpression(x) || ts.isNewExpression(x) || ts.isAwaitExpression(x) || ts.isPostfixUnaryExpression(x) || (ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment)) ok = false; else ts.forEachChild(x, w); }; w(n); return ok; }
const inTest = n => { let c = n, p = n.parent; while (p) { if (ts.isParenthesizedExpression(p)) { c = p; p = p.parent; continue; } if (ts.isPrefixUnaryExpression(p) && p.operator === K.ExclamationToken) return true; if ((ts.isIfStatement(p) && p.expression === c) || (ts.isConditionalExpression(p) && p.condition === c)) return true; if (ts.isBinaryExpression(p) && (p.operatorToken.kind === K.AmpersandAmpersandToken || p.operatorToken.kind === K.BarBarToken)) { c = p; p = p.parent; continue; } return false; } return false; };
// text of a node after folding
function generic(n) { let out = '', pos = n.getStart(sf); n.forEachChild(c => { const a = c.getStart(sf); if (a < pos) return; out += src.slice(pos, a) + emit(c); pos = c.getEnd(); }); return out + src.slice(pos, n.getEnd()); }
function emit(n) {
  if (ts.isBlock(n) && n.statements.length > 1) { // statements after a return that has become unconditional can never run
    const st = n.statements; let cut = -1; for (let i = 0; i < st.length - 1; i++) { const x = st[i]; if (ts.isReturnStatement(x) || ts.isThrowStatement(x)) { cut = i; break; } if (ts.isIfStatement(x) && val(x.expression) !== undefined) { const pick = val(x.expression) ? x.thenStatement : x.elseStatement; const last = pick && (ts.isBlock(pick) ? pick.statements[pick.statements.length - 1] : pick); if (last && (ts.isReturnStatement(last) || ts.isThrowStatement(last))) { cut = i; break; } } }
    if (cut >= 0 && !st.slice(cut + 1).some(x => ts.isFunctionDeclaration(x) || ts.isClassDeclaration(x) || (ts.isVariableStatement(x) && !(x.declarationList.flags & (ts.NodeFlags.Const | ts.NodeFlags.Let))))) { stats.tail = (stats.tail || 0) + 1; let out = src.slice(n.getStart(sf), st[0].getStart(sf)), pos = st[0].getStart(sf); for (let i = 0; i <= cut; i++) { out += src.slice(pos, st[i].getStart(sf)) + emit(st[i]); pos = st[i].getEnd(); } return out + ' ' + src.slice(st[st.length - 1].getEnd(), n.getEnd()).trimStart(); } }
  if (ts.isIfStatement(n)) { const t = val(n.expression); if (t !== undefined) { stats.ifs++; const pick = t ? n.thenStatement : n.elseStatement; const loose = !(ts.isBlock(n.parent) || ts.isSourceFile(n.parent) || ts.isCaseClause(n.parent) || ts.isDefaultClause(n.parent));
      if (!pick) return loose ? '{}' : ''; if (ts.isBlock(pick) && !loose && !pick.statements.some(s => ts.isVariableStatement(s) && (s.declarationList.flags & (ts.NodeFlags.Const | ts.NodeFlags.Let)) || ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s))) return pick.statements.map(emit).join(' '); return emit(pick); } }
  if (isExpr(n)) { const v = val(n);
    if (v !== undefined && !(n.kind === K.TrueKeyword || n.kind === K.FalseKeyword)) { if (ts.isIdentifier(n)) { if (isDeclName(n)) return txt(n); stats.ident++; } else if (ts.isBinaryExpression(n) && ![K.AmpersandAmpersandToken, K.BarBarToken].includes(n.operatorToken.kind)) stats.cmp++; else if (ts.isCallExpression(n)) stats.call++; else stats.logic++; return String(v); }
    if (ts.isConditionalExpression(n)) { const t = val(n.condition); if (t !== undefined) { stats.cond++; const pick = t ? n.whenTrue : n.whenFalse; return wrap(pick, n); } }
    if (ts.isBinaryExpression(n)) { const op = n.operatorToken.kind;
      if (op === K.AmpersandAmpersandToken) { const l = val(n.left), r = val(n.right); if (l === true) { stats.logic++; return wrap(n.right, n); } if (r === true && inTest(n)) { stats.logic++; return wrap(n.left, n); } }
      if (op === K.BarBarToken) { const l = val(n.left), r = val(n.right); if (l === false) { stats.logic++; return wrap(n.right, n); } if (r === false && inTest(n)) { stats.logic++; return wrap(n.left, n); } } }
    if (ts.isTemplateExpression(n)) return template(n); }
  return generic(n); }
const isExpr = n => n.kind >= K.FirstLiteralToken && ts.isExpressionNode ? ts.isExpressionNode(n) || ts.isIdentifier(n) && !isDeclName(n) && isValueUse(n) : false;
function isDeclName(n) { const p = n.parent; return (ts.isVariableDeclaration(p) && p.name === n) || (ts.isParameter(p) && p.name === n) || (ts.isFunctionDeclaration(p) && p.name === n) || (ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isPropertyAssignment(p) && p.name === n) || ts.isBindingElement(p) || (ts.isShorthandPropertyAssignment(p)) || ts.isLabeledStatement(p) || ts.isMethodDeclaration(p); }
function isValueUse(n) { const p = n.parent; if (ts.isBinaryExpression(p) && p.left === n && p.operatorToken.kind >= K.FirstAssignment && p.operatorToken.kind <= K.LastAssignment) return false; if (ts.isPostfixUnaryExpression(p) || (ts.isPrefixUnaryExpression(p) && p.operator !== K.ExclamationToken)) return false; return true; }
// the picked operand, in parentheses where dropping its sibling could change how it binds
function wrap(pick, was) { const t = emit(pick); const p = was.parent; const simple = ts.isIdentifier(pick) || ts.isLiteralExpression(pick) || ts.isTemplateExpression(pick) || ts.isNoSubstitutionTemplateLiteral(pick) || ts.isCallExpression(pick) || ts.isPropertyAccessExpression(pick) || ts.isParenthesizedExpression(pick) || ts.isArrayLiteralExpression(pick) || ts.isElementAccessExpression(pick) || /^(true|false)$/.test(t);
  const safeParent = ts.isParenthesizedExpression(p) || ts.isTemplateSpan(p) || ts.isVariableDeclaration(p) || ts.isReturnStatement(p) || ts.isIfStatement(p) || ts.isExpressionStatement(p) || ts.isCallExpression(p) && p.expression !== was || ts.isPropertyAssignment(p) || ts.isArrayLiteralExpression(p) && !ts.isSpreadElement(pick);
  if (ts.isObjectLiteralExpression(pick) && ts.isExpressionStatement(p)) return '(' + t + ')'; return simple || safeParent ? t : '(' + t + ')'; }
// `${cond?`inner`:''}` with a folded condition becomes the inner text itself (or nothing)
function template(n) { let out = src.slice(n.getStart(sf), n.head.getEnd() - 2); n.templateSpans.forEach(sp => { let e = sp.expression; let guard = 0; while (guard++ < 20) { if (ts.isParenthesizedExpression(e)) { e = e.expression; continue; } if (ts.isConditionalExpression(e) && val(e.condition) !== undefined) { stats.cond++; e = val(e.condition) ? e.whenTrue : e.whenFalse; continue; } break; }
    const lit = sp.literal; const tail = src.slice(lit.getStart(sf) + 1, lit.getEnd() - (lit.kind === K.TemplateTail ? 1 : 2));
    if (e !== sp.expression && (ts.isNoSubstitutionTemplateLiteral(e) || ts.isTemplateExpression(e))) { const inner = emit(e); out += inner.slice(1, -1) + tail; }
    else if (e !== sp.expression && ts.isStringLiteral(e) && !/[`\\$]/.test(e.text) && !/\\/.test(txt(e))) out += e.text + tail;
    else out += '${' + (e !== sp.expression ? emit(e) : emit(sp.expression)) + '}' + tail; });
  return out + '`'; }
let out = generic(sf); out = src.slice(0, sf.getStart(sf)) + out + src.slice(sf.getEnd());
console.log(JSON.stringify(stats), 'chars', src.length, '→', out.length);
try { new Function(out); } catch (e) { console.log('SYNTAX ERROR in result:', e.message); fs.writeFileSync('/tmp/claude-0/fold_bad.js', out); process.exit(1); }
if (!dry) fs.writeFileSync(F, out);
