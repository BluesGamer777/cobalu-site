/* Cobalu home hero: the "Dusk" lighthouse scene from Jordan's Dec 18, 2026 design (cobalu-hero.html).
   Three parts, in the design's order: glyph engine, lighthouse scene renderer, final "Dusk" configuration.
   Changes for the site: external file (strict CSP, no inline scripts); the nav mask covers the whole header
   (logo + menus). Starts only when #hero exists. Pauses off screen or in a hidden tab, ~30 fps on touch
   devices, ~45 fps otherwise, one still frame (t = 3.4) under prefers-reduced-motion. */
/* ---- glyph engine (shared shell, render loop, text masking) ---- */
/* Shared hero shell + glyph engine. Each scene supplies {copy, tags, layout(env), draw(env)}. */
(() => {
  const FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const fract = x => x - Math.floor(x);
  const hash = (a,b=0,c=0) => fract(Math.sin(a*127.1 + b*311.7 + c*74.7) * 43758.5453);
  const smooth = f => f*f*(3-2*f);
  const n1 = x => { const i=Math.floor(x), u=smooth(x-i); return hash(i,7)*(1-u)+hash(i+1,7)*u; };
  const n2 = (x,y) => {
    const i=Math.floor(x), j=Math.floor(y), u=smooth(x-i), v=smooth(y-j);
    const a=hash(i,j,3), b=hash(i+1,j,3), c=hash(i,j+1,3), d=hash(i+1,j+1,3);
    return (a*(1-u)+b*u)*(1-v) + (c*(1-u)+d*u)*v;
  };
  const fbm = (x,y,o=4) => { let s=0,a=.5,f=1,n=0; for(let i=0;i<o;i++){ s+=a*n2(x*f+i*17.3,y*f-i*9.1); n+=a; f*=2.03; a*=.5; } return s/n; };
  const clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x));
  const sstep = (a,b,x) => smooth(clamp((x-a)/(b-a)));
  const lerp = (a,b,t) => a+(b-a)*t;

  const LOGO = `<svg class="logo" viewBox="0 0 34 34" aria-label="Cobalu">
    <rect x="3" y="2" width="28" height="24" rx="5" fill="#eef2fa"/>
    <path d="M9 10l4 3-4 3" stroke="#0a1020" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="15" y="15" width="8" height="2.2" rx="1" fill="#8a96ff"/>
    <rect x="6" y="28.5" width="22" height="3" rx="1.5" fill="#eef2fa"/></svg>`;

  function start(scene){
    const o = Object.assign({
      h1:'See the whole surface',
      sub:'Every network is a sea of ones and zeros. We help you navigate it safely.',
      cta:'Map your surface',
      eyebrow:'Below the waterline', h2:'Most of your exposure is the part you can’t see.',
      p:'Placeholder section, here so you can scroll. Scrolling drives each scene’s reveal.'
    }, scene.copy || {});
    const tagsHTML = (scene.tags||[]).map(t => {
      const [txt, warm] = Array.isArray(t) ? t : [t, false];
      return `<div class="tag${warm?' warm':''}">${txt}</div>`;
    }).join('');
    if (!document.getElementById('hero')) document.body.insertAdjacentHTML('afterbegin', `
      <section class="hero" id="hero"><canvas id="sea" aria-hidden="true"></canvas>
        <nav>${LOGO}<div class="links"><a href="#">Products</a><a href="#">Services</a><a href="#">Company</a></div>
          <button class="menu" aria-label="Open menu">Menu<svg viewBox="0 0 16 16"><path d="M2 5h12M2 11h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></nav>
        <div class="copy" id="copy"><h1>${o.h1}<span class="cursor"></span></h1><p class="sub">${o.sub}</p>
          ${o.cta ? `<a class="cta" href="#">${o.cta} <span>→</span></a>` : ''}</div>
        ${tagsHTML}
        ${scene.ui === 'explore'
          ? `<a class="explore" id="cue" href="#next">Explore<svg viewBox="0 0 16 16"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></a>`
          : `<div class="cue" id="cue"><span>Scroll</span><i></i></div>`}
      </section>
      <section class="next" id="next"><div class="eyebrow">${o.eyebrow}</div><h2>${o.h2}</h2><p>${o.p}</p></section>
      <div class="toast" id="toast">No tracking cookies · <a href="#">Privacy</a><button aria-label="Dismiss">✕</button></div>`);

    if (scene.accent) document.documentElement.style.setProperty('--accent', scene.accent);
    const hero = document.getElementById('hero'), cvs = document.getElementById('sea'), ctx = cvs.getContext('2d');
    const copy = document.getElementById('copy'), nav = hero.querySelector('header') || hero.querySelector('nav');
    const cue = document.getElementById('cue'), toast = document.getElementById('toast');
    const tagEls = [...hero.querySelectorAll('.tag')];
    const params = new URLSearchParams(location.search);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('static');
    const coarse = matchMedia('(pointer: coarse)').matches;
    const forcedReveal = params.has('reveal') ? (+params.get('reveal') || 1) : null;
    const tOffset = +(params.get('t') || 0);

    const env = { ctx, FONT, hash, n1, n2, fbm, clamp, sstep, lerp, fract, reveal:0, t:0,
                  pointer:{x:0,y:0,active:false,at:-1e9}, masks:[] };
    const fonts = {};
    env.font = s => { const k = Math.round(s*2)/2; ctx.font = fonts[k] || (fonts[k] = `${k}px ${FONT}`); };
    env.mask = (x,y) => {
      let m = 1;
      for (const k of env.masks){
        const dx = Math.max(k.l - x, 0, x - k.r), dy = Math.max(k.t - y, 0, y - k.b);
        if (dx > k.f || dy > k.f) continue;
        m = Math.min(m, lerp(k.k, 1, sstep(0, k.f, Math.hypot(dx,dy))));
      }
      return m;
    };
    env.put = (ch,x,y,R,G,B,a) => {
      a *= env.mask(x,y);
      if (a < .02) return;
      ctx.fillStyle = `rgba(${R|0},${G|0},${B|0},${a>1?1:a.toFixed(3)})`;
      ctx.fillText(ch,x,y);
    };
    env.bit = (i,j,rate=1) => hash(i,j, Math.floor(env.t*rate + hash(i,j)*9)) > .5 ? '1' : '0';
    env.tag = (i,x,y,on,left=false) => {
      const el = tagEls[i]; if (!el) return;
      const w = el.offsetWidth || 100;
      const px = clamp(left ? x - w : x - 9, 8, env.W - w - 8), py = clamp(y - 10, 8, env.H - 60);
      el.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`;
      el.classList.toggle('on', !!on);
    };

    function layout(){
      env.dpr = Math.min(devicePixelRatio || 1, 2);
      env.W = hero.clientWidth; env.H = hero.clientHeight;
      cvs.width = env.W*env.dpr; cvs.height = env.H*env.dpr;
      ctx.setTransform(env.dpr,0,0,env.dpr,0,0);
      env.portrait = env.W/env.H < 0.9; env.small = env.W < 600;
      const hb = hero.getBoundingClientRect();
      const rect = el => { const r = el.getBoundingClientRect(); return {l:r.left-hb.left, t:r.top-hb.top, r:r.right-hb.left, b:r.bottom-hb.top}; };
      env.masks = [...copy.children].map(el => ({...rect(el), f:40, k:.18}));
      env.masks.push({...rect(nav), f:30, k:.35});
      env.copyRect = rect(copy);
      scene.layout && scene.layout(env);
    }

    let visible = true, raf = 0, last = 0;
    const HOLD = -1;
    let started = reduce;
    const begin = () => {
      if (started) return;
      started = true;
      t0 += performance.now() - heldAt;   // continue from the first frame instead of jumping ahead
      if (raf === HOLD) raf = 0;
      kick();
    };
    if (!reduce) {
      setTimeout(begin, 3000);
      for (const ev of ['scroll', 'pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, begin, { passive: true, once: true });
    }
    let t0 = performance.now();
    const heldAt = t0;
    const frameMs = coarse ? 1000/30 : 1000/45;
    function frame(now){
      raf = 0;
      if (!visible) return;
      if (reduce || now - last >= frameMs){
        last = now;
        env.t = reduce ? (params.has('t') ? tOffset : (scene.staticT ?? 6)) : (now - t0)/1000 + tOffset;
        env.reveal = forcedReveal ?? clamp(scrollY / (env.H*0.42));
        if (cue) cue.style.opacity = toast && toast.classList.contains('show') ? 0 : 1 - clamp(scrollY/80);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        scene.draw(env);
        painted = true;
      }
      // Hold the first frame briefly: the beam starts turning 3 s after load, or as soon as the visitor
      // scrolls, taps or presses a key. Keeps the animation's CPU work out of the page-load window.
      if (!reduce) {
        if (started) raf = requestAnimationFrame(frame);
        else raf = HOLD;
      }
    }
    const kick = () => { if (!raf && (started || !painted)) raf = requestAnimationFrame(frame); };
    let painted = false;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; kick(); }).observe(hero);
    document.addEventListener('visibilitychange', () => { visible = !document.hidden; kick(); });
    addEventListener('scroll', () => { kick(); if (toast && scrollY > 40) toast.classList.add('show'); }, {passive:true});
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      Object.assign(env.pointer, {x:e.clientX - r.left, y:e.clientY - r.top, active:true, at:performance.now()});
      if (reduce) kick();
    });
    hero.addEventListener('pointerleave', () => env.pointer.active = false);
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { layout(); kick(); }, 120); });
    if (toast){ toast.querySelector('button').onclick = () => toast.classList.remove('show'); if (params.has('toast')) toast.classList.add('show'); }
    layout(); kick();
    document.fonts && document.fonts.ready.then(() => { layout(); kick(); });
  }

  window.Hero = { start, FONT, hash, n1, n2, fbm, clamp, sstep, lerp, fract };
})();


/* ---- lighthouse scene renderer ---- */
/* Lighthouse scene, rendered as 0/1 glyphs sampled from a painted low-res scene buffer.
   Variants pass a config: LighthouseScene({ name, night, closeup, still, clouds, geo(W,H,portrait) }) */
window.LighthouseScene = (V) => {
  const {hash, n1, fbm, clamp, sstep, lerp} = Hero;
  const P = Object.assign({
    acc: [150,160,255], sky: ['#060a17','#141b33','#3a2c3e','#7a4d45'],
    glow0: '255,190,110', glow1: '240,140,90', glow2: '140,80,120', rim: '255,175,120',
    water: '10,16,34', wave: '150,165,215', glit: [255,190,120],
  }, V.pal || {});
  const ACC = P.acc;
  let G;

  // ---------- landform profile: rises at x0, plateau, optional fall at x1
  function makeLand(o, W, H){
    const seed = o.seed || 1;
    const top = x => {
      if (x < o.x0 || x > o.x1) return Infinity;
      const up = sstep(o.x0, o.x0 + o.rise, x), dn = o.fall ? 1 - sstep(o.x1 - o.fall, o.x1, x) : 1;
      const k = Math.pow(Math.min(up, dn), o.pow || .75);
      const rough = (fbm(x*.02 + seed*13, seed, 3) - .5)*o.rough + (n1(x*.11 + seed*7) - .5)*o.rough*.35;
      const peak = o.peak ? o.peak*Math.exp(-(((x - o.px)/(o.pw))**2)) : 0;
      return o.base - (o.height + peak)*k + rough*k;
    };
    return {...o, top};
  }
  function landPath(c, L, x0, x1){
    c.beginPath(); c.moveTo(x0, L.base + 2);
    for (let x = x0; x <= x1; x += 2){ const y = L.top(x); c.lineTo(x, isFinite(y) ? y : L.base + 2); }
    c.lineTo(x1, L.base + 2); c.closePath();
  }

  // ---------- the lighthouse itself (painted in CSS px; used on buffer and crisp underlay)
  function paintLighthouse(c, lh, t, night, lit = 1){
    const {x, base, h} = lh, wb = h*.2, wt = h*.135, top = base - h;
    // tower body with light from the sun side (left) and bands
    c.save();
    c.beginPath(); c.moveTo(x - wb/2, base); c.lineTo(x - wt/2, top); c.lineTo(x + wt/2, top); c.lineTo(x + wb/2, base); c.closePath();
    const g = c.createLinearGradient(x - wb/2, 0, x + wb/2, 0);
    if (night){ g.addColorStop(0,'#8c93b4'); g.addColorStop(.45,'#5d6488'); g.addColorStop(1,'#1d2238'); }
    else { g.addColorStop(0,'#f4d9bd'); g.addColorStop(.4,'#cdbfb8'); g.addColorStop(1,'#2a2f48'); }
    c.fillStyle = g; c.fill(); c.clip();
    c.fillStyle = night ? 'rgba(14,17,32,.85)' : 'rgba(22,26,46,.82)';
    for (let k = 0; k < 3; k++){ const y = top + h*(.16 + k*.27); c.fillRect(x - wb, y, wb*2, h*.12); }
    c.restore();
    // windows + door
    const win = night ? 'rgba(255,196,120,.95)' : 'rgba(255,205,140,.8)';
    c.fillStyle = win;
    for (const f of [.35, .62]) c.fillRect(x - wt*.08, top + h*f, wt*.16, h*.045);
    c.fillStyle = night ? 'rgba(255,190,110,.9)' : 'rgba(20,24,40,1)';
    c.fillRect(x - wb*.12, base - h*.1, wb*.24, h*.1);
    // gallery + railing
    c.fillStyle = '#121729'; c.fillRect(x - wt*.82, top - h*.03, wt*1.64, h*.035);
    c.strokeStyle = 'rgba(150,160,200,.55)'; c.lineWidth = Math.max(.6, h*.006);
    c.beginPath(); c.moveTo(x - wt*.8, top - h*.075); c.lineTo(x + wt*.8, top - h*.075); c.stroke();
    for (let k = -3; k <= 3; k++){ c.beginPath(); c.moveTo(x + k*wt*.25, top - h*.075); c.lineTo(x + k*wt*.25, top - h*.03); c.stroke(); }
    // lantern room (bright), mullions, dome, vent, rod
    const lw = wt*.78, lt = top - h*.16;
    const lg = c.createLinearGradient(0, lt, 0, top - h*.03);
    lg.addColorStop(0, `rgba(235,238,255,${lit})`); lg.addColorStop(1, `rgba(170,180,255,${lit})`);
    c.fillStyle = lg; c.fillRect(x - lw/2, lt, lw, h*.13);
    c.fillStyle = 'rgba(18,22,40,.9)';
    for (const f of [-.5, -.17, .17, .5]) c.fillRect(x + f*lw - h*.004, lt, h*.008, h*.13);
    c.beginPath(); c.ellipse(x, lt, lw*.62, h*.06, 0, Math.PI, 0); c.fillStyle = '#141a2e'; c.fill();
    c.beginPath(); c.arc(x, lt - h*.065, h*.014, 0, 7); c.fill();
    c.fillRect(x - h*.003, lt - h*.11, h*.006, h*.05);
  }
  function paintCottage(c, lh, night){
    const {x, base, h} = lh, w = h*.42, hh = h*.17, cx = x + h*.2;
    c.fillStyle = night ? '#1a2036' : '#262a40';
    c.fillRect(cx, base - hh, w, hh);
    c.beginPath(); c.moveTo(cx - h*.02, base - hh); c.lineTo(cx + w*.5, base - hh - h*.1); c.lineTo(cx + w + h*.02, base - hh); c.fillStyle = '#0f1322'; c.fill();
    c.fillRect(cx + w*.72, base - hh - h*.12, h*.035, h*.07);
    c.fillStyle = night ? 'rgba(255,190,110,.95)' : 'rgba(255,200,140,.7)';
    c.fillRect(cx + w*.2, base - hh*.62, w*.16, hh*.3); c.fillRect(cx + w*.58, base - hh*.62, w*.16, hh*.3);
  }

  return {
    tags: V.noTags ? [] : [':3389 exposed', ['legacy VPN', true], 'shadow SaaS'],
    ui: V.ui, accent: V.accent, copy: V.copy,
    staticT: V.staticT ?? 3.4,

    layout(env){
      const {W, H, portrait, small} = env;
      const geo = V.geo(W, H, portrait);
      const k = .5, bw = Math.ceil(W*k), bh = Math.ceil(H*k);
      const buf = document.createElement('canvas'); buf.width = bw; buf.height = bh;
      const mir = document.createElement('canvas'); mir.width = bw; mir.height = bh;
      const msrc = document.createElement('canvas'); msrc.width = bw; msrc.height = bh;   // mirror source without a beam that points away
      const lands = geo.lands.map(o => makeLand(o, W, H));
      const lh = {...geo.lh};
      if (lh.on !== undefined){ lh.base = lands[lh.on].top(lh.x) + 1; }
      // glyph rows: smaller toward the horizon, larger toward the viewer
      const rows = [], hz = geo.horizon;
      const skyTop = small ? 11.5 : 13, skyHz = small ? 7.5 : 8.5, wNear = small ? 16 : 20, wFar = small ? 6.5 : 7.5;
      for (let y = hz; y > -14; ){ const tt = clamp((hz - y)/hz); const s = lerp(skyHz, skyTop, Math.pow(tt,.7)); y -= s*1.16; rows.push({y, s}); }
      for (let y = hz; y < H + 14; ){ const tt = clamp((y - hz)/(H - hz)); const s = lerp(wFar, wNear, Math.pow(tt,1.1)); y += s*1.1; rows.push({y, s}); }
      rows.forEach((r,j) => { r.cw = r.s*.62; r.j = j; });
      // fine glyph patch over the lighthouse so its detail survives
      const fs = small ? 5.5 : 6.5;
      const box = {l: lh.x - lh.h*.42, r: lh.x + lh.h*(V.cottage === false ? .42 : .7), t: lh.base - lh.h*1.32, b: lh.base + 2};
      // soft silhouette mask: fine glyphs follow the tower's outline instead of a rectangle
      const pad = fs*2.2;
      box.l -= pad; box.r += pad; box.t -= pad*1.6; box.b += pad*.5;
      const mw = Math.ceil(box.r - box.l), mh = Math.ceil(box.b - box.t);
      const mc = document.createElement('canvas'); mc.width = mw; mc.height = mh;
      const mcx = mc.getContext('2d', {willReadFrequently: true});
      mcx.translate(-box.l, -box.t);
      if (V.cottage !== false) paintCottage(mcx, lh, false);
      paintLighthouse(mcx, lh, 0, false);
      mcx.beginPath(); mcx.arc(lh.x, lh.base - lh.h*1.095, lh.h*.09, 0, 7); mcx.fillStyle = '#fff'; mcx.fill();
      const md = mcx.getImageData(0, 0, mw, mh).data;
      let mask = new Float32Array(mw*mh);
      for (let q = 0; q < mw*mh; q++) mask[q] = md[q*4 + 3]/255;
      const blur = (src, r) => {   // separable box blur, run twice ~ gaussian
        const tmp = new Float32Array(mw*mh), out = new Float32Array(mw*mh);
        for (let y = 0; y < mh; y++){ let acc = 0; for (let x = -r; x < mw + r; x++){
          const add = x + r < mw && x + r >= 0 ? src[y*mw + x + r] : 0, sub = x - r - 1 >= 0 && x - r - 1 < mw ? src[y*mw + x - r - 1] : 0;
          acc += add - sub; if (x >= 0 && x < mw) tmp[y*mw + x] = acc/(2*r + 1); } }
        for (let x = 0; x < mw; x++){ let acc = 0; for (let y = -r; y < mh + r; y++){
          const add = y + r < mh && y + r >= 0 ? tmp[(y + r)*mw + x] : 0, sub = y - r - 1 >= 0 && y - r - 1 < mh ? tmp[(y - r - 1)*mw + x] : 0;
          acc += add - sub; if (y >= 0 && y < mh) out[y*mw + x] = acc/(2*r + 1); } }
        return out;
      };
      const br = Math.max(2, Math.round(fs*.9));
      mask = blur(blur(mask, br), br);
      for (let q = 0; q < mask.length; q++) mask[q] = sstep(.04, .42, mask[q]);
      box.mask = mask; box.mw = mw; box.mh = mh;
      box.m = (x, y) => { const xi = (x - box.l)|0, yi = (y - box.t)|0; return xi < 0 || yi < 0 || xi >= mw || yi >= mh ? 0 : mask[yi*mw + xi]; };
      const stars = [];
      for (let i = 0; i < (V.night ? 260 : V.still ? 140 : 70); i++) stars.push({x: hash(i,1)*W, y: Math.pow(hash(i,2), 1.4)*hz*.92, m: Math.pow(hash(i,3), 3), tw: 1 + hash(i,4)*3});
      G = {...geo, k, bw, bh, buf, bx: buf.getContext('2d', {willReadFrequently: true}), mir, mx: mir.getContext('2d'), msrc, lands, lh, rows, fs, box, stars};
    },

    draw(env){
      const {ctx, W, H, t, put, portrait} = env;
      const {k, bw, bh, buf, bx, mir, mx, msrc, lands, lh, horizon: hz, sun, rows, box, stars} = G;
      const night = !!V.night, still = !!V.still;
      const c = bx;
      c.setTransform(k,0,0,k,0,0);

      // ---- sky
      const sg = c.createLinearGradient(0,0,0,hz);
      if (night){ sg.addColorStop(0,'#05081a'); sg.addColorStop(.6,'#111a38'); sg.addColorStop(1,'#2c3260'); }
      else { sg.addColorStop(0,P.sky[0]); sg.addColorStop(.55,P.sky[1]); sg.addColorStop(.86,P.sky[2]); sg.addColorStop(1,P.sky[3]); }
      c.fillStyle = sg; c.fillRect(0,0,W,hz+1);
      if (sun){
        const R = env.portrait ? W*(still ? 1.1 : .95) : Math.max(W,H)*(still ? .55 : .5);
        const rg = c.createRadialGradient(sun.x, hz, 0, sun.x, hz, R);
        rg.addColorStop(0,`rgba(${P.glow0},${still ? .55 : .8})`); rg.addColorStop(.18,`rgba(${P.glow1},.45)`);
        rg.addColorStop(.5,`rgba(${P.glow2},.14)`); rg.addColorStop(1,'rgba(0,0,0,0)');
        c.save(); c.translate(sun.x, hz); c.scale(1, .55); c.translate(-sun.x, -hz); c.fillStyle = rg; c.fillRect(-W, hz - R*2, W*3, R*2); c.restore();
      } else {
        const rg = c.createLinearGradient(0, hz - H*.12, 0, hz); rg.addColorStop(0,'rgba(110,110,180,0)'); rg.addColorStop(1,'rgba(120,120,200,.4)');
        c.fillStyle = rg; c.fillRect(0, hz - H*.12, W, H*.12);
      }
      for (const s of stars){
        const tw = .55 + .45*Math.sin(t*s.tw + s.x);
        const fade = sun ? 1 - sstep(hz*.35, hz*.8, s.y) : 1;
        c.fillStyle = `rgba(215,222,255,${(.25 + .75*s.m)*tw*fade})`; c.fillRect(s.x, s.y, 2.2 + s.m*2, 2.2 + s.m*2);
      }
      // stratus clouds lit from below
      if (V.clouds){
        for (let n = 0; n < 7; n++){
          const cy = hz - H*(.05 + .19*hash(n,5)), w = W*(.35 + .5*hash(n,6)), hh = H*(.006 + .012*hash(n,7));
          const cx = ((hash(n,8)*W*1.6 + t*(3 + 4*hash(n,9))) % (W*1.6)) - W*.3;
          const near = Math.exp(-(((cx - (sun ? sun.x : W/2))/(W*.6))**2));
          const g = c.createLinearGradient(0, cy - hh, 0, cy + hh);
          g.addColorStop(0, 'rgba(40,36,64,.0)'); g.addColorStop(.45, `rgba(60,48,78,${.55})`);
          g.addColorStop(.85, `rgba(255,${150 + 40*near|0},${100 + 20*near|0},${.25 + .45*near})`); g.addColorStop(1,'rgba(255,170,110,0)');
          c.fillStyle = g; c.beginPath(); c.ellipse(cx, cy, w/2, hh, 0, 0, 7); c.fill();
        }
      }
      // sun disk
      if (sun && sun.r){
        c.save(); c.beginPath(); c.rect(0,0,W,hz); c.clip();
        const dg = c.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, sun.r*2.2);
        dg.addColorStop(0,'rgba(255,240,210,1)'); dg.addColorStop(.42,'rgba(255,215,150,1)'); dg.addColorStop(.48,'rgba(255,170,100,.55)'); dg.addColorStop(1,'rgba(255,150,90,0)');
        c.fillStyle = dg; c.fillRect(sun.x - sun.r*2.4, sun.y - sun.r*2.4, sun.r*4.8, sun.r*4.8); c.restore();
      }

      // ---- beam: a cone of light turning about the tower's vertical axis, projected with a
      // pinhole camera whose eye level is the horizon. Pointing away, it converges on the
      // horizon; pointing at the viewer, it swings up and wide and the lantern flashes.
      const lampX = lh.x, lampY = lh.base - lh.h*1.095;
      const cam = {cx: W*.5, f: Math.max(W, H)*.95};
      const lampH = (hz - lampY)/cam.f, Lx = (lampX - cam.cx)/cam.f, eye = lampH*.06;
      const th = t*(V.spin ?? .42) + (V.phase ?? -3.31);
      const beamDirs = V.beams === 1 ? [th] : [th, th + Math.PI];
      const proj = (X, Y, Z) => [cam.cx + cam.f*X/Z, hz - cam.f*Y/Z];
      const beams = beamDirs.map(a => {
        const sx = Math.sin(a), cz = Math.cos(a), toward = (1 - cz)/2;
        // lenses aim a touch below level, so the beam meets the sea far out
        const tilt = (lampH + eye)/(V.reach ?? 4.5);
        let S = Math.min(V.reach ?? 4.5, 7);
        if (cz < -.01) S = Math.min(S, (1 - .58)/(-cz));
        const alpha = .05, r0 = lh.h*.045/cam.f;
        const pts = [];
        for (let i = 0; i <= 28; i++){
          const s = S*Math.pow(i/28, 1.6), Z = 1 + s*cz;
          const [x, y] = proj(Lx + s*sx, lampH - s*tilt, Z);
          pts.push({s, x, y, r: cam.f*(r0 + s*alpha)/Z, Z});
        }
        // forward scattering: brighter the more it faces the viewer
        const a0 = (V.beam ?? .55)*(.55 + .8*toward*toward);
        return {a: th, sx, cz, toward, pts, a0, S, alpha, tilt};
      });
      let bc = c;
      const paintBeamOn = (cc, b) => { bc = cc; paintBeam(b); bc = c; };
      const paintBeam = (b) => {
        const c = bc;
        const p0 = b.pts[0], pN = b.pts[b.pts.length - 1];
        let dx = pN.x - p0.x, dy = pN.y - p0.y, len = Math.hypot(dx, dy);
        if (len < 2) return;
        dx /= len; dy /= len;
        const nx = -dy, ny = dx;
        c.save(); c.globalCompositeOperation = 'lighter';
        for (const [wk, ak] of [[2.1, .32], [1.0, .75], [.4, .7]]){
          const g = c.createLinearGradient(p0.x, p0.y, pN.x, pN.y);
          for (const p of b.pts){
            const u = clamp(((p.x - p0.x)*dx + (p.y - p0.y)*dy)/len);
            const haze = .62 + .38*fbm(p.s*1.4 - t*.25, b.a*3, 2);          // drifting mist
            const att = Math.exp(-p.s/3.4)*(.35 + .65*sstep(0, .06, p.s))*(1 - sstep(.55, 1, p.s/b.S));
            g.addColorStop(u, `rgba(${ACC},${clamp(b.a0*ak*att*haze + (p.s < .05 ? b.a0*ak*.6 : 0))})`);
          }
          c.fillStyle = g; c.beginPath();
          b.pts.forEach((p, i) => { const r = Math.max(lh.h*.012, p.r*wk); i ? c.lineTo(p.x + nx*r, p.y + ny*r) : c.moveTo(p.x + nx*r, p.y + ny*r); });
          for (let i = b.pts.length - 1; i >= 0; i--){ const p = b.pts[i], r = Math.max(lh.h*.012, p.r*wk); c.lineTo(p.x - nx*r, p.y - ny*r); }
          c.fill();
        }
        c.restore();
      };
      // flash: how squarely the lamp faces the viewer
      const flash = Math.max(...beams.map(b => Math.exp(-Math.pow(Math.acos(clamp(-b.cz, -1, 1))/.3, 2))));
      const facing = Math.max(...beams.map(b => b.toward));
      // how far the beam has swung away behind the headland (0 = side-on or toward the viewer, 1 = pointing away)
      const awayOf = b => sstep(.02, .5, b.cz);
      const away = Math.max(...beams.map(awayOf));
      const sc2 = msrc.getContext('2d');
      if (away > 0){   // mirror source: the sky as it is before the away-facing beam is painted
        sc2.setTransform(1,0,0,1,0,0); sc2.globalCompositeOperation = 'source-over'; sc2.globalAlpha = 1;
        sc2.clearRect(0, 0, bw, bh); sc2.drawImage(buf, 0, 0);
      }
      // the beam behind the tower (facing away) is drawn before land so the headland occludes it
      for (const b of beams) if (b.cz > 0) paintBeam(b);

      // ---- land: fill, strata, rim light
      const paintLands = (c) => {
      for (const L of lands){
        const x0 = Math.max(-10, L.x0), x1 = Math.min(W + 10, L.x1);
        landPath(c, L, x0, x1);
        const lg = c.createLinearGradient(0, L.base - L.height, 0, L.base);
        lg.addColorStop(0, night ? '#151a2c' : '#1b1d30'); lg.addColorStop(1, '#080b15');
        c.fillStyle = lg; c.fill();
        c.save(); c.clip();
        c.strokeStyle = night ? 'rgba(80,95,140,.22)' : 'rgba(110,100,130,.22)'; c.lineWidth = 1.4;
        for (let s = -H; s < W + H; s += 9){
          const off = (hash(s,3) - .5)*6;
          c.beginPath(); c.moveTo(s + off, L.base); c.lineTo(s + off + (L.base - (L.base - L.height*1.4))*.55, L.base - L.height*1.4); c.stroke();
        }
        c.restore();
        // rim light along the skyline edge, brighter toward the sun
        c.lineWidth = 2.2; c.lineCap = 'round';
        for (let x = x0; x < x1 - 2; x += 4){
          const y0 = L.top(x), y1 = L.top(x + 4); if (!isFinite(y0) || !isFinite(y1)) continue;
          const toward = sun ? Math.exp(-Math.abs(x - sun.x)/(W*.55)) * (y1 >= y0 - .5 || x < sun.x ? 1 : .5) : .35;
          const col = sun ? `rgba(${P.rim.split(',')[0]},${(+P.rim.split(',')[1]) + 30*toward|0},${P.rim.split(',')[2]},${.15 + .65*toward})` : `rgba(${ACC},${.12 + .2*Math.exp(-Math.abs(x - lh.x)/(W*.2))})`;
          c.strokeStyle = col; c.beginPath(); c.moveTo(x, y0); c.lineTo(x + 4, y1); c.stroke();
        }
      }
      // lighthouse + cottage
      if (V.cottage !== false) paintCottage(c, lh, night);
      paintLighthouse(c, lh, t, night);
      };
      paintLands(c);
      if (away > 0){ sc2.setTransform(k,0,0,k,0,0); paintLands(sc2); }
      // a beam swinging toward the viewer passes in front of the tower
      for (const b of beams) if (b.cz <= 0) paintBeam(b);
      if (away > 0) for (const b of beams) if (b.cz <= 0) paintBeamOn(sc2, b);
      // the air around the lantern lights up as the beam comes round
      const lanternAir = (c) => {
      if (facing > .5){
        const R = lh.h*(.55 + .9*flash), hg = c.createRadialGradient(lampX, lampY, 0, lampX, lampY, R);
        hg.addColorStop(0, `rgba(${ACC},${.3*sstep(.5,1,facing)})`); hg.addColorStop(.3, `rgba(${ACC},${.07*sstep(.5,1,facing)})`); hg.addColorStop(1, `rgba(${ACC},0)`);
        c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = hg; c.fillRect(lampX - R, lampY - R, R*2, R*2); c.restore();
      }
      };
      lanternAir(c);
      if (away > 0) lanternAir(sc2);

      // ---- sea: mirrored scene with ripples
      const hzb = Math.round(hz*k);
      mx.setTransform(1,0,0,1,0,0); mx.clearRect(0,0,bw,bh); mx.drawImage(buf, 0, 0);
      // a beam pointing away lights the sea behind the headland, out of sight: fade its mirror image
      // out as it swings behind the cliff and back in as it comes round the other side
      if (away > 0){ mx.globalAlpha = away; mx.drawImage(msrc, 0, 0); mx.globalAlpha = 1; }
      c.setTransform(1,0,0,1,0,0);
      const sq = still ? 1.0 : 1.18, amp = still ? .8 : 2.6;
      for (let by = hzb; by < bh; by++){
        const d = by - hzb, src = hzb - 1 - d*sq; if (src < 0) break;
        const depth = d/(bh - hzb);
        const off = Math.sin(by*.8 + t*2.1)*amp*(.3 + depth*1.6) + Math.sin(by*.23 - t*1.3)*amp*.7;
        c.globalAlpha = still ? .85 : (hash(by, Math.floor(t*3)) > .18 ? .78 : .35);
        c.drawImage(mir, 0, Math.floor(src), bw, 1, off, by, bw, 1);
      }
      c.globalAlpha = 1;
      c.setTransform(k,0,0,k,0,0);
      const wg = c.createLinearGradient(0, hz, 0, H);
      wg.addColorStop(0, `rgba(${P.water},${still ? .25 : .38})`); wg.addColorStop(1, 'rgba(6,10,22,.82)');
      c.fillStyle = wg; c.fillRect(0, hz, W, H - hz);
      // horizon line
      c.fillStyle = sun ? 'rgba(255,190,140,.35)' : 'rgba(150,160,220,.18)'; c.fillRect(0, hz - .5, W, 1.4);
      // waves: short crest strokes in perspective
      if (!still){
        for (let n = 0; n < 170; n++){
          const dd = hash(n,11), y = hz + (H - hz)*Math.pow(dd, 1.7);
          const len = lerp(10, 70, dd)*(.5 + hash(n,12));
          const x = ((hash(n,13)*W*1.3 + t*lerp(4,14,dd)*(hash(n,14) > .5 ? 1 : -1)) % (W*1.3) + W*1.3) % (W*1.3) - W*.15;
          c.fillStyle = `rgba(${P.wave},${.10 + .14*dd})`; c.fillRect(x, y, len, 1 + dd*2.2);
        }
      }
      // sun glitter path
      if (sun){
        for (let n = 0; n < 46; n++){
          const dd = n/46, y = hz + 2 + (H - hz)*Math.pow(dd, 1.6), wdt = lerp(W*.02, W*(still ? .08 : .2), dd);
          for (let s = 0; s < 6; s++){
            const jit = n1(n*3.7 + s*11.3 + t*(still ? .4 : 1.1)) - .5;
            const x = sun.x + jit*wdt*2.2, len = wdt*(.15 + .35*hash(n,s));
            const a = (1 - dd*.8)*(still ? .5 : .9)*sstep(.15,.4, n1(n*1.3 + s*5 + t*1.7));
            c.fillStyle = `rgba(${P.glit[0]},${P.glit[1] + 30*(1-dd)|0},${P.glit[2] + 40*(1-dd)|0},${a})`; c.fillRect(x - len/2, y, len, 1 + dd*3);
          }
        }
      }
      // lamp & window glitter at night
      if (night){
        for (let n = 0; n < 30; n++){
          const dd = n/30, y = lh.base + 3 + (H - lh.base)*Math.pow(dd,1.4);
          if (y < hz) continue;
          const x = lh.x + (n1(n*2.1 + t*1.5) - .5)*lerp(6, 40, dd);
          c.fillStyle = `rgba(255,196,120,${.55*(1 - dd)*sstep(.2,.5,n1(n*.9 + t*2))})`; c.fillRect(x - 6, y, 12 + dd*16, 1 + dd*2);
        }
      }
      // beam on the water: where the cone's lower edge reaches the sea it lights the wave
      // crests in a swath following the beam's track; near the viewer, a column of lamp glitter
      for (const b of beams){
        const hgt = lampH + eye, s0 = hgt/(b.alpha + b.tilt), s1 = hgt/b.tilt;
        for (let n = 0; n < 80; n++){
          const s = lerp(s0, s1*1.08, Math.pow(hash(n, 41), .7));
          const Z = 1 + s*b.cz; if (Z < .58) continue;
          const half = Math.sqrt(Math.max(0, (s*b.alpha)**2 - Math.max(0, hgt - s*b.tilt)**2));
          const off = (hash(n, 42)*2 - 1)*half;
          const X = Lx + s*b.sx + off*b.cz, Zs = Z - off*b.sx;   // across the beam, on the sea plane
          if (Zs < .3) continue;
          const [x] = proj(X, 0, Zs), y = hz + cam.f*eye/Zs + 1.5 + hash(n, 43)*cam.f*eye*.6/Zs;
          if (y < hz + 1) continue;
          const tw = sstep(.3, .65, n1(n*1.9 + t*2.4)), a = b.a0*1.1*Math.exp(-s/4)*tw*(1 - Math.abs(off)/(half + 1e-6)*.6)*(1 - awayOf(b));
          if (a < .02) continue;
          const lw = 4 + 26/Zs*hash(n, 44);
          c.fillStyle = `rgba(${ACC},${a})`; c.fillRect(x - lw/2, y, lw, 1.2 + .6/Zs);
        }
      }
      if (facing > .55){
        const k2 = sstep(.55, 1, facing);
        for (let n = 0; n < 34; n++){
          const dd = n/34, y = hz + 3 + (H - hz)*Math.pow(dd, 1.5);
          const x = lampX + (n1(n*2.3 + t*1.7) - .5)*lerp(4, 70, dd)*(1 + flash);
          const a = k2*(.25 + .6*flash)*(1 - dd*.85)*sstep(.25, .55, n1(n*1.1 + t*2.2));
          c.fillStyle = `rgba(${ACC[0] + 60},${ACC[1] + 60},255,${a})`; c.fillRect(x - 4 - dd*14, y, 8 + dd*28, 1 + dd*2.5);
        }
      }
      // foam where land meets the sea
      for (const L of lands){
        if (L.base > hz + 4) continue;
        for (let x = Math.max(0, L.x0); x < Math.min(W, L.x1); x += 5){
          const a = sstep(.45,.75, n1(x*.09 + t*1.6))*.75;
          if (a > .05){ c.fillStyle = `rgba(225,230,245,${a})`; c.fillRect(x, hz - 1 + hash(x,1)*3, 4 + hash(x,2)*6, 1.6); }
        }
      }
      if (V.closeup){ // surf breaking on the outcrop
        const L = lands[0];
        for (let x = L.x0; x < L.x0 + L.rise*1.3; x += 3){
          const y = L.top(x); if (!isFinite(y)) continue;
          const a = sstep(.4,.8, n1(x*.06 - t*1.8))*.85;
          c.fillStyle = `rgba(230,235,250,${a})`; c.fillRect(x, y - 2 - hash(x,5)*5, 3, 2);
          if (hash(x, Math.floor(t*6)) > .9){ c.fillRect(x + 2, y - 10 - hash(x,7)*16, 2, 2); }
        }
      }
      // fog (night)
      if (V.fog){
        for (let n = 0; n < 9; n++){
          const y = hz - H*.035 + H*.06*hash(n,31), w = W*(.5 + .5*hash(n,32));
          const x = ((hash(n,33)*W*1.8 + t*(5 + 5*hash(n,34))) % (W*1.8)) - W*.4;
          const g = c.createRadialGradient(x, y, 0, x, y, w*.5);
          g.addColorStop(0,'rgba(130,140,190,.16)'); g.addColorStop(1,'rgba(130,140,190,0)');
          c.save(); c.translate(x,y); c.scale(1,.12); c.translate(-x,-y); c.fillStyle = g; c.fillRect(x - w, y - w, w*2, w*2); c.restore();
        }
      }
      // what's under the surface (scroll reveal)
      const rv = env.reveal;
      if (rv > 0){
        c.save(); c.beginPath(); c.rect(0, hz + 1, W, H); c.clip();
        G.anchors = [];
        lands.forEach((L, i) => {
          if (L.base > hz + 4) return;
          c.beginPath(); c.moveTo(L.x0 - 10, hz);
          let best = {x: L.x0, y: hz};
          for (let x = Math.max(-10, L.x0 - 20); x <= Math.min(W + 10, L.x1 + 20); x += 3){
            const tp = L.top(Math.min(Math.max(x, L.x0 + 1), L.x1 - 1)); const hgt = isFinite(tp) ? hz - tp : 0;
            const y = hz + (hgt*2.6 + 14)*(1 - Math.pow(Math.abs((x - (L.x0 + L.x1)/2)/((L.x1 - L.x0)/2 + 20)), 4));
            c.lineTo(x, y); if (y > best.y) best = {x, y};
          }
          c.lineTo(Math.min(W + 10, L.x1 + 20), hz); c.closePath();
          c.fillStyle = `rgba(${ACC},${.5*rv})`; c.fill();
          G.anchors.push({x: best.x, y: hz + (best.y - hz)*.55});
        });
        c.restore();
      }

      // ---- compose: underlay, crisp details, glyphs, glows
      const img = bx.getImageData(0,0,bw,bh).data;
      ctx.fillStyle = '#060914'; ctx.fillRect(0,0,W,H);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = V.underlay ?? .42; ctx.drawImage(buf, 0, 0, W, H); ctx.globalAlpha = 1;
      // crisp lighthouse underlay so its shape stays sharp beneath the glyphs
      ctx.save(); ctx.globalAlpha = V.crisp ?? .3; if (V.cottage !== false) paintCottage(ctx, lh, night); paintLighthouse(ctx, lh, t, night, .6); ctx.restore();
      // soften behind the copy
      const sc = ctx.createLinearGradient(0, 0, 0, H*.62); sc.addColorStop(0,'rgba(6,9,20,.45)'); sc.addColorStop(1,'rgba(6,9,20,0)');
      ctx.fillStyle = sc; ctx.fillRect(0, 0, W, H*.62);

      const sample = (x, y) => { const p = ((Math.min(bh-1, Math.max(0, (y*k)|0)))*bw + Math.min(bw-1, Math.max(0, (x*k)|0)))*4; return [img[p], img[p+1], img[p+2]]; };
      const glyph = (i, j, x, y, size, fade = 1) => {
        const [r,g,b] = sample(x, y);
        const lum = (.3*r + .59*g + .11*b)/255;
        let a = Math.pow(clamp((lum - .03)*2.5*(V.gain ?? 1)), .85);
        if (a < .02) return;
        const h0 = hash(i, j);
        if (a < .14 && h0 > a*7) return;        // dither the darkest regions so they thin out
        const sat = V.sat ?? 1, gy = (r + g + b)/3;
        const rr = lerp(gy, r, sat), gg = lerp(gy, g, sat), bb = lerp(gy, b, sat);
        const m = Math.max(rr, gg, bb, 1), B = (V.glyphBase ?? 120) + (V.glyphRange ?? 135)*clamp(lum*1.5), wmix = sstep(V.whiteFrom ?? .6, .95, lum)*(V.white ?? 1);
        const R = lerp(rr/m*B, 255, wmix), Gc = lerp(gg/m*B, 250, wmix), Bc = lerp(bb/m*B, 245, wmix);
        const ch = (lum > .32 ? h0 > .25 : h0 > .7) ? '1' : '0';
        const flick = hash(i, j, Math.floor(t*.9 + h0*11)) > .965 ? (ch === '1' ? '0' : '1') : ch;
        env.font(size); put(flick, x, y, R, Gc, Bc, a*fade*(V.glyphAlpha ?? .95));
      };
      for (const r of rows){
        const y = r.y; const n = Math.ceil(W/r.cw) + 1;
        for (let i = 0; i < n; i++){
          const x = i*r.cw + r.cw*.5;
          let fade = 1;
          if (x > box.l && x < box.r && y > box.t && y < box.b){ const m = box.m(x, y); if (m > .55) continue; fade = 1 - m/.55; }
          glyph(i, r.j, x, y, r.s, fade);
        }
      }
      // fine glyph patch for the lighthouse
      const fs = G.fs, fcw = fs*.62, fch = fs*1.12;
      for (let y = box.t + fch/2, j = 900; y < box.b; y += fch, j++)
        for (let x = box.l + fcw/2, i = 0; x < box.r; x += fcw, i++){ const m = box.m(x, y); if (m > .2) glyph(i, j, x, y, fs, sstep(.2, .7, m)); }

      // additive glows: sun core, lamp flare
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      if (sun && sun.r && sun.y - sun.r < hz){
        ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,hz); ctx.clip();
        const sgl = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, sun.r*3);
        sgl.addColorStop(0,'rgba(255,220,170,.55)'); sgl.addColorStop(1,'rgba(255,170,100,0)');
        ctx.fillStyle = sgl; ctx.fillRect(sun.x - sun.r*3, sun.y - sun.r*3, sun.r*6, sun.r*6); ctx.restore();
      }
      const fr = lh.h*(.14 + .1*facing + .4*flash);
      const lg2 = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, fr);
      lg2.addColorStop(0,'rgba(235,238,255,.95)'); lg2.addColorStop(.2,'rgba(160,170,255,.5)'); lg2.addColorStop(1,'rgba(150,160,255,0)');
      ctx.fillStyle = lg2; ctx.fillRect(lampX - fr, lampY - fr, fr*2, fr*2);
      if (flash > .05){
        const sl = lh.h*(.4 + 2.6*flash), sh = Math.max(1, lh.h*.012);
        const sg2 = ctx.createLinearGradient(lampX - sl, 0, lampX + sl, 0);
        sg2.addColorStop(0, 'rgba(160,170,255,0)'); sg2.addColorStop(.5, `rgba(225,230,255,${.75*flash})`); sg2.addColorStop(1, 'rgba(160,170,255,0)');
        ctx.fillStyle = sg2; ctx.fillRect(lampX - sl, lampY - sh/2, sl*2, sh);
      }
      ctx.restore();

      // tags for the revealed masses
      const an = G.anchors || [];
      [0,1,2].forEach(i => { const a = an[[0,2,1][i]] || an[i]; if (a) env.tag(i, a.x, a.y, rv > .5 + i*.12, a.x > W*.6); else env.tag(i,0,0,false); });
    }
  };
};

/* ---- final "Dusk" configuration: one beam, no button, original-leaning palette, subtle glyphs ---- */
Hero.start(LighthouseScene({
  clouds: true, staticT: 3.4,
  ui: 'explore', noTags: true, accent: '#7382f8', beams: 1, copy: { cta: null },
  // palette: halfway between the first prototype and the original site art
  pal: {
    acc: [124,138,250],
    sky: ['#09101c', '#152036', '#322f40', '#82603f'],
    glow0: '248,186,100', glow1: '236,155,85', glow2: '112,92,118', rim: '250,178,105',
    water: '12,20,36', wave: '140,158,198', glit: [250,192,108],
  },
  // quieter glyphs, closer to the original
  glyphAlpha: .64, sat: .62, white: .45, glyphBase: 104, glyphRange: 112, underlay: .5,
  geo: (W, H, p) => {
    const hz = H*(p ? .70 : .62);
    return p ? {
      horizon: hz, sun: {x: .34*W, y: hz + W*.016, r: W*.055},
      lands: [
        {x0:.58*W, x1:W*1.4, rise:.15*W, base:hz, height:H*.085, rough:H*.02, seed:1, pow:.7},
        {x0:.09*W, x1:.40*W, rise:.08*W, fall:.11*W, base:hz, height:H*.042, rough:H*.012, peak:H*.022, px:.25*W, pw:.03*W, seed:2},
        {x0:.43*W, x1:.51*W, rise:.03*W, fall:.03*W, base:hz, height:H*.017, rough:H*.006, seed:3},
        {x0:-.03*W, x1:.06*W, rise:.02*W, fall:.03*W, base:hz, height:H*.009, rough:H*.004, seed:4},
      ],
      lh: {x: .83*W, h: H*.125, on: 0},
    } : {
      horizon: hz, sun: {x: .42*W, y: hz + W*.007, r: W*.026},
      lands: [
        {x0:.66*W, x1:W*1.3, rise:.12*W, base:hz, height:H*.20, rough:H*.03, seed:1, pow:.7},
        {x0:.21*W, x1:.39*W, rise:.06*W, fall:.06*W, base:hz, height:H*.07, rough:H*.015, peak:H*.03, px:.31*W, pw:.015*W, seed:2},
        {x0:.47*W, x1:.53*W, rise:.02*W, fall:.025*W, base:hz, height:H*.034, rough:H*.008, seed:3},
        {x0:.10*W, x1:.145*W, rise:.012*W, fall:.015*W, base:hz, height:H*.016, rough:H*.004, seed:4},
      ],
      lh: {x: .855*W, h: H*.17, on: 0},
    };
  }
}));
