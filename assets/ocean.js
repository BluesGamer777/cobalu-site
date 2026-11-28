/* Cobalu — digital ocean hero.
   A perspective sea of 0/1 glyphs rolling onto a dot-matrix beach, with a
   cobalt current moving through it. Canvas 2D, no dependencies.
   - devicePixelRatio capped at 2
   - pauses when the tab is hidden or the hero is off screen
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

  // ---------- palette ----------
  var SKY_TOP = [186, 199, 222], SKY_HZN = [238, 241, 247];
  var SEA_HZN = [226, 232, 242], SEA_NEAR = [160, 177, 208];
  var SAND_A = [234, 231, 224], SAND_B = [216, 214, 208];
  var INK_LO = [72, 92, 142], INK_MID = [26, 42, 100], INK_HI = [12, 26, 74];
  var COBALT = "#2148ff", COBALT_SOFT = "#6f8bff";

  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c, a) { return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + (a == null ? 1 : a) + ")"; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---------- glyph atlas ----------
  var LEVELS = 12, CELL = 40;
  var atlas = document.createElement("canvas");
  var KIND_INK = 0, KIND_FOAM = LEVELS, KIND_CUR = LEVELS + 1, KIND_GLOW = LEVELS + 2, ROWS_ATLAS = LEVELS + 3;
  var glyphFont = '"Silkscreen", "IBM Plex Mono", ui-monospace, monospace';

  function buildAtlas() {
    atlas.width = CELL * 2; atlas.height = CELL * ROWS_ATLAS;
    var a = atlas.getContext("2d");
    a.clearRect(0, 0, atlas.width, atlas.height);
    a.textAlign = "center"; a.textBaseline = "middle";
    a.font = "700 " + (CELL * 0.62) + "px " + glyphFont;
    for (var row = 0; row < ROWS_ATLAS; row++) {
      for (var g = 0; g < 2; g++) {
        var x = g * CELL + CELL / 2, y = row * CELL + CELL / 2;
        a.save();
        if (row < LEVELS) {
          var t = row / (LEVELS - 1);
          a.fillStyle = rgb(t < 0.6 ? mix(INK_LO, INK_MID, t / 0.6) : mix(INK_MID, INK_HI, (t - 0.6) / 0.4));
        } else if (row === KIND_FOAM) {
          a.fillStyle = "#ffffff";
        } else if (row === KIND_CUR) {
          a.shadowColor = COBALT; a.shadowBlur = CELL * 0.18; a.fillStyle = COBALT;
        } else {
          a.shadowColor = COBALT_SOFT; a.shadowBlur = CELL * 0.35; a.fillStyle = "#e9eeff";
        }
        a.fillText(g ? "1" : "0", x, y + CELL * 0.03);
        a.restore();
      }
    }
  }
  buildAtlas();
  if (document.fonts && document.fonts.load) {
    document.fonts.load("700 24px Silkscreen").then(function () { buildAtlas(); if (!running) frame(lastT); }).catch(function () {});
  }

  // ---------- scene state ----------
  var W = 0, H = 0, dpr = 1, horizon = 0, focal = 0, C = 0, R = 0, colSp = 0;
  var zNear = 2.2, zFar = 46, camH = 1.6;
  var dxBase = 0.1, rowZ, shore, bits, bg = document.createElement("canvas");
  var mx = 0, my = 0, tmx = 0, tmy = 0;

  function resize() {
    var rect = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width)); H = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var small = W < 700;
    horizon = H * (small ? 0.7 : 0.62);
    focal = H * 0.95;
    zNear = camH * focal / (H - horizon) * 0.98;   // nearest row sits at the bottom edge
    zFar = zNear * 18;
    C = small ? 70 : Math.round(clamp(W / 10, 90, 150));   // max glyphs per row
    R = small ? 46 : 70;
    colSp = W / (C - 1);
    dxBase = (W / focal) * zNear / (small ? 26 : 46);      // world spacing of the nearest row
    rowZ = new Float32Array(R);
    for (var r = 0; r < R; r++) rowZ[r] = zNear * Math.pow(zFar / zNear, r / (R - 1));
    shore = new Float32Array(C);
    for (var c = 0; c < C; c++) {
      var u = c / (C - 1);
      shore[c] = zNear * (1.28 + 0.16 * Math.sin(u * 3.3 + 0.4) + 0.22 * u + 0.06 * Math.sin(u * 9.0 + 2.0));
    }
    bits = new Uint8Array(C * R);
    for (var i = 0; i < bits.length; i++) bits[i] = Math.random() < 0.5 ? 1 : 0;
    paintBackground();
    if (!running) frame(lastT);
  }

  // Sky, sea haze and the dot-matrix headland: static, painted once per resize.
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

    // pale sun, dithered
    var sunX = W * 0.62, sunY = horizon - H * 0.12, sunR = Math.min(W, H) * 0.07;
    var step = 4;
    for (var y = sunY - sunR; y < sunY + sunR; y += step) {
      for (var x = sunX - sunR; x < sunX + sunR; x += step) {
        var d = Math.hypot(x - sunX, y - sunY) / sunR;
        if (d < 1) { b.fillStyle = "rgba(255,255,255," + (0.55 * (1 - d * d)).toFixed(3) + ")"; b.fillRect(x, y, 2, 2); }
      }
    }

    // headland on the right: ordered-dither dots under a ridge profile
    var bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    var x0 = W * 0.66, sp = 3;
    for (var px = x0; px < W + sp; px += sp) {
      var u = (px - x0) / (W - x0);
      var RH = Math.min(H, W * 0.62);
      var ridge = RH * (0.02 + 0.13 * Math.pow(u, 0.7)) * (0.85 + 0.15 * Math.sin(u * 13.0)) + RH * 0.012 * Math.sin(u * 37.0);
      var top = horizon - ridge;
      for (var py = top; py < horizon; py += sp) {
        var depth = (py - top) / Math.max(1, ridge);
        var dens = 0.35 + 0.55 * (1 - depth) * (0.6 + 0.4 * u);
        var th = bayer[((px / sp) & 3) * 4 + ((py / sp) & 3)] / 16;
        if (dens > th) { b.fillStyle = "rgba(20,34,84," + (0.28 + 0.4 * u).toFixed(3) + ")"; b.fillRect(px, py, 1.6, 1.6); }
      }
    }
    // faint horizon line
    b.fillStyle = "rgba(20,34,84,0.18)"; b.fillRect(0, horizon, W, 1);
  }

  // ---------- render ----------
  var running = false, raf = 0, lastT = 2600, visible = true, onscreen = true;

  function waveH(x, z, t, zs) {
    var shoal = 0.55 * (1 + 0.9 * Math.exp(-(z - zs) / (0.6 * zNear)));
    return shoal * (0.26 * Math.sin(0.62 * z + 1.25 * t + 0.12 * x) +
                    0.12 * Math.sin(1.15 * z + 2.0 * t - 0.33 * x + 1.7) +
                    0.07 * Math.sin(0.28 * x + 0.7 * t + 0.95 * z));
  }

  function frame(ms) {
    var t = ms / 1000;
    mx += (tmx - mx) * 0.06; my += (tmy - my) * 0.06;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(bg, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var hz = horizon + my * 6;

    // beach fill under the shoreline
    ctx.beginPath(); ctx.moveTo(0, H);
    for (var c0 = 0; c0 < C; c0++) {
      var sx0 = c0 * colSp + mx * 18 * (zNear / shore[c0]);
      ctx.lineTo(sx0, hz + camH * focal / shore[c0]);
    }
    ctx.lineTo(W, H); ctx.closePath();
    var sg = ctx.createLinearGradient(0, hz + camH * focal / 5.5, 0, H);
    sg.addColorStop(0, rgb(SAND_B)); sg.addColorStop(1, rgb(SAND_A));
    ctx.fillStyle = sg; ctx.fill();

    // flip a few bits so the sea keeps "computing"
    if (running) { var flips = (bits.length * 0.004) | 0; for (var f = 0; f < flips; f++) { var k = (Math.random() * bits.length) | 0; bits[k] ^= 1; } }

    var curPulse = ((t * 0.16) % 1);              // 0..1 travels far -> near
    var zPulse = zFar * 0.7 * (1 - curPulse) + zNear;

    for (var r = R - 1; r >= 0; r--) {
      var z = rowZ[r], invz = 1 / z;
      var near = Math.pow(zNear * invz, 0.55);
      var size = 0; // set per row below
      var fade = clamp(1.05 - Math.pow((z - zNear) / (zFar - zNear), 0.7), 0.08, 1);
      var span = (W / focal) * z * 1.08;
      var dx = Math.max(dxBase, span / C);
      var n = Math.min(C, Math.ceil(span / dx) + 1);
      var x0w = -span / 2 + ((r & 1) ? dx * 0.5 : 0);
      var par = mx * 18 * (zNear * invz);
      var sc = focal * invz;
      size = Math.min(dx * sc * 0.95, colSp * 2.2) * (0.75 + 0.35 * near);
      for (var c = 0; c < n; c++) {
        var x = x0w + c * dx;
        var sx = W / 2 + x * sc + par;
        var u = clamp(sx / W, 0, 1);
        var zs = shore[Math.round(u * (shore.length - 1))];
        var bit = bits[r * C + c];
        if (z < zs) {
          // beach: wash edge advances and retreats
          var edge = zs - 0.12 * zNear * (0.5 + 0.5 * Math.sin(t * 0.75 + u * 4.0));
          var syb = hz + camH * focal * invz;
          if (z > edge) {
            var wash = 1 - (zs - z) / Math.max(0.01, zs - edge);
            ctx.globalAlpha = 0.35 + 0.55 * wash;
            ctx.drawImage(atlas, bit * CELL, KIND_FOAM * CELL, CELL, CELL, sx - size / 2, syb - size / 2, size, size);
          } else {
            ctx.globalAlpha = 0.5 * fade;
            ctx.fillStyle = "rgb(120,128,148)";
            var d = Math.max(1, size * 0.16);
            ctx.fillRect(sx - d / 2, syb - d / 2, d, d);
          }
          continue;
        }
        var h = waveH(x, z, t, zs);
        var sy = hz + (camH - h) * sc;
        sx += Math.cos(0.62 * z + 1.25 * t + 0.12 * x) * dx * sc * 0.18;
        var hn = clamp((h + 0.4) / 0.8, 0, 1);
        // foam where crests steepen near the shore
        var dz = z - zs;
        var foam = clamp((hn - 0.6) * 3.2, 0, 1) * Math.exp(-dz / (0.3 * zNear)) + Math.exp(-dz / (0.05 * zNear)) * 0.9;
        // cobalt current: a meandering band with a pulse riding it
        var xc = 1.8 * Math.sin(0.13 * z + 0.35 * t) + 0.22 * z - 0.6;
        var w = 0.45 + 0.045 * z;
        var cur = 1 - Math.abs(x - xc) / w;
        var lvl = clamp(Math.round((0.35 + 0.65 * hn) * (0.45 + 0.55 * near) * (LEVELS - 1) * 1.2), 0, LEVELS - 1);
        var gs = size * (0.82 + 0.3 * hn);
        if (foam > 0.25) {
          ctx.globalAlpha = clamp(foam, 0, 1) * fade;
          ctx.drawImage(atlas, bit * CELL, KIND_FOAM * CELL, CELL, CELL, sx - gs / 2, sy - gs / 2, gs, gs);
        } else if (cur > 0) {
          var pulse = Math.exp(-((z - zPulse) * (z - zPulse)) / 6);
          ctx.globalAlpha = clamp(cur * (0.55 + 0.45 * fade), 0, 1);
          ctx.drawImage(atlas, (bit ^ (pulse > 0.5 ? 1 : 0)) * CELL, (pulse > 0.35 ? KIND_GLOW : KIND_CUR) * CELL, CELL, CELL, sx - gs / 2, sy - gs / 2, gs, gs);
        } else {
          ctx.globalAlpha = (0.42 + 0.58 * hn) * fade;
          ctx.drawImage(atlas, bit * CELL, lvl * CELL, CELL, CELL, sx - gs / 2, sy - gs / 2, gs, gs);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function loop(ms) {
    if (!running) return;
    lastT = ms;
    frame(ms);
    raf = requestAnimationFrame(loop);
  }
  function start() {
    if (running || reduceMQ.matches || !visible || !onscreen) return;
    running = true; raf = requestAnimationFrame(loop);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function update() { if (reduceMQ.matches || !visible || !onscreen) { stop(); frame(lastT); } else start(); }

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
  if ("ResizeObserver" in window) new ResizeObserver(function () { resize(); }).observe(canvas);
  else window.addEventListener("resize", resize);
  resize();
  update();
})();
