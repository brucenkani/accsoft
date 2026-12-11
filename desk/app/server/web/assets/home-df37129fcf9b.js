window.AFS_API='/api/';
/*VBM-START*/
/* The home page's own behaviour. It is also shipped as a small separate file that loads before the app, so on a slow phone
   connection the menu, the deadline switches, the consultation form and the testimonials work as soon as the page shows,
   long before the full app has arrived. Plain old JavaScript on purpose: it must run on old phones. */
(function(){ if(window.VBM) return;
var M=['Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb'], F=['March','April','May','June','July','August','September','October','November','December','January','February'];
function $(s,r){ return (r||document).querySelector(s); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function on(id){ var e=document.getElementById(id); return !e||e.checked; }
function year(){ var vat=on('vy-vat'), emp=on('vy-emp'), co=on('vy-co'), n=0, h='', i, it, j;
  for(i=0;i<12;i++){ it=[];
    if(emp) it.push(['e','EMP201','PAYE, UIF, SDL']); if(vat&&i%2===0) it.push(['v','VAT201','two-monthly return']);
    if(emp&&i===2) it.push(['e','EMP501','annual, with IRP5s']); if(emp&&i===7) it.push(['e','EMP501','interim']);
    if(i===5) it.push(['t','Provisional tax','first payment']); if(i===11) it.push(['t','Provisional tax','second payment']);
    if(co&&i===5) it.push(['c','Financial statements','signed off']); if(co&&i===8) it.push(['c','CIPC annual return','and ownership filing']); if(co&&i===10) it.push(['c','Income tax return','company ITR14']);
    if(!co&&i===7) it.push(['t','Income tax return','personal ITR12']);
    n+=it.length; h+='<li><h3><abbr title="'+F[i]+'">'+M[i]+'</abbr></h3>';
    if(it.length){ h+='<ul>'; for(j=0;j<it.length;j++) h+='<li class="k-'+it[j][0]+'">'+it[j][1]+'<span>'+it[j][2]+'</span></li>'; h+='</ul>'; } else h+='<p class="none">Books kept up to date</p>';
    h+='</li>'; }
  return {n:n,h:h}; }
function paint(){ var m=document.getElementById('vy-m'), c=document.getElementById('vy-n'); if(!m) return; var r=year(); m.innerHTML=r.h; if(c) c.textContent=r.n; }
function stars(n){ n=Math.max(1,Math.min(5,+n||5)); return '<span class="vbm-stars" role="img" aria-label="'+n+' out of 5 stars">'+'★★★★★'.slice(0,n)+'<i>'+'★★★★★'.slice(n)+'</i></span>'; }
var API=(window.AFS_API||'/api/'), preview=!!(window.AFS_PREVIEW&&!window.AFS_API);
function call(method,path,body,done){ try{ var x=new XMLHttpRequest(); x.open(method,API+path); x.setRequestHeader('Content-Type','application/json'); x.setRequestHeader('X-AFS','1');
  x.onload=function(){ var j=null; try{ j=JSON.parse(x.responseText); }catch(e){} done(x.status>=200&&x.status<300?null:((j&&j.error)||'Something went wrong. Please try again.'),j); };
  x.onerror=function(){ done('We could not reach the server. Check your connection and try again.'); }; x.send(body?JSON.stringify(body):null); }catch(e){ done('Something went wrong. Please try again.'); } }
var quotes=null;
function showQuotes(){ var box=document.getElementById('vbm-quotes'), sec=document.getElementById('sec-testimonials'); if(!box||!sec||!quotes||!quotes.length) return; var h='', i, t;
  for(i=0;i<quotes.length;i++){ t=quotes[i]; h+='<figure><blockquote>'+stars(t.rating)+'<p>'+esc(t.text)+'</p></blockquote><figcaption><b>'+esc(t.name)+'</b>'+(t.business?'<span>'+esc(t.business)+'</span>':'')+'</figcaption></figure>'; }
  box.innerHTML=h; sec.hidden=false; navSync();
}
function loadQuotes(){ if(preview) return; if(quotes){ showQuotes(); return; } call('GET','testimonials',null,function(err,j){ if(err||!j) return; quotes=j.testimonials||[]; showQuotes(); }); }
var pks=null;
function money(n){ n=Math.round((+n||0)*100)/100; var s=(n%1?n.toFixed(2):String(n)).replace(/\B(?=(\d{3})+(?!\d))/g,' '); return 'R'+s; }
function showPks(){ if(!pks||!pks.length) return; var h, i; var mn=0; for(i=0;i<pks.length;i++) if(+pks[i].price>0&&(!mn||+pks[i].price<mn)) mn=+pks[i].price; var fr=document.getElementById('vbm-from'); if(fr&&mn) fr.textContent=money(mn);
  var hp=document.getElementById('vbm-hp'); if(hp){ h='<b>Fixed monthly fee</b>'; for(i=0;i<pks.length&&i<4;i++) h+='<span>'+esc(pks[i].name)+' <strong>'+money(pks[i].price)+'</strong> a month</span>'; hp.innerHTML=h+'<a href="/packages/">Compare packages</a>'; hp.hidden=false; }
}
function loadPks(){ if(preview) return; if(pks){ showPks(); return; } call('GET','packages',null,function(err,j){ if(err||!j) return; pks=j.packages||[]; showPks(); }); }
function closeMenu(){ var t=$('.lp-top.open'); if(t){ t.className=t.className.replace(/\s*\bopen\b/,''); var b=$('.lp-burger',t); if(b) b.setAttribute('aria-expanded','false'); } }
function scrollToSec(id){ var el=document.getElementById('sec-'+id); if(!el) return false; var top=$('.lp-top'), y=el.getBoundingClientRect().top+(window.pageYOffset||document.documentElement.scrollTop)-((top?top.offsetHeight:64)+8);
  try{ window.scrollTo({top:y,behavior:'smooth'}); }catch(e){ window.scrollTo(0,y); } return true; }
function waiting(){ return !!document.getElementById('pre'); }   // the ready-made copy is still on screen: the app has not started yet
function opening(text){ if(document.getElementById('vbm-wait')) return; var d=document.createElement('div'); d.id='vbm-wait'; d.setAttribute('role','status'); d.innerHTML='<span></span>'+esc(text||'Opening BizManager…'); document.body.appendChild(d);
  var t=setInterval(function(){ if(!waiting()){ clearInterval(t); if(d.parentNode) d.parentNode.removeChild(d); } },200); }
document.addEventListener('change',function(e){ var t=e.target; if(t&&t.id&&/^vy-(vat|emp|co)$/.test(t.id)) paint(); });
document.addEventListener('click',function(e){ var t=e.target; if(!t||!t.closest) return;
  var b=t.closest('.lp-burger'); if(b){ var top=b.closest('.lp-top'), open=!/\bopen\b/.test(top.className); top.className=open?top.className+' open':top.className.replace(/\s*\bopen\b/,''); b.setAttribute('aria-expanded',open?'true':'false'); return; }
  var dds=document.querySelectorAll('details.lp-dd[open]'), k; for(k=0;k<dds.length;k++) if(!(t.closest('summary')&&dds[k].contains(t))) dds[k].open=false;
  var a=t.closest('a,button'); if(!a) return;
  if(a.closest('.lp-top')) closeMenu();
  var sec=a.getAttribute('data-scroll')||(a.closest('.lp-nav,.lp-mnav')&&a.getAttribute('data-sec'));
  if(sec&&document.querySelector('.vbm')){ if(scrollToSec(sec)) e.preventDefault(); return; }
  if(waiting()){ var h=a.getAttribute('href')||''; if(a.getAttribute('data-act')==='try-demo'){ e.preventDefault(); opening('Opening the demo company…'); var w=setInterval(function(){ if(!waiting()){ clearInterval(w); var d=document.querySelector('.vbm [data-act="try-demo"]'); if(d) d.click(); } },250); }
    else if(/^#(signin|signup|download|terms|privacy)/.test(h)) opening(); } });
document.addEventListener('keydown',function(e){ if(e.key==='Escape'){ closeMenu(); var d=document.querySelector('details.lp-dd[open]'); if(d){ d.open=false; var sm=d.querySelector('summary'); if(sm) sm.focus(); } } });
document.addEventListener('submit',function(e){ var f=e.target; if(!f||f.id!=='vbm-f') return; e.preventDefault();
  var msg=document.getElementById('vbm-msg'), bad=null, v={}, i, el, btn=f.querySelector('button[type=submit]');
  for(i=0;i<f.elements.length;i++){ el=f.elements[i]; if(el.name) v[el.name]=(el.value||'').replace(/^\s+|\s+$/g,''); }
  var checks=[['name',v.name.length>1],['email',/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)]];
  for(i=0;i<checks.length;i++){ el=f.elements[checks[i][0]]; var okk=checks[i][1], er=document.getElementById('ve-'+checks[i][0]); if(er) er.hidden=okk; el.setAttribute('aria-invalid',okk?'false':'true'); if(!okk&&!bad) bad=el; }
  if(bad){ if(msg) msg.hidden=true; bad.focus(); return; }
  if(f.getAttribute('data-busy')) return; f.setAttribute('data-busy','1'); var lbl=btn.textContent; btn.textContent='Sending…'; btn.disabled=true;
  function fin(err){ f.removeAttribute('data-busy'); btn.textContent=lbl; btn.disabled=false; if(!msg) return;
    if(err){ msg.className='msg bad'; msg.textContent=preview?'This is a preview, so nothing was sent.':'We could not send your request: '+err+' You can also email hello@bizmanager.co.za.'; msg.hidden=false; return; }
    var kids=f.querySelectorAll('label,button'); for(var k=0;k<kids.length;k++) kids[k].hidden=true;
    msg.className='msg ok'; msg.textContent='Thank you, '+v.name.split(' ')[0]+'. Your request has reached us and an accountant will be in touch within one working day.'; msg.hidden=false; msg.setAttribute('tabindex','-1'); msg.focus(); }
  if(preview){ fin('preview'); return; } call('POST','enquiries',v,fin); });
var last=null;
function snapshot(){ var f=document.getElementById('vbm-f'), s={f:{},y:{},sent:false}, i, el; if(!f) return last;
  for(i=0;i<f.elements.length;i++){ el=f.elements[i]; if(el.name) s.f[el.name]=el.value; }
  var m=document.getElementById('vbm-msg'); s.sent=!!(m&&!m.hidden&&/\bok\b/.test(m.className)); s.msg=m?m.textContent:'';
  ['vy-vat','vy-emp','vy-co'].forEach(function(id){ var e=document.getElementById(id); if(e) s.y[id]=e.checked; }); last=s; return s; }
document.addEventListener('input',function(e){ if(e.target&&e.target.closest&&e.target.closest('#vbm-f,.vbm-sw')) snapshot(); });
function restore(s){ s=s||last; if(!s) return; var f=document.getElementById('vbm-f'), k, e; if(!f) return;
  for(k in s.f) if(f.elements[k]) f.elements[k].value=s.f[k];
  for(k in s.y){ e=document.getElementById(k); if(e) e.checked=s.y[k]; } paint();
  if(s.sent){ var kids=f.querySelectorAll('label,button'); for(var i=0;i<kids.length;i++) kids[i].hidden=true; var m=document.getElementById('vbm-msg'); if(m){ m.className='msg ok'; m.textContent=s.msg; m.hidden=false; } } }
var dsk=null;
function showDesk(){ if(!dsk||!dsk.on) return; var hw=document.getElementById('vbm-win'); if(hw) hw.hidden=false; }
function loadDesk(){ if(preview) return; if(dsk){ showDesk(); return; } call('GET','desk/offer',null,function(err,j){ if(err||!j) return; dsk=j; showDesk(); }); }
function navSync(){ var as=document.querySelectorAll('.lp-top a[data-sec]'), i, el, on=!!document.querySelector('.vbm'); for(i=0;i<as.length;i++){ el=document.getElementById('sec-'+as[i].getAttribute('data-sec')); as[i].hidden=on&&(!el||el.hidden); } }
function init(){ navSync(); if(!document.querySelector('.vbm')) return; loadQuotes(); loadPks(); loadDesk(); setTimeout(navSync,1500); setTimeout(navSync,4000); if(location.hash==='#contact') setTimeout(function(){ scrollToSec('contact'); },80); }
window.VBM={year:year,paint:paint,stars:stars,init:init,snapshot:snapshot,restore:restore};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
