/* Cobalu — home hero: a sea of serif 0s and 1s, a shoreline, a headland and a
   lighthouse, drawn on a 2D canvas. No dependencies.
   - devicePixelRatio capped at 2, ~30 fps
   - delta-time animation; pauses when the tab is hidden or the hero is off screen
   - prefers-reduced-motion: a single static frame
   Colours come from the Broadsheet CSS variables so the scene follows the page. */
(function () {
  "use strict";
  var cv = document.getElementById("scene");
  if (!cv) return;
  var host = cv.parentElement;
  var textEl = document.getElementById("hero-text");
  var ctx = cv.getContext && cv.getContext("2d");
  if (!ctx) { host.classList.add("no-canvas"); return; }

  var FAMILY = '"Source Serif 4", Georgia, serif';
  var CELL = 18, SPEED = 1;
  var reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  var cs = getComputedStyle(document.documentElement);
  function v(n, f) { return cs.getPropertyValue(n).trim() || f; }
  var col = {
    bg: v("--color-bg", "#f3f2f2"), ink: v("--color-text", "#201e1d"), cyan: v("--color-accent", "#0088b0"),
    deep: v("--color-accent-700", "#006786"), mid: v("--color-accent-500", "#38a6cf"),
    mag: v("--color-accent-2", "#d6006c"), sand: v("--color-neutral-500", "#9b9797"),
    wet: v("--color-neutral-700", "#605d5d"), land: v("--color-neutral-800", "#444141")
  };

  function hash(a, b, c) { var s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); }
  function vn(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
    var a = hash(xi, yi, 1), b = hash(xi + 1, yi, 1), c = hash(xi, yi + 1, 1), d = hash(xi + 1, yi + 1, 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }

  var S = { sim: 3.1, lastT: 0, findings: new Map(), nextFinding: 2, ripples: [], lastRip: null, walkU: null };
  var running = false, raf = 0, visible = true, onscreen = true;

  function resize() {
    var hr = host.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = hr.width, H = hr.height;
    if (W < 2 || H < 2) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var tb = textEl ? textEl.getBoundingClientRect() : null;
    var narrow = W < 700;
    var Hm = Math.max(28, Math.min(80, H * 0.075)) * (narrow ? 0.8 : 1);
    var wide = W >= 1100;   // on wide screens the headland sits beside the copy, so the horizon only has to clear the text
    var s0 = CELL * (narrow ? 0.8 : 1);
    // seaTop: where the farthest row of water meets the land. Solve for the horizon that puts it just below the copy.
    var seaTop = tb ? tb.bottom - hr.top + (wide ? 40 : Hm * 1.7 + 24) : H * 0.55;
    seaTop = Math.max(H * 0.42, Math.min(H * 0.78, seaTop));
    var kk0 = 4.2 / s0, hY = (seaTop - H * kk0) / (1 - kk0);
    var span = H - hY;
    var rows = [], d = 1;
    for (;;) {
      var fs = s0 / d; if (fs < 4.2) break;
      var y = hY + span / d, colW = fs * 0.8, n = Math.ceil(W / colW) + 2, cols = [];
      for (var i = 0; i < n; i++) { var x = W / 2 + (i - n / 2) * colW; cols.push({ x: x, u: (x - W / 2) * d / s0 }); }
      rows.push({ d: d, y: y, fs: fs, cols: cols, wet: new Float32Array(n), lace: new Float32Array(n),
        font: fs.toFixed(2) + "px " + FAMILY, fontB: "600 " + fs.toFixed(2) + "px " + FAMILY });
      d += (s0 * d / span) * 1.08;
    }
    seaTop = rows.length ? rows[rows.length - 1].y : hY;
    var baseAt = function (u) { return 1.8 + 0.28 * Math.sin(u * 0.021 + 0.6) + 0.14 * Math.sin(u * 0.057 + 2.1); };
    var toU = function (x, dd) { return (x - W / 2) * dd / s0; };
    var rocks = [];
    var r1u = toU(W * (narrow ? 0.1 : 0.14), 1.7); rocks.push({ uc: r1u, dc: baseAt(r1u) - 0.05, ru: (W * 0.055) * 1.7 / s0, rd: 0.32 });
    var r2u = toU(W * 0.84, 2.9); rocks.push({ uc: r2u, dc: baseAt(r2u) + 1.0, ru: (W * 0.022) * 2.9 / s0, rd: 0.38 });
    var wu = toU(W * (narrow ? 0.42 : 0.36), 1.22); rocks.push({ uc: wu, dc: 1.22, ru: (W * 0.07) * 1.22 / s0, rd: 0.045, slope: 0.004, wood: true });
    var r0 = rocks[0];
    var pools = [{ uc: r0.uc + r0.ru * 1.5, dc: r0.dc - 0.3, ru: r0.ru * 0.45, rd: 0.07 }, { uc: r0.uc + r0.ru * 0.5, dc: r0.dc - 0.45, ru: r0.ru * 0.3, rd: 0.05 }];
    var nRocks = narrow ? 6 : 12;
    for (var k = 0; k < nRocks; k++) {
      var fx = 0.04 + 0.92 * ((k + hash(k, 1, 51)) / nRocks);
      var dc = baseAt(toU(W * fx, 1.75)) - 0.08 + (hash(k, 2, 52) - 0.5) * 0.35;
      rocks.push({ uc: toU(W * fx, dc), dc: dc, ru: W * (0.005 + 0.009 * hash(k, 3, 53)) * dc / s0, rd: 0.04 + 0.05 * hash(k, 4, 54), small: true });
    }
    var stacks = [{ fx: narrow ? 0.72 : 0.6, d: 2.55, h: 3.2, w: 3 }, { fx: narrow ? 0.45 : 0.5, d: 3.25, h: 2.4, w: 2 }, { fx: narrow ? 0.9 : 0.71, d: 3.6, h: 1.6, w: 2 }]
      .map(function (s) { var u = toU(W * s.fx, s.d); rocks.push({ uc: u, dc: s.d, ru: s.w * 0.5, rd: 0.1 }); s.u = u; return s; });
    var spit = { xMax: W * (narrow ? 0.3 : 0.24), dc: 3.0, rd: 0.45 };
    var tuftX = narrow ? [0.95] : [0.47, 0.53, 0.94, 0.99];
    var tufts = tuftX.map(function (fx2, i) {
      var blades = []; for (var q = 0; q < 6; q++) blades.push({ dx: (q - 2.5) * s0 * 0.45, hb: s0 * (3 + 4 * hash(i, q, 31)), lean: (hash(i, q, 33) - 0.5) * 0.9, ph: q * 0.7 });
      return { x: W * fx2, blades: blades };
    });
    // distant land: a headland, a low island, and the lighthouse
    var x0 = W * (narrow ? 0.54 : 0.66);
    var landH = function (x) {
      var h = 0;
      if (x > x0) {
        var t = Math.min(1, (x - x0) / (W * 0.05)), rise = t * t * (3 - 2 * t);
        h = Hm * rise * (0.8 + 0.12 * Math.sin(x * 0.019) + 0.06 * Math.sin(x * 0.071) - 0.18 * Math.max(0, (x - W * 0.9) / (W * 0.1)));
      }
      var ic = W * (narrow ? 0.26 : 0.42), iw = W * 0.06, q = 1 - Math.pow((x - ic) / iw, 2);
      if (q > 0) h = Math.max(h, Hm * 0.26 * Math.pow(q, 0.6));
      return h;
    };
    var fsL = Math.max(5, s0 * 0.36), cwL = fsL * 0.8, rhL = fsL * 0.92;
    var land = [];
    for (var li = 0; li * cwL < W; li++) {
      var lx = li * cwL + cwL / 2, lh = landH(lx), island = lx < x0;
      for (var j = 0; j * rhL < lh; j++) {
        var top = (j + 1) * rhL >= lh, hh = hash(li, j, 5);
        if (!top && hh < 0.18) continue;
        land.push({ x: lx, y: seaTop - j * rhL, ch: hh > 0.5 ? "1" : "0", a: (island ? 0.32 : 0.5) + (top ? 0.3 : 0.12 * (j * rhL / lh)), s: hh * 100 });
      }
    }
    // lighthouse: tapering tower with painted bands, gallery, lamp room and cap
    var Lx = Math.min(W - 28, x0 + W * (narrow ? 0.2 : 0.1));
    var Lbase = seaTop - landH(Lx) + fsL * 0.3;
    var fsT = Math.max(6, s0 * (narrow ? 0.52 : wide ? 0.6 : 0.5)), cwT = fsT * 0.78, rhT = fsT * 0.88;
    var tH = narrow ? Math.max(36, Hm * 1.0) : Hm * (wide ? 1.2 : 0.85), tRows = Math.max(7, Math.ceil(tH / rhT));
    var tower = [];
    for (var tj = 0; tj < tRows; tj++) {
      var kind = "body", wc = tj < tRows * 0.34 ? 3 : 2;
      if (tj === tRows - 1) { kind = "cap"; wc = 1; }
      else if (tj === tRows - 2) { kind = "lamp"; wc = 2; }
      else if (tj === tRows - 3) { kind = "gallery"; wc = 4; }
      for (var kk = 0; kk < wc; kk++) tower.push({ x: Lx + (kk - (wc - 1) / 2) * cwT, y: Lbase - tj * rhT, kind: kind, band: Math.floor(tj / 2) % 2 === 1,
        ch: kind === "gallery" ? "1" : ((tj + kk) % 3 === 2 ? "0" : "1") });
    }
    var Ly = Lbase - (tRows - 2) * rhT - fsT * 0.2;     // lamp room centre
    S.walkU = null;
    S.f = { W: W, H: H, hY: hY, seaTop: seaTop, span: span, s0: s0, rows: rows, rocks: rocks, baseAt: baseAt, pools: pools, tufts: tufts, narrow: narrow,
      stacks: stacks, spit: spit, land: land, tower: tower, Lx: Lx, Ly: Ly, x0: x0, landH: landH, Hm: Hm, fsL: fsL, fsT: fsT, rhT: rhT,
      landFont: fsL.toFixed(2) + "px " + FAMILY, landFontB: "600 " + fsL.toFixed(2) + "px " + FAMILY, towerFontB: "600 " + fsT.toFixed(2) + "px " + FAMILY };
    S.findings.clear();
    draw(S.sim, 0);
  }

  function draw(t, dt) {
    var f = S.f; if (!f) return;
    var W = f.W, H = f.H, hY = f.hY, seaTop = f.seaTop, span = f.span, rows = f.rows, rocks = f.rocks, baseAt = f.baseAt;
    var bg = col.bg;
    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = "center"; ctx.textBaseline = "bottom";
    var lastFill = "";
    function fill(c) { if (c !== lastFill) { ctx.fillStyle = c; lastFill = c; } }

    // lighthouse rotation
    var rot = t * 0.5, facing = Math.max(0, Math.sin(rot));
    var beamTarget = Math.PI / 2 - Math.cos(rot) * 1.25;
    var lamp = 0.35 + 0.65 * Math.pow(facing, 3);

    // distant land
    ctx.font = f.landFont;
    for (var i = 0; i < f.land.length; i++) {
      var c = f.land[i], flip = hash(c.s, 3, Math.floor(t * 0.4)) < 0.035;
      fill(col.land); ctx.globalAlpha = c.a;
      ctx.fillText(flip ? (c.ch === "1" ? "0" : "1") : c.ch, c.x, c.y);
    }

    // lighthouse: soft lamp glow, tower, beam
    var glowR = f.fsT * 7;
    var g = ctx.createRadialGradient(f.Lx, f.Ly, 0, f.Lx, f.Ly, glowR);
    g.addColorStop(0, "rgba(0,136,176," + (0.16 * lamp).toFixed(3) + ")"); g.addColorStop(1, "rgba(0,136,176,0)");
    ctx.globalAlpha = 1; ctx.fillStyle = g; lastFill = ""; ctx.fillRect(f.Lx - glowR, f.Ly - glowR, glowR * 2, glowR * 2);
    ctx.font = f.towerFontB;
    for (i = 0; i < f.tower.length; i++) {
      var tc = f.tower[i];
      if (tc.kind === "lamp") { fill(col.cyan); ctx.globalAlpha = 0.45 + 0.55 * lamp; }
      else if (tc.kind === "gallery" || tc.kind === "cap") { fill(col.ink); ctx.globalAlpha = 0.95; }
      else { fill(tc.band ? col.deep : col.ink); ctx.globalAlpha = 0.9; }
      ctx.fillText(tc.kind === "lamp" ? "1" : tc.ch, tc.x, tc.y);
    }
    var dir = Math.cos(rot) >= 0 ? 1 : -1, reach = Math.abs(Math.cos(rot)) * Math.min(W * 0.2, 260);
    ctx.font = f.landFont;
    var step = f.fsL * 0.9;
    for (var s = step; s < reach; s += step) {
      var fall = 1 - s / Math.max(reach, 1), spread = s * 0.06;
      for (var k = -1; k <= 1; k++) {
        if (k !== 0 && spread < f.fsL * 0.6) continue;
        var yy = f.Ly + f.fsL * 0.4 + k * spread;
        if (hash(Math.floor(s), k, Math.floor(t * 4)) < 0.25) continue;
        fill(col.cyan); ctx.globalAlpha = 0.6 * fall * (k === 0 ? 1 : 0.5);
        ctx.fillText(hash(Math.floor(s), k, 2) > 0.5 ? "1" : "0", f.Lx + dir * s, yy);
      }
    }

    // findings: now and then a magenta "1" surfaces and fades
    if (t > S.nextFinding && rows.length > 8) {
      S.nextFinding = t + 3.2 + Math.random() * 3;
      var ri0 = 4 + Math.floor(Math.random() * Math.max(1, rows.length * 0.55));
      var r = rows[Math.min(rows.length - 1, ri0)];
      var ci0 = Math.floor(r.cols.length * (0.12 + Math.random() * 0.76));
      if (r.cols[ci0] && r.d > baseAt(r.cols[ci0].u) + 0.6) S.findings.set(ri0 + ":" + ci0, t);
    }
    S.findings.forEach(function (born, key) { if (t - born > 3.2) S.findings.delete(key); });
    S.ripples = S.ripples.filter(function (rp) { return t - rp.t < 2.6; });

    var Rn = function (ph) { return ph < 0.32 ? Math.sin(Math.PI / 2 * ph / 0.32) : 0.5 + 0.5 * Math.cos(Math.PI * (ph - 0.32) / 0.68); };
    var wetDecay = Math.exp(-dt * 0.33), laceDecay = Math.exp(-dt * 1.5);
    var bold = [];
    var spit = f.spit;

    for (var ri = 0; ri < rows.length; ri++) {
      var row = rows[ri], d = row.d, y = row.y, cols = row.cols, wet = row.wet, lace = row.lace;
      ctx.font = row.font; bold.length = 0;
      var depthY = y - seaTop, fade = 0.1 + 0.9 * Math.min(1, Math.max(0, depthY / ((H - seaTop) * 0.2))), atten = 0.5 + 0.5 / d, nearF = 1 / d;
      for (var ci = 0; ci < cols.length; ci++) {
        var x = cols[ci].x, u = cols[ci].u, base = baseAt(u);
        var c1 = t / 7.3 + u * 0.0045, k1 = Math.floor(c1), p1 = c1 - k1;
        var c2 = t / 11.7 - u * 0.0028 + 0.37, k2 = Math.floor(c2), p2 = c2 - k2;
        var a1 = 0.6 * (0.7 + 0.3 * Math.sin(k1 * 2.1 + u * 0.031)) * Rn(p1);
        var a2 = 0.5 * (0.6 + 0.4 * Math.sin(k2 * 1.3 - u * 0.02)) * Rn(p2);
        var run = Math.max(a1, a2), advancing = a1 >= a2 ? p1 < 0.32 : p2 < 0.32, vs = base - run;
        var rockV = 9, wood = false;
        for (var q = 0; q < rocks.length; q++) {
          var rk = rocks[q], du = u - rk.uc; if (Math.abs(du) > rk.ru * 1.6) continue;
          var dd = d - rk.dc - du * (rk.slope || 0); if (Math.abs(dd) > rk.rd * 1.6) continue;
          var nz = rk.small ? vn(u * 1.5 + 9, d * 20) - 0.5 : vn(u * 0.25 + 3, d * 4) - 0.5;
          var qq = Math.pow(du / rk.ru, 2) + Math.pow(dd / rk.rd, 2) + (rk.wood ? 0.15 : 0.5) * nz;
          if (qq < rockV) { rockV = qq; wood = !!rk.wood; }
        }
        var spitV = 9, spitQ = (d - spit.dc) / spit.rd;
        if (Math.abs(spitQ) < 1) { var xe = spit.xMax * Math.sqrt(1 - spitQ * spitQ) * (0.9 + 0.1 * vn(d * 6, 7)); spitV = x / Math.max(1, xe); }
        var ch, cc, a, b = false;
        if (spitV < 1) {
          var ridge = Math.abs(spitQ) < 0.3 && spitV < 0.8;
          if (spitV > 0.86) { ch = hash(ci, ri, 71) > 0.5 ? "1" : "0"; cc = col.wet; a = 0.45 * fade; }
          else if (ridge || hash(ci, ri, 72) < 0.45) { ch = hash(ci, ri, 73) > 0.5 ? "1" : "0"; cc = col.land; b = ridge && hash(ci, ri, 74) > 0.6; a = (ridge ? 0.6 : 0.38) * fade; }
          else { ch = "·"; cc = col.sand; a = 0.5 * fade; }
        } else if (rockV < 1) {
          if (wood) { ch = Math.floor(d * 40) % 2 ? "1" : "0"; cc = col.land; b = true; a = 0.78 * fade; }
          else {
            var sh = vn(u * 0.4, d * 6);
            ch = hash(ci, ri, 11) > 0.45 ? "1" : "0"; cc = col.ink; b = sh > 0.45; a = (0.45 + 0.45 * sh) * fade;
          }
          if (d > vs) wet[ci] = 1;
        } else if (d > vs) {
          var w = d - vs; wet[ci] = 1;
          var s1 = Math.sin(d * 5.2 + t * 2.1 + 0.9 * Math.sin(u * 0.045 + t * 0.12));
          var s2 = Math.sin(u * 0.33 + d * 3.1 - t * 1.3) * Math.sin(u * 0.19 - d * 2.3 + t * 0.9);
          var near = w < 1.2;
          var crest = near ? Math.pow((s1 + 1) / 2, 1 + 3.5 * (1 - w / 1.2)) * (0.85 + 0.15 * s2) : (0.68 * s1 + 0.32 * s2 + 1) / 2;
          var foamW = 0.07 + 0.05 * Math.sin(u * 0.35 + t * 2.0) + (advancing ? 0.08 : 0);
          var fk = ri + ":" + ci;
          if (S.findings.has(fk)) {
            var age = t - S.findings.get(fk);
            ch = "1"; cc = col.mag; b = true; a = Math.min(1, age * 3) * Math.max(0, 1 - Math.max(0, age - 2.2)) * fade;
          } else if (spitV < 1.16) {
            ch = hash(ci, ri, Math.floor(t * 2.5)) > 0.5 ? "1" : "0"; cc = col.cyan; b = spitV < 1.06; a = (0.45 + 0.4 * Math.sin(t * 1.8 + d * 12)) * fade;
          } else if (w < foamW) {
            ch = hash(ci, ri, Math.floor(t * 3)) > 0.5 ? "1" : "0"; cc = col.cyan; b = true; a = 0.95 * fade; lace[ci] = 1;
          } else if (rockV < 1.55 && advancing) {
            ch = hash(ci, ri, Math.floor(t * 2.5)) > 0.5 ? "1" : "0"; cc = col.cyan; b = rockV < 1.25; a = (1.55 - rockV) / 0.55 * fade;
          } else if (w < foamW + 0.35 && vn(u * 0.22 + t * 0.3, d * 6 - t * 0.4) > 0.55) {
            ch = hash(ci, ri, Math.floor(t * 1.5)) > 0.5 ? "1" : "0"; cc = col.mid; a = 0.65 * fade; lace[ci] = 0;
          } else {
            lace[ci] = 0;
            var bar = 1.35 + 0.2 * Math.sin(u * 0.028 + 1.3);
            if (Math.abs(d - base - bar) < 0.07 + 0.04 * s2 && s1 > -0.1) {
              ch = hash(ci, ri, Math.floor(t * 2)) > 0.5 ? "1" : "0"; cc = s1 > 0.6 ? col.cyan : col.mid; b = s1 > 0.6; a = (0.45 + 0.4 * (s1 + 1) / 2) * fade;
            } else if (!near && crest > 0.6 && vn(u * 0.06 + t * 0.12, d * 1.3 - t * 0.2) > 0.7) {
              ch = "1"; cc = col.cyan; b = true; a = 0.85 * atten * fade;
            } else if (crest > 0.72) {
              ch = "1"; cc = near ? col.cyan : col.deep; b = near && crest > 0.88; a = (0.5 + 0.45 * crest) * (near ? 1 : atten) * fade;
            } else if (crest > 0.38) {
              ch = "0"; cc = col.ink; a = (0.18 + 0.36 * crest) * atten * fade;
            } else {
              if (hash(ci, ri, Math.floor(t * 0.5)) < 0.2) continue;
              ch = "0"; cc = col.ink; a = 0.13 * atten * fade;
            }
          }
          // headland reflection near the horizon
          var lh = f.landH(x);
          if (lh > 0 && depthY < lh * 0.9 * (0.85 + 0.15 * Math.sin(y * 0.4 + t * 1.2))) {
            var kr = 1 - depthY / (lh * 0.9);
            if (cc !== col.cyan && cc !== col.mag) { cc = col.land; a = Math.max(a, 0.28 * kr + 0.1); ch = hash(ci, ri, Math.floor(t * 1.2)) > 0.5 ? "1" : "0"; }
          }
          if (facing > 0.05) {
            var ang = Math.atan2(y - f.Ly, x - f.Lx), diff = Math.abs(ang - beamTarget), width = 0.05 + 0.02 * nearF;
            if (diff < width) {
              var kb = facing * (1 - diff / width) * (0.4 + 0.6 * (1 - depthY / (H - seaTop)));
              if (kb > 0.15) { ch = "1"; cc = col.cyan; a = Math.max(a, kb); b = kb > 0.6; }
            }
          }
          for (var rpI = 0; rpI < S.ripples.length; rpI++) {
            var rp = S.ripples[rpI], rage = t - rp.t;
            var dist = Math.hypot(x - rp.x, (y - rp.y) * 2.4);
            var ring = Math.exp(-Math.pow((dist - rage * 240) / 16, 2)) * Math.exp(-rage * 1.1);
            if (ring > 0.25) { ch = "1"; cc = col.cyan; a = Math.max(a, ring * fade); b = ring > 0.6; }
          }
        } else {
          wet[ci] *= wetDecay; lace[ci] *= laceDecay;
          var pool = 9;
          for (var pi = 0; pi < f.pools.length; pi++) { var pl = f.pools[pi]; var qp = Math.pow((u - pl.uc) / pl.ru, 2) + Math.pow((d - pl.dc) / pl.rd, 2) + 0.4 * (vn(u * 0.5, d * 8) - 0.5); if (qp < pool) pool = qp; }
          var wrack = base - 0.66 + 0.05 * Math.sin(u * 0.2);
          if (pool < 1) {
            var shp = Math.sin(t * 1.6 + u * 0.6 + d * 9);
            ch = shp > 0.6 ? "1" : "0"; cc = pool > 0.6 ? col.cyan : col.deep; a = (0.4 + 0.3 * (shp + 1) / 2) * fade;
          } else if (rockV < 1.35 && wet[ci] > 0.4) {
            ch = "·"; cc = col.cyan; a = 0.7 * wet[ci] * fade;
          } else if (lace[ci] > 0.12) {
            ch = hash(ci, ri, 13) > 0.6 ? "0" : "·"; cc = col.cyan; a = 0.85 * lace[ci] * fade;
          } else if (wet[ci] > 0.06) {
            ch = hash(ci, ri, 7) > 0.5 ? "1" : "0"; cc = col.wet; a = 0.5 * wet[ci] * fade;
          } else if (Math.abs(d - wrack) < 0.06 + 0.03 * vn(u * 0.3, 2) && hash(ci, ri, 17) < 0.6) {
            ch = hash(ci, ri, 19) > 0.5 ? "1" : "0"; cc = col.land; b = hash(ci, ri, 21) > 0.7; a = 0.6 * fade;
          } else {
            var rip = Math.sin(d * 16 + 0.5 * Math.sin(u * 0.07) + u * 0.02), pv = hash(ci, ri, 9);
            if (pv < 0.006) { ch = "0"; cc = col.wet; a = 0.5 * fade; }
            else if (hash(ci, ri, 3) < 0.13 + (rip > 0.45 ? 0.22 : 0) + (vn(u * 0.05, d * 2.5) > 0.62 ? 0.12 : 0)) { ch = "·"; cc = col.sand; a = (0.35 + 0.3 * nearF) * fade; }
            else continue;
          }
        }
        if (a < 0.02) continue;
        if (b) { bold.push(x, y, ch, cc, a); continue; }
        fill(cc); ctx.globalAlpha = a; ctx.fillText(ch, x, y);
      }
      if (bold.length) {
        ctx.font = row.fontB;
        for (var bi = 0; bi < bold.length; bi += 5) { fill(bold[bi + 3]); ctx.globalAlpha = bold[bi + 4]; ctx.fillText(bold[bi + 2], bold[bi], bold[bi + 1]); }
      }
    }

    var font = function (px, wgt) { return (wgt ? "600 " : "") + px.toFixed(1) + "px " + FAMILY; };
    var sx = function (u, dd) { return W / 2 + u * f.s0 / dd; }, sy = function (dd) { return hY + span / dd; };
    var vsAt = function (u) {
      var cA = t / 7.3 + u * 0.0045, kA = Math.floor(cA), cB = t / 11.7 - u * 0.0028 + 0.37, kB = Math.floor(cB);
      return baseAt(u) - Math.max(0.6 * (0.7 + 0.3 * Math.sin(kA * 2.1 + u * 0.031)) * Rn(cA - kA), 0.5 * (0.6 + 0.4 * Math.sin(kB * 1.3 - u * 0.02)) * Rn(cB - kB));
    };

    // sea stacks
    for (i = 0; i < f.stacks.length; i++) {
      var st = f.stacks[i], fs2 = f.s0 / st.d, cw = fs2 * 0.8, rh = fs2 * 0.82, sx0 = sx(st.u, st.d), sy0 = sy(st.d) - fs2 * 0.2;
      var nn = Math.round(st.h * 2);
      ctx.font = font(fs2, true);
      for (var sj = 0; sj < nn; sj++) {
        var wc2 = Math.max(1, Math.round(st.w * (1 - sj / nn * 0.7)));
        var left = sx0 - (wc2 - 1) * cw / 2 + (hash(sj, st.w, 61) - 0.5) * cw * 0.6;
        ctx.globalAlpha = 1; fill(bg); ctx.fillRect(left - cw / 2, sy0 - (sj + 1) * rh, wc2 * cw, rh);
        for (var sk = 0; sk < wc2; sk++) {
          fill(sk === 0 ? col.land : col.ink); ctx.globalAlpha = 0.55 + 0.35 * hash(sj, sk, 63);
          ctx.fillText(hash(sj + st.w, sk, 62) > 0.5 ? "1" : "0", left + sk * cw, sy0 - sj * rh);
        }
      }
    }

    // footprints from someone walking the beach; the swash erases them
    var uMax = (W / 2 + 40) * 1.6 / f.s0;
    var stepAt = function (u, n) { return { u: u, d: baseAt(u) - 0.44 + 0.08 * Math.sin(u * 0.07) + (n % 2 ? 0.035 : -0.035), t0: t }; };
    if (S.walkU == null) {
      S.walkU = -uMax * 0.4; S.stepN = 0; S.prints = [];
      for (var pk = 0; pk < 34; pk++) { var p = stepAt(S.walkU, S.stepN++); p.t0 = t - (34 - pk) * 0.55; S.prints.push(p); S.walkU += 1.4; }
      S.nextStep = t + 0.55;
    }
    if (dt > 0 && t > S.nextStep) {
      S.prints.push(stepAt(S.walkU, S.stepN++)); S.walkU += 1.4; S.nextStep = t + 0.55;
      if (S.walkU > uMax) S.walkU = -uMax;
    }
    S.prints = S.prints.filter(function (p2) { return t - p2.t0 < 45 && p2.d < vsAt(p2.u) - 0.02; });
    fill(col.wet);
    for (i = 0; i < S.prints.length; i++) {
      var pr = S.prints[i], fsP = f.s0 / pr.d * 0.62, px = sx(pr.u, pr.d), py = sy(pr.d);
      ctx.font = font(fsP, true); ctx.globalAlpha = 0.6 * (1 - (t - pr.t0) / 45);
      ctx.fillText("0", px, py); ctx.fillText("·", px + fsP * 0.7, py);
    }

    // dune grass along the bottom edge
    var fsG = f.s0 * 0.78; ctx.font = font(fsG, true); fill(col.land);
    for (i = 0; i < f.tufts.length; i++) {
      var tf = f.tufts[i];
      for (var bl2 = 0; bl2 < tf.blades.length; bl2++) {
        var bl = tf.blades[bl2], sway = Math.sin(t * 1.0 + tf.x * 0.03 + bl.ph) * 0.16;
        var ng = Math.max(3, Math.floor(bl.hb / (fsG * 0.7)));
        for (var gs = 0; gs <= ng; gs++) {
          var fg = gs / ng;
          ctx.globalAlpha = 0.85 - 0.45 * fg;
          ctx.fillText(fg > 0.85 ? "·" : "1", tf.x + bl.dx + (bl.lean + sway) * bl.hb * fg * fg, H - 4 - bl.hb * fg);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---- loop, visibility, input ----
  function loop(now) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    var t = now / 1000;
    var dt = S.lastT ? Math.min(0.1, t - S.lastT) : 0;
    if (dt && dt < 1 / 40) return;           // ~30 fps is plenty for a slow sea
    S.lastT = t;
    var sdt = dt * SPEED;
    S.sim += sdt;
    draw(S.sim, sdt);
  }
  function start() { if (running || reduceMQ.matches || !visible || !onscreen) return; running = true; S.lastT = 0; raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function update() { if (reduceMQ.matches) { stop(); draw(S.sim, 0); } else if (!visible || !onscreen) stop(); else start(); }

  function onMove(e) {
    var f = S.f; if (!f || reduceMQ.matches) return;
    var r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (y < f.seaTop + 6) return;
    var l = S.lastRip;
    if (e.type === "pointermove" && l && Math.hypot(x - l.x, y - l.y) < 46) return;
    S.lastRip = { x: x, y: y };
    S.ripples.push({ x: x, y: y, t: S.sim }); if (S.ripples.length > 9) S.ripples.shift();
  }
  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerdown", onMove);
  document.addEventListener("visibilitychange", function () { visible = !document.hidden; update(); });
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { onscreen = es[0].isIntersecting; update(); }).observe(host);
  if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", update);
  var rt = 0;
  function onResize() { clearTimeout(rt); rt = setTimeout(function () { resize(); update(); }, 80); }
  if ("ResizeObserver" in window) new ResizeObserver(onResize).observe(host); else window.addEventListener("resize", onResize);
  resize(); update();
  requestAnimationFrame(function () { cv.classList.add("on"); });
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load("16px " + FAMILY), document.fonts.load("600 16px " + FAMILY)]).then(function () { resize(); update(); }).catch(function () {});
  }
})();
