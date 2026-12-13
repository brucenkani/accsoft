(function(){var R=document.querySelector('[data-rp]');if(!R)return;
var tabs=[].slice.call(R.querySelectorAll('[role=tab]')),pg=[].slice.call(R.querySelectorAll('.rp-page')),cap=R.querySelector('.rp-cap'),cur=0,timer=null,touched=false;
function show(i,user){cur=i;if(user)touched=true;pg.forEach(function(p,n){p.setAttribute('data-pos',(n-i+pg.length)%pg.length);});tabs.forEach(function(t,n){t.setAttribute('aria-selected',n===i?'true':'false');t.tabIndex=n===i?0:-1;});}
tabs.forEach(function(t,n){t.addEventListener('click',function(){show(n,true);});t.addEventListener('keydown',function(e){var d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;var m=(cur+d+tabs.length)%tabs.length;show(m,true);tabs[m].focus();e.preventDefault();});});
pg.forEach(function(p,n){p.addEventListener('click',function(ev){if(n!==cur){ev.preventDefault();show(n,true);}});});
[].forEach.call(R.querySelectorAll('.rp-bar'),function(b){var f=function(){if(cap)cap.textContent=b.getAttribute('data-t');};b.addEventListener('mouseenter',f);b.addEventListener('focus',f);});
R.addEventListener('mouseenter',function(){touched=true;});
if(!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)){timer=setInterval(function(){if(!touched&&!document.hidden)show((cur+1)%pg.length);},5000);}
[].forEach.call(R.querySelectorAll('.rp-chip'),function(c){c.addEventListener('click',function(ev){ev.stopPropagation();var p=c.closest('.rp-page'),n=c.getAttribute('data-s');[].forEach.call(p.querySelectorAll('.rp-chip'),function(x){x.setAttribute('aria-pressed',x===c?'true':'false');});[].forEach.call(p.querySelectorAll('.rp-st'),function(x){x.hidden=x.getAttribute('data-s')!==n;});var L=p.querySelector('.rp-big');if(L)L.href='sample-reports.html#'+L.getAttribute('data-k')+'-'+n;});});
show(0);})();
