/* Cobalu service heroes. Three hand-written ones-and-zeros scenes on a canvas, one per service page, each its own idea:
     api         "Risk terrain": a landscape of bits rolls toward you; the high peaks (the risky CVEs) glow.
     consulting  "Scope scan": a field of bits with a scope frame; a scan passes only inside it and brackets findings.
     sovereign   "Contained flow": bits drift on a flow field around a glowing core and never leave the office outline.
   Rules: 30 fps cap, devicePixelRatio capped at 2, paused off-screen and in hidden tabs, starts after load and font
   readiness. With reduced motion it draws one still frame; without JavaScript the page shows a still PNG (CSS). */
(() => {
  "use strict";
  if (!("IntersectionObserver" in window)) return;
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2, MIN_DT = 1 / 30 - 0.003;
  const hash = (a, b, c) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const vnoise = (x, y, s) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const mix = (hex, t) => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; const m = (c) => Math.round(c + (255 - c) * t); return "rgb(" + m(r) + "," + m(g) + "," + m(b) + ")"; };

  class Scene {
    constructor(el) {
      this.el = el; this.kind = el.getAttribute("data-concept");
      this.acc = getComputedStyle(el).getPropertyValue("--tone").trim() || "#9184d9";
      const cv = document.createElement("canvas"); cv.className = "svc-hero-canvas"; cv.setAttribute("aria-hidden", "true");
      el.appendChild(cv); this.cv = cv; this.ctx = cv.getContext("2d");
      this.t = 0; this.last = 0; this.vis = false; this.raf = 0;
      this.loop = (now) => {
        this.raf = requestAnimationFrame(this.loop);
        const s = now / 1000, dt = this.last ? Math.min(0.1, s - this.last) : 0;
        if (this.last && dt < MIN_DT) return;
        this.last = s; this.t += dt; this.step(dt); this.draw();
      };
      this.setup();
      new ResizeObserver(() => { this.setup(); if (!this.raf) this.draw(); }).observe(el);
      if (calm) { this.still(); el.classList.add("svc-hero-live"); return; }
      new IntersectionObserver(([e]) => { this.vis = e.isIntersecting; this.sched(); }).observe(el);
      document.addEventListener("visibilitychange", () => this.sched());
      el.classList.add("svc-hero-live");
    }
    sched() {
      const on = this.vis && !document.hidden;
      if (on && !this.raf) { this.last = 0; this.raf = requestAnimationFrame(this.loop); }
      else if (!on && this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    }
    setup() {
      const r = this.el.getBoundingClientRect(), W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (W === this.W && H === this.H && dpr === this.dpr) return;
      this.W = W; this.H = H; this.dpr = dpr;
      this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.atlas(); this.init();
      if (calm) this.still();
    }
    // '0' and '1' in the accent and in a hot (lighter) accent, drawn once and stamped with drawImage
    atlas() {
      const G = 24, d = this.dpr, cw = Math.ceil(G * 0.64 * d) + 4, ch = Math.ceil(G * 1.25 * d);
      const a = document.createElement("canvas"); a.width = cw * 4; a.height = ch; const x = a.getContext("2d");
      x.font = "500 " + G * d + 'px "JetBrains Mono", ui-monospace, monospace'; x.textAlign = "center"; x.textBaseline = "middle";
      ["0", "1", "0", "1"].forEach((c, k) => { x.fillStyle = k < 2 ? this.acc : mix(this.acc, 0.55); x.fillText(c, k * cw + cw / 2, ch / 2); });
      this.A = a; this.acw = cw; this.ach = ch; this.G = G;
    }
    glyph(bit, hot, x, y, size, alpha) {
      if (alpha < 0.025) return;
      const k = (hot ? 2 : 0) + bit, s = size / this.G, w = (this.acw / this.dpr) * s, h = (this.ach / this.dpr) * s;
      const c = this.ctx; c.globalAlpha = alpha > 1 ? 1 : alpha;
      c.drawImage(this.A, k * this.acw, 0, this.acw, this.ach, x - w / 2, y - h / 2, w, h);
    }
    init() {
      const W = this.W, H = this.H;
      if (this.kind === "consulting") {
        const cs = W < 700 ? 13 : 16; this.cs = cs; this.cols = Math.ceil(W / cs) + 1; this.rows = Math.ceil(H / cs) + 1;
        const n = this.cols * this.rows; this.scanned = new Float32Array(n); this.ph = new Float32Array(n);
        for (let i = 0; i < n; i++) this.ph[i] = hash(i, 7, 1) * 10;
        const mx = W < 700 ? 0.06 : 0.12; this.sx0 = W * mx; this.sx1 = W * (1 - mx); this.sy0 = H * 0.2; this.sy1 = H * 0.86;
        this.finds = []; let tries = 0;
        while (this.finds.length < (W < 700 ? 4 : 6) && tries++ < 400) {
          const c = Math.floor(this.sx0 / cs) + 1 + Math.floor(hash(tries, 3, 5) * ((this.sx1 - this.sx0) / cs - 5));
          const r = Math.floor(this.sy0 / cs) + 1 + Math.floor(hash(tries, 9, 2) * ((this.sy1 - this.sy0) / cs - 3));
          const x = c * cs, y = r * cs;
          if (Math.abs(x - W / 2) < W * 0.37 && Math.abs(y - H * 0.47) < H * 0.2) continue;
          if (this.finds.some((f) => Math.abs(f.c - c) < 8 && Math.abs(f.r - r) < 4)) continue;
          this.finds.push({ c, r, len: 3 + Math.floor(hash(tries, 1, 1) * 2) });
        }
      } else if (this.kind === "sovereign") {
        const n = W < 700 ? 320 : 640; this.P = [];
        const cx = W / 2, cy = H * 0.53, hw = Math.min(W * (W < 700 ? 0.44 : 0.34), H * 0.62), hh = Math.min(H * 0.4, hw * 1.05);
        this.house = [[cx - hw, cy + hh * 0.78], [cx - hw, cy - hh * 0.3], [cx, cy - hh * 1.02], [cx + hw, cy - hh * 0.3], [cx + hw, cy + hh * 0.78]];
        this.cx = cx; this.cy = cy + hh * 0.12; this.core = Math.min(hw, hh) * 0.3;
        for (let i = 0; i < n; i++) { let x, y, k = 0; do { x = cx - hw + hash(i, k, 1) * hw * 2; y = cy - hh + hash(i, k, 2) * hh * 1.8; k++; } while (!this.inside(x, y) && k < 50);
          this.P.push({ x, y, hx: [x, x, x, x], hy: [y, y, y, y], b: hash(i, 4, 4) > 0.5 ? 1 : 0, hot: 0, s: 0.7 + hash(i, 5, 5) * 0.6, rt: 0.12 + Math.pow(hash(i, 8, 8), 0.8) * 0.88, age: hash(i, 6, 6) * 8, life: 5 + hash(i, 7, 7) * 6, n: 0 }); }
        this.hw = hw; this.hh = hh; this.hcx = cx; this.hcy = cy; this.ax = hw * 0.9; this.ay = hh * 0.78;
      }
    }
    inside(x, y) { const p = this.house; let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; }
    step(dt) {
      if (this.kind !== "sovereign" || !dt) return;
      const t = this.t, sc = 0.0042;
      for (let i = 0; i < this.P.length; i++) {
        const p = this.P[i];
        const a = vnoise(p.x * sc + t * 0.09, p.y * sc - t * 0.07, 11) * TAU * 2.2;
        const dx = p.x - this.cx, dy = p.y - this.cy, d = Math.hypot(dx, dy) + 1e-3;
        const ex = dx / this.ax, ey = dy / this.ay, e = Math.hypot(ex, ey) + 1e-3;
        let vx = -ey / e + 0.55 * Math.cos(a) + ((p.rt - e) / p.rt) * 1.4 * (ex / e), vy = ex / e + 0.55 * Math.sin(a) + ((p.rt - e) / p.rt) * 1.4 * (ey / e);
        const sp = 30 * p.s * (0.55 + 0.6 * Math.min(1, 0.3 / e)), m = Math.hypot(vx, vy) + 1e-3; let nx = p.x + (vx / m) * sp * dt, ny = p.y + (vy / m) * sp * dt;
        if (!this.inside(nx, ny)) { nx = p.x - (dx / d) * sp * dt * 1.5; ny = p.y - (dy / d) * sp * dt * 1.5; }
        p.hx.pop(); p.hx.unshift(p.x); p.hy.pop(); p.hy.unshift(p.y); p.x = nx; p.y = ny;
        p.age += dt; if (p.age > p.life) { let k = 0, x, y; p.n++; do { x = this.hcx - this.hw + hash(i, p.n * 31 + k, 1) * this.hw * 2; y = this.hcy - this.hh + hash(i, p.n * 31 + k, 2) * this.hh * 1.8; k++; } while (!this.inside(x, y) && k < 40); p.x = x; p.y = y; p.hx.fill(x); p.hy.fill(y); p.age = 0; p.hot = 0; continue; }
        if (d < this.core * 0.9) p.hot = 1; else p.hot = Math.max(0, p.hot - dt * 0.45);
        if (hash(i, Math.floor(t * 3), 9) < dt * 0.25) p.b ^= 1;
      }
    }
    still() {
      if (this.kind === "sovereign") { this.t = 0; for (let k = 0; k < 240; k++) { this.t += 1 / 30; this.step(1 / 30); } }
      else this.t = this.kind === "consulting" ? 6.4 : 3;
      this.draw();
    }
    draw() {
      const c = this.ctx; c.clearRect(0, 0, this.W, this.H);
      if (this.kind === "api") this.terrain(); else if (this.kind === "consulting") this.scope(); else this.flow();
      c.globalAlpha = 1;
    }
    terrain() {
      const W = this.W, H = this.H, t = this.t, f = H * 0.95, y0 = H * 0.38, camH = 1.15, dx = W < 700 ? 0.1 : 0.12, dz = 0.22, zN = 1.9, zF = 12.5, sp = 0.32;
      const off = t * sp, k0 = Math.ceil((zN + off) / dz), k1 = Math.floor((zF + off) / dz);
      for (let k = k1; k >= k0; k--) {
        const wz = k * dz, z = wz - off, fade = Math.pow(1 - (z - zN) / (zF - zN), 0.9) * sstep(zF, zF - 1.5, z);
        const half = (W / 2 + 40) * z / f, c0 = Math.floor(-half / dx), c1 = Math.ceil(half / dx);
        const size = clamp(34 / z, 5, 15);
        for (let ci = c0; ci <= c1; ci++) {
          const wx = ci * dx;
          let h = 0.42 * vnoise(wx * 0.5, wz * 0.5, 3) + 0.18 * vnoise(wx * 1.4, wz * 1.4, 4);
          const gx = Math.floor(wx / 2.6), gz = Math.floor(wz / 2.6);
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
            const q = hash(gx + a, gz + b, 21); if (q > 0.42) continue;
            const px = (gx + a + 0.2 + hash(gx + a, gz + b, 22) * 0.6) * 2.6, pz = (gz + b + 0.2 + hash(gx + a, gz + b, 23) * 0.6) * 2.6;
            const r2 = (wx - px) * (wx - px) + (wz - pz) * (wz - pz); h += (0.55 + q * 2.4) * Math.exp(-r2 / 0.3);
          }
          const sx = W / 2 + (wx * f) / z, sy = y0 + ((camH - h) * f) / z;
          if (sx < -10 || sx > W + 10 || sy > H + 10) continue;
          const hot = h > 0.95;
          this.glyph(hash(ci, k, 5) > 0.5 ? 1 : 0, hot, sx, sy, size, fade * (hot ? 1 : 0.22 + h * 0.62));
        }
      }
    }
    scope() {
      const W = this.W, H = this.H, cs = this.cs, T = 9.5, ct = this.t % T, cyc = Math.floor(this.t / T);
      const scanY = this.sy0 + (this.sy1 - this.sy0) * sstep(0.4, 6, ct), reset = sstep(8.4, 9.4, ct), scanning = ct > 0.4 && ct < 6.1;
      const gs = cs * 0.72;
      for (let r = 0; r < this.rows; r++) {
        const y = r * cs + cs / 2, inY = y > this.sy0 && y < this.sy1;
        for (let col = 0; col < this.cols; col++) {
          const x = col * cs + cs / 2, i = r * this.cols + col, inS = inY && x > this.sx0 && x < this.sx1;
          let a = 0.06 + hash(col, r, 2) * 0.08, b = hash(col, r, Math.floor(this.t * 0.25 + this.ph[i])) > 0.5 ? 1 : 0, hot = false;
          if (inS) {
            const done = y < scanY ? 1 - reset : 0;
            a += done * (0.1 + hash(col, r, 6) * 0.1);
            if (scanning) { const dd = (y - scanY) / cs, band = Math.exp(-dd * dd / 3); if (band > 0.05) { a += band * 0.75; hot = band > 0.5; b = hash(col, r, cyc * 7 + 1) > 0.5 ? 1 : 0; } }
          }
          this.glyph(b, hot, x, y, gs, a);
        }
      }
      const c = this.ctx; c.strokeStyle = this.acc; c.lineWidth = 1.5;
      for (const fd of this.finds) {
        const y = fd.r * cs + cs / 2; if (y > scanY) continue;
        const on = (1 - reset) * sstep(0, 0.6, (scanY - y) / (cs * 6));
        for (let j = 0; j < fd.len; j++) this.glyph(hash(fd.c + j, fd.r, cyc) > 0.5 ? 1 : 0, true, (fd.c + j) * cs + cs / 2, y, gs, on);
        c.globalAlpha = on * 0.8; const x0 = fd.c * cs - 3, x1 = (fd.c + fd.len) * cs + 3, y0 = y - cs * 0.75, y1 = y + cs * 0.75, k = 5;
        c.beginPath(); c.moveTo(x0 + k, y0); c.lineTo(x0, y0); c.lineTo(x0, y1); c.lineTo(x0 + k, y1); c.moveTo(x1 - k, y0); c.lineTo(x1, y0); c.lineTo(x1, y1); c.lineTo(x1 - k, y1); c.stroke();
      }
      const L = Math.min(34, W * 0.06); c.globalAlpha = 0.75; c.lineWidth = 1.5; c.beginPath();
      for (const [x, y, sx, sy] of [[this.sx0, this.sy0, 1, 1], [this.sx1, this.sy0, -1, 1], [this.sx0, this.sy1, 1, -1], [this.sx1, this.sy1, -1, -1]]) { c.moveTo(x + sx * L, y); c.lineTo(x, y); c.lineTo(x, y + sy * L); }
      c.stroke();
      if (scanning) { c.globalAlpha = 0.35; c.beginPath(); c.moveTo(this.sx0, scanY); c.lineTo(this.sx1, scanY); c.lineWidth = 1; c.stroke(); }
    }
    flow() {
      const c = this.ctx, g = c.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, this.core * 1.6);
      g.addColorStop(0, this.acc); g.addColorStop(1, "rgba(0,0,0,0)");
      c.globalAlpha = 0.16 + 0.04 * Math.sin(this.t * 1.3); c.fillStyle = g; c.beginPath(); c.arc(this.cx, this.cy, this.core * 1.6, 0, TAU); c.fill();
      c.globalAlpha = 0.45; c.strokeStyle = this.acc; c.lineWidth = 1.2; c.setLineDash([2, 6]); c.beginPath();
      this.house.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.stroke(); c.setLineDash([]);
      const sz = this.W < 700 ? 10 : 12;
      for (const p of this.P) {
        const life = sstep(0, 0.8, p.age) * sstep(p.life, p.life - 0.8, p.age);
        for (let k = 3; k >= 1; k -= 2) this.glyph(p.b, false, p.hx[k], p.hy[k], sz * 0.8, (0.12 / k) * life);
        this.glyph(p.b, p.hot > 0.3, p.x, p.y, sz, (0.34 + p.hot * 0.6) * life);
      }
    }
  }

  const start = () => {
    const go = () => document.querySelectorAll(".svc-hero-art[data-concept]").forEach((el) => new Scene(el));
    const fontReady = document.fonts && document.fonts.load ? document.fonts.load('500 24px "JetBrains Mono"').catch(() => {}) : Promise.resolve();
    fontReady.then(() => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 800 }) : setTimeout(go, 60)));
  };
  if (document.readyState === "complete") start(); else addEventListener("load", start, { once: true });
})();
