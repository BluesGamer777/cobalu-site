/* Cobalu service heroes — three distinct abstract 0/1 geometric lattice & interference compositions:
     api         "Harmonic Wave Interference": dual-source concentric moiré lattice in amber.
     consulting  "Isometric Tri-Axis Lattice": 60-degree crystalline plane-wave lattice in sky blue.
     sovereign   "Polar Moiré Field": concentric & angular harmonic lattice in orchid.
   Performance: pre-rasterized glyph sprite atlas, 20 fps calm ambient motion, 2x DPR cap, zero per-frame allocations,
   pauses off-screen and in hidden tabs, defers start until load + idle. Static frame under prefers-reduced-motion;
   static PNG fallback when JS is off (svc-hero.css). */
(() => {
  "use strict";
  if (!("IntersectionObserver" in window)) return;
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;
  const MIN_DT = 1 / 20 - 0.003;
  const SQRT3_2 = 0.8660254037844386;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sstep = (a, b, v) => {
    v = clamp((v - a) / (b - a), 0, 1);
    return v * v * (3 - 2 * v);
  };
  const mixWhite = (hex, t) => {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const m = (c) => Math.round(c + (255 - c) * t);
    return "rgb(" + m(r) + "," + m(g) + "," + m(b) + ")";
  };

  class Scene {
    constructor(el) {
      this.el = el;
      this.kind = el.getAttribute("data-concept") || "api";
      this.acc = getComputedStyle(el).getPropertyValue("--tone").trim() || "#5b8cff";
      this.hotColor = mixWhite(this.acc, 0.74);

      const cv = document.createElement("canvas");
      cv.className = "svc-hero-canvas";
      cv.setAttribute("aria-hidden", "true");
      el.appendChild(cv);
      this.cv = cv;
      this.ctx = cv.getContext("2d", { alpha: true });

      this.t = this.kind === "consulting" ? 4.2 : this.kind === "sovereign" ? 2.6 : 1.8;
      this.last = 0;
      this.vis = false;
      this.raf = 0;

      this.loop = (now) => {
        this.raf = requestAnimationFrame(this.loop);
        const s = now * 0.001;
        const dt = this.last ? Math.min(0.1, s - this.last) : 0;
        if (this.last && dt < MIN_DT) return;
        this.last = s;
        this.t += dt;
        this.draw();
      };

      this.setup();
      new ResizeObserver(() => {
        this.setup();
        if (!this.raf) this.draw();
      }).observe(el);

      if (calm) {
        this.draw();
        el.classList.add("svc-hero-live");
        return;
      }

      new IntersectionObserver(([e]) => {
        this.vis = !!(e && e.isIntersecting);
        this.sched();
      }, { threshold: 0.01 }).observe(el);
      document.addEventListener("visibilitychange", () => this.sched());
      el.classList.add("svc-hero-live");
    }

    sched() {
      const on = this.vis && !document.hidden;
      if (on && !this.raf) {
        this.last = 0;
        this.raf = requestAnimationFrame(this.loop);
      } else if (!on && this.raf) {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
      }
    }

    buildAtlas() {
      const dpr = this.dpr;
      const cell = this.cell;
      const fontSize = Math.round(cell * 0.72);
      const sw = Math.ceil(cell * dpr);
      const sh = Math.ceil(cell * dpr);
      const atlas = document.createElement("canvas");
      atlas.width = sw * 4;
      atlas.height = sh;
      const ac = atlas.getContext("2d");
      ac.font = '500 ' + Math.round(fontSize * dpr) + 'px "JetBrains Mono",ui-monospace,monospace';
      ac.textAlign = "center";
      ac.textBaseline = "middle";

      const glyphs = ["0", "1", "0", "1"];
      const colors = [this.acc, this.acc, this.hotColor, this.hotColor];
      for (let i = 0; i < 4; i++) {
        ac.fillStyle = colors[i];
        ac.fillText(glyphs[i], sw * i + sw * 0.5, sh * 0.52);
      }
      this.atlas = atlas;
      this.sw = sw;
      this.sh = sh;
    }

    setup() {
      const r = this.el.getBoundingClientRect();
      this.W = Math.max(1, Math.round(r.width));
      this.H = Math.max(1, Math.round(r.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.cv.width = Math.round(this.W * this.dpr);
      this.cv.height = Math.round(this.H * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Crisp architectural grid spacing: slightly wider on phones to keep frame time tiny
      this.cell = this.W < 640 ? 19 : this.W < 1024 ? 17 : 16;
      this.cols = Math.ceil(this.W / this.cell);
      this.rows = Math.ceil(this.H / this.cell);
      this.ox = (this.W - this.cols * this.cell) * 0.5;
      this.oy = (this.H - this.rows * this.cell) * 0.5;

      // Precompute clear-zone mask & outer vignette per cell so draw() does minimal math
      const n = this.cols * this.rows;
      this.mask = new Float32Array(n);
      this.cx = this.W * 0.5;
      this.cy = this.H * 0.49;
      const clearRx = Math.min(this.W * 0.34, 330);
      const clearRy = Math.min(this.H * 0.23, 148);
      const edgeRx = this.W * 0.56;
      const edgeRy = this.H * 0.56;

      for (let row = 0; row < this.rows; row++) {
        const y = this.oy + (row + 0.5) * this.cell;
        const dyC = (y - this.cy) / clearRy;
        const dyE = (y - this.cy) / edgeRy;
        for (let col = 0; col < this.cols; col++) {
          const x = this.ox + (col + 0.5) * this.cell;
          const dxC = (x - this.cx) / clearRx;
          const dxE = (x - this.cx) / edgeRx;
          const dClear = Math.hypot(dxC, dyC);
          const dEdge = Math.hypot(dxE, dyE);
          // Quiet breathing room behind the centered headline (0.20 in center -> 1.0 outside)
          const centerQuiet = 0.20 + 0.80 * sstep(0.45, 1.38, dClear);
          // Soft outer architectural fade toward edges
          const outerFade = 1.0 - 0.52 * sstep(0.78, 1.35, dEdge);
          this.mask[row * this.cols + col] = centerQuiet * outerFade;
        }
      }

      this.buildAtlas();
    }

    draw() {
      const c = this.ctx;
      c.clearRect(0, 0, this.W, this.H);
      if (this.kind === "api") this.drawApi(c);
      else if (this.kind === "consulting") this.drawConsulting(c);
      else this.drawSovereign(c);
      c.globalAlpha = 1;
    }

    // 1. CyberData API: Dual-Source Harmonic Wave Interference (Amber)
    drawApi(c) {
      const t = this.t;
      const W = this.W, H = this.H, cell = this.cell;
      const cols = this.cols, rows = this.rows;
      const atlas = this.atlas, sw = this.sw, sh = this.sh;
      const mask = this.mask;

      // Two slowly orbiting emitters creating shifting hyperbolic & concentric moiré bands
      const minDim = Math.min(W, H);
      const e1x = W * 0.27 + Math.cos(t * 0.14) * W * 0.08;
      const e1y = H * 0.44 + Math.sin(t * 0.17) * H * 0.11;
      const e2x = W * 0.73 + Math.cos(t * 0.12 + 2.4) * W * 0.08;
      const e2y = H * 0.56 + Math.sin(t * 0.15 + 1.1) * H * 0.11;

      const k = TAU / Math.max(54, minDim * 0.105);
      const p1 = t * 0.42;
      const p2 = t * 0.36;
      const p3 = t * 0.18;

      for (let row = 0; row < rows; row++) {
        const y = this.oy + row * cell;
        const py = y + cell * 0.5;
        const dy1 = py - e1y;
        const dy2 = py - e2y;
        const ny = (py - this.cy) / minDim;

        for (let col = 0; col < cols; col++) {
          const x = this.ox + col * cell;
          const px = x + cell * 0.5;
          const d1 = Math.hypot(px - e1x, dy1);
          const d2 = Math.hypot(px - e2x, dy2);
          const nx = (px - this.cx) / minDim;

          const w1 = Math.cos(d1 * k - p1);
          const w2 = Math.cos(d2 * k - p2);
          const diag = Math.cos((nx * 0.72 - ny * 0.68) * 14.0 + p3);

          const interference = 0.45 * w1 + 0.45 * w2 + 0.10 * diag;
          const norm = clamp((interference + 0.38) / 1.38, 0, 1);
          const band = Math.pow(norm, 1.75);
          const a = (0.06 + band * 0.88) * mask[row * cols + col];
          if (a < 0.035) continue;

          const hot = interference > 0.72 ? 2 : 0;
          const bit = ((Math.floor(d1 * k * 0.5 - p1 * 0.35) ^ Math.floor(d2 * k * 0.5)) & 1);
          c.globalAlpha = hot ? Math.min(0.95, a * 1.18) : a;
          c.drawImage(atlas, (hot + bit) * sw, 0, sw, sh, x, y, cell, cell);
        }
      }
    }

    // 2. Security consulting: Architectural Tri-Axis Isometric Lattice (Sky Blue)
    drawConsulting(c) {
      const t = this.t;
      const W = this.W, H = this.H, cell = this.cell;
      const cols = this.cols, rows = this.rows;
      const atlas = this.atlas, sw = this.sw, sh = this.sh;
      const mask = this.mask;

      const minDim = Math.min(W, H);
      // Precision 60-degree tri-axis wave vectors
      const k = TAU / Math.max(66, minDim * 0.13);
      const p1 = t * 0.22;
      const p2 = -t * 0.17;
      const p3 = t * 0.14;
      const envPhase = t * 0.16;

      for (let row = 0; row < rows; row++) {
        const y = this.oy + row * cell;
        const py = y + cell * 0.5 - this.cy;

        for (let col = 0; col < cols; col++) {
          const x = this.ox + col * cell;
          const px = x + cell * 0.5 - this.cx;

          // Three axes at 0°, +60°, -60°
          const u1 = px;
          const u2 = px * 0.5 + py * SQRT3_2;
          const u3 = -px * 0.5 + py * SQRT3_2;

          const w1 = Math.cos(u1 * k + p1);
          const w2 = Math.cos(u2 * k + p2);
          const w3 = Math.cos(u3 * k + p3);

          // Sharp lattice ridges + broad structural envelope
          const sum = (w1 + w2 + w3) / 3;
          const ridge = Math.pow(clamp((sum + 0.46) / 1.46, 0, 1), 1.45);
          const env = 0.66 + 0.34 * Math.cos((px * 0.42 + py * 0.28) * (k * 0.26) - envPhase);

          const a = (0.07 + ridge * env * 0.90) * mask[row * cols + col];
          if (a < 0.035) continue;

          const hot = sum > 0.64 && env > 0.55 ? 2 : 0;
          const bit = ((Math.floor(u2 * k * 0.32) + Math.floor(u3 * k * 0.32) + (w1 > 0 ? 1 : 0)) & 1);
          c.globalAlpha = hot ? Math.min(0.95, a * 1.15) : a;
          c.drawImage(atlas, (hot + bit) * sw, 0, sw, sh, x, y, cell, cell);
        }
      }
    }

    // 3. Sovereign AI: Concentric Polar Moiré Field (Orchid)
    drawSovereign(c) {
      const t = this.t;
      const W = this.W, H = this.H, cell = this.cell;
      const cols = this.cols, rows = this.rows;
      const atlas = this.atlas, sw = this.sw, sh = this.sh;
      const mask = this.mask;

      const minDim = Math.min(W, H);
      const maxR = Math.hypot(W * 0.5, H * 0.5);
      const kr = TAU / Math.max(52, minDim * 0.11);
      const pr = t * 0.30;
      const pa = t * 0.13;
      const pb = t * 0.10;

      for (let row = 0; row < rows; row++) {
        const y = this.oy + row * cell;
        const dy = y + cell * 0.5 - this.cy;

        for (let col = 0; col < cols; col++) {
          const x = this.ox + col * cell;
          const dx = x + cell * 0.5 - this.cx;
          const r = Math.hypot(dx, dy);
          const theta = Math.atan2(dy, dx);

          // Concentric radial field + 10-fold & 6-fold harmonic moiré petals
          const radial = Math.cos(r * kr - pr);
          const petal10 = Math.cos(10 * theta + r * 0.0085 - pa);
          const petal6 = Math.cos(6 * theta - r * 0.006 + pb);

          const field = 0.46 * radial + 0.34 * (radial * petal10) + 0.20 * petal6;
          const norm = clamp((field + 0.40) / 1.40, 0, 1);
          const glow = Math.pow(norm, 1.7);

          // Gentle self-contained orbital containment falloff
          const contain = 1.0 - 0.48 * sstep(maxR * 0.58, maxR * 0.98, r);
          const a = (0.06 + glow * 0.90 * contain) * mask[row * cols + col];
          if (a < 0.035) continue;

          const hot = field > 0.66 ? 2 : 0;
          const bit = ((Math.floor(r * kr * 0.48 - pr * 0.2) ^ (petal10 > 0 ? 1 : 0)) & 1);
          c.globalAlpha = hot ? Math.min(0.95, a * 1.18) : a;
          c.drawImage(atlas, (hot + bit) * sw, 0, sw, sh, x, y, cell, cell);
        }
      }
    }
  }

  const start = () => {
    const go = () => document.querySelectorAll(".svc-hero-art[data-concept]").forEach((el) => new Scene(el));
    const fontReady = document.fonts && document.fonts.load
      ? document.fonts.load('500 20px "JetBrains Mono"').catch(() => {})
      : Promise.resolve();
    fontReady.then(() => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 800 }) : setTimeout(go, 60)));
  };

  if (document.readyState === "complete") start();
  else addEventListener("load", start, { once: true });
})();
