/* Cobalu service heroes — three distinct interactive 0/1 geometric compositions:
     api         "Manhattan-Voronoi Crystalline Matrix": octagonal/45°/90° crystalline facets + orthogonal bus traces in amber.
     consulting  "Isometric Tri-Axis Lattice": 60° crystalline plane-wave lattice in sky blue.
     sovereign   "3D Nested Crystalline Polyhedra": slowly tumbling 3D icosahedron, cube & octahedron projected onto 0/1s in orchid.
   Interactive: pointerdown anywhere on the hero (ignoring nav/links/buttons) spawns a geometry-matched expanding impulse
   from the exact click/tap coordinates (fixed-size ring buffer, zero per-frame allocations).
   Performance: pre-rasterized glyph sprite atlas, 20 fps calm ambient motion, 2x DPR cap, pauses off-screen & in hidden tabs,
   defers start until load + idle. Respects prefers-reduced-motion; static PNG fallback when JS is off (svc-hero.css). */
(() => {
  "use strict";
  if (!("IntersectionObserver" in window)) return;
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;
  const MIN_DT = 1 / 20 - 0.003;
  const SQRT3_2 = 0.8660254037844386;
  const MAX_PULSES = 6;
  const PULSE_LIFE = 2.4;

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

  // Pre-built 3D Platonic geometries for Sovereign AI (unit radius)
  const makeIcosahedron = () => {
    const phi = (1 + Math.sqrt(5)) * 0.5;
    const raw = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
    ];
    const verts = raw.map(([x, y, z]) => {
      const l = Math.hypot(x, y, z);
      return [x / l, y / l, z / l];
    });
    const edges = [];
    for (let i = 0; i < verts.length; i++) {
      for (let j = i + 1; j < verts.length; j++) {
        const d = Math.hypot(verts[i][0] - verts[j][0], verts[i][1] - verts[j][1], verts[i][2] - verts[j][2]);
        if (d < 1.15) edges.push([i, j]);
      }
    }
    return { verts, edges };
  };

  const makeCube = () => {
    const s = 1 / Math.sqrt(3);
    const verts = [
      [-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s],
      [-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s],
    ];
    const edges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    return { verts, edges };
  };

  const makeOctahedron = () => {
    const verts = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    ];
    const edges = [
      [0, 2], [0, 3], [0, 4], [0, 5],
      [1, 2], [1, 3], [1, 4], [1, 5],
      [2, 4], [4, 3], [3, 5], [5, 2],
    ];
    return { verts, edges };
  };

  const ICO = makeIcosahedron();
  const CUBE = makeCube();
  const OCT = makeOctahedron();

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

      this.t = this.kind === "consulting" ? 4.2 : this.kind === "sovereign" ? 2.8 : 3.4;
      this.last = 0;
      this.vis = false;
      this.raf = 0;

      // Fixed-size ring buffer for click/tap impulses (zero per-frame allocations)
      this.px = new Float32Array(MAX_PULSES);
      this.py = new Float32Array(MAX_PULSES);
      this.pt = new Float32Array(MAX_PULSES);
      this.pt.fill(-999);
      this.pHead = 0;

      // Sovereign 3D rotational torque impulse from click/tap
      this.spinBoostY = 0;
      this.spinBoostX = 0;
      this.rotY = 0.65;
      this.rotX = 0.42;

      // Pre-allocated Voronoi anchor arrays for CyberData API (12 nodes)
      this.nSeeds = 12;
      this.sx = new Float32Array(this.nSeeds);
      this.sy = new Float32Array(this.nSeeds);
      this.sBaseX = new Float32Array(this.nSeeds);
      this.sBaseY = new Float32Array(this.nSeeds);
      this.sPh = new Float32Array(this.nSeeds);
      for (let i = 0; i < this.nSeeds; i++) {
        // Golden-ratio distributed anchors across the hero
        this.sBaseX[i] = ((i * 0.61803398875 + 0.13) % 1);
        this.sBaseY[i] = ((i + 0.5) / this.nSeeds);
        this.sPh[i] = i * 1.73 + 0.4;
      }

      // Pre-allocated 3D projection scratch buffers for Sovereign AI (max 12 verts)
      this.projX = new Float32Array(12);
      this.projY = new Float32Array(12);
      this.projZ = new Float32Array(12);

      this.loop = (now) => {
        this.raf = requestAnimationFrame(this.loop);
        const s = now * 0.001;
        const dt = this.last ? Math.min(0.1, s - this.last) : 0;
        if (this.last && dt < MIN_DT) return;
        this.last = s;
        this.t += dt;
        if (this.kind === "sovereign") {
          this.rotY += dt * (0.14 + this.spinBoostY);
          this.rotX += dt * (0.07 + this.spinBoostX);
          const decay = Math.exp(-dt * 2.1);
          this.spinBoostY *= decay;
          this.spinBoostX *= decay;
        }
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

      // Click / tap interactivity on the hero container without hijacking nav, dropdowns, or scroll button
      const host = el.closest(".svc-hero") || el;
      host.addEventListener("pointerdown", (e) => {
        if (e.button && e.button !== 0) return;
        if (e.target && e.target.closest && e.target.closest("a, button, header, nav, .nav-dd, .cookie-notice")) return;
        const rect = this.el.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;

        const idx = this.pHead;
        this.px[idx] = x;
        this.py[idx] = y;
        this.pt[idx] = this.t;
        this.pHead = (idx + 1) % MAX_PULSES;

        if (this.kind === "sovereign") {
          const dx = (x - this.cx) / Math.max(1, this.W * 0.5);
          const dy = (y - this.cy) / Math.max(1, this.H * 0.5);
          this.spinBoostY = clamp(this.spinBoostY + (dx >= 0 ? 0.55 : -0.55), -1.1, 1.1);
          this.spinBoostX = clamp(this.spinBoostX + (dy >= 0 ? -0.32 : 0.32), -0.65, 0.65);
        }
        if (!this.raf && this.vis && !document.hidden) this.sched();
      }, { passive: true });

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

      // Mobile portrait/narrow: finer glyph grid (~40-46 columns) so the geometric 0/1 art stays crisp
      if (this.W < 768) this.cell = Math.max(8, Math.min(11, Math.round(this.W / 43)));
      else this.cell = this.W < 1024 ? 17 : 16;
      this.cols = Math.ceil(this.W / this.cell);
      this.rows = Math.ceil(this.H / this.cell);
      this.ox = (this.W - this.cols * this.cell) * 0.5;
      this.oy = (this.H - this.rows * this.cell) * 0.5;

      const n = this.cols * this.rows;
      this.mask = new Float32Array(n);
      this.bufA = new Float32Array(n);
      this.bufH = new Uint8Array(n);
      this.bufB = new Uint8Array(n);

      this.cx = this.W * 0.5;
      this.cy = this.H * 0.49;
      const narrow = this.W < 768 && this.H > this.W;
      // On tall narrow screens the text block is wide but short relative to the hero, so keep the quiet
      // zone close to the text instead of dimming most of the middle of the screen.
      const clearRx = narrow ? this.W * 0.36 : Math.min(this.W * 0.34, 330);
      const clearRy = narrow ? Math.min(this.H * 0.13, 120) : Math.min(this.H * 0.23, 148);
      const edgeRx = this.W * 0.58;
      const edgeRy = this.H * 0.58;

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
          const centerQuiet = 0.20 + 0.80 * sstep(0.45, 1.38, dClear);
          const outerFade = 1.0 - 0.45 * sstep(0.80, 1.36, dEdge);
          this.mask[row * this.cols + col] = centerQuiet * outerFade;
        }
      }

      this.textGlyphs = this.W < 768;
      if (this.textGlyphs) {
        const c = this.ctx;
        c.font = '500 ' + Math.round(this.cell * 0.72) + 'px "JetBrains Mono",ui-monospace,monospace';
        c.textAlign = "center";
        c.textBaseline = "middle";
      }
      this.buildAtlas();
    }

    // Draw one 0/1 glyph. Desktop keeps the sprite atlas. On narrow screens the finer grid means ~4x
    // more glyphs per frame, and canvas fillText is ~3x cheaper per glyph than drawImage there, so
    // mobile draws the same glyphs (same font, size, colour and centring as the atlas) with fillText.
    glyph(c, hot, bit, x, y) {
      if (this.textGlyphs) {
        const col = hot ? this.hotColor : this.acc;
        if (c.fillStyle !== col) c.fillStyle = col;
        c.fillText(bit ? "1" : "0", x + this.cell * 0.5, y + this.cell * 0.52);
        return;
      }
      c.drawImage(this.atlas, (hot + bit) * this.sw, 0, this.sw, this.sh, x, y, this.cell, this.cell);
    }

    draw() {
      const c = this.ctx;
      c.clearRect(0, 0, this.W, this.H);
      if (this.kind === "api") this.drawApi(c);
      else if (this.kind === "consulting") this.drawConsulting(c);
      else this.drawSovereign(c);
      c.globalAlpha = 1;
    }

    // 1. CyberData API: Architectural Manhattan-Voronoi Crystalline Circuit Matrix (Amber)
    drawApi(c) {
      const t = this.t;
      const W = this.W, H = this.H, cell = this.cell;
      const cols = this.cols, rows = this.rows;
      const atlas = this.atlas, sw = this.sw, sh = this.sh;
      const mask = this.mask;
      const nSeeds = this.nSeeds;
      const sx = this.sx, sy = this.sy;

      // Update slowly drifting crystalline anchor nodes
      const driftX = W * 0.055;
      const driftY = H * 0.065;
      for (let i = 0; i < nSeeds; i++) {
        const ph = this.sPh[i];
        sx[i] = this.sBaseX[i] * W + Math.cos(t * 0.13 + ph) * driftX;
        sy[i] = this.sBaseY[i] * H + Math.sin(t * 0.11 + ph * 1.3) * driftY;
      }

      // Quantized orthogonal bus scan lines (slow horizontal & vertical architectural signal rails)
      const busRow1 = Math.floor(((t * 1.4) % rows));
      const busRow2 = Math.floor(((rows * 0.62 - t * 1.1) % rows + rows) % rows);
      const busCol1 = Math.floor(((t * 1.8 + cols * 0.25) % cols));
      const ridgeW = Math.max(26, Math.min(W, H) * 0.044);
      const stepD = Math.max(42, Math.min(W, H) * 0.068);

      for (let row = 0; row < rows; row++) {
        const y = this.oy + row * cell;
        const py = y + cell * 0.5;
        const onBusY = (row === busRow1 || row === busRow2) ? 0.14 : 0;

        for (let col = 0; col < cols; col++) {
          const x = this.ox + col * cell;
          const px = x + cell * 0.5;

          // Octagonal-Manhattan Voronoi (produces crisp 0°, 45°, 90° crystalline facets)
          let d1 = 1e9, d2 = 1e9, id1 = 0;
          for (let i = 0; i < nSeeds; i++) {
            const adx = Math.abs(px - sx[i]);
            const ady = Math.abs(py - sy[i]);
            const d = Math.max((adx + ady) * 0.70710678, Math.max(adx, ady));
            if (d < d1) {
              d2 = d1; d1 = d; id1 = i;
            } else if (d < d2) {
              d2 = d;
            }
          }

          const edgeGap = d2 - d1;
          const ridge = 1.0 - sstep(0, ridgeW, edgeGap);
          const facetTier = ((Math.floor(d1 / stepD) + id1) & 1) ? 0.16 : 0.07;
          const onBus = onBusY + (col === busCol1 ? 0.12 : 0);

          let intensity = facetTier + ridge * 0.74 + onBus * (0.45 + ridge * 0.55);
          let hot = edgeGap < ridgeW * 0.24 ? 2 : 0;
          let bit = ((id1 + Math.floor(d1 / stepD) + (ridge > 0.55 ? 1 : 0)) & 1);

          // Interactive click/tap Manhattan-diamond & orthogonal crosshair pulse
          let pBoost = 0;
          for (let k = 0; k < MAX_PULSES; k++) {
            const age = t - this.pt[k];
            if (age < 0 || age > PULSE_LIFE) continue;
            const adx = Math.abs(px - this.px[k]);
            const ady = Math.abs(py - this.py[k]);
            const dL1 = adx + ady;
            const radius = age * 360;
            const fade = (1.0 - age / PULSE_LIFE);
            const fade2 = fade * fade;
            // Sharp Manhattan diamond front
            const front = Math.exp(-Math.pow((dL1 - radius) / 36, 2));
            // Crisp orthogonal bus crosshair through click origin
            const axisHit = (adx < cell * 0.85 || ady < cell * 0.85) ? Math.exp(-dL1 / (radius + 60)) * 0.65 : 0;
            const hit = (front * 0.95 + axisHit) * fade2;
            if (hit > pBoost) pBoost = hit;
          }

          if (pBoost > 0.04) {
            intensity = Math.min(1.0, intensity + pBoost * 0.85);
            if (pBoost > 0.34) { hot = 2; bit ^= 1; }
          }

          // Allow interactive clicks to shine through slightly more even near center
          const m = mask[row * cols + col];
          const effMask = pBoost > 0.15 ? Math.max(m, 0.55) : m;
          const a = intensity * effMask;
          if (a < 0.035) continue;

          c.globalAlpha = hot ? Math.min(0.96, a * 1.16) : Math.min(0.9, a);
          this.glyph(c, hot, bit, x, y);
        }
      }
    }

    // 2. Security consulting: Architectural 60° Tri-Axis Isometric Lattice (Sky Blue — intact + click ripple)
    drawConsulting(c) {
      const t = this.t;
      const W = this.W, H = this.H, cell = this.cell;
      const cols = this.cols, rows = this.rows;
      const atlas = this.atlas, sw = this.sw, sh = this.sh;
      const mask = this.mask;

      const minDim = Math.min(W, H);
      const k = TAU / Math.max(66, minDim * 0.13);
      const p1 = t * 0.22;
      const p2 = -t * 0.17;
      const p3 = t * 0.14;
      const envPhase = t * 0.16;

      for (let row = 0; row < rows; row++) {
        const y = this.oy + row * cell;
        const pyAbs = y + cell * 0.5;
        const py = pyAbs - this.cy;

        for (let col = 0; col < cols; col++) {
          const x = this.ox + col * cell;
          const pxAbs = x + cell * 0.5;
          const px = pxAbs - this.cx;

          // Interactive click/tap 60° Hexagonal Facet Ripple
          let pBoost = 0;
          let phaseShift = 0;
          for (let j = 0; j < MAX_PULSES; j++) {
            const age = t - this.pt[j];
            if (age < 0 || age > PULSE_LIFE) continue;
            const dx = pxAbs - this.px[j];
            const dy = pyAbs - this.py[j];
            // Exact hexagonal distance matching the 60° tri-axis lattice
            const dHex = Math.max(
              Math.abs(dx),
              Math.abs(dx * 0.5 + dy * SQRT3_2),
              Math.abs(-dx * 0.5 + dy * SQRT3_2)
            );
            const radius = age * 310;
            const fade = 1.0 - age / PULSE_LIFE;
            const front = Math.exp(-Math.pow((dHex - radius) / 34, 2)) * fade * fade;
            if (front > pBoost) pBoost = front;
            phaseShift += front * 2.1;
          }

          const u1 = px;
          const u2 = px * 0.5 + py * SQRT3_2;
          const u3 = -px * 0.5 + py * SQRT3_2;

          const w1 = Math.cos(u1 * k + p1 + phaseShift);
          const w2 = Math.cos(u2 * k + p2 - phaseShift * 0.8);
          const w3 = Math.cos(u3 * k + p3 + phaseShift * 0.6);

          const sum = (w1 + w2 + w3) / 3;
          const ridge = Math.pow(clamp((sum + 0.46) / 1.46, 0, 1), 1.45);
          const env = 0.66 + 0.34 * Math.cos((px * 0.42 + py * 0.28) * (k * 0.26) - envPhase);

          let intensity = 0.07 + ridge * env * 0.90 + pBoost * 0.82;
          let hot = (sum > 0.64 && env > 0.55) || pBoost > 0.32 ? 2 : 0;
          let bit = ((Math.floor(u2 * k * 0.32) + Math.floor(u3 * k * 0.32) + (w1 > 0 ? 1 : 0)) & 1);
          if (pBoost > 0.36) bit ^= 1;

          const m = mask[row * cols + col];
          const effMask = pBoost > 0.15 ? Math.max(m, 0.58) : m;
          const a = Math.min(0.95, intensity * effMask);
          if (a < 0.035) continue;

          c.globalAlpha = hot ? Math.min(0.96, a * 1.15) : a;
          this.glyph(c, hot, bit, x, y);
        }
      }
    }

    // Helper: project & rasterize one 3D polyhedron onto the 0/1 cell buffers
    rasterPoly(geom, radius, ry, rx, rz, weight, bitSalt) {
      const cosY = Math.cos(ry), sinY = Math.sin(ry);
      const cosX = Math.cos(rx), sinX = Math.sin(rx);
      const cosZ = Math.cos(rz), sinZ = Math.sin(rz);
      const verts = geom.verts, edges = geom.edges;
      const pX = this.projX, pY = this.projY, pZ = this.projZ;
      const fov = 3.1;

      for (let i = 0; i < verts.length; i++) {
        const vx = verts[i][0], vy = verts[i][1], vz = verts[i][2];
        // Rotate Y
        const x1 = vx * cosY + vz * sinY;
        const z1 = -vx * sinY + vz * cosY;
        // Rotate X
        const y2 = vy * cosX - z1 * sinX;
        const z2 = vy * sinX + z1 * cosX;
        // Rotate Z
        const x3 = x1 * cosZ - y2 * sinZ;
        const y3 = x1 * sinZ + y2 * cosZ;

        const persp = fov / (fov - z2);
        pX[i] = this.cx + x3 * radius * persp;
        pY[i] = this.cy + y3 * radius * persp;
        pZ[i] = z2; // -1 (back) .. +1 (front)
      }

      const cols = this.cols, rows = this.rows, cell = this.cell;
      const ox = this.ox, oy = this.oy;
      const bufA = this.bufA, bufH = this.bufH, bufB = this.bufB;

      for (let e = 0; e < edges.length; e++) {
        const a = edges[e][0], b = edges[e][1];
        const x0 = pX[a], y0 = pY[a], z0 = pZ[a];
        const x1 = pX[b], y1 = pY[b], z1 = pZ[b];
        const dist = Math.hypot(x1 - x0, y1 - y0);
        const steps = Math.max(2, Math.ceil(dist / (cell * 0.55)));

        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const px = x0 + (x1 - x0) * u;
          const py = y0 + (y1 - y0) * u;
          const pz = z0 + (z1 - z0) * u;
          const col = Math.floor((px - ox) / cell);
          const row = Math.floor((py - oy) / cell);
          if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

          // Depth shading: front edges crisp & luminous, back edges softly recessed
          const depth = clamp((pz + 1.05) * 0.5, 0.18, 1.0);
          const val = weight * (0.28 + 0.72 * depth * depth);
          const idx = row * cols + col;
          if (val > bufA[idx]) {
            bufA[idx] = val;
            if (pz > 0.30 && weight > 0.7) bufH[idx] = 2;
            bufB[idx] = (e + s + bitSalt) & 1;
          }

          // Soft 1-cell architectural halo around front edges for sculptural richness
          if (pz > 0.15) {
            const halo = val * 0.42;
            if (col + 1 < cols && halo > bufA[idx + 1]) bufA[idx + 1] = halo;
            if (col - 1 >= 0 && halo > bufA[idx - 1]) bufA[idx - 1] = halo;
            if (row + 1 < rows && halo > bufA[idx + cols]) bufA[idx + cols] = halo;
            if (row - 1 >= 0 && halo > bufA[idx - cols]) bufA[idx - cols] = halo;
          }
        }
      }

      // Luminous vertex nodes
      for (let i = 0; i < verts.length; i++) {
        const col = Math.floor((pX[i] - ox) / cell);
        const row = Math.floor((pY[i] - oy) / cell);
        if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
        const idx = row * cols + col;
        const depth = clamp((pZ[i] + 1.0) * 0.5, 0.25, 1.0);
        const vVal = Math.min(1.0, weight * (0.55 + 0.55 * depth));
        if (vVal > bufA[idx]) bufA[idx] = vVal;
        if (pZ[i] > 0.05) bufH[idx] = 2;
        bufB[idx] = (i + bitSalt) & 1;
      }
    }

    // 3. Sovereign AI: Sculptural 3D-Projected Nested Crystalline Polyhedra (Orchid)
    drawSovereign(c) {
      const t = this.t;
      const W = this.W, H = this.H, cell = this.cell;
      const cols = this.cols, rows = this.rows;
      const atlas = this.atlas, sw = this.sw, sh = this.sh;
      const mask = this.mask;
      const bufA = this.bufA, bufH = this.bufH, bufB = this.bufB;

      // Quiet architectural coordinate field base
      const n = cols * rows;
      for (let row = 0; row < rows; row++) {
        const rowBase = row * cols;
        const rMod = (row % 6 === 0);
        for (let col = 0; col < cols; col++) {
          const idx = rowBase + col;
          const onGrid = rMod || (col % 8 === 0);
          bufA[idx] = onGrid ? 0.11 : 0.045;
          bufH[idx] = 0;
          bufB[idx] = ((row + col) & 1);
        }
      }

      // Project three nested 3D polyhedra onto the 0/1 buffer
      const baseR = Math.min(W * 0.40, H * 0.45);
      const ry = this.rotY;
      const rx = this.rotX;
      this.rasterPoly(ICO, baseR, ry, rx, t * 0.05, 0.96, 1);
      this.rasterPoly(CUBE, baseR * 0.66, -ry * 0.78 + 0.6, rx * 0.9 + 0.4, -t * 0.06, 0.74, 0);
      this.rasterPoly(OCT, baseR * 0.40, ry * 1.35 + 1.1, -rx * 0.7, t * 0.09, 0.66, 1);

      // Render buffer + interactive octagonal crystalline refraction pulses
      for (let row = 0; row < rows; row++) {
        const y = this.oy + row * cell;
        const py = y + cell * 0.5;
        const rowBase = row * cols;

        for (let col = 0; col < cols; col++) {
          const x = this.ox + col * cell;
          const px = x + cell * 0.5;
          const idx = rowBase + col;

          let intensity = bufA[idx];
          let hot = bufH[idx];
          let bit = bufB[idx];

          let pBoost = 0;
          for (let k = 0; k < MAX_PULSES; k++) {
            const age = t - this.pt[k];
            if (age < 0 || age > PULSE_LIFE) continue;
            const adx = Math.abs(px - this.px[k]);
            const ady = Math.abs(py - this.py[k]);
            // Crisp octagonal crystalline refraction wave
            const dOct = Math.max((adx + ady) * 0.70710678, Math.max(adx, ady));
            const radius = age * 330;
            const fade = 1.0 - age / PULSE_LIFE;
            const front = Math.exp(-Math.pow((dOct - radius) / 32, 2)) * fade * fade;
            if (front > pBoost) pBoost = front;
          }

          if (pBoost > 0.04) {
            intensity = Math.min(1.0, intensity + pBoost * 0.88);
            if (pBoost > 0.30) { hot = 2; bit ^= 1; }
          }

          const m = mask[idx];
          const effMask = pBoost > 0.15 ? Math.max(m, 0.58) : m;
          const a = intensity * effMask;
          if (a < 0.035) continue;

          c.globalAlpha = hot ? Math.min(0.96, a * 1.15) : Math.min(0.9, a);
          this.glyph(c, hot, bit, x, y);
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
