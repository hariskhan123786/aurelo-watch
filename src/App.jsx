import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {api, money, imgUrl} from './api.js';

gsap.registerPlugin(ScrollTrigger);

const FALLBACK_PRODUCTS = [
  {id:'meridian-41',name:'Meridian 41',desc:'Automatic · Gold case',price:12400,ref:'Ref. A-214',specs:'41mm case · 72h reserve · Sapphire crystal · 50m water resistance',img:'photo-1522312346375-d1a52e2b99b3',stock:12},
  {id:'noir-chrono',name:'Noir Chrono',desc:'Chronograph · DLC steel',price:8950,ref:'Ref. N-300',specs:'42mm case · Chronograph · Ceramic bezel · 100m water resistance',img:'photo-1547996160-81dfa63595aa',stock:9},
  {id:'heritage-36',name:'Heritage 36',desc:'Manual wind · Leather',price:6300,ref:'Ref. H-036',specs:'36mm case · Hand-wound · Leather strap · Exhibition case back',img:'photo-1526045431048-f857369baa09',stock:15},
  {id:'abyss-diver',name:'Abyss Diver',desc:'300m · Ceramic bezel',price:9700,ref:'Ref. D-300',specs:'43mm case · 300m depth · Ceramic bezel · Helium escape valve',img:'photo-1622434641406-a158123450f9',stock:7},
];
const FALLBACK_SERVICES = [
  {id:'private-viewing',name:'Private viewing',desc:'In-boutique appointment with our watchmaker',price:0},
  {id:'movement-service',name:'Movement service',desc:'Full overhaul, regulation & pressure test',price:450},
  {id:'strap-fitting',name:'Strap fitting',desc:'Bracelet sizing and leather strap change',price:80},
  {id:'authentication',name:'Authentication',desc:'Certificate & provenance report',price:150},
];
const GALLERY = [
  ['photo-1524805444758-089113d48a6d','In shadow','Luxury watch on black with reflection'],
  ['photo-1614164185128-e4ec99c436d7','On the wrist','Watch worn on the wrist'],
  ['photo-1434056886845-dac89ffe9b56','The dial','Dark minimalist watch dial close-up'],
  ['photo-1622434641406-a158123450f9','Gold case','Gold watch close-up'],
  ['photo-1526045431048-f857369baa09','Movement','Watch movement detail'],
];
const scrollToId = id => document.getElementById(id)?.scrollIntoView({behavior:'smooth'});

/* ---------- gold dust particles ---------- */
function GoldDust({local}) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sprite = document.createElement('canvas'); sprite.width = sprite.height = 64;
    const sctx = sprite.getContext('2d'), g = sctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(255,232,180,1)'); g.addColorStop(.25,'rgba(255,205,120,.75)');
    g.addColorStop(.6,'rgba(201,164,92,.22)'); g.addColorStop(1,'rgba(201,164,92,0)');
    sctx.fillStyle = g; sctx.fillRect(0,0,64,64);
    const ctx = cv.getContext('2d');
    let W=0,H=0,parts=[],visible=true,raf=0,last=0;
    const resize = () => {
      const dpr = Math.min(devicePixelRatio||1,1.5);
      W = cv.clientWidth||innerWidth; H = cv.clientHeight||innerHeight;
      cv.width = W*dpr; cv.height = H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
      const n = Math.round(Math.min(46,Math.max(18,W*H/42000)));
      parts = Array.from({length:n},()=>({x:Math.random()*W,y:Math.random()*H,r:.6+Math.random()*1.5,
        vy:-(6+Math.random()*18),vx:(Math.random()-.5)*7,ph:Math.random()*Math.PI*2,tw:.6+Math.random()*1.6,a:.14+Math.random()*.3}));
    };
    const draw = t => {
      const dt = Math.min(.05,last?(t-last)/1000:.016); last = t;
      if (visible) {
        ctx.clearRect(0,0,W,H);
        for (const p of parts) {
          if (!reduced) { p.y+=p.vy*dt; p.x+=p.vx*dt+Math.sin(t/1600+p.ph)*.12;
            if (p.y<-14){p.y=H+14;p.x=Math.random()*W} if (p.x<-14)p.x=W+14; if (p.x>W+14)p.x=-14; }
          const tw = reduced?.6:.35+.65*(.5+.5*Math.sin(t/1000*p.tw+p.ph)), s = p.r*7;
          ctx.globalAlpha = p.a*tw; ctx.drawImage(sprite,p.x-s/2,p.y-s/2,s,s);
        }
        ctx.globalAlpha = 1;
      }
      if (!reduced && !document.hidden) raf = requestAnimationFrame(draw);
    };
    resize(); addEventListener('resize',resize,{passive:true});
    const io = new IntersectionObserver(es=>es.forEach(e=>visible=e.isIntersecting),{rootMargin:'80px'});
    io.observe(cv);
    if (reduced) draw(0); else raf = requestAnimationFrame(draw);
    const onVis = () => { cancelAnimationFrame(raf); last=0; if (!document.hidden && !reduced) raf=requestAnimationFrame(draw); };
    document.addEventListener('visibilitychange',onVis);
    return () => { cancelAnimationFrame(raf); io.disconnect(); removeEventListener('resize',resize); document.removeEventListener('visibilitychange',onVis); };
  },[]);
  return <canvas ref={ref} className={local?'goldDustLocal':''} id={local?undefined:'goldDust'} aria-hidden="true"/>;
}

