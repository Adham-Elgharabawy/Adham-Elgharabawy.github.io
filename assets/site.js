const $=(s,e=document)=>e.querySelector(s), $$=(s,e=document)=>[...e.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- navigation: the drawing's zone strip marks where you are ---------- */
{ const links=$$('.zones a'), map=new Map(links.map(a=>[$(a.getAttribute('href')),a]));
  const mark=()=>{ let on=null; for(const [el,a] of map) if(el&&el.getBoundingClientRect().top<innerHeight*.4) on=a; if(innerHeight+scrollY>=document.documentElement.scrollHeight-4) on=links.at(-1);
    for(const a of links){ const y=a===on; if(y!==a.hasAttribute('aria-current')){ y?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'); if(y)a.parentElement.scrollTo({left:a.offsetLeft-20,behavior:calm?'auto':'smooth'}); } } };
  let q=false; addEventListener('scroll',()=>{if(!q){q=true;requestAnimationFrame(()=>{q=false;mark();});}},{passive:true}); mark(); }

/* ---------- 01 turbine: the drawing becomes the 3D model ---------- */
{ const fig=$('#model'), stage=$('.stage',fig), start=$('.start3d',fig), bar=$('.bar',fig), note=$('.note',fig), sp=$$('[data-rpm]',fig), HINT=note.textContent; let v=null, ft=0, loading=null;
  const btn=k=>$(`[data-do=${k}]`,fig), on=(k,b)=>{btn(k).setAttribute('aria-pressed',b);}, is=k=>btn(k).getAttribute('aria-pressed')==='true';
  const open=()=>loading??=(async()=>{ start.disabled=true; start.textContent='Loading the model…';
    try{ const {mount}=await import('./viewer.js'); v=await mount(stage,{url:new URL('./turbine.glb',import.meta.url).href,
        onPick:p=>{note.textContent=p?(p.mine?`${p.label}. I modelled this part.`:p.label):HINT; note.classList.toggle('mine-part',!!p?.mine);},
        onSpeed:s=>sp.forEach(e=>e.textContent=Math.round(s*e.dataset.rpm)), onFree:()=>{clearTimeout(ft); fig.classList.remove('flat');}});
      fig.classList.add('live'); start.hidden=true; bar.hidden=false; note.hidden=false; setTimeout(()=>v.turn(),calm?0:900); if(calm){v.settle();} v.canvas.focus({preventScroll:true}); return v; }
    catch(e){ console.error(e); start.hidden=true; note.hidden=false; note.innerHTML='This browser can’t show the 3D model. <a href="https://github.com/Adham-Elgharabawy/pelton-turbine-cad#gallery">See the renders instead</a>.'; }})();
  start.addEventListener('click',open);
  btn('run').addEventListener('click',()=>{const b=!is('run'); on('run',b); btn('run').textContent=b?'Stop':'Run it'; v.run(b);});
  btn('inside').addEventListener('click',()=>{const b=!is('inside'); on('inside',b); v.inside(b); if(b&&is('mine')){on('mine',false);v.mine(false);}});
  btn('mine').addEventListener('click',()=>{const b=!is('mine'); on('mine',b); v.mine(b); if(b&&is('inside')){on('inside',false);v.inside(false);}});
  btn('front').addEventListener('click',()=>{for(const k of ['inside','mine']) if(is(k)) btn(k).click(); v.front(); if(calm)v.settle(); clearTimeout(ft); ft=setTimeout(()=>fig.classList.add('flat'),calm?0:1000);});
  $$('[data-open3d]').forEach(a=>a.addEventListener('click',()=>{open();}));
}

/* ---------- 02 mini wheel: the four measured runs, in real time ---------- */
{ const box=$('#runs'), go=$('.go',box), lanes=$$('.lane',box), say=$('.say',box); let raf=0;
  const set=(l,t)=>{const T=+l.dataset.t, f=Math.min(1,t/T); $('.lift',l).style.setProperty('--f',f); $('.wheel',l).style.transform=`rotate(${-7.64*360*f}deg)`; $('.clock',l).textContent=Math.min(t,T).toFixed(2)+' s'; l.classList.toggle('done',f>=1);};
  const stop=()=>{cancelAnimationFrame(raf); raf=0; go.textContent='Start again';};
  go.addEventListener('click',()=>{ if(raf){ lanes.forEach(l=>set(l,99)); stop(); return; }
    say.textContent=''; if(calm){lanes.forEach(l=>set(l,99)); go.textContent='Shown'; return;}
    const t0=performance.now(); go.textContent='Skip to the results'; const f=now=>{const t=(now-t0)/1000; lanes.forEach(l=>set(l,Math.max(0,t))); if(t<18){raf=requestAnimationFrame(f);} else {stop(); say.textContent='Same wheel, same 5 coins: cleaning and oiling the bearings took the lift from 6.00 s to 3.76 s.';}}; raf=requestAnimationFrame(f); });
}

/* ---------- 03 ALU: the same blocks as the circuit in the report ---------- */
export function alu(a,b,s){ // a,b,s are 3-bit numbers: sign + 2 size bits; s = S2 S1 S0
  const As=a>>2&1,A1=a>>1&1,A0=a&1,Bs=b>>2&1,B1=b>>1&1,B0=b&1,S2=s>>2&1,S1=s>>1&1,S0=s&1;
  const D=As^Bs^S0;                                            // signs differ once S0 has flipped B's sign
  const x0=B0^D,x1=B1^D, s0=A0^x0^D, c1=A0&x0|D&(A0^x0), t1=A1^x1^c1, C2=A1&x1|c1&(A1^x1);   // 2-bit adder/subtractor
  const N=D&(1-C2), z2=(1-D)&C2, z1=t1^(N&s0), z0=s0, zs=As^N;   // Fix block
  const V=z2&(1-(S2|S1));                                      // overflow, add and subtract only
  const p0=A0&B0,q=A1&B0,w=A0&B1,c=q&w,p1=q^w,m=A1&B1,p2=m^c,p3=m&c;                        // 2x2 multiplier
  const ne=z2|z1|z0;                                           // compare: is A - B different from 0?
  const pick=[[0,z2,z1,z0,zs],[0,z2,z1,z0,zs],[p3,p2,p1,p0,D],[0,0,0,ne,zs],[0,0,1-A1,1-A0,1-As]][s]||[0,0,0,0,0];
  const size=pick[0]*8+pick[1]*4+pick[2]*2+pick[3], sign=size?pick[4]:0;                      // zero detect: no -0
  return {size,sign,over:!!V,bits:`${sign} ${pick.slice(0,4).join('')}`};
}
const val=n=>(n&3)*(n&4?-1:1), sgn=n=>(n&4?'−':'+')+(n&3);
{ const box=$('#alu-try'), sw=$$('.sw',box), ops=$$('[data-op]',box), tests=$$('[data-test]',box), out=$('.eq',box), dig=$('.digit',box), sig=$('.signd',box), led=$('.led',box), bits=$('.bits',box), photo=$('.board',box), cap=$('.board figcaption',box);
  // 7447 decoder: its 6 has no top bar and its 9 has no bottom bar, like on our board
  const SEG=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','cdefg','abc','abcdefg','abcfg']; let A=3,B=2,S=0;
  const NAME=['A + B','A − B','A × B','Compare A and B','NOT A'];
  const draw=t=>{ sw.forEach(b=>{const v=(b.dataset.in==='A'?A:B)>>+b.dataset.bit&1; b.setAttribute('aria-checked',!!v); b.lastElementChild.textContent=v;});
    $('.va',box).textContent=sgn(A); $('.vb',box).textContent=sgn(B); $('.inB',box).classList.toggle('off',S===4); ops.forEach(o=>o.setAttribute('aria-pressed',+o.dataset.op===S));
    const r=alu(A,B,S), shown=(r.sign?'−':'')+r.size; $$('path',dig).forEach(p=>p.classList.toggle('on',SEG[r.size].includes(p.dataset.s))); $$('path',sig).forEach(p=>p.classList.toggle('on',p.dataset.s==='g'&&!!r.sign)); led.classList.toggle('on',r.over); bits.textContent=r.bits;
    const a=sgn(A),b=sgn(B); out.textContent=S===4?`NOT ${(A).toString(2).padStart(3,'0')} = ${(7-A).toString(2).padStart(3,'0')}, shown as ${shown}`:S===3?`${a} compared with ${b}: ${r.size?(r.sign?'B is bigger':'A is bigger'):'equal'}, shown as ${shown}`:`${a} ${'+−×'[S]} ${b} = ${shown}${r.over?'. Overflow: the size needs more than 2 bits':''}`;
    tests.forEach(b=>b.setAttribute('aria-pressed',b===t)); photo.hidden=!t; if(t){const im=$('img',photo); im.src=`assets/alu_test${t.dataset.test}.jpg`; im.alt=`Photo of the real board showing ${shown}`; cap.textContent=`Our real board running the same test: it shows ${shown}${r.over?', with the overflow LED on':''}.`;} };
  sw.forEach(b=>b.addEventListener('click',()=>{const m=1<<+b.dataset.bit; b.dataset.in==='A'?A^=m:B^=m; draw();}));
  ops.forEach(o=>o.addEventListener('click',()=>{S=+o.dataset.op; draw();}));
  tests.forEach(t=>t.addEventListener('click',()=>{[A,B,S]=t.dataset.abs.split(',').map(Number); draw(t);})); draw(); }

/* ---------- 04 student system: same grading rules as the C++ code ---------- */
const RULES=[[90,'A+',4],[85,'A',4],[80,'B+',3.3],[75,'B',3],[70,'C+',2.3],[65,'C',2],[60,'D+',1.3],[50,'D',1],[0,'F',0]];
export const grade=t=>RULES.find(r=>t>=r[0]);
{ const box=$('#sis-try'), rows=$$('.course',box), pre=$('pre',box);
  const draw=()=>{ const small=box.clientWidth<480; let pts=0,cr=0,L=[]; for(const r of rows){const m=+$('[data-g=mid]',r).value,f=+$('[data-g=fin]',r).value,c=+r.dataset.cr,g=grade(m+f); $$('output',r)[0].textContent=m; $$('output',r)[1].textContent=f; pts+=g[2]*c; cr+=c; L.push(r.dataset.code.padEnd(8)+(small?'':r.dataset.name.padEnd(25))+String(c).padEnd(4)+g[1].padEnd(6)+g[2].toFixed(1));}
    const w=small?30:46, line='='.repeat(w), d='-'.repeat(w); pre.textContent=[line,'STUDENT TRANSCRIPT'.padStart((w+18)/2),line,small?'Course  Cr  Grade Pts':'Course  Title                    Cr  Grade Pts',d,...L,d,`Total Credit Hours : ${cr}`,`Cumulative GPA${small?'':'    '} : ${(pts/cr).toFixed(2)} / 4.00`,line].join('\n'); };
  box.addEventListener('input',draw); addEventListener('resize',draw); draw(); }

/* ---------- photo viewer ---------- */
{ const dlg=$('#photos'), im=$('img',dlg), cap=$('p',dlg), cnt=$('.count',dlg); let set=[],i=0;
  const show=n=>{i=(n+set.length)%set.length; const s=set[i]; im.src=s.currentSrc||s.src; im.alt=s.alt; cap.textContent=s.closest('figure')?.querySelector('figcaption')?.textContent||s.alt; cnt.textContent=`${i+1} / ${set.length}`; $$('.pv,.nx',dlg).forEach(b=>b.hidden=set.length<2);};
  $$('.project').forEach(p=>{const s=$$('.project-media img, .strip img',p); s.forEach((g,n)=>{const b=document.createElement('button'); b.type='button'; b.className='zoom'; b.setAttribute('aria-label','Enlarge: '+g.alt); g.replaceWith(b); b.append(g); b.addEventListener('click',()=>{set=s; show(n); dlg.showModal();});});});
  $('.pv',dlg).addEventListener('click',()=>show(i-1)); $('.nx',dlg).addEventListener('click',()=>show(i+1)); dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();});
  dlg.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')show(i-1); if(e.key==='ArrowRight')show(i+1);});
  let x=null; im.addEventListener('pointerdown',e=>x=e.clientX); im.addEventListener('pointerup',e=>{if(x!==null&&Math.abs(e.clientX-x)>50)show(i+(e.clientX<x?1:-1)); x=null;}); im.draggable=false; }

/* ---------- copy email ---------- */
$('.copy').addEventListener('click',async e=>{const b=e.currentTarget; try{await navigator.clipboard.writeText('adhamwaleid2006@gmail.com'); b.textContent='Copied';}catch{b.textContent='adhamwaleid2006@gmail.com';} setTimeout(()=>b.textContent='Copy my email',2500);});
