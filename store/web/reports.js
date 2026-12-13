(function(){var R=document.querySelector('[data-rp]');if(!R)return;
var tabs=[].slice.call(R.querySelectorAll('[role=tab]')),pg=[].slice.call(R.querySelectorAll('.rp-page')),cur=0;
function show(i){cur=i;pg.forEach(function(p,n){p.setAttribute('data-pos',n===i?'0':String(n+1));});tabs.forEach(function(t,n){t.setAttribute('aria-selected',n===i?'true':'false');t.tabIndex=n===i?0:-1;});if(pg[i]._mark)pg[i]._mark();}
tabs.forEach(function(t,n){t.addEventListener('click',function(){show(n);});t.addEventListener('keydown',function(e){var d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;var m=(cur+d+tabs.length)%tabs.length;show(m);tabs[m].focus();e.preventDefault();});});
pg.forEach(function(p){var body=p.querySelector('.rp-body'),now=p.querySelector('.rp-now'),pages=[].slice.call(p.querySelectorAll('.rp-pg')),chips=[].slice.call(p.querySelectorAll('.rp-chip'));
function mark(){if(!body.clientHeight)return;var top=body.scrollTop+body.clientHeight*.3,n=1;pages.forEach(function(q,i){if(q.offsetTop<=top)n=i+1;});if(now)now.textContent='Page '+n;var best=-1;chips.forEach(function(c,i){if(+c.getAttribute('data-p')<=n)best=i;});chips.forEach(function(c,i){c.setAttribute('aria-pressed',i===best?'true':'false');});}
body.addEventListener('scroll',function(){window.requestAnimationFrame(mark);},{passive:true});
p._mark=mark;chips.forEach(function(c){c.addEventListener('click',function(){var q=pages[+c.getAttribute('data-p')-1];if(q)body.scrollTo({top:q.offsetTop-8});});});mark();});
show(0);})();