/* ---------- scroll frame sequence ---------- */
function useSequence(canvasRef, cfg, onProgress) {
  const state = useRef({frames:[],loaded:0,mode:'poster',curP:0,last:-1,poster:null});
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas || !cfg.count) return;
    const ctx = canvas.getContext('2d'); const S = state.current;
    const mobile = innerWidth < 820;
    S.poster = new Image(); S.poster.crossOrigin='anonymous'; S.poster.src = cfg.poster;
    S.poster.onload = () => draw(S.curP,true);
    function cover(img,scale){
      const cw=canvas.width,ch=canvas.height,iw=img.naturalWidth,ih=img.naturalHeight;
      if(!iw||!ih)return;
      const ar=cw/ch;
      // Landscape: fill screen. Portrait (mobile): fit by width so the whole
      // watch is visible at a sane size instead of a giant cropped dial.
      let sc;
      if(ar>=1.15) sc=Math.max(cw/iw,ch/ih)*scale;
      else if(ar>=0.8) sc=(cw/iw)*1.55*scale;
      else sc=(cw/iw)*1.72*scale;
      const w=iw*sc,h=ih*sc;
      ctx.fillStyle='#030202';ctx.fillRect(0,0,cw,ch);
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      try{ctx.filter='contrast(1.14) saturate(1.16) brightness(1.03)';}catch{}
      const cy=ar>=1.15?0.5:0.40; // lift watch above headline/buttons on mobile
      ctx.drawImage(img,(cw-w)/2,ch*cy-h/2,w,h);
      try{ctx.filter='none';}catch{}
    }
    function nearest(idx){
      const f=S.frames;
      if(f[idx]?.complete&&f[idx].naturalWidth)return f[idx];
      for(let d=1;d<cfg.count;d++){
        if(f[idx-d]?.complete&&f[idx-d].naturalWidth)return f[idx-d];
        if(f[idx+d]?.complete&&f[idx+d].naturalWidth)return f[idx+d];
      } return null;
    }
    function draw(p,force){
      S.curP=p;
      if(S.mode==='frames'){
        const idx=Math.round(p*(cfg.count-1));
        if(idx===S.last&&!force)return;
        const img=nearest(idx); if(img){cover(img,1.02);S.last=idx;}
      } else if(S.poster?.complete&&S.poster.naturalWidth) cover(S.poster,1.08+p*0.22);
    }
    S.draw = draw;
    const size=()=>{const dpr=Math.min(devicePixelRatio||1,2);
      canvas.width=canvas.clientWidth*dpr;canvas.height=canvas.clientHeight*dpr;S.last=-1;draw(S.curP,true);};
    size(); addEventListener('resize',size);
    let cancelled=false;
    const loadOne=i=>new Promise(res=>{const img=new Image();S.frames[i]=img;
      img.onload=()=>{S.loaded++;onProgress?.(S.loaded,cfg.count);if(i===0)draw(S.curP,true);res(true);};
      img.onerror=()=>res(false);
      img.src=cfg.pattern.replace('{n}',String(i+1).padStart(4,'0'));});
    (async()=>{
      const ok=await loadOne(0); if(cancelled)return;
      if(!ok){S.mode='poster';onProgress?.(cfg.count,cfg.count);return;}
      S.mode='frames';draw(0,true);
      const order=[],seen=new Set([0]);
      for(const stride of [8,4,2,1])for(let i=0;i<cfg.count;i+=stride)
        if(!seen.has(i)){seen.add(i);order.push(i);}
      let k=0;
      const worker=async()=>{while(k<order.length&&!cancelled)await loadOne(order[k++]);};
      await Promise.all(Array.from({length:6},worker));
      if(!cancelled)draw(S.curP,true);
    })();
    return ()=>{cancelled=true;removeEventListener('resize',size);};
  },[cfg.count>0]); // eslint-disable-line
  return state;
}

function Step({n,title,text,attr}) {
  const props = attr==='x' ? {'data-xstep':true} : {'data-step':true};
  return <div className="step" {...props}><div className="bignum">{n}</div><h3>{n} / {title}</h3><p>{text}</p></div>;
}
function StepRail(){return <div className="steprail"><span>01</span><div className="track"><i className="fill"/></div><i className="dot on"/><i className="dot"/><i className="dot"/><span>03</span></div>;}

