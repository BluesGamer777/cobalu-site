(() => {
  if (customElements.get('cobalu-scene')) return;
  const css = (n, f) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f;
  const hash = (a, b, c) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const F = (px, b) => (b ? '600 ' : '') + px.toFixed(1) + 'px "Source Serif 4", Georgia, serif';
  const bit = (a, b, c) => (hash(a, b, c) > 0.5 ? '1' : '0');

  class CobaluScene extends HTMLElement {
    static get observedAttributes() { return ['scene', 'accent', 'accent-deep', 'hero']; }
    attributeChangedCallback() { if (this.ctx) this.resize(); }
    connectedCallback() {
      if (this._cv) return;
      this.style.display = 'block'; this.style.position = 'relative';
      if (!this.style.height) this.style.height = '100%';
      const cv = document.createElement('canvas');
      cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
      cv.setAttribute('aria-hidden', 'true');
      this.appendChild(cv); this._cv = cv;
      this.col = { ink: css('--color-text', '#201e1d'), cyan: css('--color-accent', '#0088b0'), deep: css('--color-accent-700', '#006786'), mag: css('--color-accent-2', '#d6006c'), sand: css('--color-neutral-500', '#9b9797'), mid: css('--color-neutral-700', '#605d5d') };
      if (this.getAttribute('tone') === 'dark') Object.assign(this.col, { ink: css('--color-neutral-200', '#e0dede'), deep: css('--color-accent-300', '#7cc4e2'), cyan: css('--color-accent-400', '#4cb0d8'), mid: css('--color-neutral-400', '#b5b1b1'), sand: css('--color-neutral-600', '#7d7979') });
      this.col0 = Object.assign({}, this.col);
      this.t = 3; this.last = 0; this.vis = true;
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this);
      this.io = new IntersectionObserver(([e]) => { this.vis = e.isIntersecting; this.last = 0; }); this.io.observe(this);
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const loop = (now) => {
        this.raf = requestAnimationFrame(loop);
        if (!this.vis) return;
        const s = now / 1000, dt = this.last ? Math.min(0.1, s - this.last) : 0;
        if (dt && dt < 1 / 30 - 0.003) return;
        this.last = s; this.t += dt; this.draw(dt);
      };
      this.resize();
      if (!reduce) this.raf = requestAnimationFrame(loop);
      if (document.fonts) document.fonts.ready.then(() => this.draw(0));
    }
    disconnectedCallback() { cancelAnimationFrame(this.raf); this.ro && this.ro.disconnect(); this.io && this.io.disconnect(); if (this._cv) this._cv.remove(); this._cv = null; this.ctx = null; }
    resize() {
      if (!this._cv) return;
      const r = this.getBoundingClientRect(), W = Math.max(1, r.width), H = Math.max(1, r.height);
      const dpr = Math.min(2, devicePixelRatio || 1), cv = this._cv;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const kind = this.getAttribute('scene') || 'renegade';
      if (this.col0) {
        this.col = Object.assign({}, this.col0);
        const ac = this.getAttribute('accent'), ad = this.getAttribute('accent-deep'), dark = this.getAttribute('tone') === 'dark';
        if (ac) { this.col.cyan = ac; this.col.deep = dark ? ac : (ad || ac); }
      }
      this.hero = this.hasAttribute('hero') && this.getAttribute('hero') !== 'false';
      const hY = H * (kind === 'api' ? 0.7 : kind === 'sojourner' ? 0.56 : 0.5);
      const s0 = Math.max(10, Math.min(this.hero ? 22 : 18, H * 0.05)), rows = []; let d = 1;
      while (true) {
        const fs = s0 / d; if (fs < 5) break;
        const y = hY + (H - hY) / d, cw = fs * 0.72, n = Math.ceil(W / cw) + 2, cols = [];
        for (let i = 0; i < n; i++) { const x = W / 2 + (i - n / 2) * cw; cols.push(x, (x - W / 2) * d / s0); }
        rows.push({ d, y, fs, cols, font: F(fs) });
        d += s0 * d / (H - hY);
      }
      Object.assign(this, { W, H, ctx, kind, hY, rows, s0, fs: Math.max(9, s0 * 0.8), boats: [], nextBoat: this.t });
      this.draw(0);
    }
    g(ch, x, y, c, a) { const ctx = this.ctx; ctx.fillStyle = c; ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.fillText(ch, x, y); }
    draw(dt) {
      const { ctx, W, H } = this; if (!ctx) return;
      ctx.clearRect(0, 0, W, H); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      if (this.hero) this.sky(this.t);
      if (this[this.kind]) this[this.kind](this.t, dt);
      ctx.globalAlpha = 1;
    }
    sky(t) {
      const { ctx, W, H, hY, col } = this;
      const rgba = (hx, a) => { if (!hx || hx[0] !== '#') return 'rgba(0,136,176,' + a + ')'; const n = parseInt(hx.slice(1, 7), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; };
      const g = ctx.createLinearGradient(0, hY - H * 0.32, 0, hY + H * 0.1);
      g.addColorStop(0, rgba(col.cyan, 0)); g.addColorStop(0.72, rgba(col.cyan, 0.13)); g.addColorStop(1, rgba(col.cyan, 0));
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, hY - H * 0.32, W, H * 0.42);
      ctx.font = F(11);
      const n = Math.round(W * hY / 9000);
      for (let i = 0; i < n; i++) {
        const x = hash(i, 1, 77) * W, y = 14 + Math.pow(hash(i, 2, 77), 1.4) * (hY - 40);
        const tw = 0.5 + 0.5 * Math.sin(t * (0.4 + hash(i, 3, 77)) + i);
        const acc = hash(i, 5, 77) > 0.86;
        this.g(bit(i, 4, Math.floor(t * 0.3 + hash(i, 6, 77) * 9)), x, y, acc ? col.cyan : col.ink, (acc ? 0.35 : 0.1) + 0.3 * tw * (1 - y / hY));
      }
    }
    sea(t, skip) {
      const { ctx, rows, col, hY, H } = this, span = H - hY;
      for (let ri = 0; ri < rows.length; ri++) {
        const r = rows[ri]; ctx.font = r.font;
        const fade = Math.min(1, (r.y - hY) / (span * 0.15)), att = 0.55 + 0.45 / r.d;
        for (let k = 0; k < r.cols.length; k += 2) {
          const x = r.cols[k], u = r.cols[k + 1];
          if (skip && skip(x, r.y)) continue;
          const c = Math.sin(r.d * 5.2 + t * 2.1 + 0.9 * Math.sin(u * 0.045 + t * 0.12));
          const s2 = Math.sin(u * 0.33 + r.d * 3.1 - t * 1.3) * Math.sin(u * 0.19 - r.d * 2.3 + t * 0.9);
          const v = 0.68 * c + 0.32 * s2;
          if (v > 0.62) this.g('1', x, r.y, r.d < 1.6 ? col.cyan : col.deep, (0.45 + 0.45 * v) * att * fade);
          else if (v > 0.05) this.g('0', x, r.y, col.ink, (0.1 + 0.28 * v) * att * fade);
          else if (hash(k, ri, Math.floor(t * 0.7)) > 0.6) this.g('0', x, r.y, col.ink, 0.07 * att * fade);
        }
      }
    }

    // Lighthouse over a harbour gate: boats are proposals; tiers decide who passes.
    renegade(t, dt) {
      const { ctx, W, H, hY, col, fs } = this, cw = fs * 0.66, rh = fs * 0.86, span = H - hY;
      const wy = hY + span * 0.36, gx = W * 0.42, gw = Math.max(40, W * 0.07), x0 = W * 0.72;
      this.sea(t, (x, y) => Math.abs(y - wy) < fs * 0.55 && (x < gx - gw / 2 || x > gx + gw / 2) && x > W * 0.06 && x < x0 + 10);
      ctx.font = F(fs);
      const hgt = (x) => { const p = (x - x0) / (W - x0); if (p < 0) return 0; return H * 0.3 * Math.min(1, Math.pow(p, 0.7) * 1.1) * (0.9 + 0.1 * Math.sin(x * 0.05)); };
      for (let x = x0; x < W + cw; x += cw) { const h = hgt(x); for (let j = 0; j * rh < h; j++) this.g(bit(x, j, 3), x, hY - j * rh, col.ink, (j + 1) * rh >= h ? 0.8 : 0.3 + 0.25 * hash(x | 0, j, 4)); }
      const Lx = x0 + (W - x0) * 0.42, base = hY - hgt(Lx), tr = Math.ceil(H * 0.16 / rh);
      ctx.font = F(fs, true);
      for (let j = 0; j < tr; j++) { const w = j > tr - 3 ? 1 : 2; for (let k = 0; k < w; k++) this.g(j % 2 ? '0' : '1', Lx + (k - (w - 1) / 2) * cw, base - j * rh, Math.floor(j / 2) % 3 === 1 ? col.deep : col.ink, 0.92); }
      const Ly = base - tr * rh - fs * 0.2, rot = t * 0.6, bc = Math.cos(rot), facing = Math.max(0, Math.sin(rot));
      this.g('1', Lx, Ly + fs * 0.4, col.cyan, 0.5 + 0.5 * facing);
      ctx.font = F(fs * 0.8);
      const len = Math.abs(bc) * W * 0.5, dir = bc < 0 ? -1 : 1;
      for (let s = cw; s < len; s += cw) { const sp = s * 0.05; for (let k = -1; k <= 1; k++) { if (k && sp < fs * 0.5) continue; if (hash(s | 0, k, Math.floor(t * 8)) < 0.25) continue; this.g(bit(s, k, 2), Lx + dir * s, Ly + k * sp, col.cyan, 0.7 * (1 - s / len) * (k ? 0.5 : 1)); } }
      // harbour wall
      ctx.font = F(fs, true);
      for (let x = W * 0.06; x < x0 + 10; x += cw) { if (x > gx - gw / 2 && x < gx + gw / 2) continue; this.g(bit(x, 1, 9), x, wy + fs * 0.45, col.ink, 0.85); }
      // boats
      const by = wy - span * 0.13;
      if (dt > 0 && t > this.nextBoat) { const tiers = [0, 1, 1, 2, 0, 3, 1, 2]; this.boats.push({ x: -20, y: by, tier: tiers[Math.floor(t) % tiers.length], st: 'go', a: 1, wait: 0 }); this.nextBoat = t + 2.4; }
      for (const b of this.boats) {
        if (b.st === 'go') { b.x += 46 * dt; if (b.x >= gx) { b.x = gx; b.st = b.tier === 3 ? 'blocked' : b.tier === 2 ? 'wait' : 'pass'; } }
        else if (b.st === 'wait') { b.wait += dt; if (b.wait > 1.4) b.st = 'pass'; }
        else if (b.st === 'pass') { b.y += 34 * dt; if (b.y > H - 6) b.a -= dt * 2; }
        else if (b.st === 'blocked') { b.wait += dt; if (b.wait > 1.6) b.a -= dt * 1.2; }
      }
      this.boats = this.boats.filter(b => b.a > 0);
      for (const b of this.boats) {
        const c = b.st === 'pass' ? col.cyan : b.st === 'blocked' ? col.mag : b.st === 'wait' ? col.mid : col.ink;
        const k = 0.85 + 0.35 * Math.min(1, (b.y - by) / span);
        ctx.font = F(fs * 1.1 * k, true); this.g('0', b.x, b.y, c, b.a); this.g('0', b.x + fs * 0.7 * k, b.y, c, b.a);
        ctx.font = F(fs * k, true); this.g('1', b.x + fs * 0.35 * k, b.y - fs * 0.9 * k, c, b.a);
        ctx.font = F(Math.max(9, fs * 0.75)); this.g('T' + b.tier, b.x + fs * 0.35 * k, b.y - fs * 2 * k, c, b.a * 0.9);
      }
    }

    // A survey line charts the coast; exposures are marked, a few confirmed.
    sojourner(t) {
      const { ctx, W, H, hY, col, fs } = this, cw = fs * 0.66, rh = fs * 0.86;
      this.sea(t);
      const h = (x) => H * 0.3 * (0.3 + 0.35 * (0.5 + 0.5 * Math.sin(x * 0.006 + 1)) + 0.2 * (0.5 + 0.5 * Math.sin(x * 0.017 + 2)) + 0.08 * Math.sin(x * 0.06));
      const cyc = 9, ph = (t % cyc) / cyc, scanX = ph * W * 1.25 - W * 0.05;
      ctx.font = F(fs);
      for (let x = cw / 2; x < W; x += cw) {
        const hh = h(x), known = x < scanX, n = Math.ceil(hh / rh);
        for (let j = 0; j < n; j++) {
          const top = j === n - 1;
          if (known) this.g(bit(x, j, 5), x, hY - j * rh, col.ink, top ? 0.85 : 0.22 + 0.3 * hash(x | 0, j, 6));
          else if (top) this.g('·', x, hY - j * rh, col.sand, 0.7);
        }
      }
      if (scanX > 0 && scanX < W) {
        ctx.font = F(fs * 0.85);
        for (let y = hY - H * 0.42; y < H; y += rh * 0.8) this.g(bit(y, 7, Math.floor(t * 10)), scanX, y, col.cyan, 0.75);
      }
      const pts = 9, confirmed = [2, 5, 7];
      for (let i = 0; i < pts; i++) {
        const x = W * (0.06 + 0.88 * (i + hash(i, 1, 1) * 0.6) / pts), y = hY - Math.ceil(h(x) / rh) * rh - fs * 0.25;
        if (x > scanX) continue;
        const conf = confirmed.includes(i) && scanX - x > W * 0.08;
        ctx.font = F(fs * 1.15, true); this.g('1', x, y, conf ? col.mag : col.cyan, 0.95);
        if (conf) { const r = fs * (1.2 + 0.25 * Math.sin(t * 3 + i)); ctx.font = F(fs * 0.7); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; this.g('·', x + Math.cos(a) * r, y - fs * 0.45 + Math.sin(a) * r * 0.8 + fs * 0.35, col.mag, 0.8); } }
      }
    }

    // Swells sized by priority score; the highest is P0.
    api(t) {
      const { ctx, W, H, hY, col, fs } = this, cw = fs * 0.66, rh = fs * 0.86;
      this.sea(t);
      const scores = [18, 42, 100, 64, 31, 82, 12], n = scores.length, maxH = hY - H * 0.16;
      for (let i = 0; i < n; i++) {
        const sc = scores[i], cx = W * (0.08 + 0.84 * i / (n - 1)), w = Math.min(W * 0.055, 70);
        const amp = sc / 100 * maxH * (0.94 + 0.06 * Math.sin(t * 1.3 + i * 1.7));
        const tier = sc >= 80 ? 'P0' : sc >= 60 ? 'P1' : sc >= 30 ? 'P2' : 'P3';
        const hot = sc >= 80;
        ctx.font = F(fs);
        for (let x = cx - w; x <= cx + w; x += cw) {
          const lh = amp * Math.pow(Math.cos(Math.PI / 2 * Math.min(1, Math.abs(x - cx) / w)), 1.4), m = Math.floor(lh / rh);
          for (let j = 0; j <= m; j++) {
            const top = j >= m - 1, c = top ? (hot ? col.mag : col.cyan) : (j > m * 0.6 ? col.deep : col.ink);
            this.g(bit(x, j, 8 + Math.floor(t * 0.5 + i)), x, hY - j * rh, c, top ? 0.9 : 0.25 + 0.35 * (j / Math.max(1, m)));
          }
        }
        const ty = hY - amp - fs * 0.9;
        ctx.font = F(Math.max(11, fs * 0.95), true); this.g(String(sc), cx, ty, hot ? col.mag : col.ink, 0.95);
        ctx.font = F(Math.max(10, fs * 0.75)); this.g(tier, cx, ty - fs * 1.15, col.mid, 0.9);
      }
    }

    // Traffic as tide: bursts scroll past, heartbeats glow, a buoy pings.
    analyst(t) {
      const { ctx, W, H, hY, col, fs } = this, cw = fs * 0.66, rh = fs * 0.86, span = H - hY;
      this.sea(t);
      ctx.font = F(fs);
      const off = t * 42;
      for (let x = cw / 2; x < W; x += cw) {
        const k = Math.floor((x + off) / cw), beat = k % 18 === 5 || k % 18 === 6;
        const v = 0.12 + 0.5 * Math.abs(Math.sin(k * 0.71) * Math.sin(k * 0.23 + 1)) + (beat ? 0.45 : 0);
        const m = Math.floor(v * H * 0.34 / rh);
        for (let j = 0; j <= m; j++) this.g(bit(k, j, 11), x, hY - j * rh, beat ? col.cyan : col.ink, beat ? (j === m ? 1 : 0.65) : (j === m ? 0.75 : 0.18 + 0.2 * hash(k, j, 12)));
      }
      const bx = W * (this.hero ? 0.74 : 0.22), byy = hY + span * 0.5 + Math.sin(t * 1.6) * 3;
      for (let p = 0; p < 3; p++) {
        const age = (t + p * 1.2) % 3.6, rx = age * W * 0.09, a = Math.max(0, 1 - age / 3.6);
        ctx.font = F(fs * 0.8);
        const steps = Math.max(12, Math.floor(rx / 7));
        for (let s = 0; s < steps; s++) { const ang = s / steps * Math.PI * 2; const y = byy + Math.sin(ang) * rx * 0.28; if (y < hY + 4 || y > H) continue; this.g('1', bx + Math.cos(ang) * rx, y, col.cyan, 0.7 * a); }
      }
      ctx.font = F(fs * 1.1, true);
      this.g('0', bx, byy, col.ink, 0.95); this.g('1', bx, byy - fs, col.ink, 0.95); this.g('1', bx, byy - fs * 2, col.cyan, Math.sin(t * 3) > 0 ? 1 : 0.3);
    }
  }
  customElements.define('cobalu-scene', CobaluScene);
})();
