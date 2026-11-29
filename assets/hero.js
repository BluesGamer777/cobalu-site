/* Cobalu home hero — the coastline canvas from the Cobalu Home v3 design, as plain JavaScript.
   The scene code below is the design's own `Component` class; the few lines at the end
   mount it on the page (no React, no runtime). It already pauses when off screen,
   caps the pixel ratio at 2 and draws a single frame under prefers-reduced-motion. */
(function () {
  "use strict";
  var React = { createRef: function () { return { current: null }; } };
  function DCLogic() { this.props = {}; }

class Hero extends DCLogic {
  canvasRef = React.createRef();
  textRef = React.createRef();
  sim = 4; lastT = 0; findings = new Map(); nextFinding = 2; ripples = []; lastRip = null; cstrs = new Map(); visible = true;
  C = { skyTop: [16, 34, 52], skyMid: [34, 82, 100], skyLow: [92, 128, 128], cloud: [120, 176, 184], cloudHi: [176, 214, 206], rose: [226, 92, 128], amber: [255, 178, 76], cream: [255, 238, 196], seaFar: [80, 92, 100], seaNear: [18, 46, 74], seaMid: [36, 88, 126], foam: [200, 228, 238], rockGlyph: [44, 50, 60], rim: [255, 150, 64], rimCool: [60, 92, 104], mag: [236, 40, 140], tower: [228, 224, 212] };

  componentDidMount() {
    const cv = this.canvasRef.current; if (!cv) return;
    const host = cv.parentElement;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.lastT = 0; }); this.io.observe(host);
    this.onMove = (e) => {
      const r = host.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
      if (y < this.hY + 6) return;
      const l = this.lastRip;
      if (e.type === 'pointermove' && l && Math.hypot(x - l.x, y - l.y) < 46) return;
      this.lastRip = { x, y };
      this.ripples.push({ x, y, t: this.sim }); if (this.ripples.length > 9) this.ripples.shift();
    };
    host.addEventListener('pointerdown', this.onMove);
    this.resize();
    this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = (now) => {
      this.raf = requestAnimationFrame(loop);
      if (!this.visible) return;
      const t = now / 1000;
      const dt = this.lastT ? Math.min(0.1, t - this.lastT) : 0;
      if (dt && dt < (this.slow ? 1 / 20 : 1 / 30) - 0.003) return;
      this.lastT = t;
      const sdt = dt * (this.props.speed ?? 1);
      this.sim += sdt;
      const t0 = performance.now(); this.draw(this.sim, sdt);
      const el = performance.now() - t0; this.avg = (this.avg || el) * 0.9 + el * 0.1; this.slow = this.avg > 26;
    };
    this.draw(this.sim, 0);
    if (!this.reduce) this.raf = requestAnimationFrame(loop);
    if (document.fonts) document.fonts.ready.then(() => this.resize());
  }
  componentWillUnmount() {
    cancelAnimationFrame(this.raf); this.ro && this.ro.disconnect(); this.io && this.io.disconnect();
    const host = this.canvasRef.current && this.canvasRef.current.parentElement;
    if (host) host.removeEventListener('pointerdown', this.onMove);
  }
  componentDidUpdate(pp) { if (pp.cell !== this.props.cell || pp.lighthouse !== this.props.lighthouse) this.resize(); }

  hash(a, b, c) {
    let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  vn(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
    const a = this.hash(xi, yi, 1), b = this.hash(xi + 1, yi, 1), c = this.hash(xi, yi + 1, 1), d = this.hash(xi + 1, yi + 1, 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  fbm(x, y) { return 0.5 * this.vn(x, y) + 0.3 * this.vn(x * 2.1 + 5.2, y * 2.1 + 1.3) + 0.2 * this.vn(x * 4.3 + 9.7, y * 4.3 + 3.1); }

  resize() {
    const cv = this.canvasRef.current; if (!cv) return;
    const hostEl = cv.parentElement, host = hostEl.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(1, host.width), H = Math.max(1, host.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const te = this.textRef.current;
    const dims = [];
    const addRects = (el, pad) => {
      if (!el) return; const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
      while ((n = tw.nextNode())) { if (!n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const r of rg.getClientRects()) { if (r.width < 2) continue; dims.push(r.left - host.left - pad, r.top - host.top - pad * 0.4, r.right - host.left + pad, r.bottom - host.top + pad * 0.4); } }
    };
    addRects(te, 4); addRects(hostEl.querySelector('header'), 4);
    const pn = hostEl.querySelector('nav[aria-label="Products"]');
    if (pn) for (const a of pn.children) { const r = a.getBoundingClientRect(); dims.push(r.left - host.left - 6, r.top - host.top - 6, r.right - host.left + 6, r.bottom - host.top + 6); }
    const tbot = te ? te.getBoundingClientRect().bottom - host.top : H * 0.5;
    const narrow = W < 760;
    let hY = tbot + (narrow ? 80 : 64); hY = Math.max(H * 0.5, Math.min(H * 0.74, hY));
    const span = H - hY;
    const cs = (this.props.cell ?? 13) * (narrow ? 0.85 : 1);
    const sunX = W * (narrow ? 0.36 : 0.45);
    const hx0 = W * (narrow ? 0.62 : 0.66);
    const peakY = Math.max(64, H * 0.1);

    const ridgeRaw = (x) => {
      const p = (x - hx0) / (W - hx0); if (p <= 0) return hY;
      let prof = Math.pow(p, 0.78) + 0.05 * Math.sin(p * 8.5) * p;
      prof += (this.vn(x * 0.025, 4) - 0.5) * 0.08 * Math.min(1, p * 4) + (this.vn(x * 0.13, 8) - 0.5) * 0.025;
      return hY - (hY - peakY) * Math.max(0, Math.min(1.04, prof));
    };
    const Wi = Math.ceil(W) + 2;
    const top = new Float32Array(Wi).fill(1e9);
    const Lx = hx0 + (W - hx0) * 0.28, pw = cs * 1.4;
    const plateau = ridgeRaw(Lx);
    for (let xi = 0; xi < Wi; xi++) if (xi >= hx0) top[xi] = Math.abs(xi - Lx) < pw ? plateau : ridgeRaw(xi);
    const stackShape = (cx, w, h, sharp, skew, seed) => {
      for (let xi = Math.floor(cx - w / 2 / (1 + skew)); xi <= cx + w / 2 / (1 - skew); xi++) {
        if (xi < 0 || xi >= Wi) continue;
        let q = (xi - cx) / (w / 2); q = q < 0 ? q * (1 + skew) : q * (1 - skew);
        if (Math.abs(q) > 1) continue;
        let prof = Math.min(1, (1 - Math.pow(Math.abs(q), sharp)) * 1.18);
        const edge = Math.min(1, (1 - Math.abs(q)) * 6);
        prof += ((this.vn(xi * 0.035, seed) - 0.5) * 0.16 + (this.vn(xi * 0.13, seed + 40) - 0.5) * 0.09 + (this.vn(xi * 0.42, seed + 80) - 0.5) * 0.04) * edge;
        const y = hY + 2 - h * Math.max(0, prof);
        if (y < top[xi]) top[xi] = y;
      }
    };
    const sw = Math.max(110, Math.min(300, W * 0.15)), sh = Math.max(40, Math.min(92, H * 0.085));
    const stackX = sunX + sw * 0.08;
    stackShape(stackX, sw, sh, 2.4, 0.18, 11);
    stackShape(stackX + sw * 0.58, sw * 0.42, sh * 0.42, 1.5, 0.1, 16);
    stackShape(hx0 - W * 0.045, Math.max(22, W * 0.022), sh * 0.8, 1.2, 0, 12);
    stackShape(hx0 - W * 0.018, Math.max(18, W * 0.03), sh * 0.2, 2, 0, 13);
    stackShape(stackX - sw * 0.85, 16, 6, 2, 0, 14);
    stackShape(stackX + sw * 0.8, 12, 4, 2, 0, 15);
    const yEndBase = hY + span * 0.22;
    const footX = (y) => { const q = Math.max(0, Math.min(1, (y - hY) / (yEndBase - hY))); return hx0 - W * 0.09 * Math.sin(q * 1.5) + (this.vn(y * 0.06, 21) - 0.5) * W * 0.025; };
    const yEnd = new Float32Array(Wi);
    for (let xi = 0; xi < Wi; xi++) yEnd[xi] = yEndBase + (this.vn(xi * 0.02, 22) - 0.5) * span * 0.06 + Math.max(0, (xi - hx0) / W) * span * 0.25;
    const lows = [
      { x: W * (narrow ? 0.6 : 0.6), y: hY + span * 0.38, rx: W * 0.075, ry: Math.max(5, span * 0.022) },
      { x: W * (narrow ? 0.82 : 0.71), y: hY + span * 0.41, rx: W * 0.032, ry: Math.max(4, span * 0.016) },
      { x: W * 0.2, y: hY + span * 0.13, rx: Math.max(10, W * 0.018), ry: 3 }
    ];
    const s0 = cs * 1.55; const rows = []; let d = 1;
    while (true) {
      const y = hY + span / d; if (y - hY < 1.5) break;
      const fsN = s0 / d, fs = Math.max(4.6, fsN);
      const colW = fs * (fsN < 4.6 ? 0.74 : 0.66), n = Math.ceil(W / colW) + 2, cols = [];
      for (let i = 0; i < n; i++) { const x = W / 2 + (i - n / 2) * colW; cols.push({ x, u: (x - W / 2) * d / s0 }); }
      rows.push({ d, y, fs, cols, fx: footX(y), font: fs.toFixed(2) + 'px "Source Serif 4", Georgia, serif', fontB: '600 ' + fs.toFixed(2) + 'px "Source Serif 4", Georgia, serif' });
      d += fsN >= 4.6 ? s0 * d / span : 4.3 * d * d / span;
    }
    const skyA = []; const cw = cs * 0.66, rh = cs * 0.96;
    for (let y = rh; y < hY - 1; y += rh) for (let x = cw / 2; x < W; x += cw) skyA.push(x, y);
    const showLH = this.props.lighthouse ?? true;
    const fsT = Math.max(9, cs * 0.95), th = Math.max(38, Math.min(84, H * 0.08));
    const Lbase = plateau + 2, Ly = Lbase - th - fsT * 0.5;
    const tower = []; const tRows = Math.ceil(th / (fsT * 0.85));
    for (let j = 0; j < tRows; j++) { const wc = j >= tRows - 2 ? 1 : 2; for (let k = 0; k < wc; k++) tower.push({ x: Lx + (k - (wc - 1) / 2) * fsT * 0.6, y: Lbase - j * fsT * 0.85, ch: j % 2 ? '0' : '1', band: Math.floor(j / 2) % 3 === 1 }); }
    const tbox = showLH ? { x0: Lx - fsT * 0.9, x1: Lx + fsT * 0.9, y0: Ly - fsT, y1: Lbase + 2 } : { x0: 0, x1: 0, y0: 0, y1: 0 };
    const pHead = new Path2D(); pHead.moveTo(hx0 - 1, hY + 1);
    for (let xi = Math.ceil(hx0); xi < Wi; xi += 2) pHead.lineTo(xi, top[xi]);
    pHead.lineTo(W + 2, top[Wi - 1]); pHead.lineTo(W + 2, yEnd[Wi - 1]);
    const fxEnd = footX(yEndBase);
    for (let xi = Wi - 1; xi > fxEnd; xi -= 3) pHead.lineTo(xi, yEnd[xi]);
    for (let y = yEndBase; y > hY; y -= 3) pHead.lineTo(footX(y), y);
    pHead.closePath();
    const pStacks = new Path2D(), pRim = new Path2D(); let inS = false;
    for (let xi = 0; xi < Math.ceil(hx0); xi++) {
      const tt = top[xi];
      if (tt < hY + 1.5) { if (!inS) { pStacks.moveTo(xi, hY + 5); pRim.moveTo(xi, tt); inS = true; } pStacks.lineTo(xi, tt); pRim.lineTo(xi, tt); }
      else if (inS) { pStacks.lineTo(xi, hY + 5); pStacks.closePath(); inS = false; }
    }
    if (inS) { pStacks.lineTo(hx0, hY + 5); pStacks.closePath(); }
    const wl = hY + 5, rDepth = Math.max(20, Math.min(70, span * 0.2));
    const rc = document.createElement('canvas'); rc.width = Math.round(W * dpr); rc.height = Math.round((rDepth + 4) * dpr);
    const rx2 = rc.getContext('2d'); rx2.scale(dpr, dpr);
    rx2.save(); rx2.filter = 'blur(1.5px)'; rx2.translate(0, wl * 1.45 - (wl - 3)); rx2.scale(1, -0.45); rx2.fillStyle = 'rgb(6,9,13)'; rx2.fill(pStacks); rx2.restore();
    rx2.globalCompositeOperation = 'destination-in';
    const fg = rx2.createLinearGradient(0, 0, 0, rDepth); fg.addColorStop(0, 'rgba(0,0,0,0.85)'); fg.addColorStop(0.5, 'rgba(0,0,0,0.35)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
    rx2.fillStyle = fg; rx2.fillRect(0, 0, W, rDepth + 4);
    this.reflC = rc; this.rDepth = rDepth; this.dpr = dpr;
    Object.assign(this, { ctx, W, H, hY, span, cs, sunX, hx0, Lx, Ly, top, yEnd, Wi, lows, rows, sky: Float32Array.from(skyA), dims, tower, tbox, fsT, pHead, pStacks, pRim,
      skyFont: cs.toFixed(2) + 'px "Source Serif 4", Georgia, serif',
      towerFont: fsT.toFixed(2) + 'px "Source Serif 4", Georgia, serif', towerFontB: '600 ' + (fsT * 1.15).toFixed(2) + 'px "Source Serif 4", Georgia, serif' });
    this.findings.clear();
    this.draw(this.sim, 0);
  }

  draw(t, dt) {
    const S = this; const { ctx, W, H, hY, span, rows, C } = S; if (!ctx || !rows) return;
    const showLH = this.props.lighthouse ?? true, showFind = this.props.findings ?? true;
    const hash = (a, b, c) => this.hash(a, b, c), vn = (a, b) => this.vn(a, b), fbm = (a, b) => this.fbm(a, b);
    const sstep = (a, b, x) => { let k = (x - a) / (b - a); k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
    const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : v) >> 3;
    const cstr = (c) => { const r = cl(c[0]), g = cl(c[1]), b = cl(c[2]); const k = (r << 10) | (g << 5) | b; let s = this.cstrs.get(k); if (!s) { s = 'rgb(' + ((r << 3) | 4) + ',' + ((g << 3) | 4) + ',' + ((b << 3) | 4) + ')'; this.cstrs.set(k, s); } return s; };
    const sx = S.sunX, Lx = S.Lx, Ly = S.Ly, top = S.top;
    const FE = 36, dimsA = S.dims;
    const dimAt = (x, y) => {
      let m = FE * FE;
      for (let q = 0; q < dimsA.length; q += 4) {
        const ddx = Math.max(dimsA[q] - x, 0, x - dimsA[q + 2]); if (ddx >= FE) continue;
        const ddy = Math.max(dimsA[q + 1] - y, 0, y - dimsA[q + 3]); if (ddy >= FE) continue;
        const dd = ddx * ddx + ddy * ddy; if (dd < m) m = dd;
      }
      if (m >= FE * FE) return 1; const k = Math.sqrt(m) / FE; return 0.58 + 0.42 * k * k * (3 - 2 * k);
    };

    let g = ctx.createLinearGradient(0, 0, 0, hY);
    g.addColorStop(0, 'rgb(9,20,32)'); g.addColorStop(0.6, 'rgb(18,44,58)'); g.addColorStop(1, 'rgb(46,66,72)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, hY + 1);
    g = ctx.createLinearGradient(0, hY, 0, H);
    g.addColorStop(0, 'rgb(44,56,64)'); g.addColorStop(0.25, 'rgb(16,36,54)'); g.addColorStop(1, 'rgb(7,18,30)');
    ctx.fillStyle = g; ctx.fillRect(0, hY, W, span);
    const R = Math.max(W, H) * 0.42;
    ctx.save(); ctx.translate(sx, hY); ctx.scale(1, 0.62);
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, 'rgba(255,236,190,0.95)'); g.addColorStop(0.08, 'rgba(255,200,110,0.72)'); g.addColorStop(0.28, 'rgba(240,140,80,0.32)'); g.addColorStop(0.52, 'rgba(190,70,110,0.1)'); g.addColorStop(1, 'rgba(190,70,110,0)');
    ctx.fillStyle = g; ctx.fillRect(-R, -R, 2 * R, 2 * R); ctx.restore();
    ctx.save(); ctx.translate(sx, hY + span * 0.45); ctx.scale(0.22, 1);
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, span * 0.6);
    g.addColorStop(0, 'rgba(255,170,80,0.2)'); g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g; ctx.fillRect(-span, -span, 2 * span, 2 * span); ctx.restore();
    const wl = hY + 5;
    ctx.fillStyle = 'rgb(6,9,13)'; ctx.fill(S.pHead); ctx.fill(S.pStacks);
    if (S.reflC) {
      const rd = S.rDepth, dp = S.dpr;
      for (let s = 0; s < rd; s += 2) {
        const k = s / rd;
        const jx = Math.sin(s * 0.32 + t * 1.7) * (0.4 + 3.2 * k) + Math.sin(s * 0.11 - t * 0.9) * 1.2 * k;
        ctx.drawImage(S.reflC, 0, s * dp, S.reflC.width, 2 * dp, jx, wl - 3 + s, W, 2);
      }
    }
    ctx.save();
    const rimG = ctx.createRadialGradient(sx, hY, 0, sx, hY, W * 0.12);
    rimG.addColorStop(0, 'rgba(255,190,110,0.22)'); rimG.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.strokeStyle = rimG; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.filter = 'blur(3px)';
    ctx.stroke(S.pRim); ctx.restore();
    for (const l of S.lows) { ctx.beginPath(); ctx.ellipse(l.x, l.y, l.rx, l.ry, 0, 0, Math.PI * 2); ctx.fill(); }
    const tb = S.tbox;
    if (showLH) ctx.fillRect(tb.x0 + S.fsT * 0.35, tb.y0 + S.fsT * 0.5, (tb.x1 - tb.x0) - S.fsT * 0.7, tb.y1 - tb.y0 - S.fsT * 0.5);

    const rot = t * 0.5, bc = Math.cos(rot), bsn = Math.sin(rot);
    const bdir = bc < 0 ? -1 : 1, beamLen = Math.abs(bc) * Math.min(W * 0.5, 720);
    const beamK = showLH ? 0.5 + 0.5 * Math.max(0, bsn) : 0;
    const flash = showLH ? Math.pow(Math.max(0, bsn), 10) : 0;
    const beamAt = (x, y) => {
      if (!beamK) return 0; const rel = (x - Lx) * bdir; if (rel <= 0 || rel > beamLen) return 0;
      const half = 2 + rel * 0.055, dy = Math.abs(y - Ly - rel * 0.015); if (dy > half) return 0;
      return beamK * Math.pow(1 - rel / beamLen, 0.6) * (1 - dy / half);
    };

    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    const buckets = new Map();
    const push = (c, x, y, ch) => { const s = cstr(c); let a = buckets.get(s); if (!a) buckets.set(s, a = []); a.push(x, y, ch); };
    const sky = S.sky, dims = S.dims, ink0 = [9, 20, 32], rockInk = [6, 9, 13];
    for (let i = 0; i < sky.length; i += 2) {
      const x = sky[i], y = sky[i + 1], xi = x | 0, cIdx = i >> 1;
      if (x > tb.x0 && x < tb.x1 && y > tb.y0 && y < tb.y1) continue;
      const tp = top[xi];
      if (y >= tp) {
        const depth = y - tp, sunD = (x - sx) / W;
        if (xi < S.hx0 - 1) {
          if (depth < S.cs * 0.75) {
            const rimK = Math.exp(-(sunD * sunD) / 0.006) * 0.55 + 0.12;
            if (hash(cIdx, 6, 0) < 0.35) continue;
            push(mix(rockInk, mix(C.rimCool, C.rim, Math.min(1, rimK * 1.4)), rimK * (1 - depth / (S.cs * 0.75))), x, y, hash(cIdx, 3, 1) > 0.5 ? '1' : '0');
            continue;
          }
          const tx = vn(x * 0.04, y * 0.06);
          if (tx < 0.6) continue;
          push(mix(rockInk, C.rockGlyph, (tx - 0.6) * 1.2), x, y, hash(cIdx, 4, 1) > 0.5 ? '1' : '0');
        } else if (depth < S.cs * 1.05) {
          const rimK = xi < S.hx0 - 1 ? Math.exp(-(sunD * sunD) / 0.004) * 0.95 + 0.25 : 0.12 + 0.5 * Math.exp(-(sunD * sunD) / 0.05);
          push(mix(ink0, mix(C.rimCool, C.rim, Math.min(1, rimK * 1.2)), Math.min(1, rimK + 0.15)), x, y, hash(cIdx, 3, 1) > 0.5 ? '1' : '0');
        } else {
          const tx = vn(x * 0.04, y * 0.06);
          if (tx < 0.45) continue;
          let k = (tx - 0.45) * 1.6;
          k *= dimAt(x, y);
          push(mix(rockInk, C.rockGlyph, k), x, y, hash(cIdx, 4, 1) > 0.5 ? '1' : '0');
        }
        continue;
      }
      const ny = (hY - y) / hY, dx = (x - sx) / W;
      const glow = Math.exp(-(dx * dx / 0.045 + ny * ny / 0.07));
      const core = Math.exp(-(dx * dx / 0.0035 + ny * ny / 0.01));
      const nx = x / W, nyA = y / H;
      const heightK = sstep(0.04, 0.45, ny);
      let cloud = sstep(0.44, 0.74, fbm(nx * 4.2 + t * 0.012, nyA * 11 + Math.sin(nx * 3) * 0.4)) * (0.3 + 0.7 * heightK);
      if (cloud > 0) cloud *= 0.65 + 0.35 * vn(nx * 16 + t * 0.03, nyA * 38);
      const streak = sstep(0.6, 0.85, vn(nx * 2.4 + t * 0.006, nyA * 70)) * sstep(0.015, 0.05, ny) * (1 - sstep(0.1, 0.24, ny));
      if (streak > cloud) cloud = streak * 0.9;
      const base = ny < 0.35 ? mix(C.skyLow, C.skyMid, ny / 0.35) : mix(C.skyMid, C.skyTop, (ny - 0.35) / 0.65);
      let col = mix(base, C.rose, sstep(0.08, 0.3, glow) * 0.4 * (1 - sstep(0.45, 0.75, glow)));
      col = mix(col, C.amber, sstep(0.3, 0.85, glow));
      col = mix(col, C.cream, core);
      col = mix(col, mix(mix(C.cloud, C.cloudHi, heightK), C.amber, sstep(0.12, 0.55, glow)), cloud * 0.85);
      let L = 0.14 + 0.12 * (1 - ny) + 0.55 * cloud + 0.6 * glow + 0.6 * core;
      const bm = beamAt(x, y); if (bm > 0) { L += bm * 0.9; col = mix(col, C.cream, Math.min(1, bm * 1.3)); }
      L *= dimAt(x, y);
      if (L < 0.12) continue;
      if (L > 1) L = 1;
      const flip = hash(cIdx, 7, Math.floor(t * 0.8 + hash(cIdx, 9, 0) * 10)) < 0.05;
      push(mix(ink0, col, L), x, y, ((L > 0.42) !== flip) ? '1' : '0');
    }
    ctx.font = S.skyFont;
    for (const [s, a] of buckets) { ctx.fillStyle = s; for (let k = 0; k < a.length; k += 3) ctx.fillText(a[k + 2], a[k], a[k + 1]); }

    if (showFind && dt > 0 && t > this.nextFinding && rows.length > 8) {
      this.nextFinding = t + 2.6 + Math.random() * 2.6;
      const ri = Math.min(rows.length - 1, 3 + Math.floor(Math.random() * rows.length * 0.6)), r = rows[ri];
      const ci = Math.floor(r.cols.length * (0.06 + Math.random() * 0.5));
      if (r.cols[ci] && r.cols[ci].x < r.fx - 20) this.findings.set(ri + ':' + ci, t);
    }
    for (const [k, born] of this.findings) if (t - born > 3.2) this.findings.delete(k);
    this.ripples = this.ripples.filter(r => t - r.t < 2.6);

    const dark = [7, 18, 30], lows = S.lows, bold = [];
    for (let ri = 0; ri < rows.length; ri++) {
      const row = rows[ri]; const { d, y, cols, fx, fs } = row;
      const nearK = 1 / d, depthY = y - hY;
      const fade = 0.6 + 0.4 * Math.min(1, depthY / (span * 0.05));
      const seaBase = mix(C.seaFar, C.seaNear, Math.min(1, depthY / (span * 0.45)));
      ctx.font = row.font; bold.length = 0; let lastS = '';
      for (let ci = 0; ci < cols.length; ci++) {
        const { x, u } = cols[ci]; const xi = Math.max(0, Math.min(S.Wi - 1, x | 0));
        const yE = S.yEnd[xi];
        const headRock = x > fx && y < yE;
        const stackBase = false;
        let lowQ = 9;
        for (const l of lows) { const qx = (x - l.x) / l.rx; if (qx > 1.7 || qx < -1.7) continue; const qy = (y - l.y) / l.ry; if (qy > 2 || qy < -2) continue; const q = qx * qx + qy * qy + 0.5 * (vn(x * 0.06, y * 0.3) - 0.5); if (q < lowQ) lowQ = q; }
        const warp = vn(u * 0.03 + 7, d * 0.5 - t * 0.05);
        const ph = d * 3.4 + t * 1.15 + warp * 2.4;
        const c = (Math.sin(ph) + 1) / 2;
        let ch, col, b = false;
        if (headRock || stackBase || lowQ < 1) {
          const tx = vn(x * 0.05, y * 0.1);
          if (lowQ < 1 && c > 0.8 && hash(ci, ri, Math.floor(t * 6)) > 0.4) { ch = hash(ci, ri, Math.floor(t * 6) + 1) > 0.5 ? '1' : '0'; col = mix(dark, C.foam, 0.75); b = true; }
          else if (tx > 0.5) { ch = hash(ci, ri, 5) > 0.5 ? '1' : '0'; col = mix(rockInk, C.rockGlyph, (tx - 0.5) * 1.8); }
          else continue;
        } else {
          const c4 = c * c * c * c;
          const ft = fbm(u * 0.09 + Math.sin(d * 0.9) * 0.6, (d + t * 0.28) * 1.8);
          const waveIdx = Math.floor((ph - Math.PI / 2) / 6.2832);
          let foam = sstep(0.52, 0.8, ft) * (0.2 + 0.8 * c4) * (0.5 + 0.5 * nearK) + sstep(0.88, 1, c) * sstep(0.45, 0.7, vn(u * 0.05, waveIdx * 3.1)) * 0.9;
          const ex = fx - x;
          if (y < yE + fs * 2 && ex > -1 && ex < fs * 3) foam = Math.max(foam, (1 - ex / (fs * 3)) * (0.4 + 0.6 * c) * (0.6 + 0.4 * hash(ci, ri, Math.floor(t * 8))));
          if (x > fx && y >= yE && y < yE + fs * 2.5) foam = Math.max(foam, (0.35 + 0.65 * c) * (1 - (y - yE) / (fs * 2.5)));
          if (lowQ < 1.7) foam = Math.max(foam, (1.7 - lowQ) / 0.7 * (0.3 + 0.7 * c) * (0.6 + 0.4 * hash(ci, ri, Math.floor(t * 7))));
          if (top[xi] < hY && depthY < 8 && hash(ci, ri, Math.floor(t * 3)) > 0.7) foam = Math.max(foam, 0.35 * c);
          const sn = Math.sin(u * 0.8 + d * 22 - t * 2.6 + 4 * vn(u * 0.07, d * 2.5 - t * 0.4));
          const sparkle = sstep(0.7, 1, sn);
          const rx = (x - sx) / W, w = 0.03 + 0.1 * nearK;
          const reflI = Math.exp(-(rx * rx) / (w * w)) * (0.2 + 0.8 * sparkle) * (1 - 0.5 * nearK);
          const hg = Math.exp(-depthY / (span * 0.07)) * Math.exp(-(rx * rx) / 0.05);
          col = mix(seaBase, C.seaMid, c * 0.6);
          col = mix(col, C.foam, Math.min(1, foam * 1.1));
          col = mix(col, C.amber, Math.min(1, reflI * 1.3 + hg * 0.7));
          if (reflI > 0.55) col = mix(col, C.cream, 0.5);
          let L = 0.15 + 0.12 * (1 - nearK) + 0.2 * c * (0.5 + 0.5 * nearK) + 0.85 * foam + 0.9 * reflI + 0.5 * hg;
          b = foam > 0.75 || reflI > 0.7;
          const fk = ri + ':' + ci;
          if (this.findings.has(fk)) {
            const age = t - this.findings.get(fk);
            const a = Math.min(1, age * 3) * Math.max(0, 1 - Math.max(0, age - 2.2));
            if (a > 0.05) { col = mix(col, C.mag, a); L = Math.max(L, a); b = true; }
          }
          for (const rp of this.ripples) {
            const age = t - rp.t;
            const dist = Math.hypot(x - rp.x, (y - rp.y) * 2.4);
            const ring = Math.exp(-(((dist - age * 240) / 16) ** 2)) * Math.exp(-age * 1.1);
            if (ring > 0.25) { col = mix(col, C.foam, ring); L = Math.max(L, ring); b = b || ring > 0.6; }
          }
          const dm = dimAt(x, y); if (dm < 1) { L *= dm; if (dm < 0.6) b = false; }
          if (L > 1) L = 1; if (L < 0.1) continue;
          const flip = hash(ci, ri, Math.floor(t * 1.2)) < 0.05;
          ch = ((L > 0.45) !== flip) ? '1' : '0';
          col = mix(dark, col, L * fade);
        }
        if (b) { bold.push(x, y, ch, col); continue; }
        const s = cstr(col); if (s !== lastS) { ctx.fillStyle = s; lastS = s; }
        ctx.fillText(ch, x, y);
      }
      if (bold.length) { ctx.font = row.fontB; for (let i = 0; i < bold.length; i += 4) { ctx.fillStyle = cstr(bold[i + 3]); ctx.fillText(bold[i + 2], bold[i], bold[i + 1]); } }
    }

    if (showLH) {
      const br = 10 + 60 * flash + 8 * beamK;
      const gl = ctx.createRadialGradient(Lx, Ly, 0, Lx, Ly, br);
      gl.addColorStop(0, 'rgba(255,236,190,' + (0.5 + 0.5 * flash).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = gl; ctx.fillRect(Lx - br, Ly - br, br * 2, br * 2);
      ctx.font = S.towerFont;
      for (const tc of S.tower) { ctx.fillStyle = tc.band ? cstr(C.mag) : cstr(C.tower); ctx.fillText(tc.ch, tc.x, tc.y); }
      ctx.font = S.towerFontB; ctx.fillStyle = cstr(C.cream); ctx.fillText('1', Lx, Ly + S.fsT * 0.55);
    }
    ctx.globalAlpha = 1;
    const bf = ctx.createLinearGradient(0, H * 0.86, 0, H);
    bf.addColorStop(0, 'rgba(7,18,30,0)'); bf.addColorStop(1, 'rgba(7,18,30,1)');
    ctx.fillStyle = bf; ctx.fillRect(0, H * 0.86, W, H * 0.14 + 1);
  }
}

  function boot() {
    var cv = document.getElementById("scene"), tx = document.getElementById("hero-text");
    if (!cv || !cv.getContext) return;
    var h = new Hero();
    h.canvasRef.current = cv; h.textRef.current = tx;
    h.componentDidMount();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