export default function App(){
  const [products,setProducts]=useState(FALLBACK_PRODUCTS);
  const [services,setServices]=useState(FALLBACK_SERVICES);
  const [pre,setPre]=useState(0); const [preDone,setPreDone]=useState(false); const [preGone,setPreGone]=useState(false);
  const [cart,setCart]=useState(()=>{try{return JSON.parse(localStorage.getItem('aurelo_cart_v1'))||[]}catch{return[]}});
  const [cartOpen,setCartOpen]=useState(false);
  const [selected,setSelected]=useState(null); const [qty,setQty]=useState(1);
  const [adminOpen,setAdminOpen]=useState(false);
  const [toastMsg,setToastMsg]=useState('');
  const [query,setQuery]=useState(''); const [sort,setSort]=useState('');
  const [scrolled,setScrolled]=useState(false); const [showTop,setShowTop]=useState(false);
  const heroCanvas=useRef(null), explodeCanvas=useRef(null);
  const degRef=useRef(null), xdegRef=useRef(null), progRef=useRef(null), hprogRef=useRef(null);

  const toast=useCallback(msg=>{setToastMsg(msg);clearTimeout(toast._h);toast._h=setTimeout(()=>setToastMsg(''),2600);},[]);

  useEffect(()=>{ // data from backend, graceful fallback
    api('/products').then(d=>{if(d.products?.length)setProducts(d.products);}).catch(()=>{});
    api('/services').then(d=>{if(d.services?.length)setServices(d.services);}).catch(()=>{});
  },[]);
  useEffect(()=>{localStorage.setItem('aurelo_cart_v1',JSON.stringify(cart));},[cart]);
  useEffect(()=>{
    const onScroll=()=>{setScrolled(scrollY>60);setShowTop(scrollY>900);
      const max=document.documentElement.scrollHeight-innerHeight;
      if(progRef.current)progRef.current.style.width=(max>0?scrollY/max*100:0)+'%';};
    addEventListener('scroll',onScroll,{passive:true});onScroll();
    return ()=>removeEventListener('scroll',onScroll);
  },[]);
  useEffect(()=>{document.body.style.overflow=(cartOpen||selected||adminOpen)?'hidden':'';},[cartOpen,selected,adminOpen]);
  useEffect(()=>{const t=setTimeout(()=>setPreDone(true),4000);return ()=>clearTimeout(t);},[]);
  useEffect(()=>{if(!preDone)return;const t=setTimeout(()=>setPreGone(true),1100);return ()=>clearTimeout(t);},[preDone]);

  const seq1=useSequence(heroCanvas,{count:96,pattern:'frames/frame_{n}.webp',
    poster:'https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=2000&q=90&auto=format&fit=crop&crop=entropy'},
    useCallback((loaded,count)=>{setPre(Math.round(loaded/count*100));if(loaded>=18)setPreDone(true);},[]));
  const [explodeNear,setExplodeNear]=useState(false);
  useEffect(()=>{const el=document.getElementById('explode');if(!el)return;
    const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){setExplodeNear(true);io.disconnect();}},{rootMargin:'150% 0px'});
    io.observe(el);return ()=>io.disconnect();},[]);
  const seq2=useSequence(explodeCanvas,{count:explodeNear?192:0,pattern:'frames2/frame_{n}.webp',
    poster:'https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=2000&q=90&auto=format&fit=crop&crop=entropy'},null);

  useEffect(()=>{ // GSAP scroll choreography (native wheel — laptop frames move)
    ScrollTrigger.config({ignoreMobileResize:true});
    const ctx=gsap.context(()=>{
      const state={p:0};
      const tl=gsap.timeline({scrollTrigger:{trigger:'#hero',start:'top top',end:'+=350%',scrub:1,pin:true,anticipatePin:1,
        onUpdate:st=>railUpdate('#hero',st.progress)}});
      tl.to(state,{p:1,ease:'none',duration:10,onUpdate:()=>{
          if(degRef.current)degRef.current.textContent=Math.round(state.p*360)+'°';
          seq1.current.draw?.(state.p);}},0)
        .to('#tL1',{xPercent:-16,opacity:.25,ease:'none',duration:3},0)
        .to('#tL3',{xPercent:16,opacity:.25,ease:'none',duration:3},0)
        .to('#hFront',{y:80,opacity:0,ease:'none',duration:1.6},0.4);
      gsap.utils.toArray('[data-step]').forEach((el,i)=>{
        const at=1.6+i*2.7;
        tl.fromTo(el,{opacity:0,y:40},{opacity:1,y:0,ease:'none',duration:.9},at)
          .to(el,{opacity:0,y:-40,ease:'none',duration:.9},at+1.9);
      });
      const xstate={p:0};
      const xtl=gsap.timeline({scrollTrigger:{trigger:'#explode',start:'top top',end:'+=420%',scrub:1,pin:true,anticipatePin:1,
        onUpdate:st=>railUpdate('#explode',st.progress)}});
      xtl.to(xstate,{p:1,ease:'none',duration:10,onUpdate:()=>{
          if(xdegRef.current)xdegRef.current.textContent=Math.round(xstate.p*100)+'%';
          seq2.current.draw?.(xstate.p);}},0)
        .to('#xL1',{xPercent:-16,opacity:.25,ease:'none',duration:3},0)
        .to('#xL3',{xPercent:16,opacity:.25,ease:'none',duration:3},0);
      gsap.utils.toArray('[data-xstep]').forEach((el,i)=>{
        const at=0.8+i*3.1;
        xtl.fromTo(el,{opacity:0,y:40},{opacity:1,y:0,ease:'none',duration:.9},at)
           .to(el,{opacity:0,y:-40,ease:'none',duration:.9},at+2.1);
      });
      const track=document.getElementById('htrack');
      if(track)gsap.to(track,{x:()=>-(track.scrollWidth-innerWidth),ease:'none',
        scrollTrigger:{trigger:'#hwrap',start:'top top',end:()=>'+='+(track.scrollWidth-innerWidth),scrub:1,pin:true,anticipatePin:1,invalidateOnRefresh:true,
          onUpdate:st=>{if(hprogRef.current)hprogRef.current.style.width=(st.progress*100)+'%';}}});
      gsap.utils.toArray('section .kick, section h2.big, .spec, .faq details, footer .giant').forEach(el=>{
        gsap.from(el,{y:56,opacity:0,duration:1,ease:'expo.out',scrollTrigger:{trigger:el,start:'top 88%'}});});
      gsap.utils.toArray('[data-px]').forEach(el=>gsap.to(el,{yPercent:-(+el.dataset.px*100),ease:'none',
        scrollTrigger:{trigger:el,start:'top bottom',end:'bottom top',scrub:1}}));
      gsap.utils.toArray('[data-count]').forEach(el=>{
        const end=+el.dataset.count,o={v:0};
        gsap.to(o,{v:end,duration:1.6,ease:'expo.out',scrollTrigger:{trigger:el,start:'top 88%'},
          onUpdate:()=>el.textContent=Math.round(o.v)});});
    });
    const onLoad=()=>ScrollTrigger.refresh();
    addEventListener('load',onLoad);
    return ()=>{ctx.revert();removeEventListener('load',onLoad);};
  },[]); // eslint-disable-line

  function railUpdate(sel,progress){
    const sec=document.querySelector(sel);if(!sec)return;
    const fill=sec.querySelector('.steprail .fill');
    if(fill)fill.style.width=(progress*100)+'%';
    const active=Math.min(2,Math.floor(progress*3));
    sec.querySelectorAll('.steprail .dot').forEach((d,i)=>d.classList.toggle('on',i<=active));
  }

  const cartCount=cart.reduce((a,i)=>a+i.qty,0);
  const addToCart=useCallback((p,q=1,btn)=>{
    setCart(prev=>{const ex=prev.find(i=>i.id===p.id);
      if(ex)return prev.map(i=>i.id===p.id?{...i,qty:Math.min(10,i.qty+q)}:i);
      return [...prev,{id:p.id,name:p.name,ref:p.ref||'',price:+p.price||0,img:p.img||'',qty:Math.min(10,q)}];});
    toast(p.name+' added to your order');
    if(btn){const old=btn.textContent;btn.textContent='Added ✓';btn.classList.add('added');
      setTimeout(()=>{btn.textContent=old;btn.classList.remove('added');},1500);}
  },[toast]);

  const visibleProducts=useMemo(()=>{
    let list=products.filter(p=>!query||(p.name+' '+p.desc+' '+p.ref).toLowerCase().includes(query.toLowerCase()));
    if(sort==='low')list=[...list].sort((a,b)=>a.price-b.price);
    if(sort==='high')list=[...list].sort((a,b)=>b.price-a.price);
    if(sort==='name')list=[...list].sort((a,b)=>a.name.localeCompare(b.name));
    return list;
  },[products,query,sort]);

  return <>
    <a className="skip" href="#collection">Skip to collection</a>
    {!preGone&&<div id="pre" className={preDone?'done':''}><div className="n">{preDone?100:pre}</div>
      <div className="bar"><i style={{width:(preDone?100:pre)+'%'}}/></div><div className="b">Aurelo</div></div>}
    <div id="prog" ref={progRef}/>
    <nav className={scrolled?'scrolled':''}>
      <a className="logo" href="#">AURELO</a>
      <div className="navlinks">
        <a href="#collection">Collection</a><a href="#craft">Craft</a>
        <a href="#services">Services</a><a href="#faq">FAQ</a>
        <button className="adminLink" type="button" onClick={()=>setAdminOpen(true)}>Admin</button>
      </div>
      <div className="navRight">
        <button className="cta" onClick={()=>scrollToId('book')}>Private viewing</button>
        <button className="cartBtn" type="button" onClick={()=>setCartOpen(true)}>
          Order <span className={'count'+(cartCount?' show':'')}>{cartCount}</span></button>
      </div>
    </nav>

    <header id="hero">
      <GoldDust local/>
      <div className="h-type h-back"><div className="l1" id="tL1">TIME</div><div className="l3" id="tL3">IN GOLD</div></div>
      <canvas id="seq" ref={heroCanvas} aria-label="Luxury watch rotating as you scroll"/>
      <div className="vig"/><div className="scrollcue">Scroll to rotate</div>
      <Step n="01" title="The case" text="Brushed gold, polished bevels. Every edge finished by hand before the movement goes in."/>
      <Step n="02" title="The dial" text="Sunray finish, applied indices, a date that changes at midnight — not a minute before."/>
      <Step n="03" title="The movement" text="214 components, 72 hours of reserve, regulated in five positions."/>
      <StepRail/>
      <div className="hud">Rotation<br/><b ref={degRef}>0°</b><br/>Calibre A-214</div>
      <div className="h-type h-front" id="hFront">
        <div className="serif it">sculpted</div>
        <p className="h-tag">Swiss-grade automatic movement, hand-finished case, and a dial that catches light from across the room. Scroll — the watch turns for you.</p>
        <div className="h-btns">
          <button className="btn" onClick={()=>scrollToId('book')}>Book a private viewing</button>
          <button className="btn ghost" onClick={()=>scrollToId('collection')}>View collection</button>
        </div>
      </div>
    </header>

    <div className="marq"><div>Aurelo <span className="serif">haute horlogerie</span> — Est. 1962 — Aurelo <span className="serif">haute horlogerie</span> — Est. 1962 —&nbsp;</div></div>

    <section id="explode" style={{padding:0}}>
      <GoldDust local/>
      <div className="h-type h-back"><div className="l1" id="xL1">EXPLODED</div><div className="l3" id="xL3">IN LIGHT</div></div>
      <canvas id="seq2" ref={explodeCanvas} aria-label="Watch exploding into parts as you scroll"/>
      <div className="vig"/><div className="scrollcue">Scroll to explode</div>
      <Step attr="x" n="01" title="It opens" text="Bezel, sapphire, dial and hands lift away — 214 components, floating in light."/>
      <Step attr="x" n="02" title="The calibre" text="Gears, balance and bridges turn in space. This is the part no photograph can show you."/>
      <Step attr="x" n="03" title="It returns" text="Every piece finds its place again. Assembled by one pair of hands, signed inside the case."/>
      <StepRail/>
      <div className="hud">Exploded view<br/><b ref={xdegRef}>0%</b><br/>214 components</div>
    </section>

    <section id="craft">
      <div className="kick">The calibre</div>
      <h2 className="big">Numbers that <span className="serif">earn</span> their place</h2>
      <div className="specs">
        {[[214,'Components'],[72,'Hours reserve'],[5,'Positions regulated'],[41,'Millimetre case']].map(([n,l])=>
          <div className="spec" key={l}><b data-count={n}>0</b><p>{l}</p></div>)}
      </div>
    </section>

    <section id="hwrap">
      <div className="hhead"><div className="kick">Gallery</div><h2 className="big">Light, <span className="serif">caught</span></h2></div>
      <div id="htrack">
        {GALLERY.map(([img,cap,alt],i)=>
          <figure className="hcard" key={cap}><div className="imgw">
            <FadeImg src={imgUrl(img)} alt={alt}
              srcSet={`${imgUrl(img,800)} 800w, ${imgUrl(img,1200)} 1200w, ${imgUrl(img,2000)} 2000w`}
              sizes="(max-width:820px) 82vw, 560px"/></div>
            <figcaption><span>{cap}</span><span>0{i+1}</span></figcaption></figure>)}
      </div>
      <div id="hprog"><i ref={hprogRef}/></div>
    </section>

    <section id="collection">
      <div className="kick">Collection</div>
      <h2 className="big">Four watches. <span className="serif">No filler.</span></h2>
      <div className="searchbar">
        <input type="search" placeholder="Search the collection…" aria-label="Search the collection"
          value={query} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label="Sort watches" value={sort} onChange={e=>setSort(e.target.value)}>
          <option value="">Featured</option><option value="low">Price: low to high</option>
          <option value="high">Price: high to low</option><option value="name">Name A–Z</option>
        </select>
      </div>
      <div className="grid" id="grid">
        {visibleProducts.map((p,i)=><ProductCard key={p.id} p={p} i={i}
          onOpen={()=>{setSelected(p);setQty(1);}} onAdd={btn=>addToCart(p,1,btn)}/>)}
      </div>
      {!visibleProducts.length&&<p className="noresult" style={{display:'block'}}>No watches match your search.</p>}
    </section>

    <section className="split">
      <div className="imgw"><FadeImg data-px="0.12" src={imgUrl('photo-1612817159949-195b6eb9e31a',1800)}
        alt="Watchmaker assembling a movement at the bench"/></div>
      <div><div className="kick">The atelier</div>
        <h2 className="big">Finished by <span className="serif">one pair</span> of hands</h2>
        <p className="lead">One watchmaker assembles, regulates and signs every Aurelo. The signature is inside the case back — where only the owner and the next watchmaker will see it.</p>
        <p>Cases are machined, then hand-polished for six hours. Dials are lacquered in dust-free rooms. Nothing leaves until it has run, untouched, for nine days inside tolerance. Illustrative photography; replace with your own atelier images.</p>
      </div>
    </section>

    <Services services={services}/>
    <Booking products={products} services={services} toast={toast}/>

    <section id="faq">
      <div className="kick">Questions</div>
      <h2 className="big">Before you <span className="serif">ask</span></h2>
      <div className="faq">
        <details><summary>How long is the warranty?</summary><p>Five years international, covering movement and manufacturing defects. Servicing at year five extends it by two more years.</p></details>
        <details><summary>Can I see the watch before buying?</summary><p>Yes — book a private viewing above. We bring the full collection to the boutique lounge, with the watchmaker on hand for questions.</p></details>
        <details><summary>Do you ship internationally?</summary><p>Insured courier worldwide, duties calculated at checkout. Every piece travels in its presentation case with papers and certificate.</p></details>
        <details><summary>Is this a real store?</summary><p>This is a website template with illustrative content and stock photography. Replace brand, prices and images with your own before launch.</p></details>
      </div>
    </section>

    <footer>
      <div className="giant">AURELO</div>
      <div className="flinks"><a href="#collection">Collection</a><a href="#craft">Craft</a>
        <a href="#services">Services</a><a href="#book">Private viewing</a>
        <button className="adminLink" type="button" onClick={()=>setAdminOpen(true)}>Admin panel</button></div>
      <p>React + backend edition · Orders &amp; bookings save to the database via the API.<br/>
      Template by CodeWithHaris · Photography is illustrative stock.</p>
    </footer>

    {selected&&<ProductModal p={selected} qty={qty} setQty={setQty}
      onClose={()=>setSelected(null)}
      onAdd={btn=>{addToCart(selected,qty,btn);setTimeout(()=>{setSelected(null);setCartOpen(true);},650);}}
      onBook={()=>{setSelected(null);sessionStorage.setItem('aurelo_book_product',selected.id);
        sessionStorage.setItem('aurelo_book_qty',String(qty));
        dispatchEvent(new Event('aurelo:book'));scrollToId('book');toast(selected.name+' selected in the booking form');}}/>}

    <CartDrawer open={cartOpen} cart={cart} setCart={setCart} onClose={()=>setCartOpen(false)} toast={toast}/>
    {adminOpen&&<AdminPanel onClose={()=>setAdminOpen(false)} toast={toast}
      onProductsChanged={()=>api('/products').then(d=>d.products?.length&&setProducts(d.products)).catch(()=>{})}/>}

    <div className={'toast'+(toastMsg?' show':'')} role="status" aria-live="polite">{toastMsg}</div>
    <button id="topBtn" type="button" aria-label="Back to top" className={showTop?'show':''}
      onClick={()=>scrollTo({top:0,behavior:'smooth'})}>↑</button>
    <a className="wa" aria-label="Chat on WhatsApp (placeholder number — replace before launch)"
      title="Placeholder number — replace before launch"
      href="https://wa.me/923188353770?text=Hello%20AURELO%2C%20I%20would%20like%20to%20book%20a%20private%20viewing."
      target="_blank" rel="noopener">WhatsApp</a>
  </>;
}

