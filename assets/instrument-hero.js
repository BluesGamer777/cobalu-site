(() => {
  if (customElements.get('cobalu-instrument')) return;
  const hash = (a, b, c) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const bit = (a, b, c) => (hash(a, b, c) > 0.5 ? '1' : '0');
  const SERIF = '"Source Serif 4", Georgia, serif';
  const TAU = Math.PI * 2;
  const wrap = (a) => ((a % TAU) + TAU) % TAU;
  const angDiff = (a, b) => { let d = wrap(a - b); return d > Math.PI ? d - TAU : d; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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
  }
  customElements.define('cobalu-instrument', Instrument);
})();
