(() => {
  if (customElements.get('cobalu-instrument')) return;
  const hash = (a, b, c) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const bit = (a, b, c) => (hash(a, b, c) > 0.5 ? '1' : '0');
  const SERIF = '"Source Serif 4", Georgia, serif';
  const TAU = Math.PI * 2;
  const wrap = (a) => ((a % TAU) + TAU) % TAU;
  const angDiff = (a, b) => { let d = wrap(a - b); return d > Math.PI ? d - TAU : d; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hull2d = (p) => { p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); } return lo.slice(0, -1).concat(up.slice(0, -1)); };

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
      this.mob = W < 768 && H > W * 1.2;
      this.key = (this.getAttribute('kind') || 'renegade') + '_' + ((this.getAttribute('variant') || 'a').toLowerCase());
      this.place();
      this.acc = this.getAttribute('accent') || '#86dcc6';
      this.ink = this.getAttribute('ink') || '#efe6d8';
      if (!this.st || this.st.key !== this.key || this.st.W !== W || this.st.H !== H) this.st = { key: this.key, W, H };
      if (!this.sm) this.sm = { x: W * 0.62, y: H * 0.4 };
      this.draw(0);
    }
    g(ch, x, y, c, a, px, b) {
      if (this.mob) { if (this.key === 'renegade_z') { px = Math.max(px * 2.0, this.rgF ? Math.min(4.5, 4.5 * this.rgF / 240) : 4.5); a *= 1.55; } else if (this.key === 'sojourner_a') a *= 1.3; }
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
    erase(pts) {
      const h = hull2d(pts), ctx = this.ctx; if (h.length < 3) return;
      ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 0.93; ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.moveTo(h[0][0], h[0][1]); for (let k = 1; k < h.length; k++) ctx.lineTo(h[k][0], h[k][1]); ctx.closePath(); ctx.fill(); ctx.restore();
      this._c = null; this._f = null;
    }
    // Renegade, portrait phones: the copy block sits at the top under the header (product.css), so the ring is placed in
    // the space left between the bottom of the copy and the scroll cue, centred there, and never runs under the text.
    place() {
      this.rgCy = 0; this.rgF = 0;
      if (this.key !== 'renegade_z' || !this.mob) return;
      const host = this.closest('.pp-hero'), title = host && host.querySelector('.pp-title');
      const hr = this.getBoundingClientRect(), W = this.W, H = this.H;
      let top = H * 0.46, bottom = H - 84;
      if (title) { const kids = [...title.children].map(e => e.getBoundingClientRect()); if (kids.length) top = Math.max(...kids.map(r => r.bottom)) - hr.top + 22; }
      const cue = host && host.querySelector('.pp-down'); if (cue) bottom = cue.getBoundingClientRect().top - hr.top - 18;
      const VY = 1.12, K = 0.40 * VY; // drawn half-height of the ring, as a multiple of f
      let f = Math.min(W * (W < 360 ? 0.80 : 0.92), H * 0.42);
      f = Math.min(f, Math.max(60, bottom - top) / (2 * K)); // shrink so the whole ring fits between the copy and the cue
      const ext = K * f;
      const mid = Math.max(top + ext, Math.min((top + bottom) / 2, bottom - ext));
      this.rgCy = mid / H; this.rgF = f;
    }
    dim(x, y) {
      if (this.mob && this.key === 'renegade_z') return 1; // portrait Renegade: text and ring are separated, so no centre fade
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
      if (this.mob && this.key === 'renegade_z') this.place(); // follow the copy and the cue if they move (fonts, cookie notice dismissed)
      const fn = this[this.key] || this.renegade_z;
      fn.call(this, t, dt || 0);
      ctx.globalAlpha = 1;
    }



    // SOJOURNER A: sonar scope. The sweep finds contacts; hover reads them, click pings.
    sojourner_a(t, dt) {
      const { W, H, st, acc, ink } = this, cx = W / 2, cy = H / 2, R = this.mob ? Math.min(W * 0.465, H * 0.36) : Math.min(W * 0.44, H * 0.45);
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







    _wfRow(st, cols, t) {
      const v = new Float32Array(cols), a = new Uint8Array(cols);
      for (let i = 0; i < cols; i++) { const b = st.base[i]; v[i] = clamp(b * (0.6 + 0.8 * Math.random()) + 0.12 * Math.sin(t * 0.4 + i * 0.3), 0, 1); }
      for (const an of (st.an || [])) { a[an.c] = 1; v[an.c] = 0.9; if (an.c + 1 < cols && Math.random() < 0.5) { a[an.c + 1] = 1; v[an.c + 1] = 0.6; } }
      return { v, a };
    }



































    // RENEGADE Z: ring. Eight terminals built of 0s and 1s stand in a ring, cabled to a router at the centre; the camera orbits while the breach runs router to terminal and each screen spells BREACHED. Cursor steers the camera.
    renegade_z(t, dt) {
      const { W, H, st, acc, ink } = this, N = 8, R = 3, D = 8.4, f = this.mob ? (this.rgF || Math.min(W * (W < 360 ? 0.80 : 0.92), H * 0.42)) : Math.min(W * 0.9, H * 1.55), cx = W / 2, cy = this.mob ? H * (this.rgCy || 0.70) : H * 0.5, GC = 33, GR = 21, SW = 1.1, SH = 0.7, FY = -0.75, PK = 1.4;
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
      const VY = this.mob ? 1.12 : 1; // portrait: the ring sits below the title block (see place()), slightly opened vertically so it keeps its depth
      const P = (x, y, z) => { const x1 = x * cyw - z * syw, z1 = x * syw + z * cyw, y2 = y * cp + z1 * sp, z2 = -y * sp + z1 * cp + D; return [cx + x1 * f / z2, cy - y2 * f * VY / z2, z2]; };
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

    // CONSULTING S: scope gate. Faint digits form a loose network; a sky boundary marks the approved scope, and a sweep
    // crosses only inside it, lighting findings that settle into small logged marks. Everything outside stays dim and
    // untouched. The pointer moves the sweep; a click redraws the boundary. Complete at t = 0 (boundary drawn, some
    // findings already logged), so the reduced-motion still frame reads on its own.
    _scope(st) {
      const { W, H } = this, cx = W / 2, cy = H / 2, K = 9, s = st.seed;
      const rx = W * (W < 600 ? 0.38 : 0.3), ry = H * (H > W ? 0.22 : 0.3);
      st.poly = Array.from({ length: K }, (_, k) => { const a = (k + 0.3 * (hash(k, s, 81) - 0.5)) / K * TAU, j = 0.82 + 0.26 * hash(k, s, 82); return [cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]; });
      const xs = st.poly.map(p => p[0]), ys = st.poly.map(p => p[1]);
      st.bx0 = Math.min(...xs); st.bx1 = Math.max(...xs); st.by0 = Math.min(...ys); st.by1 = Math.max(...ys);
      const inside = (x, y) => { let c = false; for (let i = 0, j = K - 1; i < K; j = i++) { const [xi, yi] = st.poly[i], [xj, yj] = st.poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
      st.inside = inside;
      const sx0 = st.bx0 + (st.bx1 - st.bx0) * st.ph0;
      for (const n of st.nodes) { n.in = inside(n.x, n.y); n.find = n.in && hash(n.id, s, 74) > 0.55; n.lit = -99; n.log = n.find && st.fresh && n.x < sx0; }
      st.fresh = false;
      let L = 0; st.seg = st.poly.map((p, k) => { const q = st.poly[(k + 1) % K], d = Math.hypot(q[0] - p[0], q[1] - p[1]); L += d; return d; }); st.per = L;
    }
    consulting_s(t, dt) {
      const { W, H, st, acc, ink } = this, S = Math.min(W, H);
      if (!st.nodes) {
        const step = clamp(S * 0.13, 44, 92), cols = Math.ceil(W / step) + 1, rows = Math.ceil(H / step) + 1, nodes = [];
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { if (hash(i, j, 71) < 0.3) continue; nodes.push({ x: (i - 0.35 + 0.7 * hash(i, j, 72)) * step, y: (j - 0.35 + 0.7 * hash(i, j, 73)) * step, id: nodes.length }); }
        const edges = [], seen = new Set();
        nodes.forEach((a, ia) => {
          const near = nodes.map((b, ib) => [ib, Math.hypot(a.x - b.x, a.y - b.y)]).filter(q => q[0] !== ia).sort((p, q) => p[1] - q[1]).slice(0, 2);
          for (const [ib] of near) { const key = Math.min(ia, ib) + ':' + Math.max(ia, ib); if (!seen.has(key)) { seen.add(key); edges.push([ia, ib]); } }
        });
        st.nodes = nodes; st.edges = edges; st.seed = 1; st.bt = -99; st.ph0 = 0.55; st.fresh = true; this._scope(st);
      }
      for (const c of this.clicks) if (!c.used) { c.used = true; st.seed++; st.bt = t; st.ph0 = 0; this._scope(st); }
      const { nodes, edges, poly, inside } = st, bw = st.bx1 - st.bx0;
      const draw = st.bt < -9 ? 1 : clamp((t - st.bt) / 1.4, 0, 1);
      // the sweep: drifts across the scope on its own, or follows the pointer
      const auto = st.bx0 + bw * ((st.ph0 + t * 0.09) % 1);
      const sx = this.m.on ? clamp(this.sm.x, st.bx0, st.bx1) : auto;
      // network edges and nodes
      for (const [a, b] of edges) {
        const A = nodes[a], B = nodes[b], d = Math.hypot(B.x - A.x, B.y - A.y), n = Math.max(1, Math.floor(d / 13)), on = A.in && B.in;
        for (let k = 1; k < n; k++) { const u = k / n; this.g(bit(a, b, k), A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u, ink, on ? 0.2 : 0.08, 11, false); }
      }
      for (const n of nodes) if (!n.find) this.g(bit(n.id, 3, 7), n.x, n.y, ink, n.in ? 0.5 : 0.16, 15, false);
      // the boundary: written out in sky digits around the approved area (drawn in over 1.4 s after a click)
      let left = st.per * draw, k2 = 0;
      for (let i = 0; i < poly.length && left > 0; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length], d = st.seg[i], m = Math.max(1, Math.floor(d / 10));
        for (let k = 0; k < m; k++) { if (left - k * d / m <= 0) break; const u = k / m; this.g(bit(k2++, st.seed, 5), p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, acc, 0.78, 12, false); }
        left -= d;
      }
      // the sweep runs only inside the boundary
      if (draw >= 1) for (let c = 0; c < 7; c++) {
        const x = sx - c * 7, al = 0.8 * Math.exp(-c * 0.45);
        for (let y = st.by0; y <= st.by1; y += 14) if (inside(x, y)) this.g(bit(c, Math.round(y), Math.floor(t * 6)), x, y, acc, al, 12, c === 0);
      }
      // findings: lit by the sweep, then logged as a small bracketed mark
      let logged = 0;
      for (const n of nodes) {
        if (!n.find) continue;
        if (draw >= 1 && Math.abs(sx - n.x) < 7) { if (t - n.lit > 1) n.lit = t; n.log = true; }
        const b = Math.exp(-(t - n.lit) * 1.6);
        if (n.log) { logged++; this.g('[', n.x - 11, n.y, acc, 0.75, 16, false); this.g('1', n.x, n.y, acc, 0.95, 15, true); this.g(']', n.x + 11, n.y, acc, 0.75, 16, false); }
        else this.g(bit(n.id, 3, 7), n.x, n.y, ink, 0.5, 15, false);
        if (b > 0.05) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = 12 + 22 * (1 - b); this.g('·', n.x + Math.cos(a) * r, n.y + Math.sin(a) * r, acc, b, 14, false); }
      }
      if (draw >= 1) { const top = st.poly.reduce((a, p) => (p[1] < a[1] ? p : a)); this.label('approved scope · ' + logged + ' logged', clamp(top[0] - 60, 12, W - 190), top[1] - 16, acc, 0.7, 12, 'left'); }
    }

    // PRIVATE AI P: closed office. Digits draw an office outline with a small machine at its centre and stacks of
    // documents; orchid pulses run between the documents and the machine and never leave the outline, while faint
    // pulses from outside fade before they reach it. The pointer tilts the scene; a click sends a fresh round of pulses.
    // Pulses are placed by phase, not spawned, so the frame at t = 0 is already complete.
    privateai_p(t, dt) {
      const { W, H, st, acc, ink } = this, D = 6, tall = H > W * 1.2, f = Math.min(W * (tall ? 1.6 : 1.5), H * 1.35), cx = W / 2, cy = H * 0.5;
      const OX = 1.7, OZ = 1.05, WH = 0.34;
      if (!st.docs) {
        st.docs = [[-1.12, -0.55], [1.12, -0.55], [-1.12, 0.58], [1.12, 0.58]].map(([x, z], i) => ({ x, z, n: 3 + (i % 2), ph: hash(i, 1, 91) }));
        st.out = Array.from({ length: 9 }, (_, i) => ({ a: i / 9 * TAU + hash(i, 2, 91) * 0.5, ph: hash(i, 3, 91), r0: 3 + hash(i, 4, 91) * 0.6 }));
        st.rounds = [];
      }
      for (const c of this.clicks) if (!c.used) { c.used = true; st.rounds.push(t); }
      st.rounds = st.rounds.filter(r => t - r < 3);
      const yaw = -0.18 + (this.sm.x / W - 0.5) * 0.36, pitch = (tall ? 0.95 : 0.66) + (this.sm.y / H - 0.5) * 0.2;
      const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const P = (x, y, z) => { const x1 = x * cyw - z * syw, z1 = x * syw + z * cyw, y2 = y * cp + z1 * sp, z2 = -y * sp + z1 * cp + D; return [cx + x1 * f / z2, cy - y2 * f / z2, z2]; };
      const fog = (z) => clamp(1.25 - (z - (D - 2)) / 4 * 0.6, 0.4, 1);
      const sz = (z, k) => clamp(k * f / z, 7, 16);
      const stp = Math.max(0.055, 9 * D / f);
      const dot = (ch, x, y, z, c, a, k, b) => { const p = P(x, y, z); this.g(ch, p[0], p[1], c, a * fog(p[2]), sz(p[2], k || 0.055), b); };
      const line = (A, B, c, a, seed, k) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), n = Math.max(1, Math.round(L / stp)); for (let i = 0; i <= n; i++) { const u = i / n; dot(bit(i, seed, 3), A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u, c, a, k); } };
      // faint floor of digits, inside and out
      for (let x = -3.2; x <= 3.21; x += 0.32) for (let z = -2.2; z <= 2.21; z += 0.32) { const inn = Math.abs(x) < OX && Math.abs(z) < OZ; dot(bit(Math.round(x * 10), Math.round(z * 10), 9), x, 0, z, ink, inn ? 0.1 : 0.06, 0.045); }
      // pulses from outside: they head for the office and fade out before the wall
      for (const o of st.out) {
        const u = (t * 0.16 + o.ph) % 1, ca = Math.cos(o.a), sa = Math.sin(o.a), wallR = Math.min(OX / Math.abs(ca || 1e-6), OZ / Math.abs(sa || 1e-6));
        const r = o.r0 + (wallR + 0.25 - o.r0) * u, al = 0.5 * Math.pow(1 - u, 1.6);
        for (let k = 0; k < 4; k++) { const rr = r + k * 0.08; dot(bit(k, Math.floor(t * 5), 4), ca * rr, 0.02, sa * rr, ink, al * (1 - k * 0.22), 0.05); }
      }
      // the office: floor outline, wall tops, corner posts and one partition
      const C = [[-OX, -OZ], [OX, -OZ], [OX, OZ], [-OX, OZ]];
      C.forEach(([x, z], i) => { const [x2, z2] = C[(i + 1) % 4]; line([x, 0, z], [x2, 0, z2], ink, 0.5, i, 0.05); line([x, WH, z], [x2, WH, z2], ink, 0.3, i + 4, 0.045); line([x, 0, z], [x, WH, z], ink, 0.35, i + 8, 0.045); });
      line([0.62, 0, 0.2], [0.62, 0, OZ], ink, 0.35, 13, 0.045); line([0.62, WH, 0.2], [0.62, WH, OZ], ink, 0.22, 14, 0.04);
      // document stacks
      for (const d of st.docs) for (let s = 0; s < d.n; s++) {
        const y = 0.03 + s * 0.05, w = 0.17, h = 0.12;
        line([d.x - w, y, d.z - h], [d.x + w, y, d.z - h], ink, 0.45, s, 0.04); line([d.x - w, y, d.z + h], [d.x + w, y, d.z + h], ink, 0.45, s + 1, 0.04);
        line([d.x - w, y, d.z - h], [d.x - w, y, d.z + h], ink, 0.45, s + 2, 0.04); line([d.x + w, y, d.z - h], [d.x + w, y, d.z + h], ink, 0.45, s + 3, 0.04);
      }
      // the machine at the centre
      const mw = 0.2, mh = 0.42, md = 0.16, cs = [];
      for (const x of [-mw, mw]) for (const y of [0, mh]) for (const z of [-md, md]) cs.push([x, y, z]);
      [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b], k) => line(cs[a], cs[b], ink, 0.55, k + 20, 0.045));
      for (let i = 0; i < 4; i++) dot('1', -0.1 + i * 0.065, 0.32, md + 0.01, acc, 0.45 + 0.5 * (Math.floor(t * 3 + i * 1.7) % 2), 0.05, true);
      // pulses between the documents and the machine: always inside the outline
      const pulse = (d, u, toMachine, a) => {
        for (let k = 0; k < 6; k++) {
          const uu = toMachine ? u - k * 0.035 : u + k * 0.035; if (uu < 0 || uu > 1) continue;
          const x = d.x + (0 - d.x) * uu, z = d.z + (0 - d.z) * uu;
          dot(k ? bit(k, Math.floor(t * 6), 8) : '1', x, 0.06, z, acc, a * (1 - k * 0.15), 0.06, k === 0);
        }
      };
      st.docs.forEach((d, i) => {
        pulse(d, (t * 0.3 + d.ph) % 1, true, 0.9);
        pulse(d, 1 - ((t * 0.3 + d.ph + 0.5) % 1), false, 0.6);
        for (const r of st.rounds) { const u = (t - r) * 0.55; if (u <= 1) pulse(d, u, true, 1); }
      });
    }
  }
  customElements.define('cobalu-instrument', Instrument);
})();