function FadeImg(props){
  const [ld,setLd]=useState(false);
  return <img loading="lazy" decoding="async" {...props} className={ld?'ld':''}
    onLoad={()=>setLd(true)} onError={()=>setLd(true)}/>;
}

function ProductCard({p,i,onOpen,onAdd}){
  const ref=useRef(null);
  const move=e=>{const c=ref.current,r=c.getBoundingClientRect();
    const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    c.style.setProperty('--mx',(x*100)+'%');c.style.setProperty('--my',(y*100)+'%');
    c.style.setProperty('--px',((x-.5)*-18)+'px');c.style.setProperty('--py',((y-.5)*-14)+'px');
    c.style.transform=`perspective(950px) rotateY(${(x-.5)*13}deg) rotateX(${(.5-y)*11}deg) translateY(-7px) scale(1.015)`;};
  const leave=()=>{const c=ref.current;c.style.transform='';
    c.style.setProperty('--px','0px');c.style.setProperty('--py','0px');};
  const hover=matchMedia('(hover:hover)').matches;
  return <article className="card" ref={ref} tabIndex="0" role="button" aria-label={'View '+p.name}
    onClick={onOpen} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onOpen();}}}
    onMouseMove={hover?move:undefined} onMouseLeave={hover?leave:undefined}>
    <div className="imgw"><FadeImg src={imgUrl(p.img)} alt={p.name}/></div>
    <div className="in"><h3>{p.name}</h3><p>{p.desc}</p>
      <div className="specs2">{p.ref}<br/>{p.specs}{p.stock!=null&&<><br/>{p.stock>0?p.stock+' in stock':'Out of stock'}</>}</div>
      <div className="meta"><span className="ref">0{i+1} / Collection</span><span className="pr">{money(p.price)}</span></div>
      <span className="view">View watch →</span>
      <button type="button" className="quickAdd" disabled={p.stock===0}
        onClick={e=>{e.stopPropagation();onAdd(e.currentTarget);}}>{p.stock===0?'Out of stock':'Add to order'}</button>
    </div></article>;
}

