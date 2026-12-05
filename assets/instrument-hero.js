(() => {
  if (customElements.get('cobalu-instrument')) return;
  const hash = (a, b, c) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const bit = (a, b, c) => (hash(a, b, c) > 0.5 ? '1' : '0');
  const SERIF = '"Source Serif 4", Georgia, serif';
  const TAU = Math.PI * 2;
  const wrap = (a) => ((a % TAU) + TAU) % TAU;
  const angDiff = (a, b) => { let d = wrap(a - b); return d > Math.PI ? d - TAU : d; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cub = (a, c1, c2, b, u) => { const v = 1 - u; return { x: v * v * v * a.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * b.x, y: v * v * v * a.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * b.y }; };
  const hull2d = (p) => { p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); } return lo.slice(0, -1).concat(up.slice(0, -1)); };
  const brainIn = (x, y) => {
    const a = Math.atan2(y, x), r = Math.hypot(x, (y + 0.02) / 0.72), e = 1 + 0.045 * Math.sin(a * 11) + 0.03 * Math.sin(a * 5 + 1);
    if (r < e && y < 0.4 - 0.1 * x) return 1;
    if (((x - 0.52) / 0.34) ** 2 + ((y - 0.48) / 0.19) ** 2 < 1) return 2;
    if (x > 0.06 && x < 0.28 && y > 0.3 && y < 0.95) return 3;
    return 0;
  };
  const brainFold = (x, y, k) => k === 3 ? 1 : k === 2 ? Math.abs(Math.sin(y * 30)) : Math.abs(Math.sin(x * 7 + Math.sin(y * 6 + x * 2) * 1.8 + y * 5));

  class Instrument extends HTMLElement {
    static get observedAttributes() { return ['kind', 'variant', 'accent', 'ink']; }
    attributeChangedCallback() { if (this.ctx) this.setup(); }
    connectedCallback() {
      if (this._cv) return;
      this.style.display = 'block'; this.style.width = '100%';
      if (!this.style.height) this.style.height = '100%';
      const cv = document.createElement('canvas');
      cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
      cv.setAttribute('aria-hidden', 'true');
      if (getComputedStyle(this).position === 'static') this.style.position = 'relative';
      this.appendChild(cv); this._cv = cv;
      this.m = { x: 0, y: 0, on: false }; this.sm = null; this.clicks = []; this.t = 0; this.last = 0; this.vis = true;
      this.onMove = (e) => { const r = this.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top; this.m.on = x >= 0 && y >= 0 && x <= r.width && y <= r.height; if (this.m.on) { this.m.x = x; this.m.y = y; } };
      this.onDown = (e) => { this.onMove(e); if (this.m.on) this.clicks.push({ x: this.m.x, y: this.m.y, t: this.t }); };
      this.onLeave = () => { this.m.on = false; };
      addEventListener('pointermove', this.onMove, { passive: true });
      addEventListener('pointerdown', this.onDown, { passive: true });
      document.addEventListener('pointerleave', this.onLeave);
      this.ro = new ResizeObserver(() => this.setup()); this.ro.observe(this);
      this.io = new IntersectionObserver(([e]) => { this.vis = e.isIntersecting; this.last = 0; }); this.io.observe(this);
      this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const loop = (now) => {
        this.raf = requestAnimationFrame(loop);
        if (!this.vis) return;
        const s = now / 1000, dt = this.last ? Math.min(0.1, s - this.last) : 0;
        if (dt && dt < 1 / 30 - 0.003) return;
        this.last = s; this.t += dt; this.draw(dt);
      };
      this.setup();
      if (!this.reduce) this.raf = requestAnimationFrame(loop);
      if (document.fonts) document.fonts.ready.then(() => this.draw(0));
    }
    disconnectedCallback() {
      cancelAnimationFrame(this.raf); this.ro && this.ro.disconnect(); this.io && this.io.disconnect();
      removeEventListener('pointermove', this.onMove); removeEventListener('pointerdown', this.onDown); document.removeEventListener('pointerleave', this.onLeave);
      if (this._cv) this._cv.remove(); this._cv = null; this.ctx = null;
    }
    setup() {
      if (!this._cv) return;
      const r = this.getBoundingClientRect(), W = Math.max(1, r.width), H = Math.max(1, r.height);
      const dpr = Math.min(2, devicePixelRatio || 1);
      this._cv.width = Math.round(W * dpr); this._cv.height = Math.round(H * dpr);
      this.ctx = this._cv.getContext('2d'); this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.W = W; this.H = H;
      this.key = (this.getAttribute('kind') || 'renegade') + '_' + ((this.getAttribute('variant') || 'a').toLowerCase());
      this.acc = this.getAttribute('accent') || '#86dcc6';
      this.ink = this.getAttribute('ink') || '#efe6d8';
      if (!this.st || this.st.key !== this.key || this.st.W !== W || this.st.H !== H) this.st = { key: this.key, W, H };
      if (!this.sm) this.sm = { x: W * 0.62, y: H * 0.4 };
      this.draw(0);
    }
    g(ch, x, y, c, a, px, b) {
      a *= this.dim(x, y); if (a < 0.02) return;
      const f = (b ? '600 ' : '') + Math.round(px) + 'px ' + SERIF, ctx = this.ctx;
      if (f !== this._f) { ctx.font = f; this._f = f; }
      if (c !== this._c) { ctx.fillStyle = c; this._c = c; }
      ctx.globalAlpha = Math.min(1, a); ctx.fillText(ch, x, y);
    }
    label(txt, x, y, c, a, px, align) {
      const ctx = this.ctx; ctx.textAlign = align || 'left'; this._f = null;
      ctx.font = Math.round(px) + 'px ' + SERIF; ctx.fillStyle = c; this._c = c; ctx.globalAlpha = a;
      ctx.fillText(txt, x, y); ctx.textAlign = 'center';
    }
    box(x, y, w, h, r, c, sa, fa) {
      const ctx = this.ctx, d = this.dim(x + w / 2, y + h / 2);
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
      ctx.fillStyle = ctx.strokeStyle = c; this._c = c;
      if (fa) { ctx.globalAlpha = Math.min(1, fa * d); ctx.fill(); }
      if (sa) { ctx.globalAlpha = Math.min(1, sa * d); ctx.lineWidth = 1; ctx.stroke(); }
    }
    crt(x, y, s, a, hot, lines, fpx) {
      const { acc, ink } = this, c = hot ? acc : ink;
      this.box(x - s / 2, y - s * 0.4, s, s * 0.7, s * 0.07, ink, a * 0.5, a * 0.06);
      this.box(x - s * 0.4, y - s * 0.32, s * 0.8, s * 0.5, s * 0.06, c, a * (hot ? 0.85 : 0.35), a * (hot ? 0.18 : 0.05));
      this.box(x - s * 0.08, y + s * 0.3, s * 0.16, s * 0.06, 1, ink, a * 0.4, 0);
      this.box(x - s * 0.28, y + s * 0.36, s * 0.56, s * 0.05, s * 0.02, ink, a * 0.45, 0);
      if (lines) { const px = fpx || Math.max(9, s * 0.1), n = lines.length; lines.forEach((l, i) => this.g(l, x, y - s * 0.07 + (i - (n - 1) / 2) * px * 1.25, c, a * (hot ? 1 : 0.7), px, hot)); }
    }
    erase(pts) {
      const h = hull2d(pts), ctx = this.ctx; if (h.length < 3) return;
      ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 0.93; ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.moveTo(h[0][0], h[0][1]); for (let k = 1; k < h.length; k++) ctx.lineTo(h[k][0], h[k][1]); ctx.closePath(); ctx.fill(); ctx.restore();
      this._c = null; this._f = null;
    }
    brainCells(cx, cy, R, cell) {
      const out = [];
      for (let y = cy - R; y < cy + R; y += cell) for (let x = cx - R * 1.1; x < cx + R * 1.1; x += cell) { const nx = (x - cx) / R, ny = (y - cy) / R, k = brainIn(nx, ny); if (k) out.push({ x, y, k, f: brainFold(nx, ny, k), v: 0, id: out.length }); }
      return out;
    }
    dim(x, y) {
      const dx = (x - this.W / 2) / (this.W * 0.27), dy = (y - this.H / 2) / (this.H * 0.12);
      const d = dx * dx + dy * dy; return d >= 1 ? 1 : 0.22 + 0.78 * d;
    }
    draw(dt) {
      const ctx = this.ctx; if (!ctx) return;
      ctx.clearRect(0, 0, this.W, this.H); this._f = this._c = null;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const t = this.t, W = this.W, H = this.H;
      const tx = this.m.on ? this.m.x : W / 2 + W * 0.28 * Math.cos(t * 0.23), ty = this.m.on ? this.m.y : H / 2 + H * 0.22 * Math.sin(t * 0.31);
      const k = dt ? Math.min(1, dt * 4) : 1;
      this.sm.x += (tx - this.sm.x) * k; this.sm.y += (ty - this.sm.y) * k;
      this.clicks = this.clicks.filter(c => t - c.t < 4);
      const fn = this[this.key] || this.renegade_a;
      fn.call(this, t, dt || 0);
      ctx.globalAlpha = 1;
    }

    // RENEGADE A: combination dial. The outer ring follows the cursor; align the notch to unlock.
    renegade_a(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W / 2, cy = H / 2, R0 = Math.min(W * 0.4, H * 0.44);
      if (st.rot == null) { st.rot = 0.8; st.al = false; st.flash = -99; }
      const target = Math.atan2(this.sm.y - cy, this.sm.x - cx) + Math.PI / 2;
      st.rot += angDiff(target, st.rot) * (dt ? Math.min(1, dt * 3) : 1);
      const aligned = Math.abs(angDiff(st.rot, 0)) < 0.09;
      if (aligned && !st.al) st.flash = t; st.al = aligned;
      const fl = Math.exp(-(t - st.flash) * 1.4);
      for (let i = 0; i < 120; i++) { const a = i / 120 * TAU; this.g(i % 10 ? '·' : '1', cx + Math.cos(a) * R0 * 1.08, cy + Math.sin(a) * R0 * 1.08, ink, i % 10 ? 0.25 : 0.5, 12, false); }
      this.g('1', cx, cy - R0 * 1.17, acc, 0.95, Math.max(14, R0 * 0.06), true);
      this.g('▾', cx, cy - R0 * 1.12, acc, 0.9, Math.max(10, R0 * 0.04), true);
      [['T0', 155], ['T1', 125], ['T2', 55], ['T3', 25]].forEach(([s, d], i) => {
        const a = d * Math.PI / 180; this.label(s, cx + Math.cos(a) * R0 * 1.2, cy + Math.sin(a) * R0 * 1.2, i === 3 ? acc : ink, i === 3 ? 0.95 : 0.55, Math.max(12, R0 * 0.04), 'center');
      });
      const rings = [1, 0.88, 0.77, 0.67, 0.58];
      rings.forEach((rf, ri) => {
        const r = R0 * rf, px = Math.max(11, R0 * (0.058 - ri * 0.005)), n = Math.floor(TAU * r / (px * 0.95));
        const rot = ri === 0 ? st.rot : st.rot * (0.25 / (ri + 1)) + t * (0.05 + 0.03 * ri) * (ri % 2 ? -1 : 1);
        const flick = Math.floor(t * (0.4 + ri * 0.2));
        for (let i = 0; i < n; i++) {
          const a = i / n * TAU + rot - Math.PI / 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          if (ri === 0 && (i === 0 || i === 1 || i === n - 1)) { this.g(i === 0 ? '1' : '0', x, y, acc, 1, px * 1.15, true); continue; }
          const hot = fl > 0.05 && hash(i, ri, flick) > 0.35;
          this.g(bit(i, ri, ri ? flick : 3), x, y, hot ? acc : ink, (0.2 + 0.25 * (1 - ri / 5)) + (hot ? fl * 0.7 : 0), px, ri === 0);
        }
      });
      if (fl > 0.02) for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, r = R0 * (1.08 + (t - st.flash) * 0.5); this.g('1', cx + Math.cos(a) * r, cy + Math.sin(a) * r, acc, fl * 0.7, 13, false); }
    }

    // RENEGADE B: portcullis. Hover lifts the bars; packets pass where the gate is open and are stopped elsewhere.
    renegade_b(t, dt) {
      const { W, H, st, acc, ink } = this;
      const x0 = W * 0.1, x1 = W * 0.9, nb = Math.max(10, Math.round((x1 - x0) / Math.max(36, W / 24))), sp = (x1 - x0) / nb;
      const top = H * 0.08, bot = H * 0.64, px = clamp(sp * 0.42, 12, 20), rh = px * 0.92;
      if (!st.lift) { st.lift = new Float32Array(nb); st.p = []; st.spawn = 0; }
      for (let i = 0; i < nb; i++) {
        const x = x0 + (i + 0.5) * sp, tgt = (this.m.on ? 0.44 : 0.3) * H * Math.exp(-(((x - this.sm.x) / (W * 0.085)) ** 2));
        st.lift[i] += (tgt - st.lift[i]) * (dt ? Math.min(1, dt * 5) : 1);
      }
      for (let r = 0; r < 4; r++) {
        const y = top + (r + 0.5) * (bot - top) / 4;
        for (let x = x0; x < x1; x += px * 0.8) { const i = clamp(Math.floor((x - x0) / sp), 0, nb - 1); if (y < bot - st.lift[i] - rh) this.g('0', x, y, ink, 0.16, px * 0.8, false); }
      }
      for (let i = 0; i < nb; i++) {
        const x = x0 + (i + 0.5) * sp, b = bot - st.lift[i];
        for (let y = top; y < b; y += rh) this.g('1', x, y, ink, 0.5 + 0.2 * hash(i, Math.round(y), 2), px, true);
        this.g('1', x, b, acc, 0.95, px * 1.1, true);
      }
      for (let x = W * 0.04; x < W * 0.96; x += px * 0.8) { this.g('·', x, H * 0.9, ink, 0.25, px, false); }
      st.spawn += dt * 16;
      while (st.spawn > 1) { st.spawn--; st.p.push({ i: Math.floor(Math.random() * nb), y: H + 10, v: 70 + Math.random() * 90, s: 'go', a: 1 }); }
      for (const q of st.p) {
        const b = bot - st.lift[q.i] + rh * 0.8;
        if (q.s === 'go') { q.y -= q.v * dt; if (q.y <= b) { if (st.lift[q.i] > H * 0.22) q.s = 'pass'; else { q.s = 'block'; q.y = b; q.bt = this.t; } } }
        else if (q.s === 'pass') { q.y -= q.v * 1.4 * dt; if (q.y < -10) q.a = 0; }
        else { q.a -= dt * 1.2; }
      }
      st.p = st.p.filter(q => q.a > 0);
      for (const q of st.p) {
        const x = x0 + (q.i + 0.5) * sp;
        const c = q.s === 'block' ? acc : ink, a = q.s === 'go' ? 0.75 : q.s === 'pass' ? 0.95 : q.a;
        this.g('0', x, q.y, c, a, px, q.s !== 'go');
        if (q.s !== 'block') { this.g('0', x, q.y + rh, ink, a * 0.35, px * 0.9, false); this.g('·', x, q.y + rh * 2, ink, a * 0.2, px, false); }
        else { const f = q.a; this.g('·', x - px * 0.6, q.y + rh * 0.3, acc, f * 0.8, px, false); this.g('·', x + px * 0.6, q.y + rh * 0.3, acc, f * 0.8, px, false); }
      }
    }

    // SOJOURNER A: sonar scope. The sweep finds contacts; hover reads them, click pings.
    sojourner_a(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W / 2, cy = H / 2, R = Math.min(W * 0.44, H * 0.45);
      if (!st.c) st.c = Array.from({ length: 30 }, (_, i) => ({ r: R * (0.16 + 0.8 * Math.sqrt(hash(i, 1, 9))), a: hash(i, 2, 9) * TAU, lit: -99, id: i }));
      for (let k = 1; k <= 4; k++) { const r = R * k / 4, n = Math.floor(TAU * r / 14); for (let i = 0; i < n; i++) { const a = i / n * TAU; this.g('·', cx + Math.cos(a) * r, cy + Math.sin(a) * r, ink, k === 4 ? 0.4 : 0.2, 13, false); } }
      for (let d = 0; d < 360; d += 30) { const a = (d - 90) * Math.PI / 180; this.label(String(d).padStart(3, '0'), cx + Math.cos(a) * R * 1.08, cy + Math.sin(a) * R * 1.08, ink, 0.45, 12, 'center'); }
      for (let s = -R; s <= R; s += 16) { this.g('·', cx + s, cy, ink, 0.14, 12, false); this.g('·', cx, cy + s, ink, 0.14, 12, false); }
      const sw = wrap(t * 0.85 - Math.PI / 2);
      for (let k = 0; k < 26; k++) {
        const a = sw - k * 0.028, al = 0.9 * Math.exp(-k * 0.13), n = Math.floor(R / 15);
        for (let j = 1; j <= n; j++) this.g(bit(k, j, Math.floor(t * 6)), cx + Math.cos(a) * j * 15, cy + Math.sin(a) * j * 15, acc, al * (0.35 + 0.65 * j / n), 13, k === 0);
      }
      for (const c of st.c) if (Math.abs(angDiff(sw, c.a)) < 0.06) c.lit = t;
      for (const p of this.clicks) { const age = t - p.t, r = age * 420; for (let i = 0; i < 64; i++) { const a = i / 64 * TAU; this.g('·', p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, acc, Math.max(0, 0.8 - age * 0.4), 14, false); } for (const c of st.c) { const x = cx + Math.cos(c.a) * c.r, y = cy + Math.sin(c.a) * c.r; if (Math.abs(Math.hypot(x - p.x, y - p.y) - r) < 20) c.lit = t; } }
      if (this.m.on && Math.hypot(this.sm.x - cx, this.sm.y - cy) < R) { const a = Math.atan2(this.sm.y - cy, this.sm.x - cx), d = Math.hypot(this.sm.x - cx, this.sm.y - cy); for (let s = 16; s < d; s += 16) this.g('·', cx + Math.cos(a) * s, cy + Math.sin(a) * s, acc, 0.4, 13, false); }
      for (const c of st.c) {
        const x = cx + Math.cos(c.a) * c.r, y = cy + Math.sin(c.a) * c.r, near = this.m.on ? Math.max(0, 1 - Math.hypot(x - this.sm.x, y - this.sm.y) / 90) : 0;
        const b = Math.max(Math.exp(-(t - c.lit) * 0.45), near);
        if (b < 0.04) continue;
        this.g('1', x, y, acc, b, 16, true); this.g('1', x - 7, y + 9, acc, b * 0.7, 12, false); this.g('1', x + 7, y + 9, acc, b * 0.7, 12, false);
        if (near > 0.2) { this.g('[', x - 16, y + 3, ink, near, 22, false); this.g(']', x + 16, y + 3, ink, near, 22, false); this.label(bit(c.id, 1, 1) + bit(c.id, 2, 1) + bit(c.id, 3, 1) + bit(c.id, 4, 1) + ' · ' + Math.round(c.r / R * 100) + ' m', x + 24, y - 14, ink, near * 0.9, 12, 'left'); }
      }
    }

    // SOJOURNER B: ping field. The cursor sends sonar rings across the sea; rings reveal hidden assets.
    sojourner_b(t, dt) {
      const { W, H, st, acc, ink } = this, cell = clamp(W / 62, 18, 26), cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
      if (!st.mask) {
        st.mask = new Uint8Array(cols * rows); st.lit = new Float32Array(cols * rows).fill(-99); st.pings = []; st.next = 0;
        for (let b = 0; b < 14; b++) {
          const bx = hash(b, 1, 5) * cols, by = (0.12 + 0.8 * hash(b, 2, 5)) * rows, rx = 1.5 + 3 * hash(b, 3, 5), ry = 1 + 2 * hash(b, 4, 5);
          for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (((i - bx) / rx) ** 2 + ((j - by) / ry) ** 2 + 0.4 * (hash(i, j, b) - 0.5) < 1) st.mask[j * cols + i] = 1;
        }
      }
      if (t > st.next) { st.pings.push({ x: this.sm.x, y: this.sm.y, t }); st.next = t + (this.m.on ? 0.9 : 1.6); }
      for (const c of this.clicks) if (!c.used) { c.used = 1; st.pings.push({ x: c.x, y: c.y, t: c.t }); }
      st.pings = st.pings.filter(p => t - p.t < 3.2);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = (i + 0.5) * cell, y = (j + 0.5) * cell, idx = j * cols + i;
        let I = 0;
        for (const p of st.pings) { const age = t - p.t, d = Math.hypot(x - p.x, y - p.y); I = Math.max(I, Math.exp(-(((d - age * 330) / 20) ** 2)) * Math.exp(-age * 0.8)); }
        if (st.mask[idx] && I > 0.3) st.lit[idx] = t;
        const A = st.mask[idx] ? Math.exp(-(t - st.lit[idx]) * 0.35) : 0;
        if (A > 0.05) this.g('1', x, y, acc, 0.2 + 0.8 * A, cell * 0.66, A > 0.45);
        else if (I > 0.08) this.g(bit(i, j, Math.floor(t * 8)), x, y, ink, 0.1 + 0.75 * I, cell * 0.6, false);
        else { const b = 0.07 + 0.06 * Math.sin(i * 0.3 + j * 0.5 + t * 0.6); this.g(st.mask[idx] ? '·' : '0', x, y, ink, b, cell * 0.55, false); }
      }
      this.g('+', this.sm.x, this.sm.y, acc, 0.9, 22, false);
    }

    // API A: depth gauge. The needle follows the cursor across the priority scale.
    api_a(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W / 2, cy = H * 0.56, R = Math.min(W * 0.34, H * 0.42);
      const A0 = Math.PI * 5 / 6, SW = Math.PI * 4 / 3, ang = (v) => A0 + v / 100 * SW;
      if (st.v == null) { st.v = 60; st.h = []; }
      const tgt = this.m.on ? clamp((this.sm.x - W * 0.15) / (W * 0.7) * 100, 0, 100) : 58 + 38 * Math.sin(t * 0.32);
      st.v += (tgt - st.v) * (dt ? Math.min(1, dt * 2.5) : 1);
      const v = clamp(st.v + Math.sin(t * 11) * 0.35, 0, 100);
      st.h.unshift(v); st.h.length = Math.min(st.h.length, 8);
      for (let s = 0; s <= 100; s++) {
        const a = ang(s), major = s % 10 === 0, hot = s >= 80;
        this.g(major ? '1' : '·', cx + Math.cos(a) * R, cy + Math.sin(a) * R, hot ? acc : ink, major ? 0.8 : 0.35, major ? 16 : 13, major);
        if (s % 20 === 0) this.label(String(s), cx + Math.cos(a) * R * 1.12, cy + Math.sin(a) * R * 1.12, hot ? acc : ink, 0.6, 14, 'center');
      }
      [['P3', 0, 30, 0.14], ['P2', 30, 60, 0.26], ['P1', 60, 80, 0.4], ['P0', 80, 100, 0.85]].forEach(([lab, a0, a1, al], zi) => {
        for (let s = a0; s < a1; s += 1.6) { const a = ang(s); for (let r = 0; r < 2; r++) this.g(zi === 3 ? '1' : bit(Math.round(s * 10), r, 4), cx + Math.cos(a) * R * (0.9 - r * 0.055), cy + Math.sin(a) * R * (0.9 - r * 0.055), zi === 3 ? acc : ink, al, 12, zi === 3); }
        const am = ang((a0 + a1) / 2); this.label(lab, cx + Math.cos(am) * R * 0.74, cy + Math.sin(am) * R * 0.74, zi === 3 ? acc : ink, zi === 3 ? 0.95 : 0.5, 13, 'center');
      });
      st.h.forEach((hv, hi) => {
        const a = ang(hv), n = Math.floor(R * 0.84 / 13);
        for (let j = 1; j <= n; j++) this.g(j === n ? '1' : bit(j, hi, 6), cx + Math.cos(a) * j * 13, cy + Math.sin(a) * j * 13, j === n || hv >= 80 ? acc : ink, hi === 0 ? 0.35 + 0.6 * j / n : 0.12 * (1 - hi / 8), hi === 0 && j === n ? 20 : 14, hi === 0);
      });
      this.g('0', cx, cy, ink, 0.9, 22, true);
      const tier = v >= 80 ? 'P0' : v >= 60 ? 'P1' : v >= 30 ? 'P2' : 'P3';
      this.label(String(Math.round(v)), cx, cy + R * 0.36, v >= 80 ? acc : ink, 0.9, Math.max(28, R * 0.14), 'center');
      this.label(tier + ' · priority score', cx, cy + R * 0.36 + Math.max(28, R * 0.14) * 0.85, ink, 0.55, 13, 'center');
    }

    // API B: sounding lines. Each line is a vulnerability sounded to its score; the cursor sets the depth that matters.
    api_b(t, dt) {
      const { W, H, st, acc, ink } = this, N = Math.max(16, Math.round(W / 30)), cw = W / N, y0 = H * 0.16, maxD = H * 0.7, px = clamp(cw * 0.55, 11, 16);
      if (st.thr == null) st.thr = 70;
      const tgt = this.m.on ? clamp((this.sm.y - y0) / maxD * 100, 0, 100) : 62 + 22 * Math.sin(t * 0.27);
      st.thr += (tgt - st.thr) * (dt ? Math.min(1, dt * 3) : 1);
      for (let x = cw / 2; x < W; x += px * 0.8) this.g('~', x, y0 - px * 1.2 + Math.sin(x * 0.05 + t * 1.6) * 2, ink, 0.35, px, false);
      let hot = 0;
      for (let i = 0; i < N; i++) {
        const base = 100 * Math.pow(hash(i, 1, 21), 1.6), sc = clamp(base + 5 * Math.sin(t * 0.35 + i * 1.3), 2, 100);
        const x = (i + 0.5) * cw, d = sc / 100 * maxD, n = Math.floor(d / (px * 0.95)), isHot = sc >= st.thr;
        if (isHot) hot++;
        for (let k = 0; k < n; k++) this.g(bit(i, k, 7 + Math.floor(t * 0.5 + i)), x, y0 + k * px * 0.95, isHot ? acc : ink, isHot ? 0.3 + 0.55 * k / n : 0.1 + 0.25 * k / n, px, false);
        this.g(isHot ? '1' : '0', x, y0 + d, isHot ? acc : ink, isHot ? 1 : 0.5, px * 1.2, true);
      }
      const ty = y0 + st.thr / 100 * maxD;
      for (let x = 10; x < W - 10; x += 11) this.g('·', x, ty, acc, 0.75, 14, false);
      this.label('≥ ' + Math.round(st.thr) + '   ' + hot + ' to patch first', W - 24, ty - 16, acc, 0.95, 14, 'right');
    }

    // ANALYST A: oscilloscope. Traffic as a trace with heartbeat spikes; cursor sets gain and timebase.
    analyst_a(t, dt) {
      const { W, H, st, acc, ink, ctx } = this, mid = H * 0.5, amp = H * 0.17, step = 6, n = Math.ceil(W / step) + 1, pad = clamp(W * 0.05, 20, 72);
      if (!st.buf || st.buf.length !== n) { st.buf = new Float32Array(n); st.age = new Float32Array(n).fill(99); st.bx = 0; st.ht = 0; }
      const period = 1.9, sweep = 7;
      const sig = (tt) => {
        const ph = (tt % period) / period;
        return 0.16 * Math.sin(tt * 1.1) + 0.05 * Math.sin(tt * 2.7 + 1)
          + 1.0 * Math.exp(-(((ph - 0.42) / 0.014) ** 2)) - 0.34 * Math.exp(-(((ph - 0.445) / 0.018) ** 2))
          + 0.22 * Math.exp(-(((ph - 0.58) / 0.05) ** 2)) + 0.08 * Math.exp(-(((ph - 0.3) / 0.03) ** 2));
      };
      const prev = st.bx; st.bx = (st.bx + (dt || 0) * W / sweep) % W;
      const i0 = Math.floor(prev / step), i1 = Math.floor(st.bx / step);
      const write = (i) => { st.buf[i] = sig(t - (st.bx - i * step) / W * sweep * 0); st.age[i] = 0; };
      if (dt) { if (i1 >= i0) for (let i = i0; i <= i1; i++) write(i); else { for (let i = i0; i < n; i++) write(i); for (let i = 0; i <= i1; i++) write(i); } }
      else for (let i = 0; i < n; i++) { st.buf[i] = sig(t - (st.bx - i * step + (i * step > st.bx ? W : 0)) / W * sweep); st.age[i] = ((st.bx - i * step + W) % W) / W * sweep; }
      for (let i = 0; i < n; i++) st.age[i] += dt || 0;
      for (let x = pad; x <= W - pad; x += 14) this.g('·', x, mid, ink, 0.16, 11, false);
      for (const f of [-1, 1]) for (let x = pad; x <= W - pad; x += 28) this.g('·', x, mid + f * amp * 1.35, ink, 0.07, 10, false);
      const lens = this.m.on ? this.sm.x : -1e4;
      for (let i = 0; i < n; i++) {
        const x = i * step, y = mid - st.buf[i] * amp, fade = Math.exp(-st.age[i] / (sweep * 0.55));
        if (fade < 0.04) continue;
        const L = Math.exp(-(((x - lens) / 90) ** 2));
        const spike = Math.abs(st.buf[i]) > 0.35;
        this.g(spike ? '1' : '0', x, y, spike || L > 0.3 ? acc : ink, (spike ? 0.95 : 0.5) * fade + 0.4 * L * fade, (spike ? 14 : 12) + 4 * L, spike);
      }
      const by = mid - sig(t) * amp;
      ctx.shadowColor = acc; ctx.shadowBlur = 18; this.g('●', st.bx, by, acc, 1, 10, false); ctx.shadowBlur = 0;
      for (let y = mid - amp * 1.35; y <= mid + amp * 1.35; y += 12) this.g('·', st.bx, y, acc, 0.12, 11, false);
      const bpm = Math.round(60 / period);
      this.label(bpm + ' heartbeats / min', W - pad, mid + amp * 1.35 + 30, acc, 0.75, 13, 'right');
    }

    // ANALYST C: map rebuild. Packets traverse unseen links and the topology assembles itself; anomalous links pulse.
    analyst_c(t, dt) {
      const { W, H, st, acc, ink, ctx } = this, cx = W / 2, cy = H / 2, S = Math.min(W, H);
      if (!st.n || st.W !== W) {
        st.W = W; st.n = [{ x: cx, y: cy, gw: 2, k: 1, seen: 0, ip: '10.0.0.1' }]; st.e = [];
        const subs = 5;
        for (let s = 0; s < subs; s++) {
          const a = s / subs * TAU + 0.4, r = S * 0.3 * (W > H ? 1.35 : 1);
          const gx = cx + Math.cos(a) * r * (W / H > 1.4 ? 1.25 : 1), gy = cy + Math.sin(a) * r * 0.62;
          const gi = st.n.length; st.n.push({ x: gx, y: gy, gw: 1, k: 0, seen: -99, ip: '10.0.' + (s + 1) + '.1' }); st.e.push({ a: 0, b: gi, k: 0, seen: -99 });
          const m = 4 + Math.floor(hash(s, 1, 3) * 4);
          for (let j = 0; j < m; j++) { const aa = a + (j - (m - 1) / 2) * 0.42 + (hash(s, j, 4) - 0.5) * 0.2, rr = S * (0.1 + 0.07 * hash(s, j, 5)); const hi = st.n.length; st.n.push({ x: gx + Math.cos(aa) * rr * 1.3, y: gy + Math.sin(aa) * rr, gw: 0, k: 0, seen: -99, ip: '10.0.' + (s + 1) + '.' + (10 + j * 7) }); st.e.push({ a: gi, b: hi, k: 0, seen: -99 }); }
        }
        for (let q = 0; q < 4; q++) { const a = 1 + Math.floor(hash(q, 1, 9) * (st.n.length - 1)), b = 1 + Math.floor(hash(q, 2, 9) * (st.n.length - 1)); if (a !== b) st.e.push({ a, b, k: 0, seen: -99, x: 1 }); }
        st.n[0].seen = t; st.p = []; st.next = 0; st.an = -1; st.anT = -99; st.done = -1; st.raw = [];
      }
      const pos = (n, i) => [n.x + Math.sin(t * 0.3 + i) * 3, n.y + Math.cos(t * 0.27 + i * 1.3) * 3];
      // raw log stream drifting in toward the core
      if (Math.random() < dt * 14) { const side = Math.random() < 0.5 ? -10 : W + 10; st.raw.push({ x: side, y: Math.random() * H, d: side < 0 ? 1 : -1, id: Math.random() * 1e6 | 0 }); }
      for (const r of st.raw) { r.x += r.d * 40 * dt; r.y += (cy - r.y) * dt * 0.08; }
      st.raw = st.raw.filter(r => r.x > -20 && r.x < W + 20 && Math.abs(r.x - cx) > S * 0.05);
      for (const r of st.raw) this.g(bit(r.id, 1, 1), r.x, r.y, ink, 0.12, 11, false);
      if (t > st.next) {
        st.next = t + 0.55;
        const cand = st.e.filter(e => (st.n[e.a].k || st.n[e.b].k) && !(e.k && Math.random() < 0.6));
        const e = cand.length ? cand[Math.floor(Math.random() * cand.length)] : st.e[Math.floor(Math.random() * st.e.length)];
        const fwd = st.n[e.a].k ? true : false; st.p.push({ e, f: fwd, u: 0 });
      }
      if (st.an < 0 && t - st.anT > 6) { const known = st.e.map((e, i) => i).filter(i => st.e[i].k); if (known.length > 5) { st.an = known[Math.floor(Math.random() * known.length)]; st.anT = t; } }
      if (st.an >= 0 && t - st.anT > 3.5) { st.an = -1; st.anT = t; }
      for (const p of st.p) { p.u += dt * 0.7; if (p.u >= 1 && !p.done) { p.done = 1; const tgt = st.n[p.f ? p.e.b : p.e.a]; if (!tgt.k) { tgt.k = 1; tgt.seen = t; } if (!p.e.k) { p.e.k = 1; p.e.seen = t; } } }
      st.p = st.p.filter(p => p.u < 1.05);
      if (st.done < 0 && st.n.every(n => n.k)) st.done = t;
      const fadeAll = st.done > 0 ? clamp(1 - (t - st.done - 8) / 2, 0, 1) : 1;
      if (st.done > 0 && t - st.done > 10) { st.n = null; return; }
      let hov = -1; if (this.m.on) { let bd = 60; st.n.forEach((n, i) => { if (!n.k) return; const [x, y] = pos(n, i), d = Math.hypot(x - this.sm.x, y - this.sm.y); if (d < bd) { bd = d; hov = i; } }); }
      st.e.forEach((e, ei) => {
        if (!e.k) return;
        const [x1, y1] = pos(st.n[e.a], e.a), [x2, y2] = pos(st.n[e.b], e.b), L = Math.hypot(x2 - x1, y2 - y1), m = Math.floor(L / 12);
        const grow = clamp((t - e.seen) / 0.6, 0, 1), an = ei === st.an, hl = hov >= 0 && (e.a === hov || e.b === hov);
        const pulse = an ? 0.55 + 0.45 * Math.sin((t - st.anT) * 5) : 0;
        for (let q = 1; q < m * grow; q++) this.g('·', x1 + (x2 - x1) * q / m, y1 + (y2 - y1) * q / m, an || hl ? acc : ink, (an ? 0.4 + 0.5 * pulse : hl ? 0.7 : e.x ? 0.12 : 0.22) * fadeAll, 12, false);
      });
      for (const p of st.p) {
        const e = p.e, A = st.n[p.f ? e.a : e.b], B = st.n[p.f ? e.b : e.a], [x1, y1] = pos(A, 0), [x2, y2] = pos(B, 0), u = Math.min(1, p.u);
        const an = st.e.indexOf(e) === st.an;
        for (let k = 0; k < 3; k++) { const uu = u - k * 0.04; if (uu < 0) break; this.g(k ? '0' : '1', x1 + (x2 - x1) * uu, y1 + (y2 - y1) * uu, an ? acc : (e.k ? ink : acc), (k ? 0.3 : 0.85) * fadeAll * (an ? 1 : 0.85), 12, !k); }
      }
      st.n.forEach((n, i) => {
        if (!n.k) return;
        const [x, y] = pos(n, i), age = t - n.seen, f = clamp(age / 0.5, 0, 1), ring = Math.exp(-age * 1.6);
        const an = st.an >= 0 && (st.e[st.an].a === i || st.e[st.an].b === i), hl = i === hov;
        if (ring > 0.05) for (let q = 0; q < 14; q++) { const a = q / 14 * TAU, r = 8 + (1 - ring) * 22; this.g('·', x + Math.cos(a) * r, y + Math.sin(a) * r, acc, ring * 0.6, 10, false); }
        if (an) for (let q = 0; q < 16; q++) { const a = q / 16 * TAU + t, r = 18 + 3 * Math.sin(t * 4); this.g('·', x + Math.cos(a) * r, y + Math.sin(a) * r, acc, 0.8, 11, false); }
        this.g(n.gw ? '1' : '0', x, y, an || hl || ring > 0.3 ? acc : ink, (n.gw ? 0.95 : 0.7) * f * fadeAll, n.gw === 2 ? 24 : n.gw ? 19 : 14, n.gw > 0);
        if (hl) this.label(n.ip, x + 16, y - 14, acc, 0.95, 13, 'left');
      });
      if (st.an >= 0) { const e = st.e[st.an], [x1, y1] = pos(st.n[e.a], e.a), [x2, y2] = pos(st.n[e.b], e.b); this.label('anomaly · beaconing', (x1 + x2) / 2 + 14, (y1 + y2) / 2 - 16, acc, Math.min(1, (t - st.anT) * 2) * fadeAll, 13, 'left'); }
      const kn = st.n.filter(n => n.k).length;
      this.label(kn + ' / ' + st.n.length + ' hosts mapped', W - clamp(W * 0.05, 20, 72), H - 28, acc, 0.75, 13, 'right');
    }

    // ANALYST D: flow river. Each lane is a traffic flow drifting past; anomalous bursts are lifted out and labelled. Hover magnifies a flow.
    analyst_d(t, dt) {
      const { W, H, st, acc, ink, ctx } = this, lanes = 11, top = H * 0.2, bot = H * 0.8, lh = (bot - top) / (lanes - 1), sp = 15;
      if (!st.L) { st.L = Array.from({ length: lanes }, (_, i) => ({ v: 18 + 34 * hash(i, 1, 5), dens: 0.35 + 0.5 * hash(i, 2, 5), ph: hash(i, 3, 5) * 9, port: [443, 53, 123, 8443, 22, 80, 3478, 5228, 993, 1900, 4070][i] })); st.an = -1; st.anT = -99; st.anX = 0; }
      if (st.an < 0 && t - st.anT > 5) { st.an = 1 + Math.floor(Math.random() * (lanes - 2)); st.anT = t; st.anX = W * (0.35 + Math.random() * 0.3); }
      if (st.an >= 0 && t - st.anT > 5) { st.an = -1; st.anT = t; }
      const hovL = this.m.on ? Math.round((this.sm.y - top) / lh) : -9;
      for (let i = 0; i < lanes; i++) {
        const L = st.L[i], yb = top + i * lh, off = t * L.v, an = i === st.an, hl = Math.abs(i - hovL) <= 0;
        const k0 = Math.floor(-off / sp) - 1, k1 = k0 + Math.ceil(W / sp) + 2;
        for (let k = k0; k <= k1; k++) {
          const x = k * sp + off; if (x < -sp || x > W + sp) continue;
          const on = hash(k, i, 11) < L.dens; if (!on) continue;
          const y = yb + Math.sin(x * 0.006 + t * 0.4 + L.ph) * lh * 0.22;
          const edge = Math.min(1, x / (W * 0.12), (W - x) / (W * 0.12));
          let col = ink, a = 0.2 + 0.25 * L.dens, px = 12, b = false, yy = y;
          if (an) { const d = (x - st.anX) / (W * 0.08), g = Math.exp(-d * d), life = Math.min(1, (t - st.anT) * 1.2) * Math.min(1, (5 - (t - st.anT)) * 1.2); if (g > 0.05) { col = acc; a = 0.4 + 0.6 * g * life; px = 12 + 4 * g * life; b = g > 0.5; yy = y - g * life * lh * 0.9; } }
          if (hl && this.m.on) { const lx = Math.exp(-(((x - this.sm.x) / 110) ** 2)); px += 6 * lx; a = Math.min(1, a + 0.5 * lx); if (lx > 0.3 && col === ink) col = acc; }
          this.g(bit(k, i, 2), x, yy, col, a * Math.max(0, edge), px, b);
        }
        if (hl && this.m.on) this.label('flow ' + String(i + 1).padStart(2, '0') + '  ·  :' + L.port + '  ·  ' + Math.round(L.v * L.dens * 3) + ' pkt/s', clamp(this.sm.x + 18, 16, W - 260), yb - lh * 0.55, acc, 0.95, 13, 'left');
      }
      if (st.an >= 0) {
        const life = Math.min(1, (t - st.anT) * 1.2) * Math.min(1, (5 - (t - st.anT)) * 1.2), yb = top + st.an * lh - lh * 1.3;
        this.label('anomaly · ' + (8 + (st.an * 7) % 40) + '× baseline on :' + st.L[st.an].port, st.anX, yb - 10, acc, life, 13, 'center');
      }
    }

    // ANALYST E: waterfall. Traffic per port scrolls down like a spectrogram; anomalies stand out as bright streaks. Hover reads a column.
    analyst_e(t, dt) {
      const { W, H, st, acc, ink } = this, cw = clamp(W / 72, 14, 20), cols = Math.floor(W / cw), rh = cw * 0.95, rows = Math.ceil(H / rh) + 1;
      if (!st.rows || st.cols !== cols) { st.cols = cols; st.rows = []; st.acc = 0; st.base = Array.from({ length: cols }, (_, i) => 0.08 + 0.55 * Math.pow(hash(i, 1, 13), 3)); st.an = []; for (let r = 0; r < rows; r++) st.rows.push(this._wfRow(st, cols, t - r * 0.3)); st.off = 0; }
      st.off += (dt || 0) / 0.3 * rh;
      while (st.off >= rh) { st.off -= rh; st.rows.unshift(this._wfRow(st, cols, t)); if (st.rows.length > rows) st.rows.pop(); }
      if (Math.random() < (dt || 0) * 0.35) st.an.push({ c: Math.floor(Math.random() * cols), t, dur: 2 + Math.random() * 2 });
      st.an = st.an.filter(a => t - a.t < a.dur);
      const hc = this.m.on ? Math.floor(this.sm.x / cw) : -9;
      st.rows.forEach((row, r) => {
        const y = r * rh + st.off, fade = Math.max(0, 1 - y / H) ** 1.3;
        if (fade < 0.03) return;
        for (let i = 0; i < cols; i++) {
          const v = row.v[i], an = row.a[i], x = (i + 0.5) * cw, hl = i === hc;
          if (an) this.g('1', x, y, acc, (0.55 + 0.45 * v) * Math.max(fade, 0.25), cw * 0.8, true);
          else if (v > 0.06) this.g(v > 0.45 ? '1' : '0', x, y, hl ? acc : ink, (0.05 + 0.5 * v) * fade + (hl ? 0.25 * fade : 0), cw * 0.68, false);
        }
      });
      if (hc >= 0 && hc < cols) {
        const port = 1000 + ((hc * 7919) % 64000), anom = st.an.some(a => a.c === hc);
        this.label(':' + port + (anom ? '  ·  anomaly' : '  ·  normal'), clamp(this.sm.x + 16, 16, W - 200), clamp(this.sm.y - 16, 20, H - 20), anom ? acc : ink, 0.95, 13, 'left');
      }
    }
    _wfRow(st, cols, t) {
      const v = new Float32Array(cols), a = new Uint8Array(cols);
      for (let i = 0; i < cols; i++) { const b = st.base[i]; v[i] = clamp(b * (0.6 + 0.8 * Math.random()) + 0.12 * Math.sin(t * 0.4 + i * 0.3), 0, 1); }
      for (const an of (st.an || [])) { a[an.c] = 1; v[an.c] = 0.9; if (an.c + 1 < cols && Math.random() < 0.5) { a[an.c + 1] = 1; v[an.c + 1] = 0.6; } }
      return { v, a };
    }

    // ANALYST F: murmuration. Thousands of digits flock along a slow current; a few move against it and glow. The cursor parts the flock.
    analyst_f(t, dt) {
      const { W, H, st, acc, ink, ctx } = this, N = Math.round(clamp(W * H / 900, 400, 1100));
      if (!st.p || st.p.length !== N) { st.p = Array.from({ length: N }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, px: 0, py: 0, an: hash(i, 1, 17) > 0.986, id: i })); }
      const field = (x, y) => Math.sin(x * 0.0026 + t * 0.07) * 1.6 + Math.cos(y * 0.0034 - t * 0.05) * 1.6 + Math.sin((x - y) * 0.0012 + t * 0.03) * 1.2;
      for (const p of st.p) {
        p.px = p.x; p.py = p.y;
        let a = field(p.x, p.y) + (p.an ? Math.PI : 0), v = p.an ? 34 : 26 + 10 * hash(p.id, 2, 17);
        let vx = Math.cos(a) * v, vy = Math.sin(a) * v * 0.7;
        if (this.m.on) { const dx = p.x - this.sm.x, dy = p.y - this.sm.y, d2 = dx * dx + dy * dy, R = 140; if (d2 < R * R) { const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 160; vx += dx / d * f; vy += dy / d * f; } }
        p.x += vx * dt; p.y += vy * dt;
        if (p.x < -10) p.x += W + 20; if (p.x > W + 10) p.x -= W + 20; if (p.y < -10) p.y += H + 20; if (p.y > H + 10) p.y -= H + 20;
      }
      for (const p of st.p) {
        if (p.an) continue;
        const dens = 0.5 + 0.5 * Math.sin(field(p.x, p.y) * 1.7 + t * 0.2);
        this.g(bit(p.id, 3, 3), p.x, p.y, ink, 0.08 + 0.3 * dens, 10 + 3 * dens, false);
      }
      ctx.shadowColor = acc; ctx.shadowBlur = 12;
      for (const p of st.p) if (p.an) { const tw = 0.7 + 0.3 * Math.sin(t * 2 + p.id); this.g('1', p.x, p.y, acc, tw, 15, true); }
      ctx.shadowBlur = 0;
    }

    // ANALYST G: aurora. Curtains of digits ripple across the sky; a bright fold travels through where traffic breaks pattern. The cursor sways the curtains.
    analyst_g(t, dt) {
      const { W, H, st, acc, ink } = this, step = clamp(W / 120, 9, 13), curtains = 4;
      if (st.foldX == null) { st.foldX = -200; st.foldV = 0; st.next = 2; }
      if (t > st.next && st.foldX < -100) { st.foldX = -100; st.foldV = W / 9; st.fc = Math.floor(Math.random() * curtains); }
      if (st.foldX >= -100) { st.foldX += st.foldV * dt; if (st.foldX > W + 150) { st.foldX = -200; st.next = t + 4 + Math.random() * 3; } }
      for (let ci = 0; ci < curtains; ci++) {
        const base = H * (0.22 + ci * 0.13), ph = ci * 1.7;
        for (let x = 0; x <= W; x += step) {
          let sway = Math.sin(x * 0.004 + t * 0.25 + ph) * 40 + Math.sin(x * 0.011 - t * 0.4 + ph) * 14;
          if (this.m.on) { const d = (x - this.sm.x) / 220; sway += (this.sm.y - base) * 0.25 * Math.exp(-d * d); }
          const y0 = base + sway, len = H * (0.1 + 0.12 * (0.5 + 0.5 * Math.sin(x * 0.007 + t * 0.3 + ph * 2)));
          const fold = st.foldX >= -100 && ci === st.fc ? Math.exp(-(((x - st.foldX) / 70) ** 2)) : 0;
          const n = Math.floor(len / (step * 1.05));
          for (let j = 0; j < n; j++) {
            const u = j / n, y = y0 + j * step * 1.05, a = (1 - u) * (1 - u) * (0.1 + 0.18 * (1 - ci / curtains)) + fold * (1 - u) * 0.85;
            if (a < 0.03) continue;
            this.g(j === 0 ? '1' : bit(Math.round(x), j + ci * 31, Math.floor(t * 0.6)), x, y, fold > 0.25 ? acc : ink, a, step * (j === 0 ? 1 : 0.85), j === 0 && fold > 0.4);
          }
        }
      }
    }

    // ANALYST H: woven threads. Fine threads of digits connect hidden hosts and drift like silk; packets run along them, and one thread glows when it misbehaves. The cursor draws threads toward it.
    analyst_h(t, dt) {
      const { W, H, st, acc, ink, ctx } = this;
      if (!st.n || st.W !== W) {
        st.W = W; st.n = Array.from({ length: 9 }, (_, i) => ({ bx: (0.1 + 0.8 * hash(i, 1, 23)) * W, by: (0.15 + 0.7 * hash(i, 2, 23)) * H, ph: i * 1.3 }));
        st.e = []; for (let i = 0; i < st.n.length; i++) for (let j = i + 1; j < st.n.length; j++) if (hash(i, j, 24) > 0.55) st.e.push({ a: i, b: j, s: (hash(i, j, 25) - 0.5) * 0.9, sp: 0.08 + 0.1 * hash(i, j, 26), off: hash(i, j, 27) });
        st.an = -1; st.anT = -99;
      }
      if (st.an < 0 && t - st.anT > 4) { st.an = Math.floor(Math.random() * st.e.length); st.anT = t; }
      if (st.an >= 0 && t - st.anT > 4.5) { st.an = -1; st.anT = t; }
      const P = st.n.map(n => [n.bx + Math.sin(t * 0.12 + n.ph) * 30, n.by + Math.cos(t * 0.1 + n.ph * 1.4) * 22]);
      st.e.forEach((e, ei) => {
        const [x1, y1] = P[e.a], [x2, y2] = P[e.b], mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
        let qx = mx - dy * (e.s + 0.12 * Math.sin(t * 0.2 + ei)), qy = my + dx * (e.s + 0.12 * Math.sin(t * 0.2 + ei));
        if (this.m.on) { const d = Math.hypot(qx - this.sm.x, qy - this.sm.y), f = Math.exp(-((d / 260) ** 2)) * 0.6; qx += (this.sm.x - qx) * f; qy += (this.sm.y - qy) * f; }
        const L = Math.hypot(dx, dy) * 1.15, n = Math.floor(L / 11), an = ei === st.an, life = an ? Math.min(1, (t - st.anT) * 1.5) * Math.min(1, (4.5 - (t - st.anT)) * 1.5) : 0;
        const head = (t * e.sp + e.off) % 1;
        for (let k = 1; k < n; k++) {
          const u = k / n, w = 1 - u, x = w * w * x1 + 2 * w * u * qx + u * u * x2, y = w * w * y1 + 2 * w * u * qy + u * u * y2;
          const hd = Math.abs(u - head), pk = hd < 0.03 ? 1 - hd / 0.03 : 0;
          if (an && life > 0.05) this.g(bit(k, ei, Math.floor(t * 4)), x, y, acc, 0.35 + 0.55 * life, 12, false);
          else this.g(pk > 0 ? '1' : '·', x, y, pk > 0.5 ? acc : ink, pk > 0 ? 0.3 + 0.6 * pk : 0.14, pk > 0 ? 13 : 11, false);
        }
        if (an && life > 0.2) { const u = 0.5, w = 0.5, x = w * w * x1 + 2 * w * u * qx + u * u * x2, y = w * w * y1 + 2 * w * u * qy + u * u * y2; this.label('irregular cadence', x + 14, y - 14, acc, life, 13, 'left'); }
      });
      ctx.shadowColor = acc; ctx.shadowBlur = 10;
      P.forEach(([x, y], i) => this.g('0', x, y, '#f6efe4', 0.9, 18, true));
      ctx.shadowBlur = 0;
    }

    // ANALYST B: Lissajous. Two flows plotted against each other; cursor tunes the ratio and phase.
    analyst_b(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W / 2, cy = H / 2, A = Math.min(W * 0.4, H * 0.5), B = Math.min(W * 0.32, H * 0.4);
      if (st.rb == null) { st.rb = 2; st.ph = 0; }
      const trb = this.m.on ? 1 + this.sm.x / W * 4 : 2 + 0.6 * Math.sin(t * 0.08);
      const k = dt ? Math.min(1, dt * 1.5) : 1; st.rb += (trb - st.rb) * k;
      st.ph += ((this.m.on ? this.sm.y / H * Math.PI : 0) - st.ph) * k;
      for (let s = -A; s <= A; s += 18) this.g('·', cx + s, cy, ink, 0.14, 12, false);
      for (let s = -B; s <= B; s += 18) this.g('·', cx, cy + s, ink, 0.14, 12, false);
      const N = 760, head = (t * 110) % N, d = t * 0.5 + st.ph;
      for (let i = 0; i < N; i++) {
        const s = i / N * TAU, x = cx + A * Math.sin(3 * s + d), y = cy + B * Math.sin(st.rb * s);
        const age = (head - i + N) % N, b = 0.12 + 0.85 * Math.exp(-age / 80);
        this.g(age < 2 ? '1' : bit(i, 1, Math.floor(t * 2)), x, y, b > 0.45 ? acc : ink, b, age < 2 ? 18 : 12, age < 30);
      }
      this.label('X : Y  =  3 : ' + st.rb.toFixed(2), cx, cy + B + 40, ink, 0.55, 13, 'center');
    }
    // RENEGADE C: engine-order telegraph. The lever follows the cursor through tiers T0–T3.
    renegade_c(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W / 2, cy = H * 0.66, R = Math.min(W * 0.4, H * 0.52);
      if (st.lev == null) st.lev = Math.PI * 1.3;
      let tgt = Math.atan2(this.sm.y - cy, this.sm.x - cx); if (tgt > 0) tgt = this.sm.x < cx ? Math.PI : TAU; if (tgt < 0) tgt += TAU;
      tgt = clamp(tgt, Math.PI + 0.06, TAU - 0.06);
      st.lev += (tgt - st.lev) * (dt ? Math.min(1, dt * 4) : 1);
      const sec = clamp(Math.floor((st.lev - Math.PI) / (Math.PI / 4)), 0, 3);
      const names = ['T0  PASSIVE', 'T1  ACTIVE', 'T2  APPROVAL', 'T3  BLOCKED'], gates = ['Runs automatically', 'Runs automatically', 'Waits for an operator', 'Blocked unless authorized in writing'];
      for (let i = 0; i <= 90; i++) { const a = Math.PI + i / 90 * Math.PI; this.g(i % 10 ? '·' : '1', cx + Math.cos(a) * R * 1.07, cy + Math.sin(a) * R * 1.07, ink, i % 10 ? 0.3 : 0.6, 12, false); }
      for (let s = 0; s < 4; s++) {
        const a0 = Math.PI + s * Math.PI / 4, on = s === sec, hot = on && s === 3, pulse = hot ? 0.6 + 0.4 * Math.sin(t * 8) : 1;
        for (let r = 0; r < 5; r++) {
          const rr = R * (0.6 + r * 0.09), n = Math.floor(rr * Math.PI / 4 / 13);
          for (let i = 1; i < n; i++) { const a = a0 + i / n * Math.PI / 4; this.g(bit(i, r * 7 + s, on ? Math.floor(t * 3) : 1), cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, on ? acc : ink, on ? (0.45 + 0.4 * r / 5) * pulse : 0.12 + 0.05 * s, 13, on); }
        }
        for (let rr = R * 0.56; rr < R * 1.02; rr += 13) this.g('·', cx + Math.cos(a0) * rr, cy + Math.sin(a0) * rr, ink, 0.35, 12, false);
        const am = a0 + Math.PI / 8; this.label(names[s], cx + Math.cos(am) * R * 1.2, cy + Math.sin(am) * R * 1.2, on ? acc : ink, on ? 0.95 : 0.45, 13, 'center');
      }
      const n = Math.floor(R * 1.0 / 14);
      for (let j = 1; j <= n; j++) this.g(j === n ? '0' : '1', cx + Math.cos(st.lev) * j * 14, cy + Math.sin(st.lev) * j * 14, j === n ? acc : ink, 0.5 + 0.45 * j / n, j === n ? 26 : 15, true);
      this.g('0', cx, cy, ink, 0.95, 26, true);
      this.label(gates[sec], cx, cy + 44, sec === 3 ? acc : ink, 0.8, 15, 'center');
    }

    // RENEGADE D: compass with no-go sectors. The needle follows the cursor but cannot enter out-of-scope bearings.
    renegade_d(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W / 2, cy = H / 2, R = Math.min(W * 0.4, H * 0.42);
      const deg = Math.PI / 180, nogo = [[100, 150], [245, 290]];
      if (st.hd == null) { st.hd = 40; st.hit = -99; st.hs = -1; }
      let tgt = (Math.atan2(this.sm.y - cy, this.sm.x - cx) / deg + 90 + 360) % 360, blocked = -1;
      nogo.forEach(([a, b], i) => { if (tgt > a && tgt < b) { blocked = i; tgt = (tgt - a < b - tgt) ? a : b; } });
      if (blocked >= 0 && st.hs !== blocked) st.hit = t; st.hs = blocked;
      let d = ((tgt - st.hd + 540) % 360) - 180;
      const nh = (st.hd + d * (dt ? Math.min(1, dt * 4) : 1) + 360) % 360;
      if (!nogo.some(([a, b]) => nh > a && nh < b)) st.hd = nh;
      const fl = Math.exp(-(t - st.hit) * 2);
      const P = (b, r) => [cx + Math.cos((b - 90) * deg) * r, cy + Math.sin((b - 90) * deg) * r];
      for (let b = 0; b < 360; b += 5) { const [x, y] = P(b, R); this.g(b % 30 ? '·' : '1', x, y, ink, b % 30 ? 0.3 : 0.65, b % 30 ? 12 : 15, b % 30 === 0); }
      [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([s, b]) => { const [x, y] = P(b, R * 1.11); this.label(s, x, y, ink, 0.75, 16, 'center'); });
      nogo.forEach(([a, b], i) => {
        const on = blocked === i;
        for (let r = 0; r < 3; r++) for (let bb = a; bb <= b; bb += 2.2) { const [x, y] = P(bb, R * (0.86 - r * 0.06)); this.g(bit(Math.round(bb * 3), r, on ? Math.floor(t * 8) : 2), x, y, acc, (0.35 + (on ? 0.55 * fl + 0.2 : 0)) * (1 - r * 0.2), 12, on); }
        const [lx, ly] = P((a + b) / 2, R * 0.66); this.label('OUT OF SCOPE', lx, ly, acc, on ? 0.95 : 0.6, 12, 'center');
      });
      const n = Math.floor(R * 0.74 / 14);
      for (let j = -3; j <= n; j++) { if (!j) continue; const [x, y] = P(st.hd, j * 14); this.g(j > 0 ? '1' : '0', x, y, j > 0 ? (j === n ? acc : ink) : ink, j > 0 ? 0.45 + 0.5 * j / n : 0.4, j === n ? 22 : 15, j > 0); }
      this.g('0', cx, cy, ink, 0.95, 22, true);
      this.label('HDG ' + String(Math.round(st.hd)).padStart(3, '0') + '°  ·  ' + (blocked >= 0 ? 'gate holds' : 'in scope'), cx, cy + R * 0.42, blocked >= 0 ? acc : ink, 0.8, 14, 'center');
    }

    // API C: echo sounder. The seabed scrolls by; trenches are the vulnerabilities that matter. Cursor takes a sounding.
    api_c(t, dt) {
      const { W, H, st, acc, ink } = this, y0 = H * 0.22, span = H * 0.66, cell = clamp(W / 90, 12, 16);
      const depth = (x) => { const u = x * 0.004 + t * 0.12; let d = 38 + 16 * Math.sin(u * 1.7) + 10 * Math.sin(u * 4.3 + 1) + 5 * Math.sin(u * 9.1);
        for (let k = 0; k < 4; k++) { const c = ((k * 1.9 + 0.7) % 7.6), du = ((u % 7.6) + 7.6) % 7.6 - c; d += (34 + 8 * k) * Math.exp(-((du / 0.22) ** 2)); } return clamp(d, 4, 100); };
      for (let x = cell / 2; x < W; x += cell * 0.8) this.g('~', x, y0 + Math.sin(x * 0.04 + t * 1.8) * 2, ink, 0.4, cell, false);
      for (let x = cell / 2; x < W; x += cell * 0.75) {
        const d = depth(x), sy = y0 + d / 100 * span, hot = d >= 80;
        for (let y = y0 + cell * 1.2; y < sy - cell * 0.4; y += cell * 1.6) if (hash(Math.round(x), Math.round(y), 3) > 0.72) this.g('0', x, y, ink, 0.08, cell * 0.8, false);
        this.g('1', x, sy, hot ? acc : ink, hot ? 1 : 0.8, cell, true);
        for (let y = sy + cell; y < H - 6; y += cell) this.g(hash(Math.round(x), Math.round(y), 4) > 0.6 ? '·' : '0', x, y, hot ? acc : ink, (hot ? 0.35 : 0.14) * (1 - (y - sy) / (H - sy + 1)), cell * 0.8, false);
        if (hot && hash(Math.round(x / 40), 9, 9) > 0.5 && Math.abs(depth(x - cell * 0.75) - d) < 1.2 && d > depth(x + cell * 0.75)) this.label(String(Math.round(d)), x, sy + 22, acc, 0.95, 14, 'center');
      }
      const sx = clamp(this.sm.x, 20, W - 20), sd = depth(sx), sy = y0 + sd / 100 * span;
      this.g('1', sx, y0 - 14, ink, 0.95, 18, true); this.g('0', sx - 10, y0 - 6, ink, 0.8, 14, true); this.g('0', sx + 10, y0 - 6, ink, 0.8, 14, true);
      for (let y = y0 + 10; y < sy - 8; y += 12) this.g('·', sx, y, acc, 0.75, 14, false);
      for (let k = 0; k < 3; k++) { const ph = ((t * 0.9 + k / 3) % 1), r = ph * (sy - y0); for (let a = -0.5; a <= 0.5; a += 0.1) this.g('·', sx + Math.sin(a) * r, y0 + Math.cos(a) * r, acc, 0.6 * (1 - ph), 12, false); }
      const tier = sd >= 80 ? 'P0' : sd >= 60 ? 'P1' : sd >= 30 ? 'P2' : 'P3';
      this.label('depth ' + Math.round(sd) + '  ·  ' + tier, clamp(sx + 16, 16, W - 150), sy - 18, sd >= 80 ? acc : ink, 0.95, 15, 'left');
    }

    // API D: bathymetric chart. Contour lines of 0s; the deepest pits are the priorities. Hover reads the depth.
    api_d(t, dt) {
      const { W, H, st, acc, ink } = this, cell = clamp(W / 96, 11, 15);
      if (!st.pits) st.pits = Array.from({ length: 9 }, (_, i) => ({ x: 0.1 + 0.8 * hash(i, 1, 31), y: 0.15 + 0.75 * hash(i, 2, 31), d: 30 + 70 * Math.pow(hash(i, 3, 31), 0.8), s: 0.08 + 0.1 * hash(i, 4, 31), ph: i * 1.7 }));
      const P = st.pits.map(p => ({ x: (p.x + 0.015 * Math.sin(t * 0.2 + p.ph)) * W, y: (p.y + 0.015 * Math.cos(t * 0.17 + p.ph)) * H, d: p.d, s: p.s * Math.min(W, H) * 1.3 }));
      const f = (x, y) => { let v = 6; for (const p of P) v += p.d * Math.exp(-(((x - p.x) ** 2 + (y - p.y) ** 2) / (p.s * p.s))); return Math.min(100, v); };
      for (let y = cell / 2; y < H; y += cell) for (let x = cell / 2; x < W; x += cell * 0.8) {
        const v = f(x, y), fr = (v / 10) % 1;
        if (fr < 0.14 || fr > 0.94) this.g(v >= 80 ? '1' : '0', x, y, v >= 80 ? acc : ink, v >= 80 ? 0.85 : 0.14 + 0.5 * v / 100, cell * 0.85, v >= 80);
      }
      for (const p of P) { const v = f(p.x, p.y); if (v >= 60) this.label(String(Math.round(v)), p.x, p.y, v >= 80 ? acc : ink, 0.95, 15, 'center'); }
      const v = f(this.sm.x, this.sm.y), tier = v >= 80 ? 'P0' : v >= 60 ? 'P1' : v >= 30 ? 'P2' : 'P3';
      this.g('+', this.sm.x, this.sm.y, acc, 0.95, 24, false);
      this.label(Math.round(v) + '  ·  ' + tier, this.sm.x + 16, this.sm.y - 16, v >= 80 ? acc : ink, 0.95, 14, 'left');
    }
    // RENEGADE E: breach. A firewall of 1s; the cursor drills through it and the wall slowly re-forms.
    renegade_e(t, dt) {
      const { W, H, st, acc, ink } = this, cell = clamp(W / 64, 14, 20), x0 = W * 0.3, x1 = W * 0.7;
      const cols = Math.ceil((x1 - x0) / cell), rows = Math.ceil(H / cell);
      if (!st.hp || st.hp.length !== cols * rows) { st.hp = new Float32Array(cols * rows).fill(1); st.d = []; st.s = []; st.sp = 0; }
      const R = cell * 4.2, power = this.m.on ? 2.6 : 1.4;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const k = j * cols + i, x = x0 + (i + 0.5) * cell, y = (j + 0.5) * cell, d = Math.hypot(x - this.sm.x, y - this.sm.y);
        const was = st.hp[k];
        if (d < R) st.hp[k] = Math.max(0, was - dt * power * (1 - d / R) * (0.6 + hash(i, j, 1)));
        else st.hp[k] = Math.min(1, was + dt * 0.12);
        if (was > 0 && st.hp[k] === 0 && st.d.length < 260) for (let q = 0; q < 2; q++) st.d.push({ x, y, vx: 60 + Math.random() * 220, vy: (Math.random() - 0.5) * 160, a: 1 });
        const hp = st.hp[k];
        if (hp <= 0.02) continue;
        const crack = hp < 0.6;
        this.g(crack ? bit(i, j, Math.floor(t * 14)) : '1', x, y, crack ? acc : ink, crack ? 0.35 + 0.6 * (1 - hp) : 0.22 + 0.3 * hp, cell * 0.8, !crack);
      }
      st.sp += dt * 26;
      while (st.sp > 1) { st.sp--; st.s.push({ x: -10, y: Math.random() * H, v: 340 + Math.random() * 380, a: 1 }); }
      for (const p of st.s) {
        p.x += p.v * dt;
        if (p.x >= x0 && p.x < x1) { const i = Math.floor((p.x - x0) / cell), j = clamp(Math.floor(p.y / cell), 0, rows - 1); if (st.hp[j * cols + i] > 0.05) { st.hp[j * cols + i] = Math.max(0, st.hp[j * cols + i] - 0.05); p.a = 0; } }
        if (p.x > W + 10) p.a = 0;
        const thru = p.x > x1;
        for (let k = 0; k < 4; k++) this.g(k ? '0' : '1', p.x - k * cell * 0.7, p.y, thru ? acc : ink, (thru ? 0.95 : 0.6) * (1 - k / 4), cell * 0.75, k === 0);
      }
      st.s = st.s.filter(p => p.a > 0);
      for (const q of st.d) { q.x += q.vx * dt; q.y += q.vy * dt; q.a -= dt * 0.9; this.g(Math.random() > 0.5 ? '1' : '0', q.x, q.y, acc, q.a, cell * 0.6, false); }
      st.d = st.d.filter(q => q.a > 0);
      let open = 0; for (let k = 0; k < st.hp.length; k++) if (st.hp[k] < 0.05) open++;
      this.label('breach  ' + Math.round(open / st.hp.length * 100) + '%', x1 + cell, H - 28, acc, 0.85, 14, 'left');
    }

    // RENEGADE F: cracker. Columns of digits spin and lock into place left to right; hover forces a column to lock.
    renegade_f(t, dt) {
      const { W, H, st, acc, ink } = this, cols = Math.max(18, Math.round(W / 30)), cw = W / cols, rows = Math.ceil(H / (cw * 0.9)), rh = H / rows, px = clamp(cw * 0.62, 12, 20);
      if (!st.lock || st.lock.length !== cols) { st.lock = new Float32Array(cols).fill(-1); st.start = t; st.done = -1; }
      const el = t - st.start, rate = this.m.on ? 0.11 : 0.18;
      for (let i = 0; i < cols; i++) {
        if (st.lock[i] < 0 && (el > i * rate + hash(i, 1, 41) * 0.25)) st.lock[i] = t;
        const x = (i + 0.5) * cw;
        if (st.lock[i] < 0 && this.m.on && Math.abs(x - this.sm.x) < cw * 1.5) st.lock[i] = t;
      }
      if (st.done < 0 && st.lock.every(v => v >= 0)) st.done = t;
      if (st.done >= 0 && t - st.done > 2.2) { st.lock.fill(-1); st.start = t; st.done = -1; }
      const key = Math.floor(rows * 0.5), fl = st.done >= 0 ? Math.exp(-(t - st.done) * 1.5) : 0;
      for (let i = 0; i < cols; i++) {
        const x = (i + 0.5) * cw, L = st.lock[i] >= 0, since = L ? t - st.lock[i] : 0, sp = L ? 0 : 10 + 14 * hash(i, 2, 41);
        const off = L ? 0 : (t * sp * rh) % rh;
        for (let j = -1; j <= rows; j++) {
          const y = j * rh + rh / 2 + off, dist = Math.abs(j - key);
          if (L) {
            const a = j === key ? 1 : Math.max(0, 0.32 - dist * 0.04) * Math.min(1, since * 3);
            this.g(j === key ? bit(i, 99, 7) : bit(i, j, 7), x, j * rh + rh / 2, j === key || fl > 0.05 ? acc : ink, j === key ? 1 : a + fl * 0.5, j === key ? px * 1.25 : px, j === key);
          } else {
            this.g(bit(i, j, Math.floor(t * sp)), x, y, ink, (0.12 + 0.35 * Math.exp(-dist * 0.25)), px, false);
          }
        }
      }
      for (let i = 0; i < cols; i++) { const x = (i + 0.5) * cw; this.g('▸', x - cw * 0.5, key * rh + rh / 2, acc, i === 0 ? 0.9 : 0, px, false); }
      const n = st.lock.filter(v => v >= 0).length;
      this.label(st.done >= 0 ? 'key recovered  ·  ' + (st.done - st.start).toFixed(2) + ' s' : n + ' / ' + cols + ' bits', W - 28, H - 28, acc, 0.9, 14, 'right');
    }

    // RENEGADE G: vector swarm. Streams of 0/1 converge on the cursor target at speed; click fires a burst.
    renegade_g(t, dt) {
      const { W, H, st, acc, ink } = this, px = clamp(W / 80, 12, 18);
      if (!st.p) { st.p = []; st.sp = 0; st.hits = 0; st.hitT = -99; }
      const tx = this.sm.x, ty = this.sm.y;
      st.sp += dt * (this.m.on ? 46 : 28);
      const spawn = (n) => { for (let i = 0; i < n; i++) { const e = Math.floor(Math.random() * 4), u = Math.random(); const x = e === 0 ? -20 : e === 1 ? W + 20 : u * W, y = e === 2 ? -20 : e === 3 ? H + 20 : u * H; st.p.push({ x, y, v: 260 + Math.random() * 420, w: (Math.random() - 0.5) * 2.4, id: Math.floor(Math.random() * 1e6) }); } };
      while (st.sp > 1) { st.sp--; spawn(1); }
      for (const c of this.clicks) if (!c.used) { c.used = 1; spawn(80); }
      for (const p of st.p) {
        const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1, curve = Math.min(1, d / 400) * p.w;
        const ux = dx / d, uy = dy / d, vx = ux - uy * curve, vy = uy + ux * curve, vn = Math.hypot(vx, vy);
        p.px = p.x; p.py = p.y; p.x += vx / vn * p.v * dt; p.y += vy / vn * p.v * dt; p.d = d;
        if (d < 18) { p.dead = 1; st.hits++; st.hitT = t; }
      }
      st.p = st.p.filter(p => !p.dead && p.p !== 0);
      if (st.p.length > 420) st.p.splice(0, st.p.length - 420);
      for (const p of st.p) {
        const dx = p.x - (p.px ?? p.x), dy = p.y - (p.py ?? p.y), m = Math.hypot(dx, dy) || 1, near = Math.max(0, 1 - p.d / 260);
        for (let k = 0; k < 5; k++) this.g(k ? '0' : '1', p.x - dx / m * k * px * 0.75, p.y - dy / m * k * px * 0.75, near > 0.3 ? acc : ink, (0.25 + 0.6 * near) * (1 - k / 5), px, k === 0);
      }
      const fl = Math.exp(-(t - st.hitT) * 5), R = 26 + 6 * fl;
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + t * 1.5; this.g(i % 6 ? '·' : '1', tx + Math.cos(a) * R, ty + Math.sin(a) * R, acc, 0.6 + 0.4 * fl, 14, i % 6 === 0); }
      this.g('0', tx, ty, acc, 0.95, 20, true);
      this.label(st.hits.toLocaleString() + ' probes landed', tx + 40, ty - 30, acc, 0.85, 13, 'left');
    }
    // RENEGADE H: attack path. Hosts on a network map; Renegade probes, exploits and proves each, then pivots. Hover picks the next target.
    renegade_h(t, dt) {
      const { W, H, st, acc, ink } = this;
      if (!st.n) {
        st.n = []; for (let i = 0; i < 22; i++) st.n.push({ x: (0.08 + 0.84 * hash(i, 1, 51)) * W, y: (0.14 + 0.74 * hash(i, 2, 51)) * H, s: 0, id: i });
        st.e = []; st.n.forEach((a, i) => { const near = st.n.map((b, j) => [Math.hypot(a.x - b.x, a.y - b.y), j]).filter(([, j]) => j !== i).sort((p, q) => p[0] - q[0]).slice(0, 2); near.forEach(([, j]) => { if (!st.e.some(([p, q]) => (p === j && q === i))) st.e.push([i, j]); }); });
        st.cur = 0; st.n[0].s = 3; st.path = [0]; st.tgt = -1; st.ph = 0; st.found = 0;
      }
      const nb = (i) => st.e.filter(([a, b]) => a === i || b === i).map(([a, b]) => (a === i ? b : a));
      if (st.tgt < 0) {
        let cand = st.n.filter(n => n.s === 0 && st.path.some(p => nb(p).includes(n.id)));
        if (!cand.length) { st.n.forEach(n => n.s = 0); st.n[0].s = 3; st.path = [0]; st.cur = 0; cand = nb(0).map(i => st.n[i]); }
        if (this.m.on) cand.sort((a, b) => Math.hypot(a.x - this.sm.x, a.y - this.sm.y) - Math.hypot(b.x - this.sm.x, b.y - this.sm.y));
        st.tgt = cand[this.m.on ? 0 : Math.floor(hash(st.found, 3, 51) * cand.length)].id;
        st.from = st.path.find(p => nb(p).includes(st.tgt)); st.ph = 0;
      }
      st.ph += dt * (this.m.on ? 1.3 : 0.9);
      const T = st.n[st.tgt], F = st.n[st.from];
      if (st.ph > 1 && T.s < 1) T.s = 1; if (st.ph > 2 && T.s < 2) T.s = 2;
      if (st.ph > 3) { T.s = 3; st.path.push(T.id); st.found++; st.tgt = -1; }
      for (const [a, b] of st.e) {
        const A = st.n[a], B = st.n[b], own = A.s === 3 && B.s === 3, L = Math.hypot(B.x - A.x, B.y - A.y), n = Math.floor(L / 16);
        for (let k = 1; k < n; k++) this.g(own ? '1' : '·', A.x + (B.x - A.x) * k / n, A.y + (B.y - A.y) * k / n, own ? acc : ink, own ? 0.45 : 0.18, 12, false);
      }
      if (F && T && st.tgt >= 0) {
        const L = Math.hypot(T.x - F.x, T.y - F.y), n = Math.floor(L / 14), head = Math.min(1, st.ph) * n;
        for (let k = 1; k < head; k++) this.g(bit(k, st.tgt, Math.floor(t * 10)), F.x + (T.x - F.x) * k / n, F.y + (T.y - F.y) * k / n, acc, 0.5 + 0.5 * (k / head), 14, true);
      }
      for (const n of st.n) {
        const tg = n.id === st.tgt, s = n.s;
        if (tg && st.ph < 1) for (let k = 0; k < 2; k++) { const r = 14 + ((st.ph * 2 + k / 2) % 1) * 36; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; this.g('·', n.x + Math.cos(a) * r, n.y + Math.sin(a) * r, acc, 0.7 * (1 - r / 50), 12, false); } }
        if (tg && s === 1) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t * 6; this.g(bit(i, 2, Math.floor(t * 16)), n.x + Math.cos(a) * 20, n.y + Math.sin(a) * 20, acc, 0.9, 13, true); }
        this.g(s === 3 ? '1' : '0', n.x, n.y, s ? acc : ink, s ? 1 : 0.55, s === 3 ? 22 : 18, true);
        if (s === 3 || (tg && s === 2)) this.label(['', 'testing', 'proving', 'proven'][tg ? s : 3] + (s === 3 ? '' : ''), n.x + 16, n.y - 14, acc, tg ? 0.95 : 0.4, 12, 'left');
      }
      this.label(st.found + ' findings proven  ·  ' + st.path.length + ' hosts', W - 28, H - 28, acc, 0.9, 14, 'right');
    }

    // RENEGADE I: exploit & prove. Inputs are fired at a target; most bounce, one finds the flaw, proof is extracted into the report.
    renegade_i(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W * 0.5, cy = H * 0.5, R = Math.min(W, H) * 0.2, px = 15;
      if (!st.p) { st.p = []; st.ev = []; st.sp = 0; st.weak = Math.PI; st.crack = -99; st.n = 0; }
      const ox = this.m.on ? this.sm.x : cx - W * 0.38, oy = this.m.on ? this.sm.y : cy + Math.sin(t * 0.7) * H * 0.25;
      st.sp += dt * 22;
      while (st.sp > 1) { st.sp--; const a = Math.atan2(cy - oy, cx - ox) + (Math.random() - 0.5) * 0.7; st.p.push({ x: ox, y: oy, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, s: 0, a: 1, id: Math.random() * 1e6 | 0 }); }
      for (const p of st.p) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        const d = Math.hypot(p.x - cx, p.y - cy);
        if (p.s === 0 && d < R) {
          const ang = Math.atan2(p.y - cy, p.x - cx);
          if (Math.abs(angDiff(ang, st.weak)) < 0.22 && t - st.crack > 1.6) { p.s = 2; st.crack = t; st.n++; st.ev.unshift({ t, id: st.n }); st.ev.length = Math.min(st.ev.length, 6); }
          else { p.s = 1; const nx = (p.x - cx) / d, ny = (p.y - cy) / d, dot = p.vx * nx + p.vy * ny; p.vx -= 2 * dot * nx; p.vy -= 2 * dot * ny; p.vx *= 0.5; p.vy *= 0.5; }
        }
        if (p.s === 1) p.a -= dt * 1.6;
        if (p.s === 2) p.a = 0;
        if (p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40) p.a = 0;
      }
      st.p = st.p.filter(p => p.a > 0);
      if (st.wt == null) st.wt = t;
      if ((st.crack > 0 && t - st.crack > 2.4) || (t - st.wt > 3.5 && t - st.crack > 2.4)) { st.weak = Math.atan2(oy - cy, ox - cx) + (Math.random() - 0.5) * 0.6; st.wt = t; if (t - st.crack > 2.4) st.crack = -99; }
      const fl = Math.exp(-(t - st.crack) * 1.1);
      for (let r = R * 0.35; r <= R; r += px * 0.95) { const n = Math.floor(TAU * r / (px * 0.9)); for (let i = 0; i < n; i++) { const a = i / n * TAU + r * 0.01, near = Math.abs(angDiff(a, st.weak)) < 0.3 && fl > 0.05; this.g(bit(i, Math.round(r), near ? Math.floor(t * 12) : 5), cx + Math.cos(a) * r, cy + Math.sin(a) * r, near ? acc : ink, near ? 0.5 + 0.5 * fl : 0.18 + 0.25 * (r / R), px * 0.85, r > R - px); } }
      for (const p of st.p) for (let k = 0; k < 3; k++) { const m = Math.hypot(p.vx, p.vy) || 1; this.g(k ? '0' : '1', p.x - p.vx / m * k * 10, p.y - p.vy / m * k * 10, ink, p.a * 0.7 * (1 - k / 3), px * 0.85, k === 0); }
      if (fl > 0.05) { const ex = cx + Math.cos(st.weak) * R, ey = cy + Math.sin(st.weak) * R, k = Math.min(1, (t - st.crack) * 0.8), tx = W - 200, ty = H * 0.2; this.g('1', ex + (tx - ex) * k, ey + (ty - ey) * k, acc, 1, 20, true); }
      const rx = W - 230, ry = H * 0.16;
      this.label('REPORT', rx, ry, ink, 0.7, 13, 'left');
      st.ev.forEach((e, i) => { const age = t - e.t, a = Math.min(1, age * 1.2) * (1 - i * 0.12); this.label('F-' + String(e.id).padStart(3, '0') + '   proven   ' + ['crit', 'high', 'high', 'med'][e.id % 4], rx, ry + 28 + i * 24, i === 0 ? acc : ink, a, 14, 'left'); });
      this.g('+', ox, oy, acc, 0.9, 24, false);
    }

    // RENEGADE J: find → test → prove → report. A scan sweeps the estate; flagged items run through two gates and land in the report.
    renegade_j(t, dt) {
      const { W, H, st, acc, ink } = this, cell = clamp(W / 70, 13, 18), fx = W * 0.44, gx1 = W * 0.56, gx2 = W * 0.68, rx = W * 0.76;
      const cols = Math.floor(fx / cell), rows = Math.floor(H * 0.8 / cell), y0 = H * 0.12;
      if (!st.v) { st.v = new Float32Array(cols * rows).fill(-99); st.p = []; st.r = []; st.n = 0; }
      const sx = this.m.on && this.sm.x < fx ? this.sm.x : ((t * 0.18) % 1) * fx;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = (i + 0.5) * cell, y = y0 + (j + 0.5) * cell, k = j * cols + i, vul = hash(i, j, Math.floor(t / 9)) > 0.975, d = Math.abs(x - sx);
        if (vul && d < cell * 0.6 && t - st.v[k] > 4) { st.v[k] = t; if (st.p.length < 18) st.p.push({ x, y, ph: 0, sev: Math.floor(hash(i, j, 3) * 4) }); }
        const lit = Math.exp(-(t - st.v[k]) * 0.6);
        this.g(lit > 0.05 ? '1' : bit(i, j, 4), x, y, lit > 0.05 ? acc : ink, lit > 0.05 ? 0.3 + 0.7 * lit : 0.1 + 0.2 * Math.exp(-((d / (cell * 3)) ** 2)) * 3, cell * 0.72, lit > 0.5);
      }
      for (let j = 0; j < rows; j++) this.g('│', sx, y0 + (j + 0.5) * cell, acc, 0.5, cell, false);
      [[gx1, 'TEST'], [gx2, 'PROVE']].forEach(([gx, lab]) => { for (let y = y0; y < y0 + rows * cell; y += cell) this.g('·', gx, y, ink, 0.35, cell, false); this.label(lab, gx, y0 - 18, ink, 0.6, 13, 'center'); });
      this.label('FIND', fx / 2, y0 - 18, ink, 0.6, 13, 'center'); this.label('REPORT', rx, y0 - 18, ink, 0.6, 13, 'left');
      for (const p of st.p) {
        const tx = p.ph < 1 ? gx1 : p.ph < 2 ? gx2 : rx, slotY = y0 + 30 + (st.r.length % 14) * 26, ty = p.ph < 2 ? p.y : slotY;
        p.x += (tx - p.x) * Math.min(1, dt * 3); p.y += (ty - p.y) * Math.min(1, dt * 3);
        if (Math.abs(p.x - tx) < 4) { p.ph += dt * 1.4; if (p.ph >= 3) { p.done = 1; st.n++; st.r.unshift({ id: st.n, sev: p.sev, t }); st.r.length = Math.min(st.r.length, 14); } }
        const spin = p.ph % 1 < 0.9 && Math.abs(p.x - tx) < 4 && p.ph < 2;
        this.g(spin ? bit(p.ph * 30 | 0, 1, Math.floor(t * 18)) : '1', p.x, p.y, acc, 1, cell, true);
        if (spin) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 5; this.g('·', p.x + Math.cos(a) * 14, p.y + Math.sin(a) * 14, acc, 0.7, 12, false); }
      }
      st.p = st.p.filter(p => !p.done);
      st.r.forEach((r, i) => this.label('F-' + String(r.id).padStart(3, '0') + '  ' + ['critical', 'high', 'medium', 'low'][r.sev] + '  ✓ proven', rx, y0 + 30 + i * 26, i === 0 ? acc : ink, Math.min(1, (t - r.t) * 2) * (1 - i * 0.06), 14, 'left'));
    }
    // RENEGADE K: fault lines. A silk-like flow of digits; fractures run through it where weaknesses are found. Click seeds a fracture.
    renegade_k(t, dt) {
      const { W, H, st, acc, ink } = this, cell = clamp(W / 72, 12, 16);
      if (!st.cr) { st.cr = []; st.next = 0.5; }
      const field = (x, y) => Math.sin(x * 0.006 + t * 0.15) * 1.3 + Math.cos(y * 0.009 - t * 0.11) * 1.1 + Math.sin((x + y) * 0.004 + t * 0.07) * 0.8;
      const grow = (x, y, a, life, depth) => st.cr.push({ pts: [[x, y]], a, life, depth, born: t, speed: 260 + Math.random() * 160 });
      if (t > st.next) { grow(this.sm.x + (Math.random() - 0.5) * 80, this.sm.y + (Math.random() - 0.5) * 80, Math.random() * TAU, 1.2 + Math.random(), 0); st.next = t + (this.m.on ? 1.2 : 2.2); }
      for (const c of this.clicks) if (!c.used) { c.used = 1; for (let i = 0; i < 3; i++) grow(c.x, c.y, i / 3 * TAU + Math.random(), 1.6, 0); }
      for (const c of st.cr) {
        if (t - c.born < c.life) {
          const [x, y] = c.pts[c.pts.length - 1]; c.a += (Math.random() - 0.5) * 0.9 + 0.15 * Math.sin(field(x, y));
          const step = c.speed * dt; c.pts.push([x + Math.cos(c.a) * step, y + Math.sin(c.a) * step]);
          if (c.depth < 3 && Math.random() < dt * 2.2) grow(x, y, c.a + (Math.random() > 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.6), c.life * 0.55, c.depth + 1);
        }
      }
      st.cr = st.cr.filter(c => t - c.born < c.life + 3.5);
      if (st.cr.length > 90) st.cr.splice(0, st.cr.length - 90);
      const heat = new Map();
      for (const c of st.cr) { const fade = Math.max(0, 1 - Math.max(0, t - c.born - c.life) / 3.5); for (const [x, y] of c.pts) { const k = Math.floor(x / cell) + ',' + Math.floor(y / cell); heat.set(k, Math.max(heat.get(k) || 0, fade * (1 - c.depth * 0.18))); } }
      for (let y = cell / 2; y < H; y += cell) for (let x = cell / 2; x < W; x += cell * 0.8) {
        const f = field(x, y), ox = Math.cos(f) * 3, oy = Math.sin(f) * 3, b = 0.5 + 0.5 * Math.sin(f * 2.2 + t * 0.6);
        const h = heat.get(Math.floor(x / cell) + ',' + Math.floor(y / cell)) || 0;
        if (h > 0.05) this.g(bit(x | 0, y | 0, Math.floor(t * 10)), x + ox, y + oy, acc, 0.35 + 0.65 * h, cell * 0.85, h > 0.5);
        else this.g(b > 0.5 ? '1' : '0', x + ox, y + oy, ink, 0.05 + 0.2 * b * b, cell * 0.7, false);
      }
    }

    // RENEGADE L: interference. Probe and target emit waves; where they reinforce, a weakness lights up. The cursor moves the probe.
    renegade_l(t, dt) {
      const { W, H, st, acc, ink } = this, cell = clamp(W / 80, 11, 15);
      const s1 = { x: this.sm.x, y: this.sm.y }, s2 = { x: W * 0.5 + Math.cos(t * 0.13) * W * 0.12, y: H * 0.5 + Math.sin(t * 0.17) * H * 0.1 }, s3 = { x: W * 0.82 + Math.sin(t * 0.09) * 40, y: H * 0.22 };
      const k = 0.055, w = 2.2;
      for (let y = cell / 2; y < H; y += cell) for (let x = cell / 2; x < W; x += cell * 0.8) {
        const d1 = Math.hypot(x - s1.x, y - s1.y), d2 = Math.hypot(x - s2.x, y - s2.y), d3 = Math.hypot(x - s3.x, y - s3.y);
        const v = (Math.sin(d1 * k - t * w) + Math.sin(d2 * k - t * w * 1.07) + 0.7 * Math.sin(d3 * k * 0.8 - t * w * 0.9)) / 2.7;
        if (v > 0.78) this.g('1', x, y, acc, 0.4 + 2.6 * (v - 0.78), cell * 0.85, v > 0.88);
        else { const a = Math.max(0, v + 0.25); this.g(v > 0.2 ? '1' : '0', x, y, ink, 0.04 + 0.28 * a * a, cell * 0.72, false); }
      }
      [s1, s2, s3].forEach((s, i) => this.g(i ? '0' : '+', s.x, s.y, i ? ink : acc, 0.9, i ? 18 : 24, true));
    }

    // RENEGADE M: the sphere. An estate of hosts as a turning sphere of digits; a scan band passes over it and weak points ignite and are tagged. Cursor turns the sphere.
    renegade_m(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.38, N = 900;
      if (!st.pts) { st.pts = []; const ga = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = ga * i; st.pts.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r, weak: hash(i, 7, 61) > 0.975, lit: -99, i }); } st.yaw = 0; st.pit = 0.3; st.n = 0; st.tags = []; }
      const ty = this.m.on ? (this.sm.x / W - 0.5) * 2.4 : 0, tp = this.m.on ? (this.sm.y / H - 0.5) * 1.4 : 0.3 + 0.15 * Math.sin(t * 0.2);
      st.yaw += (t * 0.18 + ty - st.yaw) * Math.min(1, dt * 3 || 1); st.pit += (tp - st.pit) * Math.min(1, dt * 3 || 1);
      const cyw = Math.cos(st.yaw), syw = Math.sin(st.yaw), cp = Math.cos(st.pit), sp = Math.sin(st.pit);
      const band = Math.sin(t * 0.55) * 0.95;
      const proj = [];
      for (const p of st.pts) {
        const x1 = p.x * cyw + p.z * syw, z1 = -p.x * syw + p.z * cyw, y2 = p.y * cp - z1 * sp, z2 = p.y * sp + z1 * cp;
        const sx = cx + x1 * R, sy = cy + y2 * R;
        if (p.weak && z2 > 0 && Math.abs(y2 - band) < 0.04 && t - p.lit > 6) { p.lit = t; st.n++; st.tags.push({ p, t, id: st.n }); if (st.tags.length > 5) st.tags.shift(); }
        proj.push({ p, sx, sy, z: z2 });
      }
      proj.sort((a, b) => a.z - b.z);
      for (let x = cx - R * 1.15; x < cx + R * 1.15; x += 10) { const yy = cy + band * R; this.g('·', x, yy, acc, 0.4, 12, false); }
      for (const q of proj) {
        const depth = (q.z + 1) / 2, lit = Math.exp(-(t - q.p.lit) * 0.35), nearB = q.z > 0 ? Math.exp(-(((q.sy - (cy + band * R)) / 14) ** 2)) : 0;
        if (lit > 0.05) this.g('1', q.sx, q.sy, acc, 0.5 + 0.5 * lit, 14 + 8 * lit * depth, true);
        else this.g(bit(q.p.i, 1, Math.floor(t * 0.5 + q.p.i)), q.sx, q.sy, ink, 0.06 + 0.45 * depth * depth + 0.4 * nearB, 9 + 6 * depth, false);
      }
      for (const tg of st.tags) {
        const q = proj.find(o => o.p === tg.p); if (!q || q.z < -0.1) continue;
        const a = Math.max(0, 1 - (t - tg.t) / 6), side = q.sx > cx ? 1 : -1, ex = cx + side * (R * 1.3), ey = q.sy;
        const n = Math.floor(Math.abs(ex - q.sx) / 10); for (let k2 = 1; k2 < n; k2++) this.g('·', q.sx + (ex - q.sx) * k2 / n, q.sy, acc, a * 0.6, 12, false);
        this.label('F-' + String(tg.id).padStart(3, '0') + '  proven', ex + side * 8, ey, acc, a, 13, side > 0 ? 'left' : 'right');
      }
    }
    // RENEGADE N: constellations. A starfield of hosts; a search branches star to star from the cursor, drawing constellations and flaring weak stars.
    renegade_n(t, dt) {
      const { W, H, st, acc, ink } = this;
      if (!st.s) {
        st.s = []; for (let i = 0; i < 130; i++) st.s.push({ x: hash(i, 1, 71) * W, y: hash(i, 2, 71) * H, m: Math.pow(hash(i, 3, 71), 3), weak: hash(i, 4, 71) > 0.9, i, lit: -99, vis: -99 });
        st.adj = st.s.map(a => st.s.map((b, j) => [Math.hypot(a.x - b.x, a.y - b.y), j]).filter(([d, j]) => j !== a.i && d < Math.min(W, H) * 0.2).sort((p, q) => p[0] - q[0]).slice(0, 3).map(([, j]) => j));
        st.fr = []; st.edges = []; st.next = 0; st.n = 0;
      }
      for (let i = 0; i < 220; i++) { const x = hash(i, 8, 72) * W, y = hash(i, 9, 72) * H, tw = 0.5 + 0.5 * Math.sin(t * (0.5 + hash(i, 10, 72) * 2) + i); this.g('·', x, y, ink, 0.08 + 0.2 * tw, 10, false); }
      if (t > st.next) {
        let best = 0, bd = 1e9; st.s.forEach(s => { const d = Math.hypot(s.x - this.sm.x, s.y - this.sm.y); if (d < bd) { bd = d; best = s.i; } });
        st.fr.push({ i: best, t, gen: 0, run: t }); st.s[best].vis = t; st.next = t + (this.m.on ? 2.2 : 3.4);
      }
      for (const c of this.clicks) if (!c.used) { c.used = 1; st.next = 0; }
      const nf = [];
      for (const f of st.fr) {
        if (t - f.t < 0.45) { nf.push(f); continue; }
        if (f.gen > 7) continue;
        for (const j of st.adj[f.i]) { const s = st.s[j]; if (t - s.vis < 5) continue; s.vis = t; st.edges.push({ a: f.i, b: j, t, run: f.run }); if (s.weak) { s.lit = t; st.n++; s.id = st.n; } nf.push({ i: j, t, gen: f.gen + 1, run: f.run }); }
      }
      st.fr = nf.slice(-80); st.edges = st.edges.filter(e => t - e.t < 6);
      for (const e of st.edges) {
        const A = st.s[e.a], B = st.s[e.b], k = Math.min(1, (t - e.t) / 0.45), fade = Math.max(0, 1 - (t - e.t - 2) / 4), L = Math.hypot(B.x - A.x, B.y - A.y), n = Math.floor(L / 11);
        for (let q = 1; q < n * k; q++) this.g(q > n * k - 2 ? '1' : '·', A.x + (B.x - A.x) * q / n, A.y + (B.y - A.y) * q / n, acc, (q > n * k - 2 ? 0.9 : 0.4) * fade, q > n * k - 2 ? 13 : 12, false);
      }
      for (const s of st.s) {
        const v = Math.exp(-(t - s.vis) * 0.4), L = Math.exp(-(t - s.lit) * 0.3), px = 11 + s.m * 12;
        if (L > 0.04) {
          for (let r = 0; r < 2; r++) { const rr = 10 + r * 8 + (1 - L) * 30; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * 0.6; this.g('·', s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr, acc, L * 0.6, 11, false); } }
          this.g('1', s.x, s.y, acc, 1, px + 10 * L, true);
          if (L > 0.3) this.label('F-' + String(s.id).padStart(3, '0'), s.x + 18, s.y - 14, acc, L, 12, 'left');
        } else this.g(s.m > 0.4 ? '1' : '0', s.x, s.y, v > 0.1 ? acc : ink, 0.3 + 0.4 * s.m + 0.4 * v, px, s.m > 0.4);
      }
      this.label(st.n + ' found', W - 28, H - 28, acc, 0.85, 14, 'right');
    }

    // RENEGADE O: comet. Renegade is a comet through a system of orbiting hosts; as it passes, it sends branching probes that flare weak planets. The cursor steers it.
    renegade_o(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W * 0.5, cy = H * 0.52, S = Math.min(W, H);
      if (!st.pl) {
        st.pl = []; [0.16, 0.24, 0.32, 0.41, 0.5].forEach((r, oi) => { const n = 3 + oi; for (let k = 0; k < n; k++) st.pl.push({ r: r * S, a: k / n * TAU + oi, w: 0.25 / Math.sqrt(oi + 1) * (oi % 2 ? 1 : -1) * 0.6, weak: hash(oi, k, 81) > 0.55, lit: -99, oi }); });
        st.c = { x: -40, y: H * 0.3, vx: 160, vy: 40 }; st.tail = []; st.pr = []; st.n = 0;
      }
      for (let oi = 0; oi < 5; oi++) { const r = [0.16, 0.24, 0.32, 0.41, 0.5][oi] * S, n = Math.floor(TAU * r / 16); for (let i = 0; i < n; i++) { const a = i / n * TAU; this.g('·', cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.42, ink, 0.12, 11, false); } }
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t * 0.4; this.g(bit(i, 1, Math.floor(t * 2)), cx + Math.cos(a) * 14, cy + Math.sin(a) * 14, acc, 0.4, 12, false); }
      this.g('0', cx, cy, ink, 0.95, 26, true);
      const c = st.c, tx = this.m.on ? this.sm.x : cx + Math.cos(t * 0.21) * W * 0.42, ty = this.m.on ? this.sm.y : cy + Math.sin(t * 0.33) * H * 0.34;
      c.vx += ((tx - c.x) * 1.4 - c.vx * 0.9) * dt; c.vy += ((ty - c.y) * 1.4 - c.vy * 0.9) * dt; c.x += c.vx * dt; c.y += c.vy * dt;
      st.tail.unshift([c.x, c.y]); st.tail.length = Math.min(st.tail.length, 46);
      const P = st.pl.map(p => { p.a += p.w * dt; return { p, x: cx + Math.cos(p.a) * p.r, y: cy + Math.sin(p.a) * p.r * 0.42, z: Math.sin(p.a) }; });
      for (const q of P) if (Math.hypot(q.x - c.x, q.y - c.y) < S * 0.17 && !st.pr.some(r => r.q === q.p && t - r.t < 3)) st.pr.push({ q: q.p, t, x0: c.x, y0: c.y, br: [(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60] });
      st.pr = st.pr.filter(r => t - r.t < 3);
      for (const r of st.pr) {
        const q = P.find(o => o.p === r.q), k = Math.min(1, (t - r.t) / 0.6), fade = Math.max(0, 1 - (t - r.t - 0.8) / 2.2);
        if (k >= 1 && r.q.weak && t - r.q.lit > 4) { r.q.lit = t; st.n++; r.q.id = st.n; }
        const mx = (r.x0 + q.x) / 2 + r.br[0], my = (r.y0 + q.y) / 2 + r.br[1];
        for (let s = 0; s < k; s += 0.06) { const u = 1 - s, x = u * u * r.x0 + 2 * u * s * mx + s * s * q.x, y = u * u * r.y0 + 2 * u * s * my + s * s * q.y; this.g('·', x, y, acc, 0.55 * fade, 12, false); }
      }
      for (const q of P.sort((a, b) => a.z - b.z)) {
        const L = Math.exp(-(t - q.p.lit) * 0.35), d = 0.55 + 0.45 * (q.z + 1) / 2, px = (14 + q.p.oi * 1.5) * d;
        if (L > 0.05) { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, rr = 14 + (1 - L) * 26; this.g('·', q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr * 0.8, acc, L * 0.7, 11, false); } if (L > 0.3) this.label('F-' + String(q.p.id).padStart(3, '0') + '  proven', q.x + 18, q.y - 16, acc, L, 12, 'left'); }
        this.g(L > 0.05 ? '1' : '0', q.x, q.y, L > 0.05 ? acc : ink, L > 0.05 ? 1 : 0.35 + 0.4 * d, px + 8 * L, true);
      }
      st.tail.forEach(([x, y], i) => { if (!i) return; const f = 1 - i / st.tail.length; this.g(bit(i, 3, Math.floor(t * 12)), x + (Math.random() - 0.5) * i * 0.5, y + (Math.random() - 0.5) * i * 0.5, acc, f * 0.8, 10 + 8 * f, false); });
      this.g('1', c.x, c.y, '#fff6ea', 1, 24, true);
    }

    // RENEGADE P: galaxy. A spiral of digit-stars turns slowly; branching probe filaments propagate out from the core along its arms and ignite weak stars. Click seeds a burst.
    renegade_p(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W / 2, cy = H / 2, S = Math.min(W, H) * 0.52, tilt = 0.55;
      if (!st.st) {
        st.st = []; for (let i = 0; i < 1100; i++) { const arm = i % 3, r = Math.pow(hash(i, 1, 91), 0.7), a = arm / 3 * TAU + r * 4.2 + (hash(i, 2, 91) - 0.5) * (0.9 - r * 0.5); st.st.push({ r, a, i, weak: hash(i, 3, 91) > 0.985, lit: -99, m: hash(i, 4, 91) }); }
        st.fil = []; st.next = 0; st.n = 0;
      }
      const rot = t * 0.04 + (this.m.on ? (this.sm.x / W - 0.5) * 0.6 : 0);
      const pos = (r, a) => [cx + Math.cos(a + rot) * r * S, cy + Math.sin(a + rot) * r * S * tilt];
      const seed = (n) => { for (let k = 0; k < n; k++) { const arm = Math.floor(Math.random() * 3); st.fil.push({ r: 0.04, a: arm / 3 * TAU + 0.15, v: 0.16 + Math.random() * 0.08, life: 0, gen: 0, pts: [] }); } };
      if (t > st.next) { seed(2); st.next = t + 1.4; }
      for (const c of this.clicks) if (!c.used) { c.used = 1; seed(9); }
      const add = [];
      for (const f of st.fil) {
        f.life += dt;
        if (f.r < 1.05) { f.r += f.v * dt; f.a += (4.2 * f.v + (Math.random() - 0.5) * 1.6) * dt; f.pts.push([f.r, f.a]); if (f.pts.length > 60) f.pts.shift(); if (f.gen < 3 && Math.random() < dt * 0.8) add.push({ r: f.r, a: f.a + (Math.random() - 0.5) * 0.3, v: f.v * 0.9, life: 0, gen: f.gen + 1, pts: [] }); }
      }
      st.fil = st.fil.concat(add).filter(f => f.life < 8).slice(-60);
      for (const s of st.st) {
        const [x, y] = pos(s.r, s.a);
        if (s.weak && t - s.lit > 6) for (const f of st.fil) { if (f.r < 1.05 && Math.abs(f.r - s.r) < 0.025 && Math.abs(angDiff(f.a, s.a)) < 0.12) { s.lit = t; st.n++; s.id = st.n; break; } }
        const L = Math.exp(-(t - s.lit) * 0.3), core = Math.exp(-s.r * 3);
        if (L > 0.05) { this.g('1', x, y, acc, 1, 14 + 10 * L, true); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, rr = 10 + (1 - L) * 24; this.g('·', x + Math.cos(a) * rr, y + Math.sin(a) * rr, acc, 0.6 * L, 11, false); } if (L > 0.35) this.label('F-' + String(s.id).padStart(3, '0'), x + 16, y - 14, acc, L, 12, 'left'); }
        else this.g(s.m > 0.5 ? '1' : '0', x, y, ink, 0.08 + 0.3 * s.m * (1 - s.r * 0.5) + 0.35 * core, 9 + 5 * s.m + 6 * core, false);
      }
      for (const f of st.fil) { const fade = Math.max(0, 1 - Math.max(0, f.life - 5) / 3); f.pts.forEach(([r, a], i) => { const [x, y] = pos(r, a); const h = i === f.pts.length - 1; this.g(h ? '1' : '·', x, y, acc, (h ? 0.95 : 0.15 + 0.5 * i / f.pts.length) * fade, h ? 14 : 11, h); }); }
      this.g('0', cx, cy, '#fff6ea', 0.95, 22, true);
      this.label(st.n + ' found', W - 28, H - 28, acc, 0.85, 14, 'right');
    }
    // RENEGADE Q: mycelium. Hyphae of digits grow slowly through dark soil, branching toward weak nodes that bloom coral when reached.
    renegade_q(t, dt) {
      const { W, H, st, acc, ink } = this;
      if (!st.tips || st.reset) {
        st.reset = false; st.tr = []; st.tips = []; st.n = 0; st.born = t;
        st.nodes = Array.from({ length: 16 }, (_, i) => ({ x: (0.08 + 0.84 * Math.random()) * W, y: (0.12 + 0.76 * Math.random()) * H, got: -99, id: 0 }));
        for (let k = 0; k < 4; k++) { const x = (0.15 + 0.7 * Math.random()) * W, y = k % 2 ? H + 4 : -4; st.tips.push({ x, y, a: k % 2 ? -Math.PI / 2 : Math.PI / 2, gen: 0 }); }
        st.fade = 1;
      }
      for (let i = 0; i < 160; i++) { const x = hash(i, 1, 101) * W, y = hash(i, 2, 101) * H; this.g(bit(i, 3, Math.floor(t * 0.2 + i)), x, y, ink, 0.05 + 0.05 * Math.sin(t * 0.5 + i), 11, false); }
      const sp = 34;
      const add = [];
      for (const p of st.tips) {
        if (p.dead) continue;
        let tg = null, bd = W * 0.35;
        for (const n of st.nodes) { const d = Math.hypot(n.x - p.x, n.y - p.y); if (n.got < 0 && d < bd) { bd = d; tg = n; } }
        if (this.m.on) { const d = Math.hypot(this.sm.x - p.x, this.sm.y - p.y); if (d < bd) tg = { x: this.sm.x, y: this.sm.y, cursor: 1 }; }
        if (tg) p.a += angDiff(Math.atan2(tg.y - p.y, tg.x - p.x), p.a) * 0.9 * dt;
        p.a += (Math.random() - 0.5) * 2.2 * dt * 2;
        const nx = p.x + Math.cos(p.a) * sp * dt, ny = p.y + Math.sin(p.a) * sp * dt;
        if (Math.hypot(nx - (p.lx ?? p.x), ny - (p.ly ?? p.y)) > 9) { st.tr.push({ x: nx, y: ny, t, gen: p.gen, ch: Math.random() > 0.5 ? '1' : '0' }); p.lx = nx; p.ly = ny; }
        p.x = nx; p.y = ny;
        for (const n of st.nodes) if (n.got < 0 && Math.hypot(n.x - p.x, n.y - p.y) < 10) { n.got = t; st.n++; n.id = st.n; }
        if (p.gen < 5 && Math.random() < dt * 0.35) add.push({ x: p.x, y: p.y, a: p.a + (Math.random() > 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.5), gen: p.gen + 1 });
        if (p.x < -30 || p.x > W + 30 || p.y < -30 || p.y > H + 30) p.dead = 1;
      }
      st.tips = st.tips.concat(add).filter(p => !p.dead).slice(-40);
      if (st.tr.length > 2600) st.tr.splice(0, st.tr.length - 2600);
      const age = t - st.born, done = st.nodes.every(n => n.got >= 0) || age > 50 || st.tips.length === 0;
      if (done) { st.fade -= dt * 0.25; if (st.fade <= 0) st.reset = true; }
      const F = Math.max(0, st.fade);
      for (const s of st.tr) { const fresh = Math.exp(-(t - s.t) * 0.5); this.g(s.ch, s.x, s.y, fresh > 0.15 ? acc : ink, (0.2 + 0.3 * (1 - s.gen / 6) + 0.5 * fresh) * F, 11 + 3 * (1 - s.gen / 6), false); }
      for (const p of st.tips) this.g('1', p.x, p.y, acc, 0.95 * F, 14, true);
      for (const n of st.nodes) {
        if (n.got < 0) { this.g('0', n.x, n.y, ink, (0.25 + 0.1 * Math.sin(t * 1.2 + n.x)) * F, 16, false); continue; }
        const k = Math.min(1, (t - n.got) / 2.5), e = 1 - Math.pow(1 - k, 3);
        for (let r = 1; r <= 3; r++) { const m = 6 * r, rr = r * 9 * e; for (let i = 0; i < m; i++) { const a = i / m * TAU + r * 0.3 + t * 0.05 * r; this.g(r === 3 ? '·' : bit(i, r, n.id), n.x + Math.cos(a) * rr, n.y + Math.sin(a) * rr, acc, (0.85 - r * 0.2) * e * F, 13 - r, false); } }
        this.g('1', n.x, n.y, acc, F, 18, true);
        this.label('F-' + String(n.id).padStart(3, '0'), n.x + 30, n.y - 4, acc, 0.75 * e * F, 12, 'left');
      }
    }

    // RENEGADE R: lightning. A slow charged sky; stepped leaders fork down searching for ground until one meets the weak point and the path flashes.
    renegade_r(t, dt) {
      const { W, H, st, acc, ink } = this, gy = H * 0.9;
      if (!st.ld || st.reset) { st.reset = false; st.ld = [{ x: W * (0.25 + 0.5 * Math.random()), y: H * 0.14, par: -1, gen: 0, live: true }]; st.seg = []; st.hit = -1; st.flash = -99; st.step = 0; st.n = st.n || 0; }
      for (let x = 10; x < W; x += 15) for (let r = 0; r < 4; r++) { const y = H * 0.04 + r * 15 + Math.sin(x * 0.01 + t * 0.2 + r) * 6, b = 0.5 + 0.5 * Math.sin(x * 0.02 - t * 0.3 + r * 1.7); this.g(bit(x | 0, r, Math.floor(t * 0.5)), x, y, ink, (0.08 + 0.18 * b) * (1 - r * 0.18), 12, false); }
      const wx = this.m.on ? clamp(this.sm.x, W * 0.1, W * 0.9) : W * 0.5 + Math.sin(t * 0.13) * W * 0.3;
      if (st.wx == null) st.wx = wx; st.wx += (wx - st.wx) * Math.min(1, dt * 1.5);
      for (let x = 10; x < W; x += 13) this.g(Math.abs(x - st.wx) < 26 ? '0' : '·', x, gy, Math.abs(x - st.wx) < 26 ? acc : ink, Math.abs(x - st.wx) < 26 ? 0.8 : 0.25, 13, false);
      if (st.hit < 0) {
        st.step += dt;
        if (st.step > 0.09) {
          st.step = 0;
          const live = st.ld.map((l, i) => [l, i]).filter(([l]) => l.live);
          for (const [l, i] of live) {
            l.live = false;
            const branches = (l.gen < 14 && Math.random() < 0.28 && live.length < 7) ? 2 : 1;
            for (let b = 0; b < branches; b++) {
              const pull = (st.wx - l.x) * (0.04 + l.y / H * 0.12), nx = l.x + (Math.random() - 0.5) * 46 + pull, ny = l.y + 14 + Math.random() * 18;
              const j = st.ld.length; st.ld.push({ x: nx, y: ny, par: i, gen: l.gen + 1, live: ny < gy && Math.random() > (b ? 0.25 : 0.04) });
              st.seg.push([i, j]);
              if (ny >= gy - 8) { if (Math.abs(nx - st.wx) < 60) { st.hit = j; st.flash = t; st.n++; } }
            }
          }
          if (!st.ld.some(l => l.live) && st.hit < 0) st.reset = true;
        }
      }
      const path = new Set(); if (st.hit >= 0) { let k = st.hit; while (k >= 0) { path.add(k); k = st.ld[k].par; } }
      const fl = st.hit >= 0 ? Math.exp(-(t - st.flash) * 0.9) : 0;
      if (fl > 0) { const g = this.ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,240,230,0)'); g.addColorStop(1, 'rgba(255,200,180,' + (0.08 * fl) + ')'); this.ctx.globalAlpha = 1; this.ctx.fillStyle = g; this.ctx.fillRect(0, 0, W, H); this._c = null; }
      for (const [a, b] of st.seg) {
        const A = st.ld[a], B = st.ld[b], on = path.has(a) && path.has(b), n = Math.max(2, Math.floor(Math.hypot(B.x - A.x, B.y - A.y) / 9));
        for (let q = 0; q <= n; q++) this.g(on ? '1' : (q % 2 ? '·' : '0'), A.x + (B.x - A.x) * q / n, A.y + (B.y - A.y) * q / n, on ? (fl > 0.6 ? '#fff6ea' : acc) : ink, on ? 0.5 + 0.5 * fl : (st.hit >= 0 ? 0.3 * (0.3 + fl) : 0.35), on ? 14 : 11, on);
      }
      if (st.hit >= 0) {
        const B = st.ld[st.hit]; for (let r = 0; r < 3; r++) { const rr = 10 + r * 12 + (1 - fl) * 30; for (let i = 0; i < 16; i++) { const a = Math.PI + i / 15 * Math.PI; this.g('·', B.x + Math.cos(a) * rr, gy + Math.sin(a) * rr * 0.5, acc, fl * 0.7, 11, false); } }
        this.label('F-' + String(st.n).padStart(3, '0') + '  proven', B.x + 16, gy - 20, acc, Math.min(1, fl * 2), 13, 'left');
        if (t - st.flash > 4) st.reset = true;
      }
    }

    // RENEGADE S: neural firing. A network of digit-neurons fires in gentle cascades; when one reaches the target, the whole path lights up.
    renegade_s(t, dt) {
      const { W, H, st, acc, ink } = this;
      if (!st.nu) {
        const cols = Math.max(10, Math.round(W / 70)), rows = Math.max(6, Math.round(H / 70)); st.nu = [];
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) st.nu.push({ x: (i + 0.5 + (hash(i, j, 111) - 0.5) * 0.7) / cols * W, y: (j + 0.5 + (hash(i, j, 112) - 0.5) * 0.7) / rows * H, f: -99, par: -1, run: -1 });
        st.ad = st.nu.map((a, i) => st.nu.map((b, j) => [Math.hypot(a.x - b.x, a.y - b.y), j]).filter(([d, j]) => j !== i).sort((p, q) => p[0] - q[0]).slice(0, 4).map(([, j]) => j));
        st.q = []; st.next = 0; st.run = 0; st.path = null; st.pt = -99; st.n = 0; st.tg = Math.floor(st.nu.length * 0.55);
      }
      for (let i = 0; i < st.nu.length; i++) for (const j of st.ad[i]) if (j > i) { const A = st.nu[i], B = st.nu[j], n = Math.floor(Math.hypot(B.x - A.x, B.y - A.y) / 12); for (let q = 1; q < n; q++) this.g('·', A.x + (B.x - A.x) * q / n, A.y + (B.y - A.y) * q / n, ink, 0.1, 11, false); }
      if (t > st.next) {
        let s = 0, bd = 1e9; st.nu.forEach((n, i) => { const d = Math.hypot(n.x - this.sm.x, n.y - this.sm.y); if (d < bd) { bd = d; s = i; } });
        if (s === st.tg) s = st.ad[s][0];
        st.run++; st.q.push({ i: s, at: t, par: -1, run: st.run }); st.next = t + (this.m.on ? 2.6 : 3.6);
        if (!this.m.on) { st.tg = Math.floor(Math.random() * st.nu.length); }
      }
      for (const c of this.clicks) if (!c.used) { c.used = 1; st.next = 0; }
      const keep = [];
      for (const e of st.q) {
        if (t < e.at) { keep.push(e); continue; }
        const n = st.nu[e.i]; if (n.run === e.run) continue;
        n.run = e.run; n.f = t; n.par = e.par;
        if (e.i === st.tg && !st.path) { const p = []; let k = e.i; while (k >= 0) { p.push(k); k = st.nu[k].par; } st.path = p; st.pt = t; st.n++; }
        for (const j of st.ad[e.i]) if (Math.random() < 0.62) keep.push({ i: j, at: t + 0.16 + Math.random() * 0.14, par: e.i, run: e.run });
      }
      st.q = keep.slice(-500);
      if (st.path && t - st.pt > 3.2) st.path = null;
      const pf = st.path ? Math.min(1, (t - st.pt) * 1.5) * Math.max(0, 1 - (t - st.pt - 2) / 1.2) : 0;
      if (st.path) for (let k = 0; k < st.path.length - 1; k++) { const A = st.nu[st.path[k]], B = st.nu[st.path[k + 1]], n = Math.floor(Math.hypot(B.x - A.x, B.y - A.y) / 9); for (let q = 0; q <= n; q++) this.g('1', A.x + (B.x - A.x) * q / n, A.y + (B.y - A.y) * q / n, acc, 0.85 * pf, 13, true); }
      st.nu.forEach((n, i) => {
        const f = Math.exp(-(t - n.f) * 2.2), tg = i === st.tg, onP = st.path && st.path.includes(i);
        if (f > 0.05) for (const j of st.ad[i]) { const B = st.nu[j]; if (B.par === i && B.f > n.f) { const k = Math.min(1, (t - n.f) / 0.2), m = Math.floor(Math.hypot(B.x - n.x, B.y - n.y) / 12); for (let q = 1; q < m * k; q++) this.g('·', n.x + (B.x - n.x) * q / m, n.y + (B.y - n.y) * q / m, ink, 0.5 * f, 11, false); } }
        this.g(f > 0.3 || onP ? '1' : '0', n.x, n.y, onP || (tg && pf > 0) ? acc : ink, onP ? 0.5 + 0.5 * pf : 0.25 + 0.7 * f, 15 + 6 * f, f > 0.3 || onP);
        if (tg) { for (let k = 0; k < 14; k++) { const a = k / 14 * TAU + t * 0.4, r = 18 + 3 * Math.sin(t * 2); this.g('·', n.x + Math.cos(a) * r, n.y + Math.sin(a) * r, acc, 0.6, 11, false); } }
      });
      if (st.path) { const T = st.nu[st.tg]; this.label('F-' + String(st.n).padStart(3, '0') + '  proven', T.x + 26, T.y - 14, acc, pf, 13, 'left'); }
    }
    // RENEGADE T: embers. Burn fronts creep through the field, racing along weak grain; charred patches slowly heal. Click to set a spark.
    renegade_t(t, dt) {
      const { W, H, st, acc, ink } = this, cell = clamp(W / 68, 12, 16), cols = Math.ceil(W / cell), rows = Math.ceil(H / cell), sp = Math.min(W, H) / 7;
      if (!st.seeds) { st.seeds = []; st.next = 0.3; }
      for (const c of this.clicks) if (!c.used) { c.used = true; st.seeds.push({ x: c.x, y: c.y, t }); }
      if (t > st.next) { st.seeds.push({ x: W * (0.1 + 0.8 * Math.random()), y: H * (0.15 + 0.7 * Math.random()), t }); st.next = t + 3.5 + Math.random() * 2; }
      st.seeds = st.seeds.filter(s => t - s.t < 11);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = (i + 0.5) * cell, y = (j + 0.5) * cell;
        const n = 0.5 + 0.5 * Math.sin(i * 0.31 + j * 0.17 + Math.sin(j * 0.23) * 2) * Math.cos(i * 0.11 - j * 0.27 + 0.7);
        let age = -1;
        for (const s of st.seeds) { const a = t - s.t - Math.hypot(x - s.x, y - s.y) / (sp * (0.3 + 1.4 * n)); if (a > 0 && (age < 0 || a < age)) age = a; }
        const near = Math.max(0, 1 - Math.hypot(x - this.sm.x, y - this.sm.y) / 110);
        if (age < 0) this.g(bit(i, j, Math.floor(t * 0.3 + n * 3)), x, y, ink, 0.1 + 0.08 * n + near * 0.25, cell * 0.7, false);
        else if (age < 0.7) this.g(bit(i, j, Math.floor(t * 8)), x, y, acc, 0.95 - age * 0.6, cell * 0.78, true);
        else if (age < 5) { const a = Math.exp(-(age - 0.7) * 1.4) * 0.6; if (a > 0.04) this.g('·', x, y, acc, a, cell * 0.8, false); }
        else this.g(bit(i, j, 7), x, y, ink, (0.1 + 0.08 * n) * Math.min(1, (age - 5) / 3), cell * 0.7, false);
      }
    }

    // RENEGADE U: harp. Strings of digits are plucked as the cursor crosses them; the weak string rings coral and keeps ringing.
    renegade_u(t, dt) {
      const { W, H, st, acc, ink } = this, N = Math.max(16, Math.round(W / 34)), sp = W / (N + 1), step = clamp(H / 40, 12, 16), top = H * 0.1, bot = H * 0.9, px = clamp(step * 0.8, 11, 14);
      if (!st.s || st.s.length !== N) { st.s = Array.from({ length: N }, () => ({ t: -99, a: 0, m: 1 })); st.weak = Math.floor(N * (0.2 + 0.6 * Math.random())); st.px = this.sm.x; st.found = -99; }
      const xa = Math.min(st.px, this.sm.x), xb = Math.max(st.px, this.sm.x);
      for (let i = 0; i < N; i++) {
        const x = (i + 1) * sp, s = st.s[i];
        if (x > xa && x <= xb && this.sm.y > top && this.sm.y < bot && t - s.t > 0.25) { s.t = t; s.a = clamp((xb - xa) * 0.6, 8, 26); s.m = 1 + Math.floor(Math.random() * 3); if (i === st.weak && st.found < 0) st.found = t; }
      }
      st.px = this.sm.x;
      if (st.found > 0 && t - st.found > 4.5) { st.weak = (st.weak + 3 + Math.floor(Math.random() * (N - 6))) % N; st.found = -99; }
      for (let i = 0; i < N; i++) {
        const s = st.s[i], x0 = (i + 1) * sp, age = t - s.t, weak = i === st.weak, ring = weak && st.found > 0 ? Math.exp(-(t - st.found) * 0.5) : 0;
        const amp = s.a * Math.exp(-age * (weak ? 0.45 : 1.4)), w = weak ? 9 : 6 + (i % 5), e = Math.min(1, amp / 14);
        for (let y = top; y <= bot; y += step) {
          const u = (y - top) / (bot - top), dx = amp * Math.sin(Math.PI * u * s.m) * Math.cos(age * w), hot = ring > 0.05;
          this.g(bit(i, Math.round(y), Math.floor(t * (0.5 + e * 6))), x0 + dx, y, hot ? acc : ink, hot ? 0.3 + 0.65 * ring : 0.14 + 0.5 * e, px, hot && ring > 0.4);
        }
      }
    }

    // RENEGADE V: prism. A beam of digits splits at the cursor into a fan of probes; the one that finds the hidden gap in the wall passes through in coral.
    renegade_v(t, dt) {
      const { W, H, st, acc, ink } = this, wx = W * 0.8, px = clamp(W / 80, 11, 15), gs = px * 1.1, gh = 26, sp = px * 0.9;
      if (st.gap == null) { st.gap = H * (0.25 + 0.5 * Math.random()); st.hit = -99; st.lock = 0; st.moveAt = 0; }
      if (st.moveAt && t > st.moveAt) { st.gap = H * (0.15 + 0.7 * Math.random()); st.moveAt = 0; }
      const P = { x: clamp(this.sm.x, W * 0.14, wx - 80), y: clamp(this.sm.y, H * 0.08, H * 0.92) }, S = { x: -10, y: H * 0.5 }, open = Math.exp(-(t - st.hit) * 0.8);
      const line = (x0, y0, x1, y1, c, a0, a1, seed, b) => {
        const L = Math.hypot(x1 - x0, y1 - y0), n = Math.min(260, Math.floor(L / sp)), sh = Math.floor(t * 60 / sp), off = (t * 60) % sp;
        for (let k = 0; k < n; k++) { const u = (k * sp + off) / L; if (u > 1) break; const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; if (y < -10 || y > H + 10) break; this.g(bit(seed, k - sh, 1), x, y, c, a0 + (a1 - a0) * u, px, b); }
      };
      for (let y = gs / 2; y < H; y += gs) { const g = Math.abs(y - st.gap) < gh && open > 0.1; for (let k = 0; k < 2; k++) this.g(g ? '0' : '1', wx + k * gs, y, g ? acc : ink, g ? 0.25 + 0.7 * open : 0.42, px, true); }
      line(S.x, S.y, P.x, P.y, ink, 0.2, 0.7, 0, false);
      const base = Math.atan2(P.y - S.y, P.x - S.x) * 0.5 + 0.35 * Math.sin(t * 0.21), spread = 0.35 + 0.25 * Math.sin(t * 0.37), R = 7;
      for (let r = 0; r < R; r++) {
        const a = base + (r / (R - 1) - 0.5) * spread * 2; if (Math.cos(a) < 0.15) continue;
        const yw = P.y + Math.tan(a) * (wx - P.x - gs * 0.5);
        if (Math.abs(yw - st.gap) < gh) {
          if (t > st.lock) { st.hit = t; st.lock = t + 3.4; st.moveAt = t + 3; }
          line(P.x, P.y, wx, yw, acc, 0.5, 0.95, r + 1, true); line(wx, yw, W + 10, yw + Math.tan(a) * (W - wx), acc, 0.95, 0.5, r + 11, true);
        } else line(P.x, P.y, wx - gs * 0.6, yw, ink, 0.45, 0.15, r + 1, false);
      }
      this.g('1', P.x, P.y, acc, 0.95, px * 1.5, true);
    }

    // API E: dunes. Ridges of digits roll slowly; the highest crests glint gold with their scores. The cursor sets the wind.
    api_e(t, dt) {
      const { W, H, st, acc, ink } = this, step = clamp(W / 80, 11, 14), layers = 6;
      st.ph = (st.ph || 0) + dt * (0.05 + (this.sm.x / W - 0.5) * 0.16);
      for (let L = 0; L < layers; L++) {
        const base = H * (0.36 + L * 0.105), amp = H * (0.05 + L * 0.018), f = 0.006 - L * 0.0006, ph = st.ph * (1 + L * 0.4) + L * 2.1;
        const hgt = (x) => { const u = x * f + ph; return 0.5 + 0.3 * Math.sin(u) + 0.15 * Math.sin(u * 2.3 + L) + 0.08 * Math.sin(u * 5.1 + 2 * L); };
        let prev = hgt(-step), cur = hgt(0);
        const fa = 0.12 + L * 0.05;
        for (let x = 0; x <= W; x += step) {
          const nx = hgt(x + step), y = base + amp - cur * amp * 2, score = clamp(cur * 10, 0, 9.9), hot = score > 8.2 && L >= 2;
          this.g(bit(Math.round(x), L, Math.floor(t * 0.4)), x, y, hot ? acc : ink, hot ? 0.9 : fa + 0.1, step * 0.9, hot);
          for (let k = 1; k < 4; k++) this.g(bit(Math.round(x), L * 9 + k, 1), x, y + k * step, ink, fa * (1 - k / 4) * 0.7, step * 0.8, false);
          if (hot && cur > prev && cur >= nx) this.label(score.toFixed(1), x, y - step * 1.4, acc, 0.95, Math.max(12, step), 'center');
          prev = cur; cur = nx;
        }
      }
    }

    // API F: sediment. Findings drift down and settle into strata by score; P0 sinks deepest in gold. The cursor stirs the water.
    api_f(t, dt) {
      const { W, H, st, acc, ink } = this, px = clamp(W / 80, 11, 15), top = H * 0.24, bot = H * 0.9;
      if (!st.p) { st.p = []; st.sp = 0; }
      st.sp += dt * 24;
      while (st.sp > 1) { st.sp--; const s = Math.pow(Math.random(), 1.5) * 10; st.p.push({ x: W * (0.12 + 0.84 * Math.random()), y: -10, s, ty: top + (bot - top) * (s / 10) + (Math.random() - 0.5) * 14, born: t, set: -1, id: Math.floor(Math.random() * 1e6) }); }
      for (const q of st.p) {
        if (q.set < 0) { if (q.y < q.ty) q.y = Math.min(q.ty, q.y + (36 + q.s * 9) * dt); else q.y += (q.ty - q.y) * dt * 3; q.x += Math.sin(t * 0.7 + q.born * 3) * 8 * dt; if (Math.abs(q.y - q.ty) < 1) q.set = t; }
        if (this.m.on) { const dx = q.x - this.sm.x, dy = q.y - this.sm.y, d = Math.hypot(dx, dy); if (d < 90) { const f = (1 - d / 90) * 140 * dt; q.x += dx / (d || 1) * f; q.y += dy / (d || 1) * f * 0.6; q.set = -1; } }
      }
      st.p = st.p.filter(q => q.set < 0 || t - q.set < 14);
      [['P3', 0, 4], ['P2', 4, 7], ['P1', 7, 9], ['P0', 9, 10]].forEach(([n, a, b], i) => this.label(n, W * 0.04, top + (bot - top) * (a + b) / 20, i > 1 ? acc : ink, i > 1 ? 0.9 : 0.5, 14, 'left'));
      for (const q of st.p) {
        const hi = q.s >= 7, fade = q.set < 0 ? 1 : Math.min(1, (14 - (t - q.set)) / 3);
        this.g(bit(q.id, 1, q.set < 0 ? Math.floor(t * 4) : 0), q.x, q.y, hi ? acc : ink, (hi ? 0.9 : q.set < 0 ? 0.3 : 0.42) * fade, px * (hi ? 1.05 : 0.9), hi && q.s >= 9);
      }
    }

    // API G: lens. A quiet field of findings; the lens magnifies them into scores and gold marks the ones that matter.
    api_g(t, dt) {
      const { W, H, ink, acc } = this, cell = clamp(W / 44, 18, 24), cols = Math.ceil(W / cell) + 1, rows = Math.ceil(H / cell), R = Math.min(W, H) * 0.21, lx = this.sm.x, ly = this.sm.y;
      let n = 0;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x0 = (i + (j % 2 ? 0 : 0.5)) * cell, y0 = (j + 0.5) * cell, sc = Math.pow(hash(i, j, 41), 2.4) * 10, hi = sc >= 8;
        const dx = x0 - lx, dy = y0 - ly, d = Math.hypot(dx, dy);
        if (d < R) {
          const u = d / R, f = 1.6 - 0.6 * u, x = lx + dx * f, y = ly + dy * f, size = 1 + 0.9 * (1 - u);
          if (hi) n++;
          if (u < 0.75) this.g(sc.toFixed(1), x, y, hi ? acc : ink, hi ? 0.95 : 0.55, cell * 0.4 * size, hi);
          else this.g(bit(i, j, 2), x, y, hi ? acc : ink, 0.35, cell * 0.5 * size, false);
        } else this.g(bit(i, j, Math.floor(t * 0.2 + hash(i, j, 3) * 5)), x0, y0, hi ? acc : ink, hi ? 0.28 : 0.14, cell * 0.5, false);
      }
      for (let k = 0; k < 72; k++) { const a = k / 72 * TAU; this.g('·', lx + Math.cos(a) * R * 1.02, ly + Math.sin(a) * R * 1.02, acc, 0.45, 14, false); }
      this.label(n + ' above 8.0', lx, ly + R + 22, acc, 0.9, 14, 'center');
    }

    // ANALYST I: kelp. Stalks of digits sway in a shared current; one stalk falls out of rhythm and glows. The cursor pushes the current.
    analyst_i(t, dt) {
      const { W, H, st, acc, ink } = this, N = Math.max(14, Math.round(W / 40)), step = clamp(H / 44, 11, 15);
      if (st.an == null || t - st.anT > 7) { st.an = st.an == null ? Math.floor(N * 0.65) : (st.an + 2 + Math.floor(Math.random() * (N - 3))) % N; st.anT = t; }
      const ag = t - st.anT, glow = Math.min(1, ag / 1.2, (7 - ag) / 1);
      for (let i = 0; i < N; i++) {
        const bx = (i + 0.5) * W / N + (hash(i, 1, 3) - 0.5) * 20, len = H * (0.45 + 0.35 * hash(i, 2, 3)), an = i === st.an, gl = an ? glow : 0, n = Math.floor(len / step);
        for (let k = 0; k < n; k++) {
          const u = k / n, y = H + 6 - k * step;
          let sw = Math.sin(t * 0.5 - u * 2.2 + bx * 0.004) * 38 * u * u + Math.sin(t * 1.1 - u * 4 + i) * 8 * u;
          if (an) sw = sw * (1 - gl) + gl * Math.sin(t * 1.9 + u * 3 + 2) * 46 * u * u;
          if (this.m.on) { const dx = bx - this.sm.x, dy = y - this.sm.y; sw += (dx < 0 ? -1 : 1) * 60 * u * Math.exp(-(dx * dx + dy * dy) / 26000); }
          const hot = gl > 0.3;
          this.g(bit(i, k, Math.floor(t * 0.5 + k * 0.1)), bx + sw, y, hot ? acc : ink, hot ? 0.3 + 0.65 * gl * (1 - u * 0.5) : 0.12 + 0.32 * (1 - u), step * (0.95 - u * 0.3), hot && k % 4 === 0);
        }
      }
    }

    // ANALYST J: bioluminescence. Plankton digits drift unseen; the cursor's wake lights them, and the anomalies pulse on their own.
    analyst_j(t, dt) {
      const { W, H, st, acc, ink } = this, N = Math.round(clamp(W * H / 1000, 350, 900));
      if (!st.p || st.p.length !== N) st.p = Array.from({ length: N }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, l: 0, an: hash(i, 4, 21) > 0.984, ph: hash(i, 5, 21) * TAU, id: i }));
      const vx = this.sm.x - (st.lx ?? this.sm.x), vy = this.sm.y - (st.ly ?? this.sm.y), sp = Math.hypot(vx, vy); st.lx = this.sm.x; st.ly = this.sm.y;
      for (const q of st.p) {
        q.x += (Math.sin(q.y * 0.006 + t * 0.15) * 10 + 6) * dt; q.y += Math.cos(q.x * 0.005 - t * 0.12) * 6 * dt;
        if (q.x > W + 10) q.x -= W + 20; if (q.y < -10) q.y += H + 20; if (q.y > H + 10) q.y -= H + 20;
        const d = Math.hypot(q.x - this.sm.x, q.y - this.sm.y);
        if (d < 80) { const f = 1 - d / 80; q.l = Math.min(1, q.l + sp * 0.05 * f); q.x += vx * 0.12 * f; q.y += vy * 0.12 * f; }
        q.l *= Math.exp(-dt * 0.8);
        if (q.an) { const p = 0.5 + 0.5 * Math.sin(t * 1.3 + q.ph); this.g(bit(q.id, 1, Math.floor(t * 2)), q.x, q.y, acc, 0.35 + 0.6 * p, 15, p > 0.6); }
        else this.g(q.l > 0.15 ? bit(q.id, 1, Math.floor(t * 2)) : '·', q.x, q.y, ink, 0.1 + 0.8 * q.l, 12 + 3 * q.l, false);
      }
    }

    // ANALYST K: eddy. Lanes of digits stream across and bend around the cursor; an eddy forms where flow turns irregular and glows.
    analyst_k(t, dt) {
      const { W, H, st, acc, ink } = this, lanes = Math.round(H / 24), lh = H / lanes, step = clamp(W / 90, 10, 13), R = 70;
      if (!st.e || t > st.next) { st.e = { x: W * (0.15 + 0.7 * Math.random()), y: H * (0.2 + 0.6 * Math.random()), t: st.e ? t : t - 1.5, port: [22, 445, 3389, 5353, 8080, 6667][Math.floor(Math.random() * 6)] }; st.next = t + 7.5; }
      const E = st.e, ea = t - E.t, es = ea < 6.5 ? Math.sin(Math.PI * ea / 6.5) : 0;
      for (let L = 0; L <= lanes; L++) {
        const y0 = L * lh;
        for (let x = 0; x <= W; x += step) {
          let px = x, y = y0 + Math.sin(x * 0.005 + t * 0.3 + L * 0.6) * 6;
          const dx = x - this.sm.x, dy = y - this.sm.y; y += R * R * dy / (dx * dx + dy * dy + R * R) * 0.9;
          let hot = 0;
          if (es > 0) { const qx = x - E.x, qy = y - E.y, k = Math.exp(-(qx * qx + qy * qy) / 9000) * es; if (k > 0.02) { const a = k * (2.5 + ea * 0.8), c = Math.cos(a), s = Math.sin(a); px = E.x + qx * c - qy * s; y = E.y + qx * s + qy * c; hot = k; } }
          this.g(bit(Math.floor(x / step - t * 3), L, 0), px, y, hot > 0.25 ? acc : ink, 0.14 + 0.1 * Math.sin(x * 0.01 + L) + hot * 0.8, step * 0.85, hot > 0.6);
        }
      }
      if (es > 0.3) this.label('irregular flow \u00b7 port ' + E.port, E.x + 100, E.y - 80, acc, Math.min(1, es * 1.3), 14, 'left');
    }

    // RENEGADE W: chain. A room of retro terminals; the breach hops between them at random and each screen flips to ACCESS GRANTED. Hover a terminal to make it next.
    renegade_w(t, dt) {
      const { W, H, st, acc, ctx } = this, cols = 6, rows = 4, s = Math.min(W / cols, H / rows) * 0.6, top = (h) => ({ x: h.x, y: h.y - s * 0.4 });
      if (!st.h) {
        st.h = [];
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) st.h.push({ x: (i + 0.5) * W / cols + (hash(i, j, 1) - 0.5) * W / cols * 0.3, y: (j + 0.55) * H / rows + (hash(i, j, 2) - 0.5) * H / rows * 0.2, b: -1, id: j * cols + i });
        st.reset = t || 0.001;
      }
      const hs = st.h;
      if (st.reset && t >= st.reset) { hs.forEach(h => h.b = -1); st.chain = []; st.cur = Math.floor(Math.random() * hs.length); hs[st.cur].b = t; st.reset = 0; st.hop = null; st.next = t + 1; }
      if (!st.hop && !st.reset && t > st.next) {
        const free = hs.filter(h => h.b < 0);
        if (free.length && st.chain.length < 10) {
          let to = free[Math.floor(Math.random() * free.length)];
          if (this.m.on) { const n = free.find(h => Math.abs(h.x - this.sm.x) < s * 0.5 && Math.abs(h.y - this.sm.y) < s * 0.4); if (n) to = n; }
          st.hop = { from: st.cur, to: to.id, t };
        } else st.reset = t + 3;
      }
      if (st.hop && t - st.hop.t > 0.9) { hs[st.hop.to].b = t; st.chain.push([st.hop.from, st.hop.to]); st.cur = st.hop.to; st.hop = null; st.next = t + 0.5 + Math.random() * 0.8; }
      const qp = (a, b, u) => { const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - 60, v = 1 - u; return { x: v * v * a.x + 2 * v * u * mx + u * u * b.x, y: v * v * a.y + 2 * v * u * my + u * u * b.y }; };
      ctx.setLineDash([3, 5]); ctx.lineWidth = 1.2; ctx.strokeStyle = acc; ctx.globalAlpha = 0.5;
      for (const [f, to] of st.chain || []) { const a = top(hs[f]), b = top(hs[to]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - 60, b.x, b.y); ctx.stroke(); }
      ctx.setLineDash([]);
      if (st.hop) { const a = top(hs[st.hop.from]), b = top(hs[st.hop.to]), u = Math.min(1, (t - st.hop.t) / 0.9); for (let k = 0; k < 8; k++) { const uu = u - k * 0.025; if (uu < 0) break; const p = qp(a, b, uu); this.g(bit(k, st.hop.to, Math.floor(t * 10)), p.x, p.y, acc, 0.95 - k * 0.11, 13, k === 0); } }
      const blink = Math.floor(t * 2) % 2, fl = st.reset ? 0.6 + 0.4 * Math.sin(t * 9) : 1;
      for (const h of hs) {
        const hot = h.b >= 0, age = t - h.b;
        const lines = hot ? (age < 0.5 ? ['> ' + [0, 1, 2, 3, 4].map(k => bit(h.id, k, Math.floor(t * 20))).join('')] : ['ACCESS', 'GRANTED']) : ['login:', blink ? '_' : ' '];
        this.crt(h.x, h.y, s, hot ? fl : 0.55, hot, lines);
      }
    }

    // RENEGADE X: monitor wall. A wall of terminals scrolling bits; the breach spreads from screen to neighbouring screen until most are owned, then resets. Hover infects a screen.
    renegade_x(t, dt) {
      const { W, H, st } = this, s = clamp(W / 13, 56, 80), cw = s * 1.1, ch = s * 0.88, cols = Math.ceil(W / cw) + 1, rows = Math.ceil(H / ch) + 1, N = cols * rows;
      const pos = (k) => { const i = k % cols, j = Math.floor(k / cols); return { x: i * cw + (j % 2 ? cw / 2 : 0) - cw * 0.25, y: j * ch + ch * 0.2 }; };
      if (!st.b || st.b.length !== N) { st.b = new Float32Array(N).fill(-1); st.reset = t || 0.001; st.sp = 0; st.n = 0; }
      if (st.reset && t >= st.reset) { st.b.fill(-1); st.b[Math.floor(Math.random() * N)] = t; st.n = 1; st.reset = 0; }
      if (this.m.on) { let best = -1, bd = 1e9; for (let k = 0; k < N; k++) { const p = pos(k), d = Math.hypot(p.x - this.sm.x, p.y - this.sm.y); if (d < bd) { bd = d; best = k; } } if (bd < s * 0.5 && st.b[best] < 0) { st.b[best] = t; st.n++; } }
      st.sp = st.reset ? 0 : Math.min(3, st.sp + dt * 5);
      while (st.sp > 1) {
        st.sp--;
        for (let tr = 0; tr < 40; tr++) {
          const k = Math.floor(Math.random() * N); if (st.b[k] < 0 || t - st.b[k] < 0.5) continue;
          const i = k % cols, j = Math.floor(k / cols), o = j % 2 ? 1 : -1, d = [[1, 0], [-1, 0], [0, 1], [0, -1], [o, 1], [o, -1]][Math.floor(Math.random() * 6)], ni = i + d[0], nj = j + d[1];
          if (ni >= 0 && nj >= 0 && ni < cols && nj < rows) { const nk = nj * cols + ni; if (st.b[nk] < 0) { st.b[nk] = t; st.n++; } }
          break;
        }
      }
      if (!st.reset && st.n > N * 0.72) st.reset = t + 2.5;
      const msgs = ['ROOT', 'OWNED', 'OPEN', 'SHELL', '0DAY'], fl = st.reset ? 0.5 + 0.5 * Math.sin(t * 10) : 1;
      for (let k = 0; k < N; k++) {
        const p = pos(k), b = st.b[k], hot = b >= 0, age = t - b;
        const line = hot ? (age < 0.35 ? '\u2592\u2592\u2592' : msgs[Math.floor(hash(k, 3, 9) * msgs.length)]) : [0, 1, 2, 3].map(q => bit(k, q, Math.floor(t * 3 + hash(k, 1, 1) * 9))).join('');
        this.crt(p.x, p.y, s, hot ? (age < 0.35 ? 1 : 0.8 * fl) : 0.32, hot, [line], s * 0.15);
      }
    }

    // RENEGADE Y: daisy chain. Terminals at different depths joined by hanging cables; the breach runs down the chain, each screen typing as it connects. The cursor shifts the view.
    renegade_y(t, dt) {
      const { W, H, st, acc, ink, ctx } = this, N = 12, S = Math.min(W, H) / 600, STEP = 2.4;
      if (!st.h) { st.h = Array.from({ length: N }, (_, i) => { const gi = i % 4, gj = Math.floor(i / 4); return { x: W * (0.14 + gi * 0.24 + (hash(i, 1, 7) - 0.5) * 0.1), y: H * (0.22 + gj * 0.27 + (hash(i, 2, 7) - 0.5) * 0.08), z: 0.6 + 0.6 * hash(i, 3, 7) }; }); st.t0 = -99; }
      if (t - st.t0 > (N - 1) * STEP + 3) { st.ord = st.h.map((_, i) => i).sort(() => Math.random() - 0.5); st.t0 = t; }
      const el = t - st.t0, step = Math.floor(el / STEP), ph = el - step * STEP;
      const P = st.h.map(h => ({ x: h.x + (this.sm.x - W / 2) * 0.07 * (h.z - 0.9), y: h.y + (this.sm.y - H / 2) * 0.05 * (h.z - 0.9), s: 100 * h.z * S, z: h.z }));
      const base = (p) => ({ x: p.x, y: p.y + p.s * 0.41 });
      ctx.lineWidth = 1.4;
      for (let k = 0; k < N - 1; k++) {
        const a = base(P[st.ord[k]]), b = base(P[st.ord[k + 1]]), done = k < step, c1 = { x: a.x, y: a.y + 90 }, c2 = { x: b.x, y: b.y + 90 };
        ctx.globalAlpha = done ? 0.6 : 0.16; ctx.strokeStyle = done ? acc : ink; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, b.x, b.y); ctx.stroke();
        if (k === step && ph < 1.2) { const u = ph / 1.2; for (let q = 0; q < 7; q++) { const uu = u - q * 0.03; if (uu < 0) break; const p = cub(a, c1, c2, b, uu); this.g(bit(q, k, Math.floor(t * 12)), p.x, p.y - 6, acc, 0.95 - q * 0.12, 13, q === 0); } }
      }
      this._c = null;
      const order = st.h.map((_, i) => i).sort((a, b) => st.h[a].z - st.h[b].z);
      for (const i of order) {
        const r = st.ord.indexOf(i), p = P[i], reach = r === 0 ? -1 : (r - 1) * STEP + 1.2, a = el - reach;
        let lines, hot = false;
        if (a < 0) lines = [[0, 1, 2, 3, 4, 5].map(q => bit(i, q, Math.floor(t * 2 + i))).join('')];
        else if (a < 1 && r > 0) { const s = 'connecting...'; lines = [s.slice(0, Math.ceil(a * s.length))]; }
        else { hot = true; lines = ['BREACHED', 'node ' + String(r + 1).padStart(2, '0')]; }
        this.crt(p.x, p.y, p.s, Math.min(1, (0.45 + 0.4 * (p.z - 0.6) / 0.6) * (hot ? 1.6 : 1)), hot, lines);
      }
    }

    // API H: cables. Bundles of cable feed data into a mind; each arrival ripples through the folds and the whole brain grows brighter. The cables lean toward the cursor.
    api_h(t, dt) {
      const { W, H, st, acc, ink, ctx } = this, cx = W * 0.62, cy = H * 0.46, R = Math.min(W * 0.26, H * 0.36), cell = clamp(R / 15, 9, 13);
      if (!st.c || st.W2 !== W) {
        st.W2 = W; st.c = this.brainCells(cx, cy, R, cell); st.rip = []; st.L = 0.1; st.full = 0;
        const edge = st.c.filter(c => c.k === 1 && (c.x < cx - R * 0.55 || c.y > cy + R * 0.2));
        st.cab = Array.from({ length: 14 }, (_, i) => ({ y0: H * (0.08 + 0.84 * i / 13), e: edge[Math.floor(hash(i, 4, 3) * edge.length)], p: [], rate: 0.35 + 0.4 * hash(i, 5, 3) }));
      }
      ctx.lineWidth = 1.5; ctx.strokeStyle = ink;
      for (const cb of st.cab) {
        const a = { x: -10, y: cb.y0 }, c1 = { x: W * 0.28, y: cb.y0 + (this.sm.y - cb.y0) * 0.3 }, c2 = { x: cb.e.x - R * 0.7, y: cb.e.y }, b = cb.e;
        ctx.globalAlpha = 0.14; ctx.strokeStyle = ink; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, b.x, b.y); ctx.stroke(); this._c = null;
        if (Math.random() < cb.rate * dt) cb.p.push(0);
        cb.p = cb.p.map(u => u + dt * 0.3).filter(u => { if (u >= 1) { st.rip.push({ x: b.x, y: b.y, t }); if (!st.full) st.L = Math.min(1, st.L + 0.012); return false; } return true; });
        for (const u of cb.p) for (let q = 0; q < 6; q++) { const uu = u - q * 0.012; if (uu < 0) continue; const p = cub(a, c1, c2, b, uu); this.g(bit(q, Math.round(u * 100), 1), p.x, p.y, acc, 0.9 - q * 0.14, 12, q === 0); }
      }
      st.rip = st.rip.filter(r => t - r.t < 2.5);
      if (st.L >= 1 && !st.full) st.full = t;
      if (st.full && t - st.full > 3) { st.L = 0.15; st.full = 0; }
      const glow = st.full ? 0.5 + 0.5 * Math.sin((t - st.full) * 4) : 0;
      for (const c of st.c) {
        let I = 0; for (const r of st.rip) { const d = Math.hypot(c.x - r.x, c.y - r.y), age = t - r.t; I = Math.max(I, Math.exp(-(((d - age * 140) / 18) ** 2)) * Math.exp(-age * 1.2)); }
        const fold = c.f < 0.3, hot = I > 0.25 || (fold && glow > 0.4);
        this.g(bit(c.id, 1, Math.floor(t * 0.5)), c.x, c.y, hot ? acc : ink, (fold ? 0.22 + 0.5 * st.L : 0.07 + 0.22 * st.L) + I * 0.7, cell * (fold ? 0.85 : 0.72), fold && hot);
      }
    }

    // API I: roots. Roots grow down from the mind into a bed of raw data; digits are drawn up through them and light the folds as they arrive.
    api_i(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W * 0.5, cy = H * 0.33, R = Math.min(W * 0.2, H * 0.25), cell = clamp(R / 14, 9, 12), fy = H * 0.86;
      if (!st.c || st.W2 !== W) {
        st.W2 = W; st.c = this.brainCells(cx, cy, R, cell); st.seg = []; st.rip = []; st.p = []; st.L = 0.1; st.sp = 0;
        const br = (x, y, ang, len, d, par) => { const id = st.seg.length, nx = x + Math.cos(ang) * len, ny = y + Math.sin(ang) * len; st.seg.push({ x0: x, y0: y, x1: nx, y1: ny, d, par, id }); if (d < 4) { const s = 0.32 + 0.28 * hash(id, 1, 8); br(nx, ny, ang - s, len * 0.76, d + 1, id); br(nx, ny, ang + s, len * 0.76, d + 1, id); } };
        br(cx + R * 0.17, cy + R * 0.92, Math.PI / 2, (fy - cy - R) * 0.36, 0, -1);
        st.leaves = st.seg.map((s, i) => i).filter(i => st.seg[i].d === 4);
      }
      const sw = (d) => Math.sin(t * 0.5 + d * 0.8) * d * 2.5 + (this.m.on ? (this.sm.x - cx) * 0.012 * d : 0);
      const tips = [];
      for (const s of st.seg) {
        const x0 = s.x0 + sw(s.d), x1 = s.x1 + sw(s.d + 1), L = Math.hypot(x1 - x0, s.y1 - s.y0), n = Math.max(1, Math.floor(L / 9));
        for (let k = 0; k <= n; k++) { const u = k / n; this.g(bit(k, s.id, 1), x0 + (x1 - x0) * u, s.y0 + (s.y1 - s.y0) * u, ink, 0.14 + 0.06 * (4 - s.d), 13 - s.d, false); }
        if (s.d === 4) tips.push({ x: x1, y: s.y1 });
      }
      for (let x = 7; x < W; x += 14) for (let y = fy; y < H; y += 14) {
        let near = 0; for (const p of tips) near = Math.max(near, 1 - Math.hypot(x - p.x, y - p.y) / 60);
        this.g(bit(Math.round(x - t * 8), Math.round(y), Math.floor(t * 0.7)), x, y, near > 0.2 ? acc : ink, 0.1 + 0.6 * Math.max(0, near), 11, false);
      }
      st.sp += dt * 3;
      while (st.sp > 1) { st.sp--; let i = st.leaves[Math.floor(Math.random() * st.leaves.length)]; const path = []; while (i >= 0) { path.push(i); i = st.seg[i].par; } st.p.push({ path, u: 0 }); }
      const at = (q, u) => { const i = Math.min(q.path.length - 1, Math.floor(u)), f = u - i, s = st.seg[q.path[i]], x1 = s.x1 + sw(s.d + 1), x0 = s.x0 + sw(s.d); return { x: x1 + (x0 - x1) * f, y: s.y1 + (s.y0 - s.y1) * f }; };
      st.p = st.p.filter(q => { q.u += dt * 2.6; if (q.u >= q.path.length) { st.rip.push({ x: cx + R * 0.17, y: cy + R * 0.85, t }); st.L = st.L >= 1 ? 0.15 : st.L + 0.006; return false; } for (let k = 0; k < 4; k++) { const u = q.u - k * 0.18; if (u < 0) break; const p = at(q, u); this.g(bit(k, q.path[0], Math.floor(t * 8)), p.x, p.y, acc, 0.95 - k * 0.2, 12, k === 0); } return true; });
      st.rip = st.rip.filter(r => t - r.t < 2.5);
      for (const c of st.c) {
        let I = 0; for (const r of st.rip) { const d = Math.hypot(c.x - r.x, c.y - r.y), age = t - r.t; I = Math.max(I, Math.exp(-(((d - age * 130) / 16) ** 2)) * Math.exp(-age * 1.3)); }
        const fold = c.f < 0.3;
        this.g(bit(c.id, 2, Math.floor(t * 0.5)), c.x, c.y, I > 0.25 ? acc : ink, (fold ? 0.24 + 0.5 * st.L : 0.07 + 0.2 * st.L) + I * 0.7, cell * (fold ? 0.85 : 0.72), fold && I > 0.4);
      }
    }

    // API J: accretion. Data spirals in from every edge and settles into the mind cell by cell until it is full and a gold wave of insight passes through. Streams follow the cursor.
    api_j(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W * 0.5, cy = H * 0.47, R = Math.min(W * 0.27, H * 0.36), cell = clamp(R / 16, 9, 12);
      if (!st.c || st.W2 !== W) { st.W2 = W; st.c = this.brainCells(cx, cy, R, cell); st.c.forEach(c => { c.v = hash(c.id, 2, 2) < 0.12 ? 1 : 0; c.lt = -99; }); st.p = []; st.sp = 0; st.wave = -99; }
      const empty = () => { for (let k = 0; k < 30; k++) { const c = st.c[Math.floor(Math.random() * st.c.length)]; if (!c.v && !c.tg) return c; } return null; };
      const waving = t - st.wave < 3;
      st.sp += waving ? 0 : dt * 40;
      while (st.sp > 1) {
        st.sp--; const c = empty(); if (!c) break; c.tg = 1;
        let ox, oy; if (this.m.on && Math.random() < 0.6) { ox = this.sm.x; oy = this.sm.y; } else { const a = Math.random() * TAU, rr = Math.hypot(W, H) * 0.6; ox = cx + Math.cos(a) * rr; oy = cy + Math.sin(a) * rr; }
        st.p.push({ c, ox, oy, t, dur: 2.2 + Math.random() * 1.6, sp: (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random()), id: Math.floor(Math.random() * 1e5) });
      }
      st.sp = Math.min(st.sp, 2);
      st.p = st.p.filter(q => {
        const u = Math.min(1, (t - q.t) / q.dur), e = 1 - Math.pow(1 - u, 1.6), a = q.sp * u * 2, dx = q.ox - q.c.x, dy = q.oy - q.c.y, cs = Math.cos(a), sn = Math.sin(a);
        if (u >= 1) { q.c.v = 1; q.c.tg = 0; q.c.lt = t; return false; }
        this.g(bit(q.id, 1, Math.floor(t * 6)), q.c.x + (dx * cs - dy * sn) * (1 - e), q.c.y + (dx * sn + dy * cs) * (1 - e), acc, 0.25 + 0.6 * u, 12, false);
        return true;
      });
      let filled = 0; for (const c of st.c) filled += c.v;
      if (!waving && filled > st.c.length * 0.97) st.wave = t;
      if (st.wave > 0 && t - st.wave >= 3) { st.c.forEach(c => { c.v = Math.random() < 0.12 ? 1 : 0; c.lt = -99; }); st.wave = -99; }
      const wx = t - st.wave < 3 ? cx - R * 1.2 + (t - st.wave) / 3 * R * 2.4 : -1e4;
      for (const c of st.c) {
        const fold = c.f < 0.3, w = Math.exp(-(((c.x - wx) / 30) ** 2)), fl = Math.exp(-(t - c.lt) * 2);
        if (c.v) this.g(bit(c.id, 3, 0), c.x, c.y, w > 0.2 || fl > 0.3 ? acc : ink, (fold ? 0.7 : 0.38) + w * 0.4 + fl * 0.3, cell * (fold ? 0.85 : 0.75), fold && w > 0.4);
        else this.g('\u00b7', c.x, c.y, ink, 0.1, cell * 0.8, false);
      }
    }

    // ANALYST L: bins. A field of numerals; a cluster starts to tremble and swell, then is swept into one of five numbered bins. Hover magnifies, click sorts a cluster early.
    analyst_l(t, dt) {
      const { W, H, st, acc, ink } = this, cell = clamp(W / 34, 22, 30), top = H * 0.15, bot = H * 0.66, cols = Math.floor(W * 0.92 / cell), rows = Math.floor((bot - top) / cell), x0 = (W - (cols - 1) * cell) / 2, nb = 5, bw = Math.min(130, W / 8), by = H * 0.73;
      if (!st.f || st.cols !== cols || st.rows !== rows) { st.cols = cols; st.rows = rows; st.f = new Float32Array(cols * rows).fill(1); st.gen = new Uint16Array(cols * rows); st.fly = []; st.bins = Array.from({ length: nb }, (_, i) => 0.1 + 0.5 * hash(i, 1, 4)); st.bf = new Float32Array(nb).fill(-99); st.cl = null; st.next = t + 1; }
      const bx = (b) => W / 2 + (b - (nb - 1) / 2) * bw * 1.35;
      if (!st.cl && t > st.next) st.cl = { i: 2 + Math.floor(Math.random() * (cols - 4)), j: 1 + Math.floor(Math.random() * (rows - 2)), t, b: Math.floor(Math.random() * nb), r: 1.5 + Math.random() * 1.3 };
      const cl = st.cl;
      let go = cl && t - cl.t > 3.4;
      if (cl) for (const c of this.clicks) if (!c.used && Math.hypot(c.x - (x0 + cl.i * cell), c.y - (top + cl.j * cell)) < cell * (cl.r + 1)) { c.used = true; go = true; }
      if (go) { for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * cols + i; if (Math.hypot(i - cl.i, j - cl.j) < cl.r && st.f[k] > 0.5) { st.fly.push({ x: x0 + i * cell, y: top + j * cell, t: t + Math.random() * 0.3, b: cl.b, d: Math.floor(hash(i, j, st.gen[k]) * 10) }); st.f[k] = 0; st.gen[k]++; } } st.cl = null; st.next = t + 1.2 + Math.random() * 1.5; }
      const live = go ? null : cl, ph = live ? t - live.t : 0;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const k = j * cols + i; st.f[k] = Math.min(1, st.f[k] + dt * 0.1);
        let x = x0 + i * cell, y = top + j * cell + Math.sin(t * 0.8 + i * 0.4 + j * 0.7) * 2;
        const mem = live && Math.hypot(i - live.i, j - live.j) < live.r, e = mem ? Math.min(1, ph / 2) : 0;
        if (mem) { x += Math.sin(t * 13 + k) * 1.6 * e; y += Math.cos(t * 11 + k * 1.3) * 1.6 * e; }
        const dm = Math.hypot(x - this.sm.x, y - this.sm.y), mg = Math.exp(-(dm * dm) / 5000);
        this.g(String(Math.floor(hash(i, j, st.gen[k]) * 10)), x, y, mem ? acc : ink, mem ? 0.4 + 0.55 * e : (0.22 + 0.5 * mg) * st.f[k], cell * 0.55 * (1 + 0.6 * mg + 0.45 * e), mem && e > 0.6);
      }
      st.fly = st.fly.filter(q => {
        const u = (t - q.t) / 1.1;
        if (u >= 1) { st.bins[q.b] = st.bins[q.b] + 0.004 > 1 ? 0.05 : st.bins[q.b] + 0.004; st.bf[q.b] = t; return false; }
        if (u < 0) { this.g(String(q.d), q.x, q.y, acc, 0.9, cell * 0.6, true); return true; }
        const e = u * u, tx = bx(q.b), ty = by + 10, mx = (q.x + tx) / 2, my = Math.min(q.y, ty) - 40, v = 1 - e;
        this.g(String(q.d), v * v * q.x + 2 * v * e * mx + e * e * tx, v * v * q.y + 2 * v * e * my + e * e * ty, acc, 0.9 - 0.4 * u, cell * 0.6 * (1 - 0.5 * u), true);
        return true;
      });
      for (let b = 0; b < nb; b++) {
        const x = bx(b), fl = Math.exp(-(t - st.bf[b]) * 3), on = fl > 0.1;
        this.box(x - bw / 2, by - fl * 8, bw, 6, 1, on ? acc : ink, 0.5 + 0.4 * fl, 0.1);
        this.box(x - bw / 2, by + 8, bw, 40, 2, ink, 0.45, 0.04);
        this.label(String(b + 1).padStart(2, '0'), x, by + 28, on ? acc : ink, 0.85, 15, 'center');
        this.box(x - bw / 2, by + 58, bw, 5, 1, ink, 0.3, 0);
        if (st.bins[b] > 0.01) this.box(x - bw / 2, by + 58, bw * st.bins[b], 5, 1, acc, 0, 0.85);
        this.label(Math.round(st.bins[b] * 100) + '%', x, by + 78, ink, 0.6, 13, 'center');
        this._f = null;
      }
    }

    // ANALYST M: card sort. Records drift loose, then glide into tidy columns by protocol; anomalies sort into their own column in green. Hover a card to highlight its group.
    analyst_m(t, dt) {
      const { W, H, st, acc, ink } = this, cats = ['DNS', 'HTTPS', 'SSH', 'SMB', 'NTP', '?'], nc = cats.length, tw = clamp(W / 12, 60, 84), th = 16, gap = 20, x0 = W / 2 - (nc - 1) * tw * 0.65, y0 = H * 0.18, CY = 10;
      if (!st.k) { st.k = []; [16, 18, 9, 11, 7, 5].forEach((n, c) => { for (let i = 0; i < n; i++) st.k.push({ c, r: i, sx: W * (0.04 + 0.92 * Math.random()), sy: H * (0.12 + 0.8 * Math.random()), ph: Math.random() * TAU }); }); st.k.forEach((q, i) => q.id = i); st.t0 = t; }
      const el = (t - st.t0) % CY, ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
      let hov = -1;
      const P = st.k.map(q => {
        const d = hash(q.id, 1, 6) * 1.2, e = ease((el - 1.5 - d) / 2) * (1 - ease((el - 8.2 - d * 0.5) / 1.2));
        const cx = q.sx + Math.sin(t * 0.3 + q.ph) * 30, cy = q.sy + Math.cos(t * 0.25 + q.ph) * 20, tx = x0 + q.c * tw * 1.3, ty = y0 + 26 + q.r * gap;
        const x = cx + (tx - cx) * e, y = cy + (ty - cy) * e;
        if (this.m.on && Math.abs(x - this.sm.x) < tw / 2 && Math.abs(y - this.sm.y) < th / 2 + 2) hov = q.c;
        return { x, y };
      });
      const sorted = ease((el - 3.5) / 1) * (1 - ease((el - 8.2) / 0.6));
      if (sorted > 0.02) cats.forEach((n, c) => this.label(n, x0 + c * tw * 1.3, y0, c === 5 ? acc : ink, sorted * (c === 5 ? 0.95 : 0.7), 14, 'center'));
      this._f = null;
      st.k.forEach((q, i) => {
        const p = P[i], an = q.c === 5, hl = hov >= 0 ? (q.c === hov ? 1 : 0.35) : 1, c = an ? acc : ink;
        this.box(p.x - tw / 2, p.y - th / 2, tw, th, 2, c, (an ? 0.8 : 0.35) * hl, (an ? 0.15 : 0.04) * hl);
        this.g([0, 1, 2, 3, 4, 5].map(z => bit(q.id, z, an ? Math.floor(t * 4) : 0)).join(''), p.x, p.y + 1, c, (an ? 0.95 : 0.55) * hl, 11, an);
      });
    }

    // ANALYST N: clusters to map. Scattered digits pull together into islands by kind, the islands link into a labelled map, and outliers glow green. Hover drags an island.
    analyst_n(t, dt) {
      const { W, H, st, acc, ink, ctx } = this, CY = 13, names = ['workstations', 'servers', 'dns', 'printers', 'iot', 'vpn'], edges = [[0, 1], [0, 2], [1, 2], [0, 3], [1, 4], [0, 5], [4, 5]];
      if (!st.p || st.W2 !== W) {
        st.W2 = W; st.t0 = t; st.ci = -1;
        st.p = Array.from({ length: 420 }, (_, i) => { const r = hash(i, 1, 12); return { g: i < 10 ? -1 : r < 0.34 ? 0 : r < 0.56 ? 1 : r < 0.68 ? 2 : r < 0.8 ? 3 : r < 0.92 ? 4 : 5, ox: (hash(i, 2, 12) + hash(i, 3, 12) + hash(i, 4, 12) - 1.5) / 1.5, oy: (hash(i, 5, 12) + hash(i, 6, 12) + hash(i, 7, 12) - 1.5) / 1.5, sx: W * Math.random(), sy: H * (0.1 + 0.85 * Math.random()), ph: Math.random() * TAU, id: i }; });
      }
      const ci = Math.floor((t - st.t0) / CY);
      if (ci !== st.ci) {
        st.ci = ci; st.C = [];
        for (let g = 0; g < 6; g++) { let x, y, n = 0; do { x = W * (0.12 + 0.76 * Math.random()); y = H * (0.2 + 0.62 * Math.random()); n++; } while (n < 60 && st.C.some(c => Math.hypot(c.x - x, c.y - y) < Math.min(W, H) * 0.32)); st.C.push({ x, y, r: [58, 44, 30, 32, 38, 26][g] }); }
      }
      const el = (t - st.t0) % CY, ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mapA = ease((el - 5) / 1) * (1 - ease((el - 10.5) / 0.8));
      if (this.m.on && mapA > 0.5) { let best = null, bd = 90; for (const c of st.C) { const d = Math.hypot(c.x - this.sm.x, c.y - this.sm.y); if (d < bd) { bd = d; best = c; } } if (best) { best.x += (this.sm.x - best.x) * Math.min(1, dt * 3); best.y += (this.sm.y - best.y) * Math.min(1, dt * 3); } }
      if (mapA > 0.02) {
        ctx.lineWidth = 1; ctx.setLineDash([2, 6]);
        edges.forEach(([a, b], i) => { const A = st.C[a], B = st.C[b]; ctx.strokeStyle = ink; ctx.globalAlpha = 0.35 * mapA; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); const u = (t * 0.35 + i * 0.29) % 1; this.g(bit(i, 1, Math.floor(t * 3)), A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u, ink, 0.8 * mapA, 12, true); });
        ctx.setLineDash([]);
        st.C.forEach((c, g) => this.label(names[g], c.x, c.y - c.r - 16, ink, 0.85 * mapA, 14, 'center'));
        this._f = null;
      }
      for (const q of st.p) {
        const d = hash(q.id, 8, 12) * 1.5, e = ease((el - 1 - d) / 2.5) * (1 - ease((el - 10.5 - d * 0.4) / 1.6));
        const sx = q.sx + Math.sin(t * 0.3 + q.ph) * 18, sy = q.sy + Math.cos(t * 0.27 + q.ph) * 14;
        if (q.g < 0) { const p = 0.5 + 0.5 * Math.sin(t * 1.6 + q.ph); this.g(bit(q.id, 1, Math.floor(t * 2)), sx, sy, acc, 0.35 + 0.6 * p * (0.4 + 0.6 * mapA), 14, p > 0.6); continue; }
        const C = st.C[q.g], tx = C.x + q.ox * C.r, ty = C.y + q.oy * C.r;
        this.g(bit(q.id, 1, Math.floor(t * 0.5)), sx + (tx - sx) * e, sy + (ty - sy) * e, ink, 0.18 + 0.35 * e, 11, false);
      }
    }

    // RENEGADE Z: ring. Eight terminals built of 0s and 1s stand in a ring, cabled to a router at the centre; the camera orbits while the breach runs router to terminal and each screen spells BREACHED. Cursor steers the camera.
    renegade_z(t, dt) {
      const { W, H, st, acc, ink } = this, N = 8, R = 3, D = 8.4, f = Math.min(W * 0.9, H * 1.55), cx = W / 2, cy = H * 0.5, GC = 33, GR = 21, SW = 1.1, SH = 0.7, FY = -0.75, PK = 1.4;
      if (!st.bmp) {
        const F = { B: ['110', '101', '110', '101', '110'], R: ['110', '101', '110', '101', '101'], E: ['111', '100', '110', '100', '111'], A: ['010', '101', '111', '101', '101'], C: ['011', '100', '100', '100', '011'], H: ['101', '101', '111', '101', '101'], D: ['110', '101', '101', '101', '110'] };
        const L = ['..XXXXX..', '.X.....X.', '.X.......', '.X.......', 'XXXXXXXXX', 'XXXX.XXXX', 'XXX...XXX', 'XXXX.XXXX', 'XXXXXXXXX'];
        st.bmp = new Uint8Array(GC * GR);
        L.forEach((row, j) => [...row].forEach((c, i) => { if (c === 'X') st.bmp[(j + 2) * GC + i + 12] = 1; }));
        [...'BREACHED'].forEach((ch, k) => F[ch].forEach((row, j) => [...row].forEach((c, i) => { if (c === '1') st.bmp[(j + 14) * GC + 1 + k * 4 + i] = 1; })));
        st.b = new Float32Array(N).fill(-1); st.k = -1; st.next = 0;
      }
      if (t >= st.next) {
        if (st.k < 0 || st.k >= N - 1) { st.ord = Array.from({ length: N }, (_, i) => i).sort(() => Math.random() - 0.5); st.b.fill(-1); st.k = 0; st.pk = { a: -1, b: st.ord[0], t }; st.b[st.ord[0]] = t + PK; st.next = t + PK + 0.8; }
        else { st.k++; st.pk = { a: st.ord[st.k - 1], b: st.ord[st.k], t }; st.b[st.ord[st.k]] = t + PK; st.next = t + (st.k === N - 1 ? PK + 5 : PK + 0.6); }
      }
      const yaw = t * 0.1 + (this.sm.x / W - 0.5) * 0.9, pitch = 0.3 + (this.sm.y / H - 0.5) * 0.25, cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const P = (x, y, z) => { const x1 = x * cyw - z * syw, z1 = x * syw + z * cyw, y2 = y * cp + z1 * sp, z2 = -y * sp + z1 * cp + D; return [cx + x1 * f / z2, cy - y2 * f / z2, z2]; };
      const cam = [-D * cp * syw, D * sp, -D * cp * cyw];
      const fog = (z) => clamp(1.3 - (z - (D - R)) / (2 * R) * 0.75, 0.35, 1);
      for (let k = 0; k < 140; k++) { const a = k / 140 * TAU; for (const rr of [R * 1.3]) { const p = P(Math.cos(a) * rr, FY, Math.sin(a) * rr); this.g(k % 2 ? '0' : '1', p[0], p[1], ink, 0.14 * fog(p[2]), 0.05 * f / p[2], false); } }
      const pk = st.pk, pu = pk ? (t - pk.t) / PK : 2;
      const items = [{ router: true, z: P(0, FY, 0)[2] }];
      for (let i = 0; i < N; i++) { const a = i / N * TAU, c = [R * Math.cos(a), -0.05, R * Math.sin(a)], n = [Math.cos(a), 0, Math.sin(a)]; items.push({ i, a, c, n, tg: [-n[2], 0, n[0]], z: P(...c)[2], front: n[0] * (cam[0] - c[0]) + n[2] * (cam[2] - c[2]) > 0 }); }
      items.sort((p, q) => q.z - p.z);
      for (const m of items) {
        if (m.router) {
          const bw = 0.45, bh = 0.22, bd = 0.3, cs = [];
          for (const x of [-bw, bw]) for (const y of [FY, FY + bh]) for (const z of [-bd, bd]) cs.push([x, y, z]);
          cs.push([-0.3, FY + 0.75, 0], [0.3, FY + 0.75, 0]);
          this.erase(cs.map(q => P(...q)));
          const fo = fog(m.z), dotW = (ch, x, y, z, col, al, sz, bo) => { const p = P(x, y, z); this.g(ch, p[0], p[1], col, al * fo, sz * f / p[2], bo); };
          const edge = (A, B, seed) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), n = Math.max(2, Math.round(L / 0.06)); for (let k = 0; k <= n; k++) { const u = k / n; dotW(bit(k, seed, 4), A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u, ink, 0.45, 0.05, false); } };
          [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([p, q], k) => edge(cs[p], cs[q], k));
          edge([-0.3, FY + bh, 0], [-0.3, FY + 0.75, 0], 20); edge([0.3, FY + bh, 0], [0.3, FY + 0.75, 0], 21);
          for (let i = 0; i < N; i++) { const lit = st.b[i] >= 0 && t >= st.b[i], x = -0.35 + i * 0.1; for (const z of [-bd - 0.005, bd + 0.005]) dotW('1', x, FY + bh * 0.5, z, lit ? acc : ink, lit ? 0.95 : 0.3 + 0.3 * (Math.floor(t * 4 + i * 3) % 2), 0.055, lit); }
          continue;
        }
        const { c, n, tg, i } = m, fo = fog(m.z), sc = f / m.z;
        const Wp = (u, v, w) => [c[0] + tg[0] * u + n[0] * w, c[1] + v, c[2] + tg[2] * u + n[2] * w];
        const hotT = st.b[i], hot = hotT >= 0 && t >= hotT, age = t - hotT;
        // cable: router port -> along floor -> up to back of monitor; s from 0 (router) to 1 (terminal)
        const cab = [], r0 = 0.5, r1 = R - 0.75, nf = 30, nv = 7;
        for (let k = 0; k <= nf; k++) { const u = k / nf, rr = r0 + (r1 - r0) * u, wob = Math.sin(u * 9 + i) * 0.04; cab.push([Math.cos(m.a) * rr - Math.sin(m.a) * wob, FY + 0.01, Math.sin(m.a) * rr + Math.cos(m.a) * wob]); }
        for (let k = 1; k <= nv; k++) { const u = k / nv; cab.push([Math.cos(m.a) * (r1 + 0.05 * u), FY + 0.5 * u, Math.sin(m.a) * (r1 + 0.05 * u)]); }
        let ps = -9; if (pk && pu <= 1) { if (pk.a === i && pu < 0.5) ps = 1 - pu * 2; else if (pk.b === i && (pu >= 0.5 || pk.a < 0)) ps = pk.a < 0 ? pu : (pu - 0.5) * 2; }
        cab.forEach((q, k) => { const sv = k / (cab.length - 1), p = P(...q); let I = 0; for (let tr = 0; tr < 6; tr++) I = Math.max(I, Math.exp(-(((sv - ps + (pk && pk.a === i && pu < 0.5 ? -1 : 1) * tr * 0.025) / 0.03) ** 2)) * (1 - tr * 0.15)); this.g(bit(k - Math.floor(t * 6), i, 6), p[0], p[1], I > 0.2 || hot ? acc : ink, ((hot ? 0.38 : 0.22) + 0.7 * I) * fog(p[2]), 0.05 * f / p[2], I > 0.6); });
        const corners = [];
        for (const u of [-0.68, 0.68]) for (const v of [-0.48, 0.5]) corners.push(P(...Wp(u, v, 0)));
        for (const u of [-0.45, 0.45]) for (const v of [-0.32, 0.36]) corners.push(P(...Wp(u, v, -0.75)));
        this.erase(corners);
        const dot = (ch, u, v, w, col, a, s) => { const p = P(...Wp(u, v, w)); this.g(ch, p[0], p[1], col, a * fo, s * sc, false); };
        const rect = (u0, u1, v0, v1, w, stp, col, a, s, seed) => { let k = 0; for (let u = u0; u <= u1 + 1e-6; u += stp) { dot(bit(k++, seed, 1), u, v0, w, col, a, s); dot(bit(k++, seed, 1), u, v1, w, col, a, s); } for (let v = v0 + stp; v < v1 - 1e-6; v += stp) { dot(bit(k++, seed, 1), u0, v, w, col, a, s); dot(bit(k++, seed, 1), u1, v, w, col, a, s); } };
        rect(-0.45, 0.45, -0.32, 0.36, -0.75, 0.075, ink, 0.28, 0.045, i * 7 + 1);
        for (const [u0, v0, u1, v1] of [[-0.68, -0.48, -0.45, -0.32], [0.68, -0.48, 0.45, -0.32], [-0.68, 0.5, -0.45, 0.36], [0.68, 0.5, 0.45, 0.36]]) for (let k = 1; k < 10; k++) { const q = k / 10; dot(bit(k, i, 3), u0 + (u1 - u0) * q, v0 + (v1 - v0) * q, -0.75 * q, ink, 0.25, 0.045); }
        if (!m.front) for (let u = -0.38; u <= 0.38; u += 0.095) for (let v = -0.26; v <= 0.3; v += 0.095) dot(bit(Math.round(u * 50), Math.round(v * 50), i), u, v, -0.75, ink, 0.16, 0.04);
        for (let v = -0.52; v > -0.68; v -= 0.06) dot('1', 0, v, -0.3, ink, 0.3, 0.045);
        for (let u = -0.4; u <= 0.4001; u += 0.08) { dot('0', u, -0.7, -0.6, ink, 0.26, 0.045); dot('0', u, -0.7, 0.05, ink, 0.3, 0.045); }
        for (let w = -0.52; w < 0.02; w += 0.08) { dot('0', -0.4, -0.7, w, ink, 0.26, 0.045); dot('0', 0.4, -0.7, w, ink, 0.26, 0.045); }
        rect(-0.68, 0.68, -0.48, 0.5, 0, 0.06, ink, m.front ? 0.5 : 0.3, 0.05, i * 7 + 2);
        if (m.front) {
          dot('1', 0.55, -0.42, 0.003, hot ? acc : ink, 0.9, 0.05);
          const cs = SW / GC, s = cs * 0.95, flick = hot && age < 0.6;
          for (let j = 0; j < GR; j++) for (let ii = 0; ii < GC; ii++) {
            const u = -SW / 2 + (ii + 0.5) * cs, v = 0.38 - (j + 0.5) * SH / GR;
            if (!hot) { const hh = hash(ii, j + Math.floor(t * 3), i); if (hh > 0.45) dot(hh > 0.72 ? '1' : '0', u, v, 0.003, ink, 0.1 + 0.12 * hh, s); }
            else if (flick) { if (hash(ii, j, Math.floor(t * 20)) > 0.5) dot('1', u, v, 0.003, acc, 0.3 + 0.6 * hash(ii, j, 9), s); }
            else { const lit = st.bmp[j * GC + ii]; dot(lit ? '1' : '0', u, v, 0.003, acc, lit ? 0.95 : 0.13, s); }
          }
        }
      }
    }

    // API K: brain. A folded three-dimensional brain of 0s and 1s turns slowly above a bundle of hanging cables; now and then a gold pulse climbs a cable and ripples across the folds. Cursor turns the brain.
    api_k(t, dt) {
      const { W, H, st, acc, ink } = this, D = 4.3, f = Math.min(W * 0.95, H * 1.45), cx = W / 2, cy = H * 0.38;
      if (!st.pts) {
        const pts = [], ga = Math.PI * (3 - Math.sqrt(5)), M = 3400, K = 10.5;
        const gy = (x, y, z) => Math.sin(K * x) * Math.cos(K * y) + Math.sin(K * y) * Math.cos(K * z) + Math.sin(K * z) * Math.cos(K * x);
        for (let k = 0; k < M; k++) {
          const dy = 1 - 2 * (k + 0.5) / M, r = Math.sqrt(1 - dy * dy), th = k * ga, dx = r * Math.cos(th), dz = r * Math.sin(th);
          if (Math.abs(dx) < 0.035 && dy > -0.05) continue;
          let rad = 1;
          rad *= 1 - 0.16 * Math.exp(-((dx / 0.1) ** 2)) * Math.max(0, dy + 0.1);
          rad += 0.13 * Math.exp(-(((dy + 0.4) / 0.2) ** 2 + ((dz - 0.15) / 0.38) ** 2)) * Math.abs(dx);
          rad *= 1 - 0.08 * Math.exp(-(((dy + 0.08 - 0.35 * dz) / 0.06) ** 2)) * Math.abs(dx) * (dz > -0.35 ? 1 : 0);
          rad += 0.05 * Math.max(0, dz) * Math.max(0, dy);
          let x = dx * 0.64 * rad, y = dy * 0.56 * rad, z = dz * 0.88 * rad;
          if (y < -0.24) y = -0.24 + (y + 0.24) * 0.5;
          const g = gy(x, y, z); x *= 1 + 0.025 * g; y *= 1 + 0.025 * g; z *= 1 + 0.025 * g;
          pts.push({ x, y, z, nx: dx, ny: dy, nz: dz, sul: Math.abs(g) < 0.3, id: pts.length, part: 0 });
        }
        for (let k = 0; k < 520; k++) { const yv = 1 - 2 * (k + 0.5) / 520, r = Math.sqrt(1 - yv * yv), th = k * ga, dx = r * Math.cos(th), dz = r * Math.sin(th); if (Math.abs(dx) < 0.04 && yv > 0.3) continue; const y = -0.36 + yv * 0.19; pts.push({ x: dx * 0.46, y, z: -0.56 + dz * 0.27, nx: dx, ny: yv, nz: dz, sul: Math.abs(Math.sin(y * 70)) < 0.35, id: pts.length, part: 1 }); }
        for (let k = 0; k < 110; k++) { const a = k * 2.4, y = -0.3 - (k / 110) * 0.68; pts.push({ x: Math.cos(a) * 0.1, y, z: -0.24 + Math.sin(a) * 0.1 + (y + 0.3) * 0.15, nx: Math.cos(a), ny: 0, nz: Math.sin(a), sul: k % 5 === 0, id: pts.length, part: 2 }); }
        st.pts = pts;
        const under = pts.filter(p => p.part === 0 && p.ny < -0.7 && Math.abs(p.x) > 0.12);
        st.cab = Array.from({ length: 13 }, (_, i) => {
          let E;
          if (i < 5) { const a = i / 5 * TAU; E = [Math.cos(a) * 0.07, -0.98, -0.34 + Math.sin(a) * 0.07]; }
          else { const p = under[Math.floor(hash(i, 1, 51) * under.length)]; E = [p.x, p.y, p.z]; }
          const h = Math.atan2(E[2] + 0.2, E[0]) + (hash(i, 2, 51) - 0.5) * 0.8, rr = 1.4 + 0.9 * hash(i, 3, 51);
          return { E, end: [Math.cos(h) * rr, -3.6, Math.sin(h) * rr], ph: hash(i, 4, 51) * TAU };
        });
        st.pul = []; st.rip = [];
      }
      if (Math.random() < dt * 0.8) st.pul.push({ c: Math.floor(Math.random() * st.cab.length), t, dur: 2.4 + Math.random() * 1.2 });
      const yaw = t * 0.2 + (this.sm.x / W - 0.5) * 1.2, pitch = 0.24 + (this.sm.y / H - 0.5) * 0.35, cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const P = (x, y, z) => { const x1 = x * cyw - z * syw, z1 = x * syw + z * cyw, y2 = y * cp + z1 * sp, z2 = -y * sp + z1 * cp + D; return [cx + x1 * f / z2, cy - y2 * f / z2, z2]; };
      const fog = (z) => clamp(1.25 - (z - (D - 1)) / 2 * 0.6, 0.3, 1);
      st.pul = st.pul.filter(p => { const u = (t - p.t) / p.dur; if (u >= 1) { const E = st.cab[p.c].E; st.rip.push({ x: E[0], y: E[1], z: E[2], t }); return false; } p.u = 1 - u; return true; });
      st.rip = st.rip.filter(r => t - r.t < 2.4);
      st.cab.forEach((cb, ci) => {
        const ps = st.pul.filter(p => p.c === ci), n = 56, E = cb.E, Z = cb.end, c1 = [E[0], E[1] - 0.7, E[2]], c2 = [Z[0] * 0.55, -2.3, Z[2] * 0.55];
        for (let k = 0; k <= n; k++) {
          const u = k / n, v = 1 - u, sw = Math.sin(t * 0.5 + cb.ph) * 0.12 * u * u;
          const x = v * v * v * E[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * Z[0] + sw, y = v * v * v * E[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * Z[1], z = v * v * v * E[2] + 3 * v * v * u * c1[2] + 3 * v * u * u * c2[2] + u * u * u * Z[2] + sw * 0.5;
          const p = P(x, y, z); if (p[2] < 1.2 || p[1] > H + 20) continue;
          let I = 0; for (const pp of ps) I = Math.max(I, Math.exp(-(((u - pp.u) / 0.03) ** 2)));
          this.g(bit(k + Math.floor(t * 4), ci, 2), p[0], p[1], I > 0.3 ? acc : ink, (0.2 + 0.75 * I) * fog(p[2]), Math.min(20, 0.048 * f / p[2]), I > 0.6);
        }
      });
      for (const q of st.pts) {
        const nz = -q.ny * sp + (q.nx * syw + q.nz * cyw) * cp, face = Math.max(0, -nz);
        if (!q.sul && face < 0.08) continue;
        const p = P(q.x, q.y, q.z);
        let I = 0; for (const r of st.rip) { const age = t - r.t, d = Math.hypot(q.x - r.x, q.y - r.y, q.z - r.z); I = Math.max(I, Math.exp(-(((d - age * 0.85) / 0.08) ** 2)) * Math.exp(-age * 1.1)); }
        this.g(bit(q.id, 1, Math.floor(t * 0.4 + (q.id % 7))), p[0], p[1], I > 0.25 ? acc : ink, ((q.sul ? 0.7 : 0.2) * (0.15 + 0.85 * face) + I * 0.75) * fog(p[2]), (q.sul ? 0.05 : 0.042) * f / p[2], false);
      }
    }

    // API L: hologram mind. The brain is drawn as stacked contour slices of 0s and 1s, two hemispheres and a cerebellum, with a lattice of neurons inside. Gold pulses climb a bundle of hanging cables; each one ripples across the slices and sets off a cascade through the neurons. Cursor turns the brain.
    api_l(t, dt) {
      const { W, H, st, acc, ink, ctx } = this, D = 4.2, f = Math.min(W * 0.95, H * 1.45), cx = W / 2, cy = H * 0.4, K = 9;
      if (!st.sl) {
        const gyr = (x, y, z) => Math.sin(K * x) * Math.cos(K * y) + Math.sin(K * y) * Math.cos(K * z) + Math.sin(K * z) * Math.cos(K * x);
        const cer = (x, y, z) => { let q = (x / 0.66) ** 2 + (y / 0.56) ** 2 + (z / 0.88) ** 2; if (y > -0.1) q += 0.6 * Math.exp(-((x / 0.06) ** 2)) * (y + 0.1); q -= 0.3 * Math.exp(-(((y + 0.24) / 0.14) ** 2 + ((z - 0.12) / 0.34) ** 2 + ((Math.abs(x) - 0.5) / 0.18) ** 2)); if (y < -0.18) q += ((y + 0.18) / 0.16) ** 2; return q < 1 + 0.05 * gyr(x, y, z); };
        const cbl = (x, y, z) => (x / 0.46) ** 2 + ((y + 0.36) / 0.16) ** 2 + ((z + 0.6) / 0.27) ** 2 < 1 + 0.05 * Math.sin(y * 70);
        const ring = (fn, ox, y, oz, sgn, sid, r0) => {
          const raw = [];
          for (let k = 0; k < 140; k++) { const a = k / 140 * TAU, ca = Math.cos(a), sa = Math.sin(a); let r = r0; while (r > 0.02 && !fn(ox + ca * r, y, oz + sa * r)) r -= 0.025; if (r <= 0.02) continue; let lo = r, hi = r + 0.025; for (let it = 0; it < 6; it++) { const m = (lo + hi) / 2; if (fn(ox + ca * m, y, oz + sa * m)) lo = m; else hi = m; } let x = ox + ca * lo; if (sgn && sgn * x < 0.03) x = sgn * 0.03; raw.push([x, oz + sa * lo, ca, sa]); }
          if (raw.length < 8) return;
          let acc0 = 0, next = 0; raw.push(raw[0]);
          for (let k = 1; k < raw.length; k++) { const p = raw[k - 1], q = raw[k], L = Math.hypot(q[0] - p[0], q[1] - p[1]); while (next <= acc0 + L) { const u = (next - acc0) / (L || 1); st.sl.push({ x: p[0] + (q[0] - p[0]) * u, y, z: p[1] + (q[1] - p[1]) * u, nx: p[2], nz: p[3], sid, id: st.sl.length }); next += 0.034; } acc0 += L; }
        };
        st.sl = []; let sid = 0;
        for (let y = -0.46; y <= 0.58; y += 0.05) { ring(cer, -0.33, y, 0, -1, sid, 0.75); ring(cer, 0.33, y, 0, 1, sid, 0.75); sid++; }
        for (let y = -0.5; y <= -0.22; y += 0.05) ring(cbl, 0, y, -0.6, 0, sid++, 0.6);
        for (let y = -0.3; y >= -0.95; y -= 0.07) { const oz = -0.27 + (y + 0.3) * 0.12; for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; st.sl.push({ x: Math.cos(a) * 0.085, y, z: oz + Math.sin(a) * 0.085, nx: Math.cos(a), nz: Math.sin(a), sid: -1, id: st.sl.length }); } }
        st.nu = [];
        while (st.nu.length < 70) { const x = (Math.random() * 2 - 1) * 0.6, y = (Math.random() * 2 - 1) * 0.5, z = (Math.random() * 2 - 1) * 0.8; if (cer(x / 0.86, y / 0.86, z / 0.86) && Math.abs(x) > 0.05) st.nu.push({ x, y, z }); }
        st.ed = []; st.adj = st.nu.map(() => []);
        st.nu.forEach((a, i) => { st.nu.map((b, j) => [j, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)]).filter(([j]) => j !== i).sort((p, q) => p[1] - q[1]).slice(0, 3).forEach(([j]) => { if (!st.adj[i].includes(j)) { st.adj[i].push(j); st.adj[j].push(i); st.ed.push([i, j]); } }); });
        st.cab = Array.from({ length: 16 }, (_, i) => {
          let E; if (i < 10) { const a = i / 10 * TAU; E = [Math.cos(a) * 0.07, -0.97, -0.35 + Math.sin(a) * 0.07]; } else { const sg = i % 2 ? 1 : -1; E = [sg * (0.36 + 0.1 * hash(i, 5, 52)), -0.3, -0.05 + 0.35 * hash(i, 6, 52)]; }
          const h = Math.atan2(E[2] + 0.2, E[0]) + (hash(i, 2, 52) - 0.5) * 0.9, rr = 1.3 + 1.1 * hash(i, 3, 52);
          return { E, end: [Math.cos(h) * rr, -3.6, Math.sin(h) * rr], ph: hash(i, 4, 52) * TAU };
        });
        st.pul = []; st.rip = []; st.cas = [];
      }
      if (Math.random() < dt * 0.85) st.pul.push({ c: Math.floor(Math.random() * st.cab.length), t, dur: 2.3 + Math.random() * 1.2 });
      const br = 1 + 0.012 * Math.sin(t * 1.2), yaw = t * 0.18 + (this.sm.x / W - 0.5) * 1.2, pitch = 0.26 + (this.sm.y / H - 0.5) * 0.35, cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const P = (x, y, z) => { const x1 = x * cyw - z * syw, z1 = x * syw + z * cyw, y2 = y * cp + z1 * sp, z2 = -y * sp + z1 * cp + D; return [cx + x1 * f / z2, cy - y2 * f / z2, z2]; };
      const fog = (z) => clamp(1.25 - (z - (D - 1)) / 2 * 0.6, 0.3, 1);
      st.pul = st.pul.filter(p => {
        const u = (t - p.t) / p.dur; if (u < 1) { p.u = 1 - u; return true; }
        const E = st.cab[p.c].E; st.rip.push({ x: E[0], y: E[1], z: E[2], t });
        let src = 0, bd = 9; st.nu.forEach((n, i) => { const d = Math.hypot(n.x - E[0], n.y - E[1] * 0.4, n.z - E[2]); if (d < bd) { bd = d; src = i; } });
        const tm = new Float32Array(st.nu.length).fill(1e9), qu = [src]; tm[src] = t;
        while (qu.length) { const i = qu.shift(); for (const j of st.adj[i]) if (tm[j] > 1e8) { tm[j] = tm[i] + 0.16 + 0.1 * Math.random(); qu.push(j); } }
        st.cas.push({ t, tm }); return false;
      });
      st.rip = st.rip.filter(r => t - r.t < 2.4); st.cas = st.cas.filter(c => t - c.t < 4);
      for (let k = 0; k < 150; k++) { const a = k / 150 * TAU + t * 0.25, x = Math.cos(a) * 1.25, z = Math.sin(a) * 1.25, y = x * 0.32 + 0.05, p = P(x, y, z), pk = ((k / 150 + t * 0.06) % 0.25) < 0.012; this.g(pk ? '1' : bit(k, 9, 1), p[0], p[1], pk ? acc : ink, (pk ? 0.8 : 0.1) * fog(p[2]), 0.04 * f / p[2], false); }
      st.cab.forEach((cb, ci) => {
        const ps = st.pul.filter(p => p.c === ci), n = 54, E = cb.E, Z = cb.end, c1 = [E[0], E[1] - 0.7, E[2]], c2 = [Z[0] * 0.5, -2.3, Z[2] * 0.5];
        for (let k = 0; k <= n; k++) {
          const u = k / n, v = 1 - u, sw = Math.sin(t * 0.5 + cb.ph) * 0.12 * u * u;
          const x = v * v * v * E[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * Z[0] + sw, y = v * v * v * E[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * Z[1], z = v * v * v * E[2] + 3 * v * v * u * c1[2] + 3 * v * u * u * c2[2] + u * u * u * Z[2] + sw * 0.5;
          const p = P(x, y, z); if (p[2] < 1.2 || p[1] > H + 20) continue;
          let I = 0; for (const pp of ps) I = Math.max(I, Math.exp(-(((u - pp.u) / 0.03) ** 2)));
          this.g(bit(k + Math.floor(t * 4), ci, 2), p[0], p[1], I > 0.3 ? acc : ink, (0.18 + 0.75 * I) * fog(p[2]), Math.min(20, 0.046 * f / p[2]), I > 0.6);
        }
      });
      for (const q of st.sl) {
        const nz = (q.nx * syw + q.nz * cyw) * cp, face = Math.max(0, -nz), x = q.x * br, y = q.y * br, z = q.z * br, p = P(x, y, z);
        let I = 0; for (const r of st.rip) { const age = t - r.t, d = Math.hypot(q.x - r.x, q.y - r.y, q.z - r.z); I = Math.max(I, Math.exp(-(((d - age * 0.85) / 0.07) ** 2)) * Math.exp(-age * 1.1)); }
        const band = q.sid >= 0 && q.sid % 2 === 0 ? 1.15 : 1;
        this.g(bit(q.id, 1, Math.floor(t * 0.5 + (q.id % 5))), p[0], p[1], I > 0.25 ? acc : ink, ((0.08 + 0.36 * face) * band + I * 0.8) * fog(p[2]), 0.044 * f / p[2], false);
      }
      const nf = st.nu.map((_, i) => { let b = 0; for (const c of st.cas) { const a = t - c.tm[i]; if (a >= 0 && a < 1.5) b = Math.max(b, Math.exp(-a * 2.5)); } return b; });
      for (const [i, j] of st.ed) {
        const A = st.nu[i], B = st.nu[j], L = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z), n = Math.max(2, Math.round(L / 0.05));
        for (let k = 1; k < n; k++) { const u = k / n, p = P((A.x + (B.x - A.x) * u) * br, (A.y + (B.y - A.y) * u) * br, (A.z + (B.z - A.z) * u) * br); this.g('\u00b7', p[0], p[1], ink, 0.14 * fog(p[2]), 0.05 * f / p[2], false); }
      }
      ctx.globalCompositeOperation = 'lighter';
      for (const c of st.cas) for (const [i, j] of st.ed) {
        let a = i, b = j; if (c.tm[a] > c.tm[b]) { a = j; b = i; }
        const u = (t - c.tm[a]) / Math.max(0.01, c.tm[b] - c.tm[a]); if (u < 0 || u > 1 || c.tm[b] > 1e8) continue;
        const A = st.nu[a], B = st.nu[b];
        for (let k = 0; k < 3; k++) { const uu = u - k * 0.12; if (uu < 0) break; const p = P((A.x + (B.x - A.x) * uu) * br, (A.y + (B.y - A.y) * uu) * br, (A.z + (B.z - A.z) * uu) * br); this.g(bit(k, i + j, 1), p[0], p[1], acc, (0.85 - k * 0.25) * fog(p[2]), 0.06 * f / p[2], k === 0); }
      }
      st.nu.forEach((n, i) => { const p = P(n.x * br, n.y * br, n.z * br), b = nf[i]; this.g(b > 0.2 ? '1' : bit(i, 3, Math.floor(t * 0.3)), p[0], p[1], b > 0.2 ? acc : ink, (0.32 + 0.65 * b) * fog(p[2]), (0.06 + 0.05 * b) * f / p[2], b > 0.4); });
      ctx.globalCompositeOperation = 'source-over';
    }

    // API M: vortex. Raw digits are collected from the edges and drawn into a slow whirlpool; at the centre they are compressed into tidy records that drop out of the spout in rows, priority ones in gold. Cursor stirs it; click to throw in more data.
    api_m(t, dt) {
      const { W, H, st, acc, ink } = this, cx0 = W / 2, cy = H * 0.34, R = Math.min(W * 0.46, H * 0.75), tilt = 0.36, depth = H * 0.17, N = Math.round(clamp(W * H / 650, 600, 1100)), px = clamp(W / 90, 10, 14), sy = cy + depth;
      if (!st.p || st.p.length !== N) { st.p = Array.from({ length: N }, (_, i) => ({ r: Math.random(), a: Math.random() * TAU, g: hash(i, 4, 81) > 0.94, id: i })); st.cnt = 0; st.rows = []; st.cx = cx0; }
      st.cx += ((this.m.on ? cx0 + (this.sm.x - cx0) * 0.15 : cx0) - st.cx) * Math.min(1, dt * 2);
      const stir = this.m.on ? 1 + 1.5 * Math.exp(-(((this.sm.y - cy) / (H * 0.3)) ** 2)) : 1;
      for (const c of this.clicks) if (!c.used) { c.used = true; for (let k = 0; k < 60; k++) { const q = st.p[Math.floor(Math.random() * N)]; q.r = 1; q.a = Math.atan2((c.y - cy) / tilt, c.x - st.cx) + (Math.random() - 0.5) * 0.6; } }
      for (const q of st.p) {
        q.r -= dt * 0.05 * (0.3 + q.r) * stir; q.a += dt * 0.35 * stir / (q.r + 0.12);
        if (q.r < 0.03) { q.r = 1 + Math.random() * 0.1; q.a = Math.random() * TAU; st.cnt = Math.min(80, st.cnt + 1); }
        const rr = q.r * R, x = st.cx + Math.cos(q.a) * rr, y = cy + Math.sin(q.a) * rr * tilt + Math.pow(1 - q.r, 3) * depth, fr = Math.sin(q.a), inner = 1 - q.r;
        this.g(bit(q.id, 1, Math.floor(t * (1 + inner * 6))), x, y, q.g || inner > 0.85 ? acc : ink, (q.g ? 0.35 + 0.5 * inner : 0.1 + 0.5 * inner * inner) * (0.7 + 0.3 * fr) * Math.min(1, (1.1 - q.r) * 4), px * (0.75 + 0.35 * inner + 0.15 * fr), false);
      }
      const last = st.rows[st.rows.length - 1];
      if (st.cnt >= 8 && (!last || last.y - sy >= px * 1.35)) { st.cnt -= 8; st.rows.push({ y: sy, b: [0, 1, 2, 3, 4, 5, 6, 7].map(k => bit(Math.floor(t * 10), k, st.rows.length)).join(''), g: Math.random() < 0.14, t }); }
      st.rows = st.rows.filter(r => r.y < H + 20);
      for (const r of st.rows) { r.y += dt * 42; const a = Math.min(1, (t - r.t) * 2); for (let k = 0; k < 8; k++) this.g(r.b[k], st.cx + (k - 3.5) * px * 0.85, r.y + px * 1.2, r.g ? acc : ink, (r.g ? 0.95 : 0.5) * a, px, r.g); }
    }

    // API N: comb. A raw, tangled stream of digits flows in from the left, passes through a comb and comes out parsed into clean, evenly spaced lanes; the critical lane runs gold. Hover a lane on the right to lift it.
    api_n(t, dt) {
      const { W, H, st, acc, ink } = this, N = Math.round(clamp(W * 0.85, 520, 950)), comb = W * 0.46, lanes = 7, top = H * 0.2, bot = H * 0.8, lh = (bot - top) / (lanes - 1), v = 55, gs = clamp(W / 70, 12, 16), px = clamp(W / 85, 10, 14), gl = 3, wts = [3, 5, 2, 1, 4, 3, 2];
      if (!st.p || st.p.length !== N) { const tot = wts.reduce((a, b) => a + b, 0); st.p = Array.from({ length: N }, (_, i) => { let r = Math.random() * tot, lane = 0; while (r > wts[lane]) { r -= wts[lane]; lane++; } return { x0: Math.random() * (W + 80), y0: H * (0.18 + 0.64 * Math.random()), ph: Math.random() * TAU, ph2: Math.random() * TAU, fr: 0.6 + Math.random(), lane, id: i }; }); }
      const hl = this.m.on && this.sm.x > comb ? Math.round((this.sm.y - top) / lh) : -1;
      for (let k = -1; k < lanes; k++) { const y0 = k < 0 ? H * 0.1 : top + k * lh + lh * 0.3, y1 = k === lanes - 1 ? H * 0.9 : top + (k + 1) * lh - lh * 0.3; for (let y = k < 0 ? y0 : y0; y <= (k < 0 ? top - lh * 0.3 : y1); y += px * 0.9) this.g('1', comb + Math.sin(t * 0.8 + y * 0.02) * 1.5, y, ink, 0.45, px, true); }
      for (const q of st.p) {
        const x = ((q.x0 + t * v) % (W + 80)) - 40, yP = (xx) => q.y0 + 38 * Math.sin(xx * 0.008 * q.fr + q.ph) + 16 * Math.sin(xx * 0.027 + q.ph2);
        if (x < comb) { this.g(bit(q.id, Math.floor(x / 9), Math.floor(t * 6)), x, yP(x) + 5 * Math.sin(x * 0.09 + q.ph + t * 2), ink, 0.1 + 0.32 * clamp(x / comb, 0, 1), px * 0.9, false); continue; }
        const e = clamp((x - comb) / 170, 0, 1), sm = e * e * (3 - 2 * e), yc = yP(comb), ly = top + q.lane * lh, y = yc + (ly - yc) * sm, xq = comb + Math.round((x - comb) / gs) * gs, xx = x + (xq - x) * sm, gold = q.lane === gl, h = q.lane === hl;
        this.g(bit(q.lane, Math.round(xq / gs), 1), xx, y + (h ? -2 : 0), gold ? acc : ink, (gold ? 0.9 : h ? 0.9 : 0.42) * (0.5 + 0.5 * sm), px * (h ? 1.25 : 1), gold && sm > 0.9);
      }
    }

    // API O: crystal. Loose data drifts in a cloud around a lattice and settles into it cell by cell, layer by layer, until the structure is complete; a gold scan passes through, then it dissolves and rebuilds. Cursor turns the lattice.
    api_o(t, dt) {
      const { W, H, st, acc, ink, ctx } = this, n = 7, S = 0.27, D = 6, f = Math.min(W * 1.05, H * 1.7), cx = W / 2, cy = H * 0.48, NC = n * n * n;
      if (!st.cell) {
        st.cell = Array.from({ length: NC }, (_, i) => { const a = i % n, b = Math.floor(i / n) % n, c = Math.floor(i / n / n); return { x: (a - (n - 1) / 2) * S, y: (b - (n - 1) / 2) * S, z: (c - (n - 1) / 2) * S, f: 0, g: hash(i, 1, 71) > 0.92, ord: b * 1000 + hash(i, 2, 71) * 999, id: i }; });
        st.queue = st.cell.slice().sort((p, q) => p.ord - q.ord).map(c => c.id);
        st.cl = Array.from({ length: 380 }, (_, i) => ({ u: Math.random() * 2 - 1, a: Math.random() * TAU, r: 1.9 + Math.random() * 0.7, w: (0.05 + Math.random() * 0.08) * (Math.random() < 0.5 ? -1 : 1), id: i }));
        st.fl = []; st.ph = 'build'; st.pt = t; st.qi = 0; st.sp = 0;
      }
      const cpos = (c) => { const a = c.a + t * c.w, rr = Math.sqrt(1 - c.u * c.u) * c.r; return [Math.cos(a) * rr, c.u * c.r * 0.7, Math.sin(a) * rr]; };
      if (st.ph === 'build') {
        st.sp += dt * 26;
        while (st.sp > 1 && st.qi < NC) { st.sp--; st.fl.push({ from: cpos(st.cl[Math.floor(Math.random() * st.cl.length)]), c: st.cell[st.queue[st.qi++]], t }); }
        if (st.qi >= NC && !st.fl.length) { st.ph = 'hold'; st.pt = t; }
      } else if (st.ph === 'hold' && t - st.pt > 2.8) { st.ph = 'rel'; st.pt = t; }
      else if (st.ph === 'rel' && t - st.pt > 1.8) { st.cell.forEach(c => c.f = 0); st.ph = 'build'; st.qi = 0; st.sp = 0; st.pt = t; }
      const yaw = t * 0.22 + (this.sm.x / W - 0.5) * 1.2, pitch = 0.42 + (this.sm.y / H - 0.5) * 0.4, cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const P = (x, y, z) => { const x1 = x * cyw - z * syw, z1 = x * syw + z * cyw, y2 = y * cp + z1 * sp, z2 = -y * sp + z1 * cp + D; return [cx + x1 * f / z2, cy - y2 * f / z2, z2]; };
      const fog = (z) => clamp(1.3 - (z - (D - 1.2)) / 2.4 * 0.7, 0.3, 1);
      for (const c of st.cl) { const q = cpos(c), p = P(...q); this.g(bit(c.id, 1, Math.floor(t * 0.7)), p[0], p[1], ink, 0.13 * fog(p[2]), 0.06 * f / p[2], false); }
      const rel = st.ph === 'rel' ? clamp((t - st.pt) / 1.8, 0, 1) : 0, scan = st.ph === 'hold' ? -1.1 + 2.2 * (t - st.pt) / 2.8 : 9;
      const gold = [];
      for (const c of st.cell) {
        if (!c.f) { if (st.ph === 'build') { const p = P(c.x, c.y, c.z); this.g('\u00b7', p[0], p[1], ink, 0.12 * fog(p[2]), 0.07 * f / p[2], false); } continue; }
        const k = 1 + rel * rel * 3.5, p = P(c.x * k, c.y * k, c.z * k), fl = Math.exp(-(t - c.f) * 3), sc = Math.exp(-(((c.y - scan * S * 3.2) / 0.12) ** 2)), a = (1 - rel) * fog(p[2]);
        if (c.g || sc > 0.3) gold.push([c, p, a, sc, fl]);
        else this.g(bit(c.id, 3, 0), p[0], p[1], ink, (0.5 + 0.4 * fl) * a, 0.075 * f / p[2], false);
      }
      for (const q of st.fl) {
        const u = Math.min(1, (t - q.t) / 1.3), e = u * u * (3 - 2 * u), c = q.c, x = q.from[0] + (c.x - q.from[0]) * e, y = q.from[1] + (c.y - q.from[1]) * e + Math.sin(u * Math.PI) * 0.3, z = q.from[2] + (c.z - q.from[2]) * e, p = P(x, y, z);
        this.g(bit(c.id, 3, 0), p[0], p[1], c.g ? acc : ink, (0.35 + 0.5 * u) * fog(p[2]), 0.07 * f / p[2], false);
        if (u >= 1) c.f = t;
      }
      st.fl = st.fl.filter(q => !q.c.f);
      ctx.globalCompositeOperation = 'lighter';
      for (const [c, p, a, sc, fl] of gold) this.g(bit(c.id, 3, c.g ? Math.floor(t * 2) : 0), p[0], p[1], acc, (c.g ? 0.85 : 0.2) * a + sc * 0.8 * a + fl * 0.3, 0.08 * f / p[2], c.g);
      ctx.globalCompositeOperation = 'source-over';
    }

    // API P: snowflake. Loose vapour of digits drifts in the cold and freezes onto a six-fold crystal that branches outward step by step; fresh growth glints gold. Each melt regrows a different flake.
    api_p(t, dt) {
      const { W, H, st, acc, ink } = this, M = 30, sz = Math.min(W, H) * 0.47 / M, cx = W / 2, cy = H / 2, G = 2 * M + 1, R3 = Math.sqrt(3) / 2;
      const idx = (q, r) => (r + M) * G + (q + M), inside = (q, r) => Math.abs(q) <= M && Math.abs(r) <= M && Math.abs(q + r) <= M, NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
      if (!st.fz) { st.fz = new Float32Array(G * G); st.vap = Array.from({ length: 340 }, (_, i) => ({ a: Math.random() * TAU, r: 0.2 + Math.random(), id: i })); }
      if (!st.rule) { const rules = [[1], [1, 3], [1, 4], [1, 3, 4], [1, 3, 6], [1, 4, 6]]; st.rule = rules[Math.floor(Math.random() * rules.length)]; st.fz.fill(-1); st.fz[idx(0, 0)] = t; st.steps = 0; st.ph = 'grow'; st.next = t + 0.2; }
      if (st.ph === 'grow' && t > st.next) {
        const add = [];
        for (let r = -M; r <= M; r++) for (let q = -M; q <= M; q++) { if (!inside(q, r) || st.fz[idx(q, r)] >= 0) continue; let c = 0; for (const [a, b] of NB) { const qq = q + a, rr = r + b; if (inside(qq, rr) && st.fz[idx(qq, rr)] >= 0) c++; } if (c && st.rule.includes(c)) add.push(idx(q, r)); }
        add.forEach(k => st.fz[k] = t); st.steps++; st.next = t + 0.2;
        if (st.steps >= M - 1 || !add.length) { st.ph = 'hold'; st.pt = t; }
      }
      if (st.ph === 'hold' && t - st.pt > 3.5) { st.ph = 'melt'; st.pt = t; }
      if (st.ph === 'melt' && t - st.pt > 2.2) st.rule = null;
      const melt = st.ph === 'melt' ? clamp((t - st.pt) / 2.2, 0, 1) : 0, rot = t * 0.03 + (this.m.on ? (this.sm.x / W - 0.5) * 0.4 : 0), cr = Math.cos(rot), sr = Math.sin(rot), front = Math.max(2, st.steps) * sz;
      for (const v of st.vap) {
        v.r -= dt * 0.025; v.a += dt * 0.05 * (v.id % 2 ? 1 : -1);
        const rp = v.r * Math.min(W, H) * 0.62; if (rp < front + 6) { v.r = 1.15 + Math.random() * 0.2; v.a = Math.random() * TAU; }
        this.g(bit(v.id, 1, Math.floor(t * 3)), cx + Math.cos(v.a) * rp + Math.sin(t * 1.3 + v.id) * 3, cy + Math.sin(v.a) * rp + Math.cos(t * 1.1 + v.id) * 3, ink, 0.12 + 0.08 * Math.sin(t + v.id), 10, false);
      }
      for (let r = -M; r <= M; r++) for (let q = -M; q <= M; q++) {
        if (!inside(q, r)) continue; const ft = st.fz[idx(q, r)]; if (ft < 0) continue;
        const x0 = sz * (q + r / 2), y0 = sz * r * R3, d = Math.hypot(x0, y0) / (M * sz), out = 1 + melt * 0.35, x = cx + (x0 * cr - y0 * sr) * out, y = cy + (x0 * sr + y0 * cr) * out + melt * melt * 30 * hash(q, r, 4), age = t - ft, fresh = Math.exp(-age * 1.5);
        this.g(bit(q, r, 1), x, y, fresh > 0.3 ? acc : ink, ((0.3 + 0.4 * (1 - d)) + fresh * 0.6) * (1 - melt), sz * (0.95 + 0.25 * fresh), fresh > 0.7);
      }
    }

    // API Q: sunflower. Seeds of 0s and 1s scatter, then settle into a head as the divergence angle tunes itself toward the golden angle; when it locks, the spirals appear in gold. Hover to tune the angle yourself.
    api_q(t, dt) {
      const { W, H, st, acc, ink } = this, N = 950, g = Math.PI * (3 - Math.sqrt(5)), R = Math.min(W, H) * 0.48, c = R / Math.sqrt(N), cx = W / 2, cy = H / 2, CY = 16;
      if (st.t0 == null || t - st.t0 > CY) { st.t0 = t; st.cyc = (st.cyc || 0) + 1; st.a0 = g + (Math.random() < 0.5 ? -1 : 1) * (0.08 + Math.random() * 0.25); }
      const tau = t - st.t0, ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, e = ease((tau - 0.3) / 3) * (1 - ease((tau - CY + 1.8) / 1.6));
      const tgt = this.m.on ? g + (this.sm.x / W - 0.5) * 0.24 : g + (st.a0 - g) * Math.exp(-tau * 0.42) * Math.cos(tau * 1.1);
      st.al = st.al == null ? tgt : st.al + (tgt - st.al) * Math.min(1, dt * 3);
      const lock = Math.exp(-Math.abs(st.al - g) * 140) * e, rot = t * 0.05;
      for (let i = 1; i < N; i++) {
        const u = Math.sqrt(i / N), r = c * Math.sqrt(i), a = i * st.al + rot, sx = W * hash(i, st.cyc, 91), sy = H * hash(i, st.cyc, 92);
        const x = sx + (cx + Math.cos(a) * r - sx) * e, y = sy + (cy + Math.sin(a) * r - sy) * e, arm = lock > 0.35 && (i % 21 === 0 || i % 34 === 0);
        this.g(bit(i, 1, e < 0.9 ? Math.floor(t * 4) : 0), x, y, arm ? acc : ink, arm ? 0.45 + 0.5 * lock : (0.12 + 0.38 * u) * (0.6 + 0.4 * e), 6 + 8 * u * e + 4 * (1 - e), arm && lock > 0.7);
      }
    }

    // API R: swell. A choppy sea of digits, waves running every way at once, slowly organises into long ordered swell lines rolling in, gold along the crests; then the wind shifts and it breaks up again. Cursor sets the swell direction.
    api_r(t, dt) {
      const { W, H, st, acc, ink } = this, hz = H * 0.3, rows = 44, cols = Math.round(clamp(W / 13, 50, 80)), camH = 1.5, f = H * 0.9;
      if (!st.wv) st.wv = Array.from({ length: 7 }, () => ({ a: Math.random() * TAU, k: 0.7 + Math.random() * 1.6, w: 0.8 + Math.random() * 1.2, p: Math.random() * TAU, A: 0.08 + Math.random() * 0.08 }));
      const ord = 0.5 - 0.5 * Math.cos(t * TAU / 20), sw = ord * ord * (3 - 2 * ord), dir = st.dir = (st.dir ?? 0) + ((this.m.on ? (this.sm.x / W - 0.5) * 1.2 : Math.sin(t * 0.05) * 0.3) - (st.dir ?? 0)) * Math.min(1, dt * 2), sd = Math.sin(dir), cd = Math.cos(dir);
      for (let j = rows - 1; j >= 0; j--) {
        const z = 2 * Math.pow(30, j / (rows - 1)), fade = clamp(1.15 - j / rows, 0.25, 1);
        for (let i = 0; i < cols; i++) {
          const xw = ((i + 0.5) / cols - 0.5) * z * (W / f) * 1.15;
          let ch = 0; for (const w of st.wv) ch += w.A * Math.sin(w.k * (xw * Math.cos(w.a) + z * Math.sin(w.a)) - w.w * t + w.p);
          const ph = 0.55 * (xw * sd + z * cd) + t * 1.3, s1 = Math.sin(ph), sv = 0.42 * s1 + 0.12 * Math.sin(2 * ph + 1), h = (1 - sw) * ch + sw * sv, crest = sw > 0.45 && s1 > 0.93;
          const x = W / 2 + xw * f / z, y = hz + f * (camH - h) / z, px = clamp(0.32 * f / z, 5, 18);
          if (x < -10 || x > W + 10 || y > H + 20) continue;
          this.g(bit(i, j, crest ? 0 : Math.floor(t * (1 + 5 * (1 - sw)))), x, y, crest ? acc : ink, crest ? 0.9 * fade * (sw - 0.3) * 1.4 : (0.1 + 0.45 * clamp(h + 0.35, 0, 1)) * fade, px, crest && j < 12);
        }
      }
    }

    // API S: filings. Scattered digits lie like iron filings and slowly turn to follow the field between two poles, tracing its lines; every so often the poles drift and the pattern resettles. Hover to bring a third pole; click to flip it.
    api_s(t, dt) {
      const { W, H, st, acc, ink } = this, N = Math.round(clamp(W * H / 520, 700, 1300));
      if (!st.f || st.f.length !== N) { st.f = Array.from({ length: N }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, a: Math.random() * Math.PI, id: i })); st.next = 0; st.sign = 1; st.pc = null; }
      if (!st.pc || t > st.next) { st.pt = [{ x: W * (0.24 + 0.1 * Math.random()), y: H * (0.32 + 0.36 * Math.random()), q: 1 }, { x: W * (0.66 + 0.1 * Math.random()), y: H * (0.32 + 0.36 * Math.random()), q: -1 }]; if (!st.pc) st.pc = st.pt.map(p => ({ ...p })); st.next = t + 14; st.shake = t; }
      st.pc.forEach((p, i) => { p.x += (st.pt[i].x - p.x) * Math.min(1, dt * 0.6); p.y += (st.pt[i].y - p.y) * Math.min(1, dt * 0.6); });
      for (const c of this.clicks) if (!c.used) { c.used = true; st.sign *= -1; }
      const poles = this.m.on ? st.pc.concat([{ x: this.sm.x, y: this.sm.y, q: 0.8 * st.sign }]) : st.pc, kick = Math.exp(-(t - st.shake) * 1.2) * 0.25;
      for (const q of st.f) {
        let bx = 0, by = 0, near = 1e9;
        for (const p of poles) { const dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy + 400; bx += p.q * dx / d2; by += p.q * dy / d2; near = Math.min(near, d2); }
        const str = clamp(Math.hypot(bx, by) * 60, 0, 1); let d = angDiff(Math.atan2(by, bx), q.a); if (d > Math.PI / 2) d -= Math.PI; else if (d < -Math.PI / 2) d += Math.PI;
        q.a += d * Math.min(1, dt * (0.4 + 2.2 * str)) + (Math.random() - 0.5) * kick;
        const al = 1 - Math.abs(d) / (Math.PI / 2), hot = near < 2400, ca = Math.cos(q.a) * 3.6, sa = Math.sin(q.a) * 3.6, c = hot ? acc : ink, A = hot ? 0.85 : (0.1 + 0.45 * al * (0.4 + 0.6 * str));
        this.g(bit(q.id, 0, 1), q.x - ca, q.y - sa, c, A, 8, false); this.g(bit(q.id, 1, 1), q.x + ca, q.y + sa, c, A, 8, false);
      }
      for (const p of poles) for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + t * 0.4; this.g(k ? '0' : '1', p.x + (k ? Math.cos(a) * 9 : 0), p.y + (k ? Math.sin(a) * 9 : 0), acc, k ? 0.6 : 0.95, k ? 10 : 15, !k); }
    }

    // API T: convection. A simmering field of digits slowly organises itself into a honeycomb of convection cells, gold at each upwelling centre, then dissolves back into simmer. Hover to calm the field into cells beneath the cursor.
    api_t(t, dt) {
      const { W, H, acc, ink } = this, cell = clamp(W / 64, 13, 16), cols = Math.ceil(W / cell) + 1, rows = Math.ceil(H / cell) + 1, k = TAU / (cell * 7.5), R3 = Math.sqrt(3) / 2;
      const o0 = 0.5 - 0.5 * Math.cos(t * TAU / 22), O = o0 * o0 * (3 - 2 * o0), ox = t * 4;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = i * cell, y = j * cell, X = x + ox;
        const a1 = k * X, a2 = k * (-X / 2 + y * R3), a3 = k * (-X / 2 - y * R3), vh = (Math.cos(a1) + Math.cos(a2) + Math.cos(a3)) / 3;
        const vn = (Math.sin(x * 0.021 + t * 0.7) * Math.sin(y * 0.027 - t * 0.5) + 0.6 * Math.sin((x + y) * 0.013 + t * 0.9) + 0.4 * Math.sin(x * 0.05 - y * 0.04 + t * 1.3)) / 2;
        let o = O; if (this.m.on) { const dx = x - this.sm.x, dy = y - this.sm.y; o = clamp(o + 0.9 * Math.exp(-(dx * dx + dy * dy) / 14000), 0, 1); }
        const v = o * vh + (1 - o) * vn, gx = -k * (Math.sin(a1) - 0.5 * Math.sin(a2) - 0.5 * Math.sin(a3)) / 3, gy = -k * R3 * (Math.sin(a2) - Math.sin(a3)) / 3;
        const px = x - gx * o * 60, py = y - gy * o * 60, hot = o > 0.6 && vh > 0.82, lv = clamp((v + 0.5) / 1.5, 0, 1);
        this.g(v > 0.15 ? '1' : '0', px, py, hot ? acc : ink, hot ? 0.5 + 0.45 * o : 0.07 + 0.55 * Math.pow(lv, 1.6), cell * (0.62 + 0.25 * lv), false);
      }
    }

    // API U: nautilus. A shell of 0s and 1s grows chamber by chamber along a logarithmic spiral while the view slowly pulls back, so it grows forever; loose digits drift in to fill each new chamber in gold. Cursor turns the shell.
    api_u(t, dt) {
      const { W, H, st, acc, ink } = this, b = 0.1759, R = Math.min(W, H) * 0.44, sp = 11, Dl = TAU / 14;
      if (st.th == null) { st.th = 3; st.rot = 0; st.lk = -1; st.ft = -99; st.p = Array.from({ length: 150 }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, id: i })); }
      st.th += dt * 0.09; st.rot += ((this.m.on ? (this.sm.x / W - 0.5) * 2 : 0) - st.rot) * Math.min(1, dt * 1.5);
      const th0 = st.th, rr = (th) => R * Math.exp(b * (th - th0)), lk = Math.floor(th0 / Dl), fill = th0 / Dl - lk;
      if (lk !== st.lk) { st.lk = lk; st.ft = t; }
      const tipA = th0 + st.rot, cx = W / 2 - Math.cos(tipA) * R * 0.2, cy = H / 2 - Math.sin(tipA) * R * 0.2;
      const P = (th, rad) => [cx + rad * Math.cos(th + st.rot), cy + rad * Math.sin(th + st.rot)];
      for (let kk = lk; kk > lk - 70; kk--) {
        const tA = kk * Dl, tB = Math.min((kk + 1) * Dl, th0), ro = rr(tB); if (ro < 3) break;
        const m = clamp(Math.pow(2, Math.round(Math.log2(Math.max(1, Dl * ro / sp)))), 1, 64), newest = kk === lk;
        for (let j = 0; j < m; j++) {
          const th = tA + j * Dl / m; if (th > th0) break;
          const o = rr(th), ri = rr(th - TAU), w = o - ri, n = Math.max(1, Math.round(w / sp)), q = Math.round(th / (Dl / 64));
          for (let k = 1; k <= n; k++) {
            const [x, y] = P(th, ri + w * k / n), ch = bit(q, k, 1);
            if (k === n) this.g(ch, x, y, newest ? acc : ink, newest ? 0.85 : 0.55, Math.max(6, Math.min(14, sp * 1.05)), false);
            else if (j === 0) { const fl = kk === lk ? Math.exp(-(t - st.ft) * 0.8) : 0; this.g(ch, x, y, fl > 0.15 ? acc : ink, 0.42 + 0.5 * fl, 11, false); }
            else if (newest) { if (hash(q, k, 3) < fill) this.g(ch, x, y, acc, 0.5, 10, false); }
            else this.g(ch, x, y, ink, 0.1 + 0.06 * (k % 2), 9, false);
          }
        }
      }
      const tx = P(th0 - 0.2, (rr(th0 - 0.2) + rr(th0 - 0.2 - TAU)) / 2);
      for (const q of st.p) {
        const dx = tx[0] - q.x, dy = tx[1] - q.y, d = Math.hypot(dx, dy);
        q.x += dx / d * dt * 26 + Math.sin(t * 0.7 + q.id) * dt * 10; q.y += dy / d * dt * 26 + Math.cos(t * 0.6 + q.id) * dt * 10;
        if (d < 18) { const e = Math.floor(Math.random() * 4); q.x = e === 0 ? -10 : e === 1 ? W + 10 : Math.random() * W; q.y = e === 2 ? -10 : e === 3 ? H + 10 : Math.random() * H; }
        this.g(bit(q.id, 1, Math.floor(t * 2)), q.x, q.y, d < 90 ? acc : ink, d < 90 ? 0.5 : 0.16, 10, false);
      }
    }

    // API V: pendulum wave. A row of digit pendulums, each swinging a little faster than the last, drifts through chaos into waves, braids and moments of perfect unison, looping every 60 seconds. Hover to scrub through the cycle.
    api_v(t, dt) {
      const { W, H, st, acc, ink } = this, N = Math.max(18, Math.round(W / 40)), T = 60, K = 12, top = H * 0.06, L = H * 0.66, th0 = 0.3, x0 = W * 0.08, x1 = W * 0.92;
      if (st.tt == null) { st.tt = 0; st.hist = []; }
      st.tt += dt; if (this.m.on) { const tg = Math.floor(st.tt / T) * T + (this.sm.x / W) * T; st.tt += (tg - st.tt) * Math.min(1, dt * 1.5); }
      const tt = st.tt, ph = (i) => TAU * (K + i) / T * tt;
      let cr = 0, ci = 0; for (let i = 0; i < N; i++) { cr += Math.cos(ph(i)); ci += Math.sin(ph(i)); }
      const coh = Math.hypot(cr, ci) / N, bobs = [];
      for (let i = 0; i < N; i++) { const px = x0 + (x1 - x0) * i / (N - 1), a = th0 * Math.cos(ph(i)); bobs.push([px, px + L * Math.sin(a), top + L * Math.cos(a)]); }
      st.hist.unshift(bobs.map(b => [b[1], b[2]])); if (st.hist.length > 12) st.hist.pop();
      bobs.forEach(([px, bx, by], i) => {
        const n = Math.floor(L / 13);
        for (let k = 1; k < n; k++) { const u = k / n; this.g(bit(i, k, 1), px + (bx - px) * u, top + (by - top) * u, ink, (0.08 + 0.2 * coh) * (0.4 + 0.6 * u), 10, false); }
        for (let h = 1; h < st.hist.length; h++) { const q = st.hist[h][i]; this.g(bit(i, h, 2), q[0], q[1], coh > 0.7 ? acc : ink, 0.3 * (1 - h / st.hist.length), 11, false); }
        this.g('1', bx, by, coh > 0.7 ? acc : ink, 0.55 + 0.4 * coh, 16, true);
        this.g('0', px, top, ink, 0.4, 10, false);
      });
    }

    // API W: fireflies. Fireflies of 0s and 1s blink at random over a meadow, then slowly fall into step until the whole field flashes gold as one, before drifting apart again. Hover to carry a lantern they synchronise with.
    api_w(t, dt) {
      const { W, H, st, acc, ink, ctx } = this, N = Math.round(clamp(W * H / 2000, 180, 320)), CY = 36, fw = TAU * 0.42;
      if (!st.f || st.f.length !== N) { st.f = Array.from({ length: N }, (_, i) => ({ x: Math.random() * W, y: H * (0.1 + 0.75 * Math.random()), ph: Math.random() * TAU, w: fw * (1 + 0.18 * (Math.random() - 0.5)), dx: Math.random() * TAU, id: i })); st.gr = Array.from({ length: Math.round(W / 9) }, (_, i) => ({ x: i * 9 + Math.random() * 6, h: 18 + 60 * Math.pow(Math.random(), 2), ph: Math.random() * TAU })); }
      const kc = 0.5 - 0.5 * Math.cos(t * TAU / CY), Kc = 2.4 * kc * kc;
      let cr = 0, ci = 0; for (const q of st.f) { cr += Math.cos(q.ph); ci += Math.sin(q.ph); } const Rm = Math.hypot(cr, ci) / N, psi = Math.atan2(ci, cr), lp = t * fw;
      for (const g of st.gr) { const n = Math.floor(g.h / 9); for (let k = 0; k < n; k++) { const u = k / n, sw = Math.sin(t * 0.6 + g.ph + g.x * 0.01) * 6 * u * u; this.g(bit(Math.round(g.x), k, 1), g.x + sw, H - 4 - k * 9, ink, 0.1 + 0.06 * (1 - u), 10, false); } }
      ctx.globalCompositeOperation = 'lighter';
      for (const q of st.f) {
        let w = q.w + Kc * Rm * Math.sin(psi - q.ph);
        const d = this.m.on ? Math.hypot(q.x - this.sm.x, q.y - this.sm.y) : 1e9; if (d < 140) w += 1.8 * (1 - d / 140) * Math.sin(lp - q.ph);
        q.ph += w * dt; if (q.ph > TAU) q.ph -= TAU;
        q.x += Math.sin(t * 0.3 + q.dx) * 6 * dt; q.y += Math.cos(t * 0.25 + q.dx * 1.3) * 4 * dt;
        const u = q.ph, b = u < 0.9 ? Math.pow(Math.sin(u / 0.9 * Math.PI), 2) : 0;
        if (b > 0.05) { this.g('0', q.x, q.y, acc, 0.12 * b, 30, false); this.g(bit(q.id, 1, 1), q.x, q.y, acc, 0.3 + 0.65 * b, 11 + 5 * b, b > 0.6); }
        else this.g(bit(q.id, 1, 1), q.x, q.y, ink, 0.12, 10, false);
      }
      if (this.m.on) { const u = ((lp % TAU) + TAU) % TAU, b = u < 0.9 ? Math.pow(Math.sin(u / 0.9 * Math.PI), 2) : 0; this.g('0', this.sm.x, this.sm.y, acc, 0.15 + 0.2 * b, 40, false); this.g('1', this.sm.x, this.sm.y, acc, 0.5 + 0.45 * b, 16, true); }
      ctx.globalCompositeOperation = 'source-over';
    }

    // API X: web. Drifting silk of digits is spun into an orb web, frame and radii first, then the spiral, until dew gathers on it in gold; then the wind lifts it away and a new web begins. Cursor is the breeze.
    api_x(t, dt) {
      const { W, H, st, acc, ink } = this, CY = 26, tau = t % CY, cyc = Math.floor(t / CY), cx = W * 0.5, cy = H * 0.47, NR = 18, R = Math.min(W * 0.42, H * 0.46), TS = 14, sp = 9;
      if (st.cyc !== cyc) { st.cyc = cyc; st.rad = Array.from({ length: NR }, (_, i) => ({ a: (i + (hash(i, cyc, 6) - 0.5) * 0.4) / NR * TAU, l: R * (0.82 + 0.28 * hash(i, cyc, 5)) })); }
      if (!st.fl) st.fl = Array.from({ length: 90 }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, id: i }));
      const cl = (u) => clamp(u, 0, 1), rP = cl(tau / 3.5), sP = cl((tau - 3.5) / 8), dew = cl((tau - 11.5) / 4), brk = cl((tau - 20) / 4.5), fade = 1 - brk;
      const wind = this.m.on ? (this.sm.x - cx) / W * 30 : 0, wy = this.m.on ? (this.sm.y - cy) / H * 16 : 0;
      const pos = (i, f) => { const r = st.rad[i % NR], rr = r.l * f, sway = Math.sin(t * 0.6) * 4 * f + wind * f, lift = brk * brk * H * 0.6 * f * (0.5 + hash(i, cyc, 8)); return [cx + Math.cos(r.a) * rr + sway, cy + Math.sin(r.a) * rr + wy * f - lift + brk * Math.sin(t * 2 + i) * 20 * f]; };
      const seg = (A, B, col, al, seed, sz) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(L / sp)); for (let k = 0; k < n; k++) { const u = k / n; this.g(bit(seed, k, 1), A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, col, al, sz || 10, false); } };
      for (const q of st.fl) { q.x += Math.sin(t * 0.3 + q.id) * 8 * dt + 4 * dt; q.y += Math.cos(t * 0.27 + q.id * 1.7) * 6 * dt; if (q.x > W + 10) q.x = -10; this.g(bit(q.id, 1, Math.floor(t)), q.x, q.y, ink, 0.1, 9, false); }
      for (let i = 0; i < NR; i++) {
        const g = cl(rP * 1.6 - i / NR * 0.6); if (g <= 0) continue;
        seg(pos(i, 0.02), pos(i, g), ink, 0.32 * fade, i, 10);
        if (g >= 1) seg(pos(i, 1), pos(i + 1, 1), ink, 0.38 * fade, i + 40, 10);
      }
      const total = TS * NR, shown = Math.floor(sP * total);
      for (let s2 = 0; s2 < shown; s2++) {
        const k = s2 / NR, f0 = 0.9 - 0.76 * k / TS, f1 = 0.9 - 0.76 * (s2 + 1) / NR / TS, A = pos(s2, f0), B = pos(s2 + 1, f1), L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(L / sp));
        for (let q = 0; q < n; q++) {
          const u = q / n, x = A[0] + (B[0] - A[0]) * u, y = A[1] + (B[1] - A[1]) * u + Math.sin(u * Math.PI) * 2, dw = hash(s2, q, cyc) < 0.16 * dew;
          if (dw) { const near = this.m.on ? Math.max(0, 1 - Math.hypot(x - this.sm.x, y - this.sm.y) / 120) : 0; this.g('0', x, y + 2, acc, (0.55 + 0.4 * Math.max(near, 0.5 + 0.5 * Math.sin(t * 2 + s2 + q))) * fade, 11, false); }
          else this.g(bit(s2, q, 3), x, y, ink, 0.3 * fade, 9, false);
        }
      }
      if (rP > 0) for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + t * 0.5; this.g('1', cx + Math.cos(a) * 5 + wind * 0.02, cy + Math.sin(a) * 5 - brk * brk * 30, ink, 0.5 * fade, 10, false); }
    }

    // API Y: crystals. Vapour of digits freezes into a new crystal each cycle: six-fold, twelve-fold or square lattices with different growth rules. A gold shimmer passes through the finished form, then it sublimates into drifting vapour while the next seed begins. Cursor turns the crystal.
    api_y(t, dt) {
      const { W, H, st, acc, ink } = this, M = 30, G = 2 * M + 1, cx = W / 2, cy = H / 2, R3 = Math.sqrt(3) / 2, base = Math.min(W, H) * 0.47 / M;
      const LAT = {
        hex: { nb: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]], inside: (q, r) => Math.abs(q) <= M && Math.abs(r) <= M && Math.abs(q + r) <= M, pos: (q, r, s) => [s * (q + r / 2), s * r * R3], rules: [[1], [1, 3], [1, 4], [1, 3, 4], [1, 3, 6], [1, 4, 6]] },
        sq4: { nb: [[1, 0], [-1, 0], [0, 1], [0, -1]], inside: (q, r) => Math.abs(q) + Math.abs(r) <= M, pos: (q, r, s) => [s * q, s * r], rules: [[1], [1, 3], [1, 4]] },
        sq8: { nb: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]], inside: (q, r) => Math.abs(q) <= M * 0.75 && Math.abs(r) <= M * 0.75, pos: (q, r, s) => [s * q, s * r], rules: [[1], [1, 5]] }
      };
      const idx = (q, r) => (r + M) * G + (q + M);
      if (!st.fz) { st.fz = new Float32Array(G * G); st.vap = Array.from({ length: 300 }, (_, i) => ({ a: Math.random() * TAU, r: 0.3 + Math.random(), id: i })); st.dust = []; st.rot = 0; st.cyc = 0; }
      if (!st.lat) {
        const r = Math.random(), lt = r < 0.5 ? 'hex' : r < 0.65 ? 'hex12' : r < 0.85 ? 'sq4' : 'sq8', L = LAT[lt === 'hex12' ? 'hex' : lt];
        st.lat = lt; st.L = L; st.rule = L.rules[Math.floor(Math.random() * L.rules.length)]; st.sz = base * (lt === 'sq8' ? 1.25 : lt === 'sq4' ? 1.05 : 1);
        st.fz.fill(-1); st.fz[idx(0, 0)] = t; st.steps = 0; st.ph = 'grow'; st.next = t + 0.6; st.r0 = Math.random() * TAU; st.cyc++;
      }
      const L = st.L;
      if (st.ph === 'grow' && t > st.next) {
        const add = [];
        for (let r = -M; r <= M; r++) for (let q = -M; q <= M; q++) { if (!L.inside(q, r) || st.fz[idx(q, r)] >= 0) continue; let c = 0; for (const [a, b] of L.nb) { const qq = q + a, rr = r + b; if (L.inside(qq, rr) && st.fz[idx(qq, rr)] >= 0) c++; } if (c && st.rule.includes(c)) add.push(idx(q, r)); }
        add.forEach(k => st.fz[k] = t); st.steps++; st.next = t + 0.16 + st.steps * 0.004;
        if (st.steps >= M - 1 || !add.length) { st.ph = 'hold'; st.pt = t; }
      }
      st.rot += ((this.m.on ? (this.sm.x / W - 0.5) * 0.8 : 0) - st.rot) * Math.min(1, dt * 1.5);
      const rot = st.r0 + t * 0.025 + st.rot, sz = st.sz, cells = [];
      const tf = (x0, y0, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return [cx + x0 * c - y0 * s, cy + x0 * s + y0 * c]; };
      for (let r = -M; r <= M; r++) for (let q = -M; q <= M; q++) { if (!L.inside(q, r)) continue; const ft = st.fz[idx(q, r)]; if (ft >= 0) cells.push([q, r, ft]); }
      if (st.ph === 'hold' && t - st.pt > 3.2) {
        for (const [q, r] of cells) { const [x0, y0] = L.pos(q, r, sz), angs = st.lat === 'hex12' ? [rot, rot + Math.PI / 6] : [rot]; for (const ang of angs) { const [x, y] = tf(x0, y0, ang), dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1, sp = 14 + 40 * Math.random(); st.dust.push({ x, y, vx: dx / d * sp - dy / d * 22, vy: dy / d * sp + dx / d * 22 - 8, t, life: 2.5 + Math.random() * 2, g: Math.random() < 0.12, id: q * 131 + r }); } }
        st.lat = null; return this.api_y(t, 0);
      }
      const front = Math.max(2, st.steps) * sz;
      for (const v of st.vap) {
        v.r -= dt * 0.022; v.a += dt * 0.05 * (v.id % 2 ? 1 : -1);
        const rp = v.r * Math.min(W, H) * 0.62; if (rp < front + 8) { v.r = 1.15 + Math.random() * 0.25; v.a = Math.random() * TAU; }
        this.g(bit(v.id, 1, Math.floor(t * 3)), cx + Math.cos(v.a) * rp + Math.sin(t * 1.3 + v.id) * 3, cy + Math.sin(v.a) * rp + Math.cos(t * 1.1 + v.id) * 3, ink, 0.1 + 0.06 * Math.sin(t + v.id), 10, false);
      }
      st.dust = st.dust.filter(p => t - p.t < p.life);
      for (const p of st.dust) { const a = (t - p.t) / p.life; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 0.4; p.vy *= 1 - dt * 0.4; p.vx += Math.sin(t * 0.8 + p.id) * 6 * dt; this.g(bit(p.id, 2, Math.floor(t * 4)), p.x, p.y, p.g ? acc : ink, (p.g ? 0.7 : 0.5) * (1 - a) * (1 - a), sz * (1 - 0.4 * a), false); }
      const shim = st.ph === 'hold' ? (t - st.pt) / 3.2 * (M + 6) * sz : -1e4;
      const angs = st.lat === 'hex12' ? [rot, rot + Math.PI / 6] : [rot];
      for (const [q, r, ft] of cells) {
        const [x0, y0] = L.pos(q, r, sz), d = Math.hypot(x0, y0), fresh = Math.exp(-(t - ft) * 1.5), sh = Math.exp(-(((d - shim) / (sz * 2.5)) ** 2)), born = Math.min(1, (t - ft) * 4);
        angs.forEach((ang, ai) => { const [x, y] = tf(x0, y0, ang), hot = fresh > 0.3 || sh > 0.3; this.g(bit(q, r, ai), x, y, hot ? acc : ink, ((0.3 + 0.4 * (1 - d / (M * sz))) * (ai ? 0.6 : 1) + fresh * 0.6 + sh * 0.6) * born, sz * (0.92 + 0.25 * Math.max(fresh, sh)), fresh > 0.7); });
      }
    }

    // ANALYST O: loom. Traffic is woven row by row into a slowly rising cloth of 0s and 1s; its pattern is the network's rhythm, and flaws in the weave glow green. The cursor ripples the cloth.
    analyst_o(t, dt) {
      const { W, H, ink, acc } = this, cell = clamp(W / 70, 12, 15), cols = Math.ceil(W / cell), fell = H * 0.8, pos = t * 16 / cell, wr = Math.floor(pos), fr = pos - wr, rowsUp = Math.ceil(fell / cell) + 1;
      const ripple = (x, y) => { if (!this.m.on) return 0; const dx = x - this.sm.x, dy = y - this.sm.y, d2 = dx * dx + dy * dy; return d2 < 30000 ? Math.sin(Math.sqrt(d2) * 0.06 - t * 3) * 5 * Math.exp(-d2 / 12000) : 0; };
      const cellAt = (i, k, x, y, a0) => {
        const tw = ((i + k) & 3) < 2, im = 0.5 + 0.5 * Math.sin(i * 0.11 + Math.sin(k * 0.06) * 2.2) * Math.cos(k * 0.085 - i * 0.045), an = hash(Math.floor(i / 3), k, 77) > 0.993;
        if (an) this.g(bit(i, k, Math.floor(t * 3)), x, y, acc, 0.95 * a0, cell * 0.85, true);
        else this.g(tw ? '1' : '0', x, y, ink, (0.08 + 0.4 * im) * (tw ? 1 : 0.45) * a0, cell * 0.75, false);
      };
      for (let r = 0; r <= rowsUp; r++) {
        const k = wr - r, y = fell - (r + fr) * cell; if (y < -cell) break;
        for (let i = 0; i < cols; i++) { const x = (i + 0.5) * cell; cellAt(i, k, x, y + ripple(x, y), 1); }
      }
      const k = wr + 1, y = fell + (1 - fr) * cell, ltr = k % 2 === 0, sx = (ltr ? fr : 1 - fr) * W;
      for (let i = 0; i < cols; i++) { const x = (i + 0.5) * cell; if (ltr ? x < sx : x > sx) cellAt(i, k, x, y, 1); }
      for (let q = 0; q < 3; q++) this.g('1', sx + (ltr ? -q : q) * cell * 0.7, y, ink, 0.9 - q * 0.25, cell * 0.9, q === 0);
      for (let i = 0; i < cols; i++) { const x0 = (i + 0.5) * cell; for (let yy = y + cell; yy < H + cell; yy += cell) { const u = (yy - fell) / (H - fell); this.g(i % 2 ? '1' : '0', W / 2 + (x0 - W / 2) * (1 - u * 0.12) + (i % 2 ? 1 : -1) * Math.sin(t * 1.2 + k) * 1.5, yy, ink, 0.12, cell * 0.65, false); } }
    }

    // ANALYST P: orrery. Hosts circle a hub on tilted orbits by role while traffic arcs between them; now and then one body wanders off its path and glows green. Cursor tilts the system.
    analyst_p(t, dt) {
      const { W, H, st, acc, ink } = this, D = 9, f = Math.min(W * 1.05, H * 1.75), cx = W / 2, cy = H * 0.54, rings = [1.1, 1.8, 2.5, 3.2, 3.9], cnt = [3, 5, 6, 8, 7];
      if (!st.b) { st.b = []; rings.forEach((r, k) => { for (let q = 0; q < cnt[k]; q++) st.b.push({ k, r, a: q / cnt[k] * TAU + hash(k, q, 3), w: 0.5 / Math.pow(r, 1.5), id: st.b.length }); }); st.an = -1; st.anT = -99; st.arcs = []; st.next = 0; }
      if (t - st.anT > 8) { st.an = Math.floor(Math.random() * st.b.length); st.anT = t; }
      const yaw = t * 0.04 + (this.sm.x / W - 0.5) * 0.8, pitch = 0.5 + (this.sm.y / H - 0.5) * 0.4, cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const P = (x, y, z) => { const x1 = x * cyw - z * syw, z1 = x * syw + z * cyw, y2 = y * cp + z1 * sp, z2 = -y * sp + z1 * cp + D; return [cx + x1 * f / z2, cy - y2 * f / z2, z2]; };
      const fog = (z) => clamp(1.3 - (z - (D - 4)) / 8 * 0.8, 0.35, 1);
      rings.forEach((r, k) => { const n = Math.round(60 + r * 22); for (let q = 0; q < n; q++) { const a = q / n * TAU, p = P(Math.cos(a) * r, 0, Math.sin(a) * r); this.g(q % 3 ? '0' : '1', p[0], p[1], ink, 0.13 * fog(p[2]), 0.09 * f / p[2], false); } });
      const ae = Math.max(0, Math.sin(Math.PI * Math.min(1, (t - st.anT) / 8))), at = t - st.anT;
      const bpos = (b, dtb) => { const a = b.a + (t - (dtb || 0)) * b.w; let r = b.r, y = 0; if (b.id === st.an) { const tt = at - (dtb || 0); r *= 1 + 0.2 * ae * Math.sin(tt * 2.3); y = 0.6 * ae * Math.sin(tt * 1.7); } return [Math.cos(a) * r, y, Math.sin(a) * r]; };
      if (t > st.next) { const a = Math.floor(Math.random() * st.b.length), b = Math.random() < 0.3 ? -1 : Math.floor(Math.random() * st.b.length); if (a !== b) st.arcs.push({ a, b, t }); st.next = t + 0.5 + Math.random() * 0.6; }
      st.arcs = st.arcs.filter(r => t - r.t < 1.6);
      for (const r of st.arcs) { const A = bpos(st.b[r.a]), B = r.b < 0 ? [0, 0, 0] : bpos(st.b[r.b]), u = (t - r.t) / 1.6; for (let q = 0; q < 7; q++) { const uu = u - q * 0.03; if (uu < 0) break; const p = P(A[0] + (B[0] - A[0]) * uu, A[1] + (B[1] - A[1]) * uu + Math.sin(uu * Math.PI) * 0.7, A[2] + (B[2] - A[2]) * uu); this.g(bit(q, r.a, Math.floor(t * 8)), p[0], p[1], ink, (0.75 - q * 0.1) * fog(p[2]), 0.13 * f / p[2], false); } }
      for (let q = 0; q < 7; q++) { const a = q / 7 * TAU + t * 0.6, p = P(q ? Math.cos(a) * 0.18 : 0, 0, q ? Math.sin(a) * 0.18 : 0); this.g(q ? '0' : '1', p[0], p[1], ink, 0.85, (q ? 0.13 : 0.22) * f / p[2], !q); }
      for (const b of st.b) {
        const an = b.id === st.an && ae > 0.05, p0 = bpos(b), p = P(...p0), s = f / p[2], fo = fog(p[2]);
        if (an) for (let k = 1; k < 14; k++) { const q = P(...bpos(b, k * 0.12)); this.g(bit(k, b.id, 1), q[0], q[1], acc, 0.7 * ae * (1 - k / 14) * fo, 0.1 * s, false); }
        this.g('1', p[0], p[1], an ? acc : ink, (an ? 0.95 : 0.8) * fo, 0.2 * s, true);
        for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + t * 1.3 + b.id; this.g('0', p[0] + Math.cos(a) * 0.17 * s, p[1] + Math.sin(a) * 0.08 * s, an ? acc : ink, (an ? 0.7 : 0.35) * fo, 0.09 * s, false); }
      }
    }

    // ANALYST Q: resonance. Digits scattered across a plate settle into the nodal lines of a vibration; when the frequency shifts the pattern reforms, and a few digits never settle and glow green. Cursor tunes the frequency.
    analyst_q(t, dt) {
      const { W, H, st, acc, ink } = this, N = Math.round(clamp(W * H / 420, 700, 1500)), modes = [[1, 3], [2, 5], [3, 4], [1, 5], [3, 7], [2, 7], [4, 5]], PI = Math.PI;
      if (!st.p || st.p.length !== N) { st.p = Array.from({ length: N }, (_, i) => ({ x: Math.random(), y: Math.random(), an: hash(i, 2, 61) > 0.985, id: i })); st.mi = 0; st.mt = t; }
      if (this.m.on) { const m = Math.min(modes.length - 1, Math.floor(this.sm.x / W * modes.length)); if (m !== st.mi) { st.mi = m; st.mt = t; } }
      else if (t - st.mt > 7) { st.mi = (st.mi + 1) % modes.length; st.mt = t; }
      const [n, m] = modes[st.mi], kick = Math.exp(-(t - st.mt) * 1.5), sc = Math.min(2, dt * 30);
      for (const q of st.p) {
        const X = q.x, Y = q.y, cnx = Math.cos(n * PI * X), cmx = Math.cos(m * PI * X), cny = Math.cos(n * PI * Y), cmy = Math.cos(m * PI * Y), F = cnx * cmy - cmx * cny;
        if (q.an) { q.x += (Math.random() - 0.5) * 0.008 * sc; q.y += (Math.random() - 0.5) * 0.008 * sc; }
        else {
          const fx = -n * PI * Math.sin(n * PI * X) * cmy + m * PI * Math.sin(m * PI * X) * cny, fy = -m * PI * cnx * Math.sin(m * PI * Y) + n * PI * cmx * Math.sin(n * PI * Y), j = (Math.abs(F) * 0.012 + kick * 0.012) * sc;
          q.x -= F * fx * 0.0009 * sc - (Math.random() - 0.5) * j; q.y -= F * fy * 0.0009 * sc - (Math.random() - 0.5) * j;
        }
        q.x = q.x < 0 ? -q.x : q.x > 1 ? 2 - q.x : q.x; q.y = q.y < 0 ? -q.y : q.y > 1 ? 2 - q.y : q.y;
        if (q.an) { const p = 0.5 + 0.5 * Math.sin(t * 1.8 + q.id); this.g(bit(q.id, 1, Math.floor(t * 2)), q.x * W, q.y * H, acc, 0.45 + 0.5 * p, 14, p > 0.6); }
        else { const s = 1 - Math.min(1, Math.abs(F) * 4); this.g(bit(q.id, 1, Math.floor(t * 0.5)), q.x * W, q.y * H, ink, 0.1 + 0.6 * s, 11, false); }
      }
    }
    // ANALYST R: sand. Digits dance on a vibrating plate and gather into the nodal lines of ever-changing tones, square and circular, flowing smoothly from one pattern to the next. Hover to agitate the sand; click for a new tone.
    analyst_r(t, dt) {
      const { W, H, st, acc, ink } = this, N = Math.round(clamp(W * H / 280, 1200, 2400)), PI = Math.PI, S = Math.min(W, H) * 0.5, cx = W / 2, cy = H / 2;
      const mk = () => Math.random() < 0.55 ? { type: 0, n: 1 + Math.floor(Math.random() * 5), m: 3 + Math.floor(Math.random() * 5), s: Math.random() < 0.5 ? 1 : -1 } : { type: 1, k: 2.5 + Math.random() * 4, l: 2 + Math.floor(Math.random() * 6), rot: Math.random() * TAU };
      const F = (md, X, Y) => { if (md.type === 0) return Math.cos(md.n * PI * X) * Math.cos(md.m * PI * Y) + md.s * Math.cos(md.m * PI * X) * Math.cos(md.n * PI * Y); const r = Math.hypot(X, Y); return 1.4 * Math.cos(md.k * PI * r) * Math.cos(md.l * Math.atan2(Y, X) + md.rot) * Math.min(1, r * 3 + 0.3); };
      if (!st.p || st.p.length !== N) { const xr = W / (2 * S), yr = H / (2 * S); st.p = Array.from({ length: N }, (_, i) => ({ x: (Math.random() * 2 - 1) * xr, y: (Math.random() * 2 - 1) * yr, an: hash(i, 2, 61) > 0.988, id: i })); st.a = mk(); st.b = mk(); st.mt = t; }
      let go = t - st.mt > 7.5; for (const c of this.clicks) if (!c.used) { c.used = true; go = true; }
      if (go) { st.a = st.b; st.b = mk(); st.mt = t; }
      const e = clamp((t - st.mt) / 2.2, 0, 1), s = e * e * (3 - 2 * e), kick = Math.exp(-(t - st.mt) * 2) * 0.02, sc = Math.min(2, dt * 30), xr = W / (2 * S), yr = H / (2 * S), h = 0.004;
      const Fb = (X, Y) => (1 - s) * F(st.a, X, Y) + s * F(st.b, X, Y);
      const mx = (this.sm.x - cx) / S, my = (this.sm.y - cy) / S;
      for (const q of st.p) {
        const v = Fb(q.x, q.y);
        if (q.an) { q.x += (Math.random() - 0.5) * 0.01 * sc; q.y += (Math.random() - 0.5) * 0.01 * sc; }
        else {
          const gx = (Fb(q.x + h, q.y) - Fb(q.x - h, q.y)) / (2 * h), gy = (Fb(q.x, q.y + h) - Fb(q.x, q.y - h)) / (2 * h), d2 = this.m.on ? (q.x - mx) ** 2 + (q.y - my) ** 2 : 9;
          const j = (Math.abs(v) * 0.011 + kick + (d2 < 0.06 ? 0.03 * (1 - d2 / 0.06) : 0)) * sc;
          q.x -= v * gx * 0.0007 * sc - (Math.random() - 0.5) * j; q.y -= v * gy * 0.0007 * sc - (Math.random() - 0.5) * j;
        }
        if (q.x < -xr) q.x = -2 * xr - q.x; if (q.x > xr) q.x = 2 * xr - q.x; if (q.y < -yr) q.y = -2 * yr - q.y; if (q.y > yr) q.y = 2 * yr - q.y;
        const px = cx + q.x * S, py = cy + q.y * S;
        if (q.an) { const p = 0.5 + 0.5 * Math.sin(t * 1.8 + q.id); this.g(bit(q.id, 1, Math.floor(t * 2)), px, py, acc, 0.45 + 0.5 * p, 13, p > 0.6); }
        else { const k = 1 - Math.min(1, Math.abs(v) * 3.5); this.g(bit(q.id, 1, Math.floor(t * 0.3)), px, py, ink, 0.07 + 0.68 * k * k, 9 + 2 * k, false); }
      }
    }
  }
  customElements.define('cobalu-instrument', Instrument);
})();
