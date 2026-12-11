// Pages and button actions (PAGES.x, ACTS['x']) that nothing links to any more, with the blocks that only wrap them.
// Only keys that were linked to in the 1.29.6 code are considered.   node deadkeys.js [--apply]
const ts=require(require('child_process').execSync('npm root -g').toString().trim()+'/typescript'); const fs=require('fs'); const cp=require('child_process'); const F='/home/claude/books/app.js'; const apply=process.argv.includes('--apply');
const keyOf=(sf,e)=>{ if(ts.isPropertyAccessExpression(e)&&ts.isIdentifier(e.expression)&&['ACTS','PAGES'].includes(e.expression.text)) return e.expression.text+':'+e.name.text; if(ts.isElementAccessExpression(e)&&ts.isIdentifier(e.expression)&&['ACTS','PAGES'].includes(e.expression.text)&&ts.isStringLiteral(e.argumentExpression)) return e.expression.text+':'+e.argumentExpression.text; return null; };
const parse=src=>{ const sf=ts.createSourceFile('a.js',src,ts.ScriptTarget.Latest,false,ts.ScriptKind.JS); const out=[];
  const asg=s=>ts.isExpressionStatement(s)&&ts.isBinaryExpression(s.expression)&&s.expression.operatorToken.kind===ts.SyntaxKind.EqualsToken?keyOf(sf,s.expression.left):null;
  sf.statements.forEach(s=>{ let k=asg(s); if(!k&&ts.isBlock(s)){ const inner=s.statements; const ks=inner.map(asg).filter(Boolean); const caps=inner.filter(x=>ts.isVariableStatement(x)&&x.declarationList.declarations.every(d=>d.initializer&&keyOf(sf,d.initializer))); if(ks.length===1&&caps.length+1===inner.length) k=ks[0]; }
    if(k) out.push({k,a:s.getStart(sf),b:s.getEnd()}); }); return out; };
const refs=(src,key,spans)=>{ const name=key.split(':')[1]; const re=new RegExp('(?<![\\w-])'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\w-])','g'); let n=0,m; while((m=re.exec(src))){ if(!spans.some(([a,b])=>m.index>=a&&m.index<b)) n++; } return n; };
const orig=cp.execSync('git -C /home/claude show $(git -C /home/claude rev-list --max-parents=0 HEAD):books/app.js',{maxBuffer:1<<28}).toString(); const og={}; parse(orig).forEach(s=>(og[s.k]=og[s.k]||[]).push([s.a,s.b])); const wasDead=new Set(Object.keys(og).filter(k=>refs(orig,k,og[k])===0));
let src=fs.readFileSync(F,'utf8'); const gone=[]; let total=0;
for(let round=0;round<6;round++){ const g={}; parse(src).forEach(s=>(g[s.k]=g[s.k]||[]).push([s.a,s.b])); const dead=Object.keys(g).filter(k=>!wasDead.has(k)&&k in og&&refs(src,k,g[k])===0); if(!dead.length) break; const cuts=[]; dead.forEach(k=>{ gone.push(k); cuts.push(...g[k]); });
  cuts.sort((x,y)=>y[0]-x[0]).forEach(([a,b])=>{ let e=b; while(src[e]===' '||src[e]==='\t') e++; if(src[e]==='\n') e++; total+=e-a; src=src.slice(0,a)+src.slice(e); }); }
console.log(gone.length,'unlinked pages and actions,',total,'chars'); console.log(gone.join(' '));
if(apply){ new Function(src); fs.writeFileSync(F,src); console.log('applied'); }