function ProductModal({p,qty,setQty,onClose,onAdd,onBook}){
  useEffect(()=>{const h=e=>e.key==='Escape'&&onClose();addEventListener('keydown',h);
    return ()=>removeEventListener('keydown',h);},[onClose]);
  return <div className="overlay open" onClick={e=>e.target===e.currentTarget&&onClose()}>
    <div className="modal" role="dialog" aria-modal="true">
      <div className="pimg"><img src={imgUrl(p.img)} alt={p.name}/>
        <button className="xbtn" onClick={onClose} aria-label="Close product details">×</button></div>
      <div className="pbody"><div className="kick">{p.ref||'Collection'}</div>
        <h2>{p.name}</h2><p className="desc">{p.desc}</p>
        <div className="specbox">{String(p.specs||'').split('·').map((s,i)=><div key={i}>· {s.trim()}</div>)}</div>
        <div className="pr" style={{color:'var(--ac)',fontSize:30,fontWeight:800}}>{money(p.price)}</div>
        <label style={{display:'block',marginTop:24,fontSize:11,letterSpacing:'.3em',textTransform:'uppercase',color:'var(--mut)'}}>Quantity</label>
        <div className="qty">
          <button type="button" aria-label="Decrease quantity" onClick={()=>setQty(Math.max(1,qty-1))}>−</button>
          <b>{qty}</b>
          <button type="button" aria-label="Increase quantity" onClick={()=>setQty(Math.min(10,qty+1))}>+</button>
          <span style={{color:'var(--mut)'}}>Total {money(p.price*qty)}</span>
        </div>
        <div className="mBookRow">
          <button className="btn" onClick={onBook}>Book now</button>
          <button className="btn ghost" onClick={e=>onAdd(e.currentTarget)}>Add to order</button>
        </div>
        <p style={{color:'var(--mut)',fontSize:13,lineHeight:1.7,marginTop:16}}>
          Private viewing, insured delivery and five-year international warranty included.</p>
      </div></div></div>;
}

function Services({services}){
  const [sel,setSel]=useState(0);
  return <section id="services">
    <div className="kick">Services</div>
    <h2 className="big">Care, <span className="serif">for life</span></h2>
    <div className="rows">{services.map((s,i)=>
      <div className="row" key={s.id} onClick={()=>{setSel(i);
        sessionStorage.setItem('aurelo_book_service',s.id);
        dispatchEvent(new Event('aurelo:book'));scrollToId('book');}}>
        <div><h3>{s.name}</h3><p>{s.desc}</p></div>
        <div className="rp"><span className="arr">→</span> {s.price?'$'+s.price:'Complimentary'}</div>
      </div>)}</div>
  </section>;
}

