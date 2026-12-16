/* Cobalu service hero concepts (preview only, /lab). Animates the ones-and-zeros pictures on the service heroes.
   Reads the two <pre> layers already in the page (bright picture over a faint field) and redraws them on a canvas,
   so the page looks identical without JavaScript or with reduced motion (the static <pre> art simply stays).
   Same habits as instrument-hero.js: 30 fps cap (20 fps once idle), devicePixelRatio capped at 2, paused off-screen and in hidden tabs.
   Concepts: resolve | inflow | sweep  (data-concept on .svc-ix-art, or ?c= on the URL). Tap the picture to replay. */
(() => {
  "use strict";
  if (!window.matchMedia || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window)) return;
  const hash = (a, b, c) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const DEG = Math.PI / 180;
  const MIN_DT = 1 / 30 - 0.003, MIN_DT_IDLE = 1 / 20 - 0.003; // 30 fps while a picture builds, 20 fps once it idles
  const R = 30, C = 64, N = R * C;
  const urlConcept = new URLSearchParams(location.search).get("c");
  const parse = (txt) => { const L = txt.split("\n"), out = new Uint8Array(N); for (let r = 0; r < R; r++) { const s = L[r] || ""; for (let c = 0; c < C; c++) { const k = s.charCodeAt(c); out[r * C + c] = k === 48 ? 1 : k === 49 ? 2 : 0; } } return out; };

  class Hero {
    constructor(el) {
      this.el = el;
      this.service = el.getAttribute("data-service") || "";
      this.concept = urlConcept || el.getAttribute("data-concept") || "resolve";
      this.faintPre = el.querySelector(".svc-ix-bits-faint");
      this.brightPre = el.querySelector(".svc-ix-bits:not(.svc-ix-bits-faint)");
      if (!this.faintPre || !this.brightPre) return;
      this.F = parse(this.faintPre.textContent); this.B = parse(this.brightPre.textContent);
      this.bc = new Uint8Array(N); this.ba = new Float32Array(N); this.bh = new Float32Array(N); this.fb = new Float32Array(N);
      this.ph = new Float32Array(N); for (let i = 0; i < N; i++) this.ph[i] = hash(i, 3, 9) * 40;
      this.packets = []; this.flashes = []; this.pid = 0;
      this.analyse();
      const cv = document.createElement("canvas"); cv.className = "svc-ix-canvas"; cv.setAttribute("aria-hidden", "true");
      el.appendChild(cv); this.cv = cv; this.ctx = cv.getContext("2d");
      this.fcv = document.createElement("canvas"); this.fctx = this.fcv.getContext("2d");
      this.t = 0; this.last = 0; this.vis = false; this.raf = 0; this.fT = -1;
      this.loop = (now) => {
        this.raf = requestAnimationFrame(this.loop);
        const s = now / 1000, dt = this.last ? Math.min(0.1, s - this.last) : 0;
        if (this.last && dt < (this.t < 4 ? MIN_DT : MIN_DT_IDLE)) return;
        this.last = s; this.dt = dt; this.t += dt; this.frame();
      };
      this.setup(); this.reset();
      new ResizeObserver(() => { this.setup(); if (!this.raf) this.frame(); }).observe(el);
      new IntersectionObserver(([e]) => { this.vis = e.isIntersecting; this.sched(); }).observe(el);
      document.addEventListener("visibilitychange", () => this.sched());
      el.addEventListener("pointerdown", () => { this.reset(); });
    }
    sched() {
      const on = this.vis && !document.hidden;
      if (on && !this.raf) { this.last = 0; this.raf = requestAnimationFrame(this.loop); }
      else if (!on && this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    }
    reset() { this.t = 0; this.packets.length = 0; this.flashes.length = 0; this.L = 0; this.Ls = 0; this.kick = 0; this.lit = this.holes.map(() => 0); this.litS = this.holes.map(() => 0); this.spawnT = 0; this.fT = -1; }
    // geometry in em, from the cell centre (JetBrains Mono advance 0.6em, line-height 1.15em)
    analyse() {
      const B = this.B, X = (i) => ((i % C) + 0.5) * 0.6, Y = (i) => (((i / C) | 0) + 0.5) * 1.15;
      this.X = X; this.Y = Y;
      let sx = 0, sy = 0, n = 0, r0 = R, r1 = 0; for (let i = 0; i < N; i++) if (B[i]) { sx += X(i); sy += Y(i); n++; const r = (i / C) | 0; if (r < r0) r0 = r; if (r > r1) r1 = r; }
      this.cx = sx / n; this.cy = sy / n; this.r0 = r0; this.r1 = r1;
      let md = 0; this.dn = new Float32Array(N);
      for (let i = 0; i < N; i++) { const d = Math.hypot(X(i) - this.cx, Y(i) - this.cy); this.dn[i] = d; if (d > md) md = d; }
      for (let i = 0; i < N; i++) this.dn[i] /= md;
      // 8-connected components of picture cells (the keyhole is every component but the largest)
      const comp = new Int32Array(N).fill(-1), sizes = []; let nc = 0;
      for (let i = 0; i < N; i++) if (B[i] && comp[i] < 0) { const st = [i]; comp[i] = nc; let sz = 0; while (st.length) { const j = st.pop(); sz++; const r = (j / C) | 0, c = j % C; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr >= R || cc < 0 || cc >= C) continue; const k = rr * C + cc; if (B[k] && comp[k] < 0) { comp[k] = nc; st.push(k); } } } sizes.push(sz); nc++; }
      let big = 0; sizes.forEach((s, k) => { if (s > sizes[big]) big = k; });
      this.inner = []; for (let i = 0; i < N; i++) if (B[i] && comp[i] !== big) this.inner.push(i);
      // enclosed gaps (windows): blank cells a flood fill from the edge cannot reach
      const out = new Uint8Array(N), st = [];
      for (let i = 0; i < N; i++) { const r = (i / C) | 0, c = i % C; if ((r === 0 || r === R - 1 || c === 0 || c === C - 1) && !B[i]) { out[i] = 1; st.push(i); } }
      while (st.length) { const j = st.pop(), r = (j / C) | 0, c = j % C; for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr >= R || cc < 0 || cc >= C) continue; const k = rr * C + cc; if (!B[k] && !out[k]) { out[k] = 1; st.push(k); } } }
      const hid = new Int32Array(N).fill(-1); this.holes = [];
      for (let i = 0; i < N; i++) if (!B[i] && !out[i] && hid[i] < 0) { const cells = [], q = [i]; hid[i] = this.holes.length; while (q.length) { const j = q.pop(); cells.push(j); const r = (j / C) | 0, c = j % C; for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (r + dr) * C + c + dc; if (r + dr < 0 || r + dr >= R || c + dc < 0 || c + dc >= C) continue; if (!B[k] && !out[k] && hid[k] < 0) { hid[k] = this.holes.length; q.push(k); } } } this.holes.push(cells); }
      // only small gaps count as windows (a shield's whole interior does not)
      this.holes = this.holes.filter((h) => h.length < 80).sort((a, b) => (a[0] % C) - (b[0] % C));
      if (this.service === "api") {
        // gauge: pivot under the hub, needle pointing up and right; the needle is redrawn, so remove it from the art
        this.piv = [31.5 * 0.6 + 0.3, 21 * 1.15 + 0.575]; this.A1 = -38 * DEG; this.nLen = 9.6;
        this.ang = new Float32Array(N); this.rad = new Float32Array(N); this.needle0 = new Uint8Array(N);
        for (let i = 0; i < N; i++) {
          const dx = X(i) - this.piv[0], dy = Y(i) - this.piv[1], d = Math.hypot(dx, dy); this.rad[i] = d;
          this.ang[i] = dy < 0.6 ? Math.atan2(Math.min(dy, -0.001), dx) : (dx < 0 ? -Math.PI : 0);
          if (B[i] && d > 2.9 && d < 10 && ((i / C) | 0) <= 21 && Math.abs(Math.atan2(dy, dx) - this.A1) < 22 * DEG) this.needle0[i] = 1;
        }
      }
    }
    setup() {
      const el = this.el, cs = getComputedStyle(el);
      this.fs = parseFloat(cs.fontSize) || 13;
      const W = el.clientWidth, H = el.clientHeight, dpr = (this.dpr = Math.min(2, window.devicePixelRatio || 1));
      if (!W || !H) return;
      this.W = W; this.H = H;
      for (const c of [this.cv, this.fcv]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const ctx = this.ctx, font = (px) => px + 'px "JetBrains Mono", ui-monospace, monospace';
      ctx.font = font(this.fs); this.cw = ctx.measureText("0").width; this.lh = this.fs * 1.15;
      const gw = (this.gw = Math.ceil(this.cw * dpr) + 4), gh = (this.gh = Math.ceil(this.lh * dpr) + 2);
      const at = (this.atlas = document.createElement("canvas")); at.width = gw * 4; at.height = gh;
      const a = at.getContext("2d"); a.font = font(this.fs * dpr); a.textBaseline = "alphabetic";
      const tone = getComputedStyle(this.brightPre).color || "#9184d9";
      ["0", "1", "0", "1"].forEach((ch, k) => { a.fillStyle = k < 2 ? tone : "#fff8ec"; a.fillText(ch, k * gw + 2, this.fs * 0.935 * dpr); });
      this.mask = new Float32Array(N);
      for (let i = 0; i < N; i++) { const x = ((i % C) + 0.5) * this.cw, y = (((i / C) | 0) + 0.5) * this.lh, rr = Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)); this.mask[i] = 1 - sstep(0.55, 1, rr); }
      this.fT = -1;
    }
    g(ctx, k, i, alpha) {
      if (alpha <= 0.004) return;
      ctx.globalAlpha = alpha > 1 ? 1 : alpha;
      ctx.drawImage(this.atlas, k * this.gw, 0, this.gw, this.gh, Math.round(((i % C) * this.cw) * this.dpr) - 2, Math.round((((i / C) | 0) * this.lh) * this.dpr), this.gw, this.gh);
    }
    // a slow random flip on a picture bit: returns how "hot" it is (0 when resting) and sets the flipped glyph
    idle(i, t, p) {
      const v = t * 0.9 + this.ph[i], e = Math.floor(v);
      if (hash(i, e, 7) < p) { const f = v - e; if (f < 0.45) { this.bc[i] = 3 - this.B[i]; return 1 - f / 0.45; } }
      this.bc[i] = this.B[i]; return 0;
    }
    flash(i, t) { this.flashes.push([i, t]); }
    frame() {
      if (!this.W) return;
      const t = this.t;
      this.ba.fill(0); this.bh.fill(0); this.fb.fill(0); this.bc.fill(0);
      (this[this.concept] || this.resolve).call(this, t);
      for (let k = this.flashes.length - 1; k >= 0; k--) { const [i, t0] = this.flashes[k], f = Math.exp(-(t - t0) * 4); if (f < 0.02) { this.flashes.splice(k, 1); continue; } if (this.bc[i]) this.bh[i] = Math.max(this.bh[i], f); }
      this.render();
      if (!this.live) { this.live = true; this.el.classList.add("bits-live"); }
    }
    render() {
      const ctx = this.ctx, fctx = this.fctx, t = this.t, F = this.F, m = this.mask;
      if (this.fT < 0 || t - this.fT > 0.35) {
        this.fT = t; fctx.clearRect(0, 0, this.fcv.width, this.fcv.height);
        for (let i = 0; i < N; i++) if (F[i]) { const v = t * 0.35 + this.ph[i], fl = hash(i, Math.floor(v), 5) < 0.12; this.g(fctx, (fl ? 3 - F[i] : F[i]) - 1, i, 0.16 * m[i]); }
      }
      ctx.globalAlpha = 1; ctx.clearRect(0, 0, this.cv.width, this.cv.height); ctx.drawImage(this.fcv, 0, 0);
      const fb = this.fb, bc = this.bc, ba = this.ba, bh = this.bh;
      for (let i = 0; i < N; i++) if (fb[i] > 0.004 && F[i] && !bc[i]) this.g(ctx, F[i] - 1, i, fb[i] * m[i]);
      for (let i = 0; i < N; i++) { const k = bc[i]; if (!k) continue; this.g(ctx, k - 1, i, ba[i]); if (bh[i] * ba[i] > 0.06) this.g(ctx, k + 1, i, ba[i] * bh[i] * 0.75); }
      for (const p of this.packets) {
        const r = p.r, head = Math.floor(p.x);
        for (let s = 0; s < 6; s++) { const c = head - s * p.dir; if (c < 0 || c >= C) continue; const i = r * C + c; if (this.B[i]) continue; const k = (F[i] || 1 + (hash(p.id, c, 1) > 0.5 ? 1 : 0)) - 1, a = (s ? 0.55 * (1 - s / 6) : 0.95) * Math.max(0.15, m[i]); this.g(ctx, k, i, a); if (!s) this.g(ctx, k + 2, i, a * 0.5); }
      }
    }

    /* 1. Resolve: the picture assembles out of bit noise from the centre outward, then single bits keep flipping. */
    resolve(t) {
      const B = this.B, intro = t < 3.4;
      for (let i = 0; i < N; i++) {
        const dn = this.dn[i], u = hash(i, 11, 2);
        if (B[i]) {
          const lock = 0.25 + 1.9 * dn + 0.5 * u;
          if (t < lock) { const e = Math.floor(t * 14 + u * 5); this.bc[i] = hash(i, e, 1) > 0.5 ? 2 : 1; this.ba[i] = (0.3 + 0.35 * hash(i, e, 3)) * sstep(0, 0.4, t + 0.1 - dn * 0.3); this.bh[i] = 0.15; }
          else { const h = this.idle(i, t, 0.018); this.ba[i] = 1; this.bh[i] = Math.max(h * 0.8, Math.exp(-(t - lock) * 5)); }
        } else if (intro && u < 0.4) {
          const fade = 1 - sstep(0.15 + 1.5 * dn + 0.4 * u, 0.55 + 1.5 * dn + 0.4 * u, t);
          if (fade > 0.01) { const e = Math.floor(t * 14 + u * 5); this.bc[i] = hash(i, e, 4) > 0.5 ? 2 : 1; this.ba[i] = 0.5 * fade * this.mask[i] * sstep(0, 0.35, t); }
        }
      }
    }

    /* 2. Inflow: bits stream in along the rows, and the picture reacts to each one that arrives. */
    inflow(t) {
      const B = this.B, dt = this.dt || 0;
      const want = t < 3.5 ? 12 : 5;
      this.spawnT -= dt;
      if (this.packets.length < want && this.spawnT <= 0) {
        this.spawnT = t < 3.5 ? 0.06 : 0.35 + Math.random() * 0.5;
        const r = this.r0 + Math.floor(Math.random() * (this.r1 - this.r0 + 1)), dir = Math.random() < 0.5 ? 1 : -1;
        let stop = -1; for (let s = 0; s < C; s++) { const c = dir > 0 ? s : C - 1 - s; if (B[r * C + c]) { stop = c; break; } }
        if (stop < 0) stop = dir > 0 ? Math.round(this.cx / 0.6) : Math.round(this.cx / 0.6);
        this.packets.push({ id: this.pid++, r, dir, x: dir > 0 ? -1 : C, stop, v: 13 + Math.random() * 9 });
      }
      for (let k = this.packets.length - 1; k >= 0; k--) {
        const p = this.packets[k]; p.x += p.dir * p.v * dt;
        if ((p.dir > 0 && p.x >= p.stop) || (p.dir < 0 && p.x <= p.stop + 1)) { this.packets.splice(k, 1); this.arrive(p, t); }
      }
      this.kick *= Math.exp(-dt * 3);
      for (let i = 0; i < N; i++) if (B[i]) { const h = this.idle(i, t, 0.012); this.ba[i] = 1; this.bh[i] = h * 0.7; }
      this.react(t, dt);
    }
    arrive(p, t) {
      const i = p.r * C + p.stop; if (this.B[i]) { this.flash(i, t); const j = i + p.dir; if (j >= 0 && this.B[j]) this.flash(j, t); }
      this.L = Math.min(1, this.L + 0.07); this.kick = 1;
      if (this.service === "private-ai" && this.holes.length) { const w = this.lit.findIndex((v) => v < 1); if (w >= 0) this.lit[w] = Math.min(1, this.lit[w] + 0.34); else { const h = this.holes[(Math.random() * this.holes.length) | 0]; this.flashes.push([h[(Math.random() * h.length) | 0], t]); } }
    }
    react(t, dt) {
      const B = this.B;
      this.Ls += (this.L - this.Ls) * Math.min(1, dt * 3);
      if (this.service === "api") {
        const e = this.Ls, A0 = -176 * DEG;
        const a = A0 + (this.A1 - A0) * e + (e > 0.97 ? Math.sin(t * 1.7) * 1.6 * DEG : 0) + this.kick * 2.5 * DEG * Math.sin(t * 19);
        this.drawNeedle(a, t, 0.45);
        for (let i = 0; i < N; i++) if (B[i] && this.rad[i] > 9.5 && !this.needle0[i]) { const on = this.ang[i] <= a + 2 * DEG; this.ba[i] = on ? 1 : 0.5; if (on) this.bh[i] = Math.max(this.bh[i], 0.28); }
      } else if (this.service === "consulting") {
        const ks = this.inner; if (!ks.length) return;
        let top = R, bot = 0; for (const i of ks) { const r = (i / C) | 0; if (r < top) top = r; if (r > bot) bot = r; }
        const lvl = bot + 1 - this.Ls * (bot - top + 1), scan = this.Ls > 0.97 ? top - 2 + (((t * 0.4) % 1) * (bot - top + 5)) : -99;
        for (const i of ks) { const r = (i / C) | 0, on = r >= lvl; this.ba[i] = on ? 1 : 0.25; this.bh[i] = Math.max(this.bh[i], (on ? 0.3 : 0) + Math.exp(-((r - scan) ** 2) / 1.2) * 0.8); }
      } else if (this.service === "private-ai") {
        for (let i = 0; i < N; i++) if (B[i]) this.ba[i] = 0.82;
        this.lightHoles(t, dt, 1);
      }
    }
    lightHoles(t, dt, k) {
      this.holes.forEach((h, w) => {
        this.litS[w] += (this.lit[w] - this.litS[w]) * Math.min(1, dt * 4);
        const l = this.litS[w] * k; if (l < 0.01) return;
        for (const i of h) { const e = Math.floor(t * 1.1 + this.ph[i]); this.bc[i] = hash(i, e, 8) > 0.5 ? 2 : 1; this.ba[i] = l * (0.85 + 0.15 * hash(i, e, 6)); this.bh[i] = Math.max(this.bh[i], l); }
      });
    }
    drawNeedle(a, t, hot) {
      const px = this.piv[0], py = this.piv[1], ux = Math.cos(a), uy = Math.sin(a);
      for (let i = 0; i < N; i++) if (this.needle0[i]) { this.bc[i] = 0; this.ba[i] = 0; }
      const r0 = Math.max(0, Math.floor((py - this.nLen - 1) / 1.15)), r1 = Math.min(R - 1, Math.ceil((py + 1) / 1.15));
      for (let r = r0; r <= r1; r++) for (let c = 0; c < C; c++) {
        const i = r * C + c, x = (c + 0.5) * 0.6 - px, y = (r + 0.5) * 1.15 - py, al = x * ux + y * uy;
        if (al < 1.4 || al > this.nLen) continue;
        const pd = Math.abs(x * uy - y * ux), w = 1.35 - 0.95 * (al / this.nLen);
        if (pd < w && !(this.B[i] && this.rad[i] < 2.9)) { this.bc[i] = hash(i, Math.floor(t * 2 + this.ph[i]), 2) > 0.5 ? 2 : 1; this.ba[i] = 1; this.bh[i] = Math.max(this.bh[i], hot); }
      }
    }

    /* 3. Sweep: a scan (a radar arm on the gauge) reveals the bright picture over the faint field, then passes again now and then. */
    sweep(t) {
      const B = this.B, intro = t < 3.2;
      let str = 1, u = 0;
      if (intro) u = (t - 0.3) / 2.5; else { const q = (t - 3.2) % 7; u = q < 2.5 ? q / 2.5 : 2; str = 0.55; }
      for (let i = 0; i < N; i++) if (B[i]) { const h = this.idle(i, t, 0.012); this.bh[i] = h * 0.7; }
      if (this.service === "api") {
        const s = (-200 + 220 * u) * DEG;
        for (let i = 0; i < N; i++) {
          const diff = (s - this.ang[i]) / DEG, glow = diff >= 0 && diff < 50 ? Math.exp(-diff / 9) * str : 0;
          if (B[i]) { this.ba[i] = !intro || diff >= 0 ? 1 : 0.1; this.bh[i] = Math.max(this.bh[i], glow); }
          else if (glow > 0.01 && this.rad[i] < 15) this.fb[i] = glow * 0.6;
        }
        this.drawNeedle(this.A1 + Math.sin(t * 1.3) * 1.2 * DEG, t, 0);
        for (let i = 0; i < N; i++) if (this.bc[i] && !B[i]) { const diff = (s - this.ang[i]) / DEG; this.ba[i] = !intro || diff >= 0 ? 1 : 0.1; if (diff >= 0 && diff < 50) this.bh[i] = Math.max(this.bh[i], Math.exp(-diff / 9) * str); }
        return;
      }
      const yl = -3 + (R + 6) * u;
      for (let i = 0; i < N; i++) {
        const r = (i / C) | 0, diff = yl - r, glow = (diff >= 0 && diff < 7 ? Math.exp(-diff / 1.6) : diff < 0 && diff > -1 ? 0.6 : 0) * str;
        if (B[i]) { this.ba[i] = !intro || diff >= 0 ? 1 : 0.1; this.bh[i] = Math.max(this.bh[i], glow); }
        else if (glow > 0.01) this.fb[i] = glow * 0.55;
      }
      if (this.service === "consulting") {
        let bot = 0; for (const i of this.inner) bot = Math.max(bot, (i / C) | 0);
        const kg = yl > bot ? Math.exp(-(yl - bot) / 4) * str : 0;
        for (const i of this.inner) this.bh[i] = Math.max(this.bh[i], kg);
      } else if (this.service === "private-ai") {
        this.holes.forEach((h, w) => { let top = R, bot = 0; for (const i of h) { const r = (i / C) | 0; top = Math.min(top, r); bot = Math.max(bot, r); } this.lit[w] = intro ? sstep(top, bot + 2, yl) : 1; });
        this.lightHoles(t, this.dt || 0, 1);
      }
    }
  }

  const boot = () => document.querySelectorAll(".svc-ix-art[data-service]").forEach((el) => { el.bitsHero = new Hero(el); });
  const go = () => {
    const f = document.fonts ? document.fonts.load('13px "JetBrains Mono"').catch(() => {}) : Promise.resolve();
    f.then(() => (window.requestIdleCallback ? requestIdleCallback(boot, { timeout: 1200 }) : setTimeout(boot, 200)));
  };
  if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true });
})();
