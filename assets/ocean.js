/* Cobalu — digital ocean hero.
   A perspective sea of 0/1 glyphs. Motion is procedural and physical:
   three directional Gerstner wave trains whose speeds follow the deep-water
   dispersion relation (w = sqrt(g k)), shoaling as they reach a rocky shore,
   breaking into foam and running up between seeded halftone boulders.
   Canvas 2D, no dependencies.
   - devicePixelRatio capped at 2
   - time-based (delta-time) animation; pauses when hidden or off screen
   - fewer glyphs on small screens
   - prefers-reduced-motion: one static frame */
(function () {
  "use strict";
  var canvas = document.getElementById("ocean");
  if (!canvas) return;
  var hero = canvas.closest(".ocean-hero") || canvas.parentNode;
  var ctx = null;
  try { ctx = canvas.getContext && canvas.getContext("2d", { alpha: false }); } catch (e) { ctx = null; }
  if (!ctx) { hero.classList.add("no-canvas"); return; }
  hero.classList.add("has-canvas");

  var reduceMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var PI = Math.PI, TAU = PI * 2;

  // ---------- palette ----------
  var SKY_TOP = [186, 199, 222], SKY_HZN = [238, 241, 247];
  var SEA_HZN = [226, 232, 242], SEA_NEAR = [164, 180, 210];
  var SAND_A = [232, 229, 222], SAND_B = [214, 212, 206];
  var INK_LO = [72, 92, 142], INK_MID = [26, 42, 100], INK_HI = [12, 26, 74];
  var ROCK_BASE = "rgb(186,193,210)", ROCK_BASE_WET = "rgb(118,128,154)";
  var ROCK_LIT = [150, 160, 186], ROCK_DARK = [10, 18, 52], ROCK_WET_LIT = [70, 82, 116], ROCK_WET_DARK = [4, 9, 32];
  var COBALT = "#2148ff", COBALT_SOFT = "#6f8bff";

  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c, a) { return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + (a == null ? 1 : a) + ")"; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  // ---------- deterministic noise ----------
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash2(i, j) { var h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y) { return 0.5 * vnoise(x, y) + 0.25 * vnoise(x * 2.03 + 5.1, y * 2.03) + 0.125 * vnoise(x * 4.01, y * 4.01 + 9.7) + 0.0625 * vnoise(x * 8.1 + 3.3, y * 8.1); }

  // ---------- glyph atlas ----------
  var LEVELS = 12, CELL = 40;
  var atlas = document.createElement("canvas");
  var KIND_FOAM = LEVELS, KIND_CUR = LEVELS + 1, KIND_GLOW = LEVELS + 2, KIND_WATER = LEVELS + 3, ROWS_ATLAS = LEVELS + 4;
  var glyphFont = '"Pixelify Sans", "IBM Plex Mono", ui-monospace, monospace';
  function buildAtlas() {
    atlas.width = CELL * 2; atlas.height = CELL * ROWS_ATLAS;
    var a = atlas.getContext("2d");
    a.clearRect(0, 0, atlas.width, atlas.height);
    a.textAlign = "center"; a.textBaseline = "middle";
    a.font = "700 " + (CELL * 0.66) + "px " + glyphFont;
    for (var row = 0; row < ROWS_ATLAS; row++) {
      for (var g = 0; g < 2; g++) {
        a.save();
        if (row < LEVELS) {
          var t = row / (LEVELS - 1);
          a.fillStyle = rgb(t < 0.6 ? mix(INK_LO, INK_MID, t / 0.6) : mix(INK_MID, INK_HI, (t - 0.6) / 0.4));
        } else if (row === KIND_FOAM) { a.fillStyle = "#ffffff"; a.shadowColor = "rgba(255,255,255,.9)"; a.shadowBlur = CELL * 0.08; }
        else if (row === KIND_CUR) { a.shadowColor = COBALT; a.shadowBlur = CELL * 0.18; a.fillStyle = COBALT; }
        else if (row === KIND_GLOW) { a.shadowColor = COBALT_SOFT; a.shadowBlur = CELL * 0.35; a.fillStyle = "#e9eeff"; }
        else { a.fillStyle = "rgb(236,242,255)"; }
        a.fillText(g ? "1" : "0", g * CELL + CELL / 2, row * CELL + CELL / 2 + CELL * 0.03);
        a.restore();
      }
    }
  }
  buildAtlas();
  if (document.fonts && document.fonts.load) {
    document.fonts.load("700 24px 'Pixelify Sans'").then(function () { buildAtlas(); if (!running) render(); }).catch(function () {});
  }

  // ---------- scene state ----------
  var W = 0, H = 0, dpr = 1, horizon = 0, focal = 0, C = 0, R = 0, colSp = 0, small = false;
  var L = 4, zNear = 4, zFar = 72, camH = 1.6, dxBase = 0.1;
  var rowZ, rowRocks, bg = document.createElement("canvas");
  var waves = [], T1 = 8, rocks = [];
  var mx = 0, my = 0, tmx = 0, tmy = 0;
  var simT = 3.0, lastMs = 0, running = false, raf = 0, visible = true, onscreen = true;

  // Shoreline (world): where mean sea level meets the beach.
  function shoreZ(x) { return L * (1.42 + 0.09 * Math.sin(x / L * 0.9 + 0.4) + 0.045 * x / L + 0.03 * Math.sin(x / L * 3.1 + 2.0)); }

  // Wave trains. Wavelengths are set relative to the scene; one shared,
  // scaled gravity keeps every train on the deep-water dispersion relation.
  function setupWaves() {
    var lam1 = 1.9 * L;
    T1 = 8.0;                                    // a crest reaches the shore every ~8 s
    var k1 = TAU / lam1, w1 = TAU / T1;
    var g = w1 * w1 / k1;                        // calm, scaled gravity
    var defs = [
      { lam: lam1,        amp: 0.040, ang: 0.00, ph: 0.0 },
      { lam: lam1 * 0.62, amp: 0.016, ang: 0.14, ph: 1.9 },
      { lam: lam1 * 0.36, amp: 0.006, ang: -0.22, ph: 4.1 }
    ];
    waves = defs.map(function (d) {
      var k = TAU / d.lam, A = d.amp * L;
      return { k: k, w: Math.sqrt(g * k), A: A, dx: Math.sin(d.ang), dz: -Math.cos(d.ang), ph: d.ph, Q: 0.35 / (k * A * defs.length) };
    });
  }

  // Sea surface at (x, z, t). Writes results into S to avoid allocations.
  var S = { y: 0, ox: 0, oz: 0, th: 0, hn: 0.5, dz: 0 };
  var SHOAL_A = 0.75, SHOAL_L = 0.5;
  function sea(x, z, t) {
    var zs = shoreZ(x), d = z - zs;
    var e = Math.exp(-Math.max(d, 0) / (SHOAL_L * L));
    var sz = z - SHOAL_A * SHOAL_L * L * e;            // integrated local wavenumber: crests bunch up near shore
    var grow = 1 + 0.45 * e;                           // Green's law: height grows a little as depth falls
    var y = 0, ox = 0, oz = 0, th0 = 0, ampSum = 0;
    for (var i = 0; i < waves.length; i++) {
      var w = waves[i];
      var th = w.k * (w.dx * x + w.dz * sz) - w.w * t + w.ph;
      var s = Math.sin(th), c = Math.cos(th);
      y += w.A * s; ox += w.Q * w.A * w.dx * c; oz += w.Q * w.A * w.dz * c; ampSum += w.A;
      if (i === 0) th0 = th;
    }
    S.y = y * grow; S.ox = ox; S.oz = oz; S.th = th0; S.dz = d;
    S.hn = clamp((y / ampSum + 1) / 2, 0, 1);
  }

  // Swash: run-up on the beach, driven by the primary train arriving at the shore.
  // p = 0 when a crest reaches the shoreline; quick run-up, slow drain.
  var RISE = 0.28;
  function swashPhase(x, t) {
    var w = waves[0], zs = shoreZ(x);
    var th = w.k * (w.dx * x + w.dz * (zs - SHOAL_A * SHOAL_L * L)) - w.w * t + w.ph;
    var p = ((PI / 2 - th) / TAU) % 1; if (p < 0) p += 1;
    return p;
  }
  function runup(p) { return p < RISE ? Math.sin(PI / 2 * p / RISE) : 0.5 + 0.5 * Math.cos(PI * (p - RISE) / (1 - RISE)); }
  var RUN = 0.42;                                       // max run-up distance up the beach, in L
  // How wet a patch of sand is: 1 while covered, then dries over a few seconds.
  function sandWet(c, p) {
    if (c >= 1) return 0;
    if (c <= 0) return 1;
    var pr = RISE * Math.asin(c) * 2 / PI;
    var pu = RISE + (1 - RISE) * Math.acos(2 * c - 1) / PI;
    if (p >= pr && p <= pu) return 1;
    var since = (p > pu ? p - pu : p + 1 - pu) * T1;
    return Math.exp(-since / 2.6) * 0.85;
  }

  // ---------- rocks (seeded, fixed layout) ----------
  function buildRocks() {
    rocks = [];
    var rng = mulberry32(20261128);
    var scale = clamp((W / focal) / 1.6, 0.42, 1);
    var N = small ? 9 : 17, tries = 0;
    while (rocks.length < N && tries++ < 600) {
      var i = rocks.length;
      var side = rng() < 0.66 ? 1 : -1;               // more boulders on the headland side
      var band = rng();
      // most rocks sit in the swash and surf zone; a few stand further out as stacks
      var zc0 = L * 1.42 * (band < 0.7 ? 0.86 + 0.24 * rng() : 1.12 + 0.4 * rng());
      var half = (W / focal) * zc0 / 2;
      var xc = side * (0.15 + 0.92 * Math.pow(rng(), 0.8)) * half;
      var zc = shoreZ(xc) * (zc0 / (1.42 * L));
      var r = L * scale * (i < 4 ? 0.15 + 0.08 * rng() : 0.035 + 0.09 * Math.pow(rng(), 1.6));
      var ok = true;
      for (var j = 0; j < rocks.length; j++) {
        var o = rocks[j], dd = Math.hypot((o.x - xc) / 1.0, (o.z - zc) / 1.6);
        if (dd < (o.r + r) * 0.9) { ok = false; break; }
      }
      if (!ok) continue;
      var zs = shoreZ(xc), inSea = zc > zs;
      // tall enough that a passing crest wets but never swallows the rock
      var h = Math.max(r * (rng() < 0.3 ? 1.0 + 0.5 * rng() : 0.45 + 0.45 * rng()), (inSea ? 0.15 : 0.09) * L * scale);
      var rock = {
        x: xc, z: zc, r: r, rx: r * (0.95 + 0.5 * rng()), rz: r * (0.8 + 0.4 * rng()), h: h,
        yb: inSea ? -h * (0.04 + 0.16 * rng()) : -h * (0.08 + 0.15 * rng()),
        seed: rng() * 100, inSea: inSea, wetTop: -1e3, ring: []
      };
      for (var a = 0; a < 22; a++) rock.ring.push({ a: (a / 22) * TAU + rng() * 0.2, k: 1.05 + rng() * 0.35, b: rng() < 0.5 ? 1 : 0 });
      rocks.push(rock);
    }
    rocks.sort(function (a, b) { return b.z - a.z; });
    rocks.forEach(prepRock);
    // which rocks overlap each glyph row (to keep water glyphs out of rock bodies)
    rowRocks = [];
    for (var rr = 0; rr < R; rr++) {
      var list = [];
      for (var k = 0; k < rocks.length; k++) if (Math.abs(rowZ[rr] - rocks[k].z) < rocks[k].rz * 0.9) list.push(rocks[k]);
      rowRocks.push(list);
    }
  }

  // Precompute a rock's halftone dots in screen space (relative to its base centre).
  var LX = 0.52, LY = -0.62, LZ = 0.58;               // light: upper right, a little toward the viewer
  function prepRock(rk) {
    var sc = focal / rk.z;
    var Rx = rk.rx * sc, Ry = rk.h * sc;
    var sp = small ? 3.6 : 3.4;
    var NB = 72, m = new Float32Array(NB);
    for (var b = 0; b < NB; b++) {
      var ang = b / NB * TAU, ca = Math.cos(ang), sa = Math.sin(ang);
      var big = fbm(ca * 1.3 + rk.seed, sa * 1.3 + rk.seed);
      var chip = Math.abs(fbm(ca * 4.5 + rk.seed * 2, sa * 4.5) - 0.5) * 2;      // ridged: sharp notches
      m[b] = 0.72 + 0.42 * big - 0.12 * chip;
    }
    // facet the outline: hold radius in short runs so edges read as broken planes
    for (var fb = 0; fb < NB; fb += 3) { var mv = (m[fb] + m[(fb + 1) % NB] + m[(fb + 2) % NB]) / 3; m[fb] = m[(fb + 1) % NB] = m[(fb + 2) % NB] = mv; }
    // flatten the bottom a little so rocks sit in the sand/water
    function mAt(ex, ey) { var ang = Math.atan2(ey, ex); if (ang < 0) ang += TAU; var f = ang / TAU * NB, i0 = Math.floor(f) % NB, i1 = (i0 + 1) % NB, u = f - Math.floor(f); return m[i0] + (m[i1] - m[i0]) * u; }
    var dots = [], outline = [];
    for (var o = 0; o <= NB; o++) {
      var an = o / NB * TAU, ex0 = Math.cos(an), ey0 = Math.sin(an), mm = m[o % NB];
      if (ey0 > 0.45) ey0 = 0.45;                        // cut below: hidden by sand or water anyway
      outline.push(ex0 * mm * Rx, ey0 * mm * Ry);
    }
    var gx0 = Math.floor(-Rx * 1.2 / sp), gx1 = Math.ceil(Rx * 1.2 / sp);
    var gy0 = Math.floor(-Ry * 1.2 / sp), gy1 = Math.ceil(Ry * 0.5 / sp);
    for (var gy = gy0; gy <= gy1; gy++) {
      for (var gx = gx0; gx <= gx1; gx++) {
        var px = gx * sp + ((gy & 1) ? sp * 0.5 : 0), py = gy * sp;
        var ex = px / Rx, ey = py / Ry;
        var mm2 = mAt(ex, ey), rn = Math.hypot(ex, ey) / mm2;
        if (rn >= 1 || ey > 0.45) continue;
        var nz = Math.sqrt(Math.max(0, 1 - rn * rn));
        // bump the normal with noise so faces read as broken stone
        var fx = px / (Rx * 0.35) + rk.seed, fy = py / (Ry * 0.35);
        var bx = (fbm(fx + 0.15, fy) - fbm(fx - 0.15, fy)) * 3.4;
        var by = (fbm(fx, fy + 0.15) - fbm(fx, fy - 0.15)) * 3.4;
        var nx = ex / mm2 + bx, ny = ey / mm2 + by, nzz = nz + 0.15;
        var nl = Math.hypot(nx, ny, nzz);
        var lit = clamp((nx * LX + ny * LY + nzz * LZ) / nl, 0, 1);
        lit = Math.round(lit * 5) / 5 * 0.7 + lit * 0.3;            // faceted planes
        var crev = 0.62 + 0.38 * fbm(px / 7 + rk.seed * 3, py / 7);
        var ao = 1 - 0.45 * smooth(-0.1, 0.45, ey);
        var shade = clamp(lit * crev * ao, 0, 1);
        dots.push(px, py, shade, ey);
      }
    }
    rk.Rx = Rx; rk.Ry = Ry; rk.sc = sc;
    rk.dots = new Float32Array(dots); rk.outline = new Float32Array(outline);
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width)); H = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    small = W < 700;
    horizon = H * (small ? 0.71 : 0.64);
    focal = H * 0.95;
    zNear = camH * focal / (H - horizon) * 0.98;
    L = zNear; zFar = zNear * 18;
    C = small ? 64 : Math.round(clamp(W / 10, 90, 150));
    R = small ? 46 : 70;
    colSp = W / (C - 1);
    dxBase = (W / focal) * zNear / (small ? 24 : 44);
    rowZ = new Float32Array(R);
    for (var r = 0; r < R; r++) rowZ[r] = zNear * Math.pow(zFar / zNear, r / (R - 1));
    setupWaves();
    buildRocks();
    paintBackground();
    render();
  }

  // Sky, haze and the distant rocky headland: static, painted once per resize.
  function paintBackground() {
    bg.width = canvas.width; bg.height = canvas.height;
    var b = bg.getContext("2d");
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    var g = b.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, rgb(SKY_TOP)); g.addColorStop(1, rgb(SKY_HZN));
    b.fillStyle = g; b.fillRect(0, 0, W, horizon + 1);
    var s = b.createLinearGradient(0, horizon, 0, H);
    s.addColorStop(0, rgb(SEA_HZN)); s.addColorStop(1, rgb(SEA_NEAR));
    b.fillStyle = s; b.fillRect(0, horizon, W, H - horizon);

    // pale dithered sun
    var sunX = W * 0.6, sunY = horizon - H * 0.13, sunR = Math.min(W, H) * 0.07;
    for (var y = sunY - sunR; y < sunY + sunR; y += 4) for (var x = sunX - sunR; x < sunX + sunR; x += 4) {
      var d = Math.hypot(x - sunX, y - sunY) / sunR;
      if (d < 1) { b.fillStyle = "rgba(255,255,255," + (0.55 * (1 - d * d)).toFixed(3) + ")"; b.fillRect(x, y, 2, 2); }
    }

    // headland: ridge profile, then shaded halftone stone using the same light as the boulders
    var x0 = W * (small ? 0.55 : 0.64), sp = small ? 3 : 2.6, RH = Math.min(H, W * 0.62);
    function ridgeAt(px) {
      var u = clamp((px - x0) / (W - x0), 0, 1);
      return RH * (0.015 + 0.14 * Math.pow(u, 0.75)) * (0.86 + 0.14 * Math.sin(u * 11.0)) + RH * 0.018 * (fbm(px / 28, 3.1) - 0.5);
    }
    b.beginPath(); b.moveTo(x0, horizon);
    for (var px = x0; px <= W + 2; px += 2) b.lineTo(px, horizon - ridgeAt(px));
    b.lineTo(W + 2, horizon); b.closePath();
    b.fillStyle = "rgb(205,212,226)"; b.fill();
    for (var px2 = x0; px2 < W + sp; px2 += sp) {
      var top = horizon - ridgeAt(px2);
      for (var py = top; py < horizon; py += sp) {
        var hx = px2 / 26, hy = py / 14;                   // stretched noise = rough strata
        var gxv = fbm(hx + 0.1, hy) - fbm(hx - 0.1, hy), gyv = fbm(hx, hy + 0.1) - fbm(hx, hy - 0.1);
        var slope = (ridgeAt(px2 + 3) - ridgeAt(px2 - 3)) / 6;          // face orientation from the profile
        var nx = -slope * 0.8 + gxv * 3.2, ny = gyv * 3.2 + 0.25, nz = 1;
        var nl = Math.hypot(nx, ny, nz);
        var lit = clamp((nx * LX + ny * LY + nz * LZ) / nl, 0, 1);
        var depth = (py - top) / Math.max(1, horizon - top);
        var dark = clamp(1 - lit * (1.05 - 0.35 * depth), 0, 1) * (0.7 + 0.3 * fbm(px2 / 6, py / 6));
        var sz = 0.5 + 1.7 * dark;
        b.fillStyle = "rgba(16,28,72," + (0.25 + 0.5 * dark).toFixed(3) + ")";
        b.fillRect(px2 - sz / 2, py - sz / 2, sz, sz);
      }
    }
    // static surf line at the foot of the headland
    for (var fx = x0; fx < W; fx += 3) { if (hash2(fx | 0, 7) < 0.6) { b.fillStyle = "rgba(255,255,255,.85)"; b.fillRect(fx, horizon - 1.5 - hash2(fx | 0, 9) * 2, 1.6, 1.6); } }
    b.fillStyle = "rgba(20,34,84,0.16)"; b.fillRect(0, horizon, W, 1);
  }

  // ---------- render ----------
  function project(x, y, z) { return { x: W / 2 + x * focal / z, y: horizon + (camH - y) * focal / z }; }

  function drawRockRing(rk, wl, energy, front, t) {
    if (energy <= 0.02) return;
    for (var i = 0; i < rk.ring.length; i++) {
      var q = rk.ring[i], sa = Math.sin(q.a);
      if ((sa < 0) !== front) continue;
      var spread = q.k + 0.25 * energy;
      var wx = rk.x + Math.cos(q.a) * rk.rx * spread, wz = rk.z + sa * rk.rz * spread;
      var sc = focal / wz;
      var sx = W / 2 + wx * sc + mx * 18 * (zNear / wz), sy = horizon + my * 6 + (camH - wl) * sc;
      var flick = 0.55 + 0.45 * Math.sin(q.a * 5 + t * 1.3);
      var gs = Math.max(4, dxBase * sc * 0.8);
      ctx.globalAlpha = clamp(energy * flick, 0, 1);
      ctx.drawImage(atlas, q.b * CELL, KIND_FOAM * CELL, CELL, CELL, sx - gs / 2, sy - gs / 2, gs, gs);
    }
  }

  var buckets = []; for (var bi = 0; bi < 18; bi++) buckets.push([]);
  var bucketStyle = [];
  (function () {
    for (var i = 0; i < 8; i++) bucketStyle.push(rgb(mix(ROCK_LIT, ROCK_DARK, i / 7)));
    for (var j = 0; j < 8; j++) bucketStyle.push(rgb(mix(ROCK_WET_LIT, ROCK_WET_DARK, j / 7)));
    bucketStyle.push("rgba(255,255,255,0.95)");      // 16: foam
    bucketStyle.push("rgba(236,242,255,0.75)");      // 17: wash film
  })();

  function drawRock(rk, t, dt) {
    var sc = rk.sc, hz = horizon + my * 6;
    var cx = W / 2 + rk.x * sc + mx * 18 * (zNear / rk.z);
    var by = hz + (camH - rk.yb) * sc;               // screen y of the rock's base plane
    // water level against this rock, and how lively the water is there
    var wl, energy;
    if (rk.inSea) {
      sea(rk.x, rk.z, t);
      wl = S.y;
      var near = Math.exp(-Math.max(S.dz, 0) / (0.45 * L));
      energy = smooth(0.1, 0.95, Math.sin(S.th)) * (0.35 + 0.65 * near) + 0.08;
    } else {
      var zs = shoreZ(rk.x), p = swashPhase(rk.x, t), ru = runup(p) * RUN * L;
      var cover = clamp((ru - (zs - (rk.z - rk.rz * 0.5))) / (0.18 * L), 0, 1);
      wl = cover > 0 ? -0.01 * L + 0.05 * L * cover : -1e3;
      energy = cover > 0 ? (p < RISE ? 0.95 : 0.55 * cover) : 0;
    }
    // wet line: follows the water up instantly, dries back down slowly
    if (rk.wetTop < -100 || dt === 0) rk.wetTop = Math.max(rk.wetTop, wl);
    rk.wetTop = Math.max(wl, rk.wetTop - dt * 0.02 * L);
    var syWL = wl < -100 ? 1e6 : by + (rk.yb - wl) * sc;      // screen y of waterline
    var syWet = by + (rk.yb - rk.wetTop) * sc;
    if (!rk.inSea) syWL = Math.min(syWL, by + rk.yb * sc);        // the buried part stays under the sand

    drawRockRing(rk, wl, energy, false, t);

    // stone body, dry above the wet line, darker between wet line and water
    var o = rk.outline;
    function outlinePath() { ctx.beginPath(); ctx.moveTo(cx + o[0], by + o[1]); for (var i = 2; i < o.length; i += 2) ctx.lineTo(cx + o[i], by + o[i + 1]); ctx.closePath(); }
    ctx.globalAlpha = 1;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, Math.min(syWet, syWL)); ctx.clip(); outlinePath(); ctx.fillStyle = ROCK_BASE; ctx.fill(); ctx.restore();
    if (syWL > syWet) { ctx.save(); ctx.beginPath(); ctx.rect(0, syWet, W, syWL - syWet); ctx.clip(); outlinePath(); ctx.fillStyle = ROCK_BASE_WET; ctx.fill(); ctx.restore(); }

    // halftone dots, bucketed by tone so each tone is one fill call
    for (var b = 0; b < buckets.length; b++) buckets[b].length = 0;
    var d = rk.dots, sp = small ? 3.6 : 3.4, foamBand = (0.006 * L + 0.022 * L * energy) * sc;
    for (var k = 0; k < d.length; k += 4) {
      var sy = by + d[k + 1];
      if (sy > syWL) continue;                                   // under water
      var sx = cx + d[k], dark = 1 - d[k + 2];
      if (sy > syWL - foamBand && energy > 0.05) {
        var fh = hash2((d[k] / sp) | 0, ((t * 2.2) | 0) + k);
        if (fh < 0.35 + 0.5 * energy) { buckets[16].push(sx, sy - fh * 2, sp * (0.55 + 0.5 * energy)); continue; }
      }
      var wet = sy > syWet;
      var lvl = clamp(Math.round(dark * 7), 0, 7) + (wet ? 8 : 0);
      buckets[lvl].push(sx, sy, sp * (0.28 + 0.78 * dark) * (wet ? 1.08 : 1));
    }
    for (var bb = 0; bb < buckets.length; bb++) {
      var arr = buckets[bb]; if (!arr.length) continue;
      ctx.fillStyle = bucketStyle[bb];
      ctx.beginPath();
      for (var n = 0; n < arr.length; n += 3) { var s2 = arr[n + 2]; ctx.rect(arr[n] - s2 / 2, arr[n + 1] - s2 / 2, s2, s2); }
      ctx.fill();
    }
    drawRockRing(rk, wl, energy, true, t);
  }

  function insideRock(list, x, z, y) {
    for (var i = 0; i < list.length; i++) {
      var rk = list[i], ex = (x - rk.x) / (rk.rx * 0.85), ez = (z - rk.z) / (rk.rz * 0.85);
      if (ex * ex + ez * ez < 1 && rk.yb + rk.h * 0.3 > y) return true;
    }
    return false;
  }

  function render(dt) {
    dt = dt || 0;
    var t = simT;
    mx += (tmx - mx) * Math.min(1, dt * 3.5); my += (tmy - my) * Math.min(1, dt * 3.5);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(bg, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var hz = horizon + my * 6;

    // beach: solve where each screen column meets the shoreline
    ctx.beginPath(); ctx.moveTo(0, H);
    for (var sxp = 0; sxp <= W + 8; sxp += 8) {
      var z = 1.42 * L;
      for (var it = 0; it < 4; it++) z = shoreZ((sxp - W / 2 - mx * 18 * (zNear / z)) * z / focal);
      ctx.lineTo(sxp, hz + camH * focal / z);
    }
    ctx.lineTo(W + 8, H); ctx.closePath();
    var sg = ctx.createLinearGradient(0, hz + camH * focal / (1.5 * L), 0, H);
    sg.addColorStop(0, rgb(SAND_B)); sg.addColorStop(1, rgb(SAND_A));
    ctx.fillStyle = sg; ctx.fill();

    // cobalt current: a fixed meander from the shallows to the horizon, with three
    // evenly spaced pulses drifting seaward at a constant speed (they fade in and
    // out at the ends, so nothing pops when one wraps around).
    var curStart = 1.9 * L, curEnd = zFar * 0.8, curSpeed = 0.75 * L;   // world units per second
    var curLen = curEnd - curStart, pulses = [0, 0, 0], pEnv = [0, 0, 0];
    for (var pi = 0; pi < 3; pi++) {
      var f = ((t * curSpeed / curLen) + pi / 3) % 1;
      pulses[pi] = curStart + f * curLen; pEnv[pi] = Math.pow(Math.sin(PI * f), 1.4);
    }

    var rockIdx = 0;
    for (var r = R - 1; r >= 0; r--) {
      var zr = rowZ[r], invz = 1 / zr;
      while (rockIdx < rocks.length && rocks[rockIdx].z > zr) { drawRock(rocks[rockIdx], t, dt); rockIdx++; }
      var near = Math.pow(zNear * invz, 0.55);
      var fade = clamp(1.05 - Math.pow((zr - zNear) / (zFar - zNear), 0.7), 0.08, 1);
      var span = (W / focal) * zr * 1.08;
      var dx = Math.max(dxBase, span / C);
      var n = Math.min(C, Math.ceil(span / dx) + 1);
      var x0w = -span / 2 + ((r & 1) ? dx * 0.5 : 0);
      var par = mx * 18 * (zNear * invz);
      var sc = focal * invz;
      var size = Math.min(dx * sc * 0.95, colSp * 2.2) * (0.75 + 0.35 * near);
      var rl = rowRocks[r];
      for (var c = 0; c < n; c++) {
        var x = x0w + c * dx;
        var zs = shoreZ(x);
        var base = hash2(c, r) < 0.5 ? 0 : 1;
        if (zr < zs) {
          // beach and swash
          var p = swashPhase(x, t), cdist = (zs - zr) / (RUN * L);
          var ru = runup(p);
          var syb = hz + camH * sc;
          var sxb = W / 2 + x * sc + par;
          if (rl.length && insideRock(rl, x, zr, 0)) continue;
          if (cdist < ru) {
            // covered by swash: foam at the leading edge, a thin bright film behind it
            var edgeDist = (ru - cdist) * RUN;                     // in L
            var rising = p < RISE;
            var gsw = size * 0.9;
            if (edgeDist < 0.035 || (rising && edgeDist < 0.08)) {
              ctx.globalAlpha = rising ? 0.95 : 0.7;
              ctx.drawImage(atlas, base * CELL, KIND_FOAM * CELL, CELL, CELL, sxb - gsw / 2, syb - gsw / 2, gsw, gsw);
            } else {
              ctx.globalAlpha = rising ? 0.6 : 0.38;
              ctx.drawImage(atlas, base * CELL, KIND_WATER * CELL, CELL, CELL, sxb - gsw / 2, syb - gsw / 2, gsw, gsw);
            }
          } else {
            var wet = sandWet(cdist, p);
            var dsz = Math.max(1, size * (0.15 + 0.08 * wet));
            ctx.globalAlpha = (0.42 + 0.45 * wet) * fade;
            ctx.fillStyle = wet > 0.05 ? "rgb(70,78,102)" : "rgb(120,128,148)";
            ctx.fillRect(sxb - dsz / 2, syb - dsz / 2, dsz, dsz);
          }
          continue;
        }
        sea(x, zr, t);
        var zz = zr + S.oz, xx = x + S.ox, sc2 = focal / zz;
        var sx = W / 2 + xx * sc2 + par, sy = hz + (camH - S.y) * sc2;
        if (rl.length && insideRock(rl, x, zr, S.y)) continue;
        var hn = S.hn, dz = S.dz;
        // the glyph flips each time a crest of the primary train passes it
        var crestCount = Math.floor((PI / 2 - S.th) / TAU);
        var bit = base ^ (crestCount & 1);
        // breaking: crests whiten in the surf zone, white water trails behind them
        var surf = Math.exp(-dz / (0.42 * L));
        var crest = Math.sin(S.th);
        var foam = smooth(0.55, 0.97, crest) * surf * 1.15 + smooth(0.15, 0.85, Math.sin(S.th + 0.7)) * Math.exp(-dz / (0.16 * L)) * 0.8 + Math.exp(-dz / (0.035 * L)) * 0.7;
        // current
        var xc = L * (0.5 * Math.sin(zr / L * 0.42 + 0.9) + 0.045 * zr / L) + L * 0.25;
        var cw = 0.1 * L + 0.014 * zr;
        var cur = zr > curStart * 0.9 ? 1 - Math.abs(x - xc) / cw : 0;
        var gs = size * (0.82 + 0.3 * hn);
        if (foam > 0.3) {
          ctx.globalAlpha = clamp(foam, 0, 1) * fade;
          ctx.drawImage(atlas, bit * CELL, KIND_FOAM * CELL, CELL, CELL, sx - gs / 2, sy - gs / 2, gs, gs);
        } else if (cur > 0) {
          var pulse = 0;
          for (var q = 0; q < 3; q++) { var dzp = (zr - pulses[q]) / (0.12 * pulses[q]); pulse += pEnv[q] * Math.exp(-dzp * dzp); }
          var cf = clamp(cur * (0.55 + 0.45 * fade), 0, 1);
          ctx.globalAlpha = clamp(cf * (0.65 + 0.5 * pulse), 0, 1);
          ctx.drawImage(atlas, bit * CELL, (pulse > 0.45 ? KIND_GLOW : KIND_CUR) * CELL, CELL, CELL, sx - gs / 2, sy - gs / 2, gs, gs);
        } else {
          var lvl = clamp(Math.round((0.35 + 0.65 * hn) * (0.45 + 0.55 * near) * (LEVELS - 1) * 1.2), 0, LEVELS - 1);
          ctx.globalAlpha = (0.42 + 0.58 * hn) * fade;
          ctx.drawImage(atlas, bit * CELL, lvl * CELL, CELL, CELL, sx - gs / 2, sy - gs / 2, gs, gs);
        }
      }
    }
    while (rockIdx < rocks.length) { drawRock(rocks[rockIdx], t, dt); rockIdx++; }
    ctx.globalAlpha = 1;
  }

  function loop(ms) {
    if (!running) return;
    var dt = lastMs ? Math.min((ms - lastMs) / 1000, 0.05) : 0;   // clamp: no jumps after a stall
    lastMs = ms;
    simT += dt;
    render(dt);
    raf = requestAnimationFrame(loop);
  }
  function start() {
    if (running || reduceMQ.matches || !visible || !onscreen) return;
    running = true; lastMs = 0; raf = requestAnimationFrame(loop);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function update() {
    if (reduceMQ.matches) { stop(); simT = 3.0; render(0); return; }
    if (!visible || !onscreen) stop(); else start();
  }

  document.addEventListener("visibilitychange", function () { visible = !document.hidden; update(); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { onscreen = es[0].isIntersecting; update(); }, { threshold: 0 }).observe(hero);
  }
  if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", update);
  if (window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
    hero.addEventListener("pointermove", function (e) {
      var r = hero.getBoundingClientRect();
      tmx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      tmy = ((e.clientY - r.top) / r.height - 0.5) * 2;
    });
    hero.addEventListener("pointerleave", function () { tmx = 0; tmy = 0; });
  }
  var resizeT = 0;
  function onResize() { clearTimeout(resizeT); resizeT = setTimeout(resize, 60); }
  if ("ResizeObserver" in window) new ResizeObserver(onResize).observe(canvas);
  else window.addEventListener("resize", onResize);
  resize();
  update();
})();