function Booking({products,services,toast}){
  const [form,setForm]=useState({name:'',phone:'',serviceId:'private-viewing',productId:'',quantity:1,date:'',time:''});
  const [err,setErr]=useState('');const [done,setDone]=useState(null);const [busy,setBusy]=useState(false);
  const today=new Date().toISOString().slice(0,10);
  useEffect(()=>{
    const sync=()=>setForm(f=>({...f,
      productId:sessionStorage.getItem('aurelo_book_product')||f.productId,
      quantity:+sessionStorage.getItem('aurelo_book_qty')||f.quantity,
      serviceId:sessionStorage.getItem('aurelo_book_service')||f.serviceId}));
    addEventListener('aurelo:book',sync);return ()=>removeEventListener('aurelo:book',sync);
  },[]);
  const prod=products.find(p=>p.id===form.productId);
  const serv=services.find(s=>s.id===form.serviceId);
  const set=(k,v)=>setForm(f=>({...f,[k]:v}));
  const submit=async e=>{e.preventDefault();if(busy)return;
    setBusy(true);setErr('');
    try{const d=await api('/bookings',{method:'POST',body:JSON.stringify(form)});
      setDone(d.booking);toast('Booking saved — '+d.booking.ref);
    }catch(ex){setErr(ex.message);}finally{setBusy(false);}};
  return <section id="book">
    <div className="kick">Private viewing</div>
    <h2 className="big">See it <span className="serif">in person</span></h2>
    <form className="book" onSubmit={submit} noValidate>
      <div><label htmlFor="bName">Your name</label>
        <input id="bName" autoComplete="name" required placeholder="Full name" value={form.name} onChange={e=>set('name',e.target.value)}/></div>
      <div><label htmlFor="bPhone">Phone / WhatsApp</label>
        <input id="bPhone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="+92 300 0000000" value={form.phone} onChange={e=>set('phone',e.target.value)}/></div>
      <div><label htmlFor="bServ">Service</label>
        <select id="bServ" value={form.serviceId} onChange={e=>set('serviceId',e.target.value)}>
          {services.map(s=><option key={s.id} value={s.id}>{s.name}{s.price?' — $'+s.price:''}</option>)}
        </select></div>
      <div><label htmlFor="bProduct">Watch (optional)</label>
        <select id="bProduct" value={form.productId} onChange={e=>set('productId',e.target.value)}>
          <option value="">General private viewing</option>
          {products.map(p=><option key={p.id} value={p.id}>{p.name} — {money(p.price)}</option>)}
        </select></div>
      <div><label htmlFor="bDate">Preferred date</label>
        <input id="bDate" type="date" required min={today} value={form.date} onChange={e=>set('date',e.target.value)}/></div>
      <div><label htmlFor="bTime">Preferred time</label>
        <select id="bTime" value={form.time} onChange={e=>set('time',e.target.value)}>
          <option value="">Select time</option><option>11:00 AM</option><option>1:00 PM</option>
          <option>3:00 PM</option><option>5:00 PM</option><option>7:00 PM</option></select></div>
      <div><label htmlFor="bQty">Quantity</label>
        <select id="bQty" value={form.quantity} onChange={e=>set('quantity',+e.target.value)}>
          {[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></div>
      <div className="bookSummary">{prod
        ?<>Selected watch: <b>{prod.name}</b> × {form.quantity} — <b>{money(prod.price*form.quantity)}</b><br/>
          <span style={{color:'var(--mut)'}}>{serv?.name}{form.date?' · '+form.date:''}{form.time?' at '+form.time:''} · Payment at the boutique / on delivery.</span></>
        :<>General private viewing<span style={{color:'var(--mut)'}}> — {serv?.name}{form.date?' · '+form.date:''}{form.time?' at '+form.time:''}. Pick a watch above to see its price here, or use <b>Add to order</b> to buy online.</span></>}
      </div>
      <div className="full err">{err}</div>
      <div className="full"><button className="btn" type="submit" disabled={busy}>
        {busy?'Sending…':'Request appointment'}</button></div>
    </form>
    {done&&<div className="ok" style={{display:'block'}}>
      <strong>Booking confirmed, {done.name}.</strong><br/>
      Reference <b>{done.ref}</b> · {done.product} × {done.quantity} · {done.date} at {done.time}.<br/>
      <span style={{color:'var(--mut)'}}>Saved in the database and visible in the Admin Panel.</span></div>}
  </section>;
}

function CartDrawer({open,cart,setCart,onClose,toast}){
  const [form,setForm]=useState({name:'',phone:'',city:'',address:'',pay:'cod'});
  const [err,setErr]=useState('');const [busy,setBusy]=useState(false);const [order,setOrder]=useState(null);
  const total=cart.reduce((a,i)=>a+i.price*i.qty,0);
  useEffect(()=>{const h=e=>e.key==='Escape'&&onClose();addEventListener('keydown',h);
    return ()=>removeEventListener('keydown',h);},[onClose]);
  const setQty=(idx,q)=>setCart(prev=>q<1?prev.filter((_,i)=>i!==idx)
    :prev.map((it,i)=>i===idx?{...it,qty:Math.min(10,q)}:it));
  const place=async e=>{e.preventDefault();if(busy||!cart.length)return;
    setBusy(true);setErr('');
    try{const d=await api('/orders',{method:'POST',body:JSON.stringify({
        ...form,items:cart.map(i=>({id:i.id,qty:i.qty}))})});
      setOrder(d.order);setCart([]);toast('Order confirmed — '+d.order.ref);
    }catch(ex){setErr(ex.message);}finally{setBusy(false);}};
  const wa=order&&('https://wa.me/923188353770?text='+encodeURIComponent(
    `Hello AURELO, I placed order ${order.ref}: ${order.items.map(i=>i.name+' x'+i.qty).join(', ')}. Total ${money(order.total)}. Name: ${order.name}, City: ${order.city}.`));
  return <>
    <div className={'scrim'+(open?' open':'')} onClick={onClose}/>
    <aside className={'drawer'+(open?' open':'')} aria-hidden={!open} aria-label="Your order">
      <div className="drawerHead"><div><div className="kick" style={{margin:0}}>Aurelo order</div>
        <h2>Your <span className="serif" style={{color:'var(--ac)'}}>selection</span></h2></div>
        <button className="xbtn" style={{position:'static'}} onClick={onClose} aria-label="Close order panel">×</button></div>
      <div className="drawerBody">
        {order?<div className="orderDone"><b>Order confirmed ✓</b><br/>Reference <b>{order.ref}</b><br/>
          {order.items.map(i=><div key={i.id}>{i.name} × {i.qty} — {money(i.price*i.qty)}</div>)}
          Total <b>{money(order.total)}</b> · {order.pay==='cod'?'Cash on delivery':'Bank transfer'}<br/>
          <span style={{color:'var(--mut)'}}>Saved in the database. Send it on WhatsApp so the boutique receives it (placeholder number — replace before launch).</span>
          <a className="waOrder" href={wa} target="_blank" rel="noopener">Send order on WhatsApp</a></div>
        :!cart.length?<div className="emptyCart"><span className="big">◷</span>Your order is empty.<br/>
          Choose a watch from the collection and tap <b>Add to order</b>.</div>
        :cart.map((i,idx)=><div className="cartItem" key={i.id}>
          <img src={imgUrl(i.img,400)} alt={i.name}/>
          <div><h4>{i.name}</h4><p>{i.ref}<br/>{money(i.price)} each</p>
            <span className="cartQty">
              <button type="button" aria-label="Decrease" onClick={()=>setQty(idx,i.qty-1)}>−</button><b>{i.qty}</b>
              <button type="button" aria-label="Increase" onClick={()=>setQty(idx,i.qty+1)}>+</button></span>
            <br/><button className="removeItem" type="button"
              onClick={()=>{setQty(idx,0);toast('Removed from order');}}>Remove</button></div>
          <b style={{color:'var(--gold2)'}}>{money(i.price*i.qty)}</b></div>)}
      </div>
      {order?<div className="checkout"><button className="btn ghost" type="button"
          onClick={()=>{setOrder(null);onClose();scrollToId('collection');}}>Continue shopping</button></div>
      :!cart.length?<div className="checkout"><button className="btn" type="button"
          onClick={()=>{onClose();scrollToId('collection');}}>View collection</button></div>
      :<>
        <div className="totals">
          <div className="line"><span>Subtotal</span><span>{money(total)}</span></div>
          <div className="line"><span>Insured delivery</span><span style={{color:'#7ee2a3'}}>Complimentary</span></div>
          <div className="line grand"><span>Total</span><span>{money(total)}</span></div>
        </div>
        <form className="checkout" onSubmit={place} noValidate>
          <div><label htmlFor="oName">Full name</label>
            <input id="oName" autoComplete="name" placeholder="Your name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></div>
          <div><label htmlFor="oPhone">Phone / WhatsApp</label>
            <input id="oPhone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+92 300 0000000" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></div>
          <div><label htmlFor="oCity">City</label>
            <input id="oCity" autoComplete="address-level2" placeholder="City" value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></div>
          <div><label htmlFor="oAddr">Delivery address</label>
            <textarea id="oAddr" rows="2" autoComplete="street-address" placeholder="House, street, area" value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></div>
          <div><label>Payment</label><div className="payRow">
            <div className={'payOpt'+(form.pay==='cod'?' sel':'')} role="button" tabIndex="0"
              onClick={()=>setForm({...form,pay:'cod'})}><b>Cash on delivery</b><br/>Pay when your watch arrives</div>
            <div className={'payOpt'+(form.pay==='bank'?' sel':'')} role="button" tabIndex="0"
              onClick={()=>setForm({...form,pay:'bank'})}><b>Bank transfer</b><br/>Details shared on WhatsApp</div>
          </div></div>
          <div className="err">{err}</div>
          <button className="btn" type="submit" disabled={busy} style={{width:'100%'}}>
            {busy?'Placing order…':'Place order · '+money(total)}</button>
          <p style={{color:'var(--mut)',fontSize:12,lineHeight:1.7,textAlign:'center'}}>
            Prices are verified on the server. Connect a payment gateway for card payments.</p>
        </form></>}
    </aside></>;
}

function AdminPanel({onClose,toast,onProductsChanged}){
  const [token,setToken]=useState(localStorage.getItem('aurelo_admin_token')||'');
  const [cred,setCred]=useState({username:'',password:''});
  const [err,setErr]=useState('');const [stats,setStats]=useState(null);
  const [orders,setOrders]=useState([]);const [bookings,setBookings]=useState([]);const [products,setProducts]=useState([]);
  const [pf,setPf]=useState({id:'',name:'',price:'',ref:'',img:'',desc:'',specs:'',stock:10});
  const load=useCallback(async()=>{
    try{const [s,o,b,p]=await Promise.all([
      api('/admin/stats',{admin:true}),api('/orders',{admin:true}),
      api('/bookings',{admin:true}),api('/products')]);
      setStats(s);setOrders(o.orders);setBookings(b.bookings);setProducts(p.products);
    }catch(ex){if(/login/i.test(ex.message)){setToken('');localStorage.removeItem('aurelo_admin_token');}}
  },[]);
  useEffect(()=>{if(token)load();},[token,load]);
  useEffect(()=>{const h=e=>e.key==='Escape'&&onClose();addEventListener('keydown',h);
    return ()=>removeEventListener('keydown',h);},[onClose]);
  const login=async e=>{e.preventDefault();setErr('');
    try{const d=await api('/admin/login',{method:'POST',body:JSON.stringify(cred)});
      localStorage.setItem('aurelo_admin_token',d.token);setToken(d.token);toast('Admin dashboard opened');
    }catch(ex){setErr(ex.message);}};
  const act=async(fn,msg)=>{try{await fn();await load();onProductsChanged?.();toast(msg);}catch(ex){toast(ex.message);}};
  const exportCsv=()=>{
    const head=['Reference','Name','Phone','City','Items','Total','Payment','Status','Created'];
    const cell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
    const rows=orders.map(o=>[o.ref,o.name,o.phone,o.city,o.items.map(i=>i.name+' x'+i.qty).join('; '),o.total,o.pay,o.status,o.created_at].map(cell).join(','));
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([[head.join(','),...rows].join('\n')],{type:'text/csv'}));
    a.download='aurelo-orders.csv';a.click();URL.revokeObjectURL(a.href);};
  return <div className="overlay open" onClick={e=>e.target===e.currentTarget&&onClose()}>
    <div className="admin" role="dialog" aria-modal="true">
      <button className="xbtn" onClick={onClose} aria-label="Close admin panel">×</button>
      {!token?<>
        <div className="kick">Admin panel</div>
        <h2>Welcome <span className="serif" style={{color:'var(--ac)'}}>back</span></h2>
        <p className="sub">Backend-protected login. Set ADMIN_PASSWORD in the server environment before a real launch.</p>
        <form className="formGrid" style={{maxWidth:560}} onSubmit={login}>
          <div><label>Username</label><input autoComplete="username" placeholder="Username"
            value={cred.username} onChange={e=>setCred({...cred,username:e.target.value})}/></div>
          <div><label>Password</label><input type="password" autoComplete="current-password" placeholder="Password"
            value={cred.password} onChange={e=>setCred({...cred,password:e.target.value})}/></div>
          <div className="full err">{err}</div>
          <div className="full"><button className="btn" type="submit">Open dashboard</button></div>
        </form></>
      :<>
        <div className="kick">Admin dashboard</div>
        <h2>Store <span className="serif" style={{color:'var(--ac)'}}>control</span></h2>
        <p className="sub">Live from the backend API{stats?` · database: ${stats.database}`:''}. Changes appear on the site immediately.</p>
        <div className="adminBar">
          <button className="smallbtn" onClick={load}>Refresh</button>
          <button className="smallbtn" onClick={exportCsv}>Export orders CSV</button>
          <button className="smallbtn danger" onClick={()=>{localStorage.removeItem('aurelo_admin_token');setToken('');}}>Log out</button>
        </div>
        <div className="stats">
          <div className="stat"><b>{stats?.orders??0}</b><p>Total orders</p></div>
          <div className="stat"><b>{stats?.bookings??0}</b><p>Bookings</p></div>
          <div className="stat"><b>{stats?.products??0}</b><p>Products</p></div>
          <div className="stat"><b>{money(stats?.revenue||0)}</b><p>Order revenue</p></div>
        </div>
        <div className="adminGrid">
          <div className="panel"><h3>Orders</h3>
            {orders.length?orders.map(o=><div className="listItem" key={o.ref}><div>
              <b>{o.ref} · {o.name}</b>
              <p>{o.items.map(i=>i.name+' × '+i.qty).join(', ')} — {money(o.total)}<br/>
              {o.phone} · {o.city} · {o.pay==='cod'?'Cash on delivery':'Bank transfer'}<br/>{o.address}</p></div>
              <div style={{display:'flex',gap:8,flexWrap:'wrap',justifyContent:'flex-end'}}>
                <select className="statusSel" value={o.status}
                  onChange={e=>act(()=>api('/orders/'+o.ref,{method:'PATCH',admin:true,body:JSON.stringify({status:e.target.value})}),'Order status updated')}>
                  {['New','Confirmed','Shipped','Delivered','Cancelled'].map(s=><option key={s}>{s}</option>)}
                </select>
                <button className="smallbtn danger" onClick={()=>confirm('Delete this order?')&&act(()=>api('/orders/'+o.ref,{method:'DELETE',admin:true}),'Order deleted')}>Delete</button>
              </div></div>)
            :<p style={{color:'var(--mut)',lineHeight:1.7}}>No orders yet. New website orders will appear here.</p>}
            <h3 style={{marginTop:30}}>Bookings</h3>
            {bookings.length?bookings.map(b=><div className="listItem" key={b.ref}><div>
              <b>{b.ref} · {b.name}</b>
              <p>{b.product} × {b.quantity}<br/>{b.date} · {b.time}<br/>{b.phone} · {b.service}</p></div>
              <div style={{display:'flex',gap:8,flexWrap:'wrap',justifyContent:'flex-end'}}>
                <select className="statusSel" value={b.status||'New'}
                  onChange={e=>act(()=>api('/bookings/'+b.ref,{method:'PATCH',admin:true,body:JSON.stringify({status:e.target.value})}),'Booking status updated')}>
                  {['New','Confirmed','Completed','Cancelled'].map(s=><option key={s}>{s}</option>)}
                </select>
                <button className="smallbtn danger" onClick={()=>confirm('Delete this booking?')&&act(()=>api('/bookings/'+b.ref,{method:'DELETE',admin:true}),'Booking deleted')}>Delete</button>
              </div></div>)
            :<p style={{color:'var(--mut)',lineHeight:1.7}}>No bookings yet.</p>}
          </div>
          <div className="panel"><h3>{pf.id?'Edit product':'Add product'}</h3>
            <form className="formGrid" onSubmit={e=>{e.preventDefault();
              act(async()=>{if(pf.id)await api('/products/'+pf.id,{method:'PUT',admin:true,body:JSON.stringify(pf)});
                else await api('/products',{method:'POST',admin:true,body:JSON.stringify(pf)});
                setPf({id:'',name:'',price:'',ref:'',img:'',desc:'',specs:'',stock:10});},'Product saved — live on the site');}}>
              <div><label>Product name</label><input required placeholder="Meridian 41" value={pf.name} onChange={e=>setPf({...pf,name:e.target.value})}/></div>
              <div><label>Price (USD)</label><input type="number" min="1" required placeholder="12400" value={pf.price} onChange={e=>setPf({...pf,price:e.target.value})}/></div>
              <div><label>Reference</label><input placeholder="Ref. A-214" value={pf.ref} onChange={e=>setPf({...pf,ref:e.target.value})}/></div>
              <div><label>Stock</label><input type="number" min="0" value={pf.stock} onChange={e=>setPf({...pf,stock:e.target.value})}/></div>
              <div className="full"><label>Image URL / Unsplash ID</label><input placeholder="photo-... or full URL" value={pf.img} onChange={e=>setPf({...pf,img:e.target.value})}/></div>
              <div className="full"><label>Description</label><input placeholder="Automatic · Gold case" value={pf.desc} onChange={e=>setPf({...pf,desc:e.target.value})}/></div>
              <div className="full"><label>Specs</label><textarea rows="3" placeholder="41mm · 72h reserve · Sapphire crystal" value={pf.specs} onChange={e=>setPf({...pf,specs:e.target.value})}/></div>
              <div className="full" style={{display:'flex',gap:12,flexWrap:'wrap'}}>
                <button className="btn" type="submit">Save product</button>
                <button className="smallbtn" type="button" onClick={()=>setPf({id:'',name:'',price:'',ref:'',img:'',desc:'',specs:'',stock:10})}>Cancel edit</button>
              </div>
            </form>
            <h3 style={{marginTop:30}}>Products</h3>
            {products.map(p=><div className="listItem" key={p.id}><div>
              <b>{p.name}</b><p>{p.ref} · {money(p.price)} · stock {p.stock}<br/>{p.desc}</p></div>
              <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                <button className="smallbtn" onClick={()=>setPf({id:p.id,name:p.name,price:p.price,ref:p.ref||'',img:p.img||'',desc:p.desc||'',specs:p.specs||'',stock:p.stock??10})}>Edit</button>
                <button className="smallbtn danger" onClick={()=>confirm('Delete this product?')&&act(()=>api('/products/'+p.id,{method:'DELETE',admin:true}),'Product deleted')}>Delete</button>
              </div></div>)}
          </div>
        </div></>}
    </div></div>;
}
