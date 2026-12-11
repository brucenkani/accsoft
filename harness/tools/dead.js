// Deletes top-level functions and constants that nothing refers to any more (only ones that WERE used in the 1.29.6 code,
// so code that was already unused is left alone). Names used by the tests are reported and kept unless --tests is given.
const ts=require(require('child_process').execSync('npm root -g').toString().trim()+'/typescript'); const fs=require('fs'); const cp=require('child_process');
const F='/home/claude/books/app.js'; const apply=process.argv.includes('--apply'); const withTests=process.argv.includes('--tests');
const parse=src=>{ const sf=ts.createSourceFile('a.js',src,ts.ScriptTarget.Latest,false,ts.ScriptKind.JS); return sf.statements.map(s=>{ const names=[]; if(ts.isFunctionDeclaration(s)&&s.name) names.push(s.name.text); if(ts.isVariableStatement(s)) s.declarationList.declarations.forEach(d=>{ if(ts.isIdentifier(d.name)) names.push(d.name.text); else names.push(null); }); return {a:s.getStart(sf),b:s.getEnd(),names}; }); };
const counts=src=>{ const m=new Map(); const re=/[A-Za-z_$][\w$]*/g; let x; while((x=re.exec(src))) m.set(x[0],(m.get(x[0])||0)+1); return m; };
const own=(src,s,n)=>{ let c=0; const re=new RegExp('(?<![\\w$])'+n.replace(/\$/g,'\\$')+'(?![\\w$])','g'); const t=src.slice(s.a,s.b); while(re.exec(t)) c++; return c; };
const orig=cp.execSync('git -C /home/claude show $(git -C /home/claude rev-list --max-parents=0 HEAD):books/app.js',{maxBuffer:1<<28}).toString(); const oc=counts(orig); const wasDead=new Set(); parse(orig).forEach(s=>s.names.forEach(n=>{ if(n&&oc.get(n)===own(orig,s,n)) wasDead.add(n); }));
const tests=cp.execSync("cat /home/claude/books/test/*.js /home/claude/books/test/*.mjs /tmp/claude-0/sm/*.js /home/claude/desk/*.js /home/claude/desk/test/*.js /home/claude/server/test/*.js /home/claude/harness/demo/*.js 2>/dev/null",{maxBuffer:1<<28}).toString(); const tc=counts(tests);
let src=fs.readFileSync(F,'utf8'); let total=0, rounds=0; const kept=new Set(), gone=[];
for(;;){ const st=parse(src); const c=counts(src); const cut=[]; st.forEach(s=>{ if(!s.names.length||s.names.some(n=>!n)) return; const dead=s.names.every(n=>!wasDead.has(n)&&c.get(n)===own(src,s,n)); if(!dead) return; if(!withTests&&s.names.some(n=>tc.get(n))){ s.names.forEach(n=>kept.add(n)); return; } cut.push(s); });
  if(!cut.length) break; rounds++; cut.sort((x,y)=>y.a-x.a).forEach(s=>{ gone.push(...s.names); let e=s.b; while(src[e]===' '||src[e]==='\t') e++; if(src[e]==='\n') e++; total+=e-s.a; src=src.slice(0,s.a)+src.slice(e); }); }
console.log('unused now:',gone.length,'names in',rounds,'rounds,',total,'chars'); console.log(gone.slice(0,400).join(' ')); if(kept.size) console.log('KEPT (used by tests):',[...kept].join(' '));
if(apply){ new Function(src); fs.writeFileSync(F,src); console.log('applied'); }
