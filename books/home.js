/* ===== Home (1 Jan 2027) =====
   What a person who is already set up sees first.
   - Windows program: the "I run a business / I'm an accountant" chooser is for a first run only. Once there is a company, a
     practice, a signed-in account or a choice made on this computer, the Welcome tab is a home page: the company last worked on,
     the other companies, and the few things a person does from here. Setting up a practice later is a quiet link, not a banner.
   - Web: the same greeting and "carry on" card sit above the list of companies; the list itself is unchanged.
   Nothing about companies, licences or practices is changed here: the page only shows what exists and links to it. */
{ const lst=(k,v)=>{ try{ if(v===undefined) return localStorage.getItem(k)||''; localStorage.setItem(k,v); }catch(e){ return ''; } };
  const hello=()=>{ const h=new Date().getHours(); return h<12?'Good morning':h<17?'Good afternoon':'Good evening'; };
  const today=()=>{ try{ return new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}); }catch(e){ return ''; } };
  const LASTK=()=>'bf_last'+((typeof ME!=='undefined'&&ME&&ME.id)?'_'+ME.id:'');
  { const _o=ACTS['co-open']; ACTS['co-open']=function(a,e){ try{ if(a&&a.dataset&&a.dataset.k&&!(e&&e.target&&e.target.closest&&e.target.closest('[data-act="co-del"]'))) lst(LASTK(),a.dataset.k); }catch(x){} return _o.apply(this,arguments); }; }
  const tile=(ic,title,sub,attrs)=>`<${attrs.href?'a':'button type="button"'} class="hm-tile" ${Object.keys(attrs).map(k=>`${k}="${esc(attrs[k])}"`).join(' ')}><span class="hm-tic">${icon(ic,'ic')}</span><span><b>${esc(title)}</b><small>${esc(sub)}</small></span></${attrs.href?'a':'button'}>`;

  /* ---------- the Windows program ---------- */
  if(typeof DESKTOP!=='undefined'&&DESKTOP){ const _w=PAGES.welcome;
    /* a choice made on the first-run page is remembered, so the page is not shown again */
    document.addEventListener('click',e=>{ const p=e.target.closest&&e.target.closest('.wl-path'); if(!p) return; if(e.target.closest('button,a')) lst('bf_kind',p.classList.contains('acc')?'practice':'business'); },true);
    PAGES.welcome=async main=>{ const L=typeof LICD!=='undefined'?LICD:null, u=L&&L.user, first=String((u&&u.name)||'').split(' ')[0];
      let list=[]; try{ list=(await coList()).filter(c=>!c.sample); }catch(e){}
      let prac=null; try{ if(typeof pmdRead==='function'){ await pmdRead(); prac=PMD&&PMD.file?PMD.file:null; } }catch(e){}
      const setUp=list.length>0||!!prac||!!lst('bf_kind')||!!(L&&L.signedIn);
      if(!setUp) return _w(main);
      const kind=prac?'practice':(lst('bf_kind')||'business');
      const last=list.find(c=>c.key===lst(LASTK()))||list.slice().sort((a,b)=>(+b.mtime||+b.updated||0)-(+a.mtime||+a.updated||0))[0]||null, rest=list.filter(c=>c!==last);
      const lic=!L?'':(!L.signedIn?`<div class="hm-note warn">${icon('info','ic')}<span><b>Sign in to your account.</b> It licenses this computer; the companies stay on it.</span><a class="btn pri" href="#licence">Sign in</a></div>`
        :!L.ok?`<div class="hm-note warn">${icon('info','ic')}<span>${esc(L.reason||'This computer has no valid licence yet.')}</span><a class="btn pri" href="#licence">${/ended|expired|renew/i.test(L.reason||'')?'Renew the plan':'Licence and plan'}</a></div>`
        :L.state==='trial'?`<div class="hm-note">${icon('cal','ic')}<span>Free trial: <b>${L.daysLeft} day${L.daysLeft===1?'':'s'}</b> left.</span><a class="btn" href="#licence">See the plans</a></div>`:'');
      const coMeta=c=>`${c.books?'Full accounting':'Reporting only'}${c.yearEnd?' · year end '+esc(fmtD(c.yearEnd)):''}`;
      const pn=prac&&prac.firm?prac.firm.name:'', clients=prac&&Array.isArray(prac.clients)?prac.clients.length:null;
      main.innerHTML=`<div class="home">
        <header class="hm-head"><div><p class="hm-date">${esc(today())}</p><h1>${esc(hello())}${first?', '+esc(first):''}</h1></div>${L&&L.ok&&L.state!=='trial'?`<span class="hm-plan">${icon('check','ic sm')}${esc(L.planName||'Plan')} active</span>`:''}</header>
        ${lic}
        ${prac?`<section class="hm-go prac"><div class="hm-go-t"><span class="hm-kicker">Your practice</span><h2>${esc(pn||'Practice')}</h2><p>${clients!==null?`${clients} client${clients===1?'':'s'}. `:''}Clients, work and deadlines, reminders, quotes and invoices.</p></div><a class="btn pri lg" href="#practice">Open my practice</a></section>`:''}
        ${last?`<section class="hm-go"><span class="co-av lg">${esc(initials(last.name))}</span><div class="hm-go-t"><span class="hm-kicker">${prac?'Company last worked on':'Carry on where you left off'}</span><h2>${esc(last.name)}</h2><p>${coMeta(last)}</p></div><button class="btn pri lg" type="button" data-act="co-open" data-k="${esc(last.key)}">Open</button></section>`
          :prac?'':`<section class="hm-go empty"><div class="hm-go-t"><span class="hm-kicker">Start here</span><h2>No company is on this computer yet</h2><p>Create one in a few minutes, or open a company file that was saved or sent to you.</p></div><div class="hm-go-b"><button class="btn pri lg" type="button" data-act="co-new">Create a company</button><button class="btn lg" type="button" data-act="co-import">Open a company file…</button></div></section>`}
        ${rest.length?`<section class="hm-sec"><div class="hm-sec-h"><h2>${prac?'Companies on this computer':'Your other companies'}</h2>${list.length>7?'<a class="linkbtn" href="#companies">All companies ›</a>':''}</div><div class="hm-cos">${rest.slice(0,6).map(c=>`<button class="hm-co" type="button" data-act="co-open" data-k="${esc(c.key)}"><span class="co-av">${esc(initials(c.name))}</span><span><b>${esc(c.name)}</b><small>${coMeta(c)}</small></span></button>`).join('')}</div></section>`:''}
        <section class="hm-sec"><div class="hm-sec-h"><h2>From here</h2></div><div class="hm-tiles">
          ${last||prac?tile('plus','New company','Set up another company on this computer.',{'data-act':'co-new'})+tile('upload','Open a company file','A file saved here, or sent by someone else.',{'data-act':'co-import'}):''}
          ${tile('building','All companies','Rename, move, back up or remove a company.',{href:'#companies'})}
          ${tile('globe','Company Server','Work on the office\'s shared companies.',{href:'#server'})}
          ${tile('chart','Demo company','A year of invoices, banking and payroll to explore.',{'data-act':'demo-open'})}
          ${tile('book','User guide','How each part of the system works.',{href:'https://accsoft.store/guide.html',target:'_blank',rel:'noopener'})}
        </div></section>
        ${prac?'':`<p class="hm-foot">Doing the books for clients? <a href="#practice">Set up a practice</a> to keep their companies, work and deadlines together.</p>`}
      </div>`; };
  }

  /* ---------- the web: a greeting and a "carry on" card above the list of companies ---------- */
  if(typeof CLOUD!=='undefined'&&!(typeof DESKTOP!=='undefined'&&DESKTOP)){ const _c=PAGES.companies;
    PAGES.companies=async function(main,arg){ const r=await _c.apply(this,arguments);
      try{ if(!CLOUD||typeof ME==='undefined'||!ME||S||main.querySelector('.hm-head')) return r; const ph=main.querySelector('.pagehead'); if(!ph||!/My companies/.test(ph.textContent)) return r;
        const cards=[...main.querySelectorAll('.cocard.cloud[data-k]')].map(el=>({k:el.dataset.k,name:(el.querySelector('.nm')||{}).textContent||'',u:+el.dataset.sU||0,meta:((el.querySelector('.meta')||{}).textContent||'').trim()})); const first=String(ME.name||'').split(' ')[0]; const acc=typeof isAccountant==='function'&&isAccountant();
        const last=cards.find(c=>c.k===lst(LASTK()))||cards.slice().sort((a,b)=>b.u-a.u)[0]||null; const tools=ph.querySelector('.tools');
        const head=document.createElement('div'); head.className='home web';
        head.innerHTML=`<header class="hm-head"><div><p class="hm-date">${esc(today())}</p><h1>${esc(hello())}${first?', '+esc(first):''}</h1></div></header>
          ${last?`<section class="hm-go"><span class="co-av lg">${esc(initials(last.name))}</span><div class="hm-go-t"><span class="hm-kicker">Carry on where you left off</span><h2>${esc(last.name)}</h2><p>${esc(last.meta)}${last.u?' · updated '+esc(ago(last.u)):''}</p></div><button class="btn pri lg" type="button" data-act="co-open" data-k="${esc(last.k)}">Open</button></section>`:''}
          ${last||acc?`<div class="hm-tiles">${acc&&typeof MYFIRMS!=='undefined'&&MYFIRMS.length?tile('users','My practice','Clients, work and deadlines.',{href:'#practice'}):''}${tile('plus','New company','Set up another company.',{'data-act':'co-new'})}${tile('upload','Import a company file','Bring in a company saved from the desktop app.',{'data-act':'co-import'})}${tile('download','Desktop app','Work offline on a Windows computer.',{href:(typeof AFS!=='undefined'&&AFS.dl)||'/download/'})}${tile('book','User guide','How each part of the system works.',{href:'/api/guide',target:'_blank',rel:'noopener'})}</div>`:''}`;
        ph.parentNode.insertBefore(head,ph);
        if(last){ ph.classList.add('hm-sub'); const h1=ph.querySelector('h1'); if(h1) h1.textContent=cards.length>1?'All companies':'Your company'; const ey=ph.querySelector('.eyebrow,.kicker'); if(ey) ey.remove(); const sb=ph.querySelector('.sub'); if(sb) sb.remove(); if(tools) tools.querySelectorAll('[data-act="co-new"],[data-act="co-import"]').forEach(b=>b.remove()); }
        else { ph.remove(); }
      }catch(e){ console.error(e); } return r; }; }
}
