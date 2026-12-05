/* My-Brand-TV Wallpaper Studio: a free, offline wallpaper maker.
   Every wallpaper is a tiny recipe { style, palette, seed, detail, grain, light } that this file paints the same
   way every time, so saving one costs a few bytes and nothing ever leaves the TV. Works on the TV, the phone
   remote and inside the Android TV app. No network, no keys, no accounts. */
(function (root) {
  "use strict";

  // ---------------------------------------------------------------- palettes: [sky/base..., accents...]
  var PALETTES = [
    ["midnight", "Midnight", ["#05060f", "#0d1b3d", "#2a3f8f", "#5b7cfa", "#b4c6ff"]],
    ["sunset", "Sunset", ["#1b0b2e", "#5a1846", "#c2364f", "#f47b46", "#ffd27a"]],
    ["ocean", "Ocean", ["#02121c", "#033b58", "#0a7fa3", "#3fc1d9", "#c9f4ff"]],
    ["forest", "Forest", ["#050f0b", "#0e2b1f", "#1f5c3d", "#5fa36b", "#d6e8b8"]],
    ["rose", "Rose", ["#1a0610", "#4b1230", "#a3325f", "#ec7aa0", "#ffd9e4"]],
    ["ember", "Ember", ["#0d0503", "#3a0f05", "#8f2a0b", "#e8671c", "#ffc46b"]],
    ["arctic", "Arctic", ["#0b1622", "#1f3b57", "#5f8fb4", "#b8dcf0", "#f4fbff"]],
    ["lavender", "Lavender", ["#0f0a1f", "#2c1f57", "#6a4fb3", "#b39bff", "#efe6ff"]],
    ["aurora", "Aurora", ["#020814", "#06223a", "#11a37f", "#59f0b5", "#c48cff"]],
    ["neon", "Neon", ["#07010f", "#250747", "#ff2bd6", "#20e3ff", "#fff36b"]],
    ["desert", "Desert", ["#1d0f08", "#5c2d14", "#b8642e", "#e8a65a", "#fbe3b0"]],
    ["mint", "Mint", ["#041512", "#0b3b33", "#1c8c79", "#7fe3c8", "#e9fff8"]],
    ["autumn", "Autumn", ["#120806", "#3d160c", "#9a3d12", "#d98a2b", "#f3d58a"]],
    ["candy", "Candy", ["#1b1030", "#ff7eb6", "#8b7bff", "#6ee7ff", "#fff2a8"]],
    ["mono", "Graphite", ["#060606", "#1a1a1c", "#3a3a3f", "#8a8a92", "#e8e8ec"]],
    ["gold", "Gold", ["#0a0703", "#2b1d08", "#7a5418", "#d4a03c", "#fff0c2"]]
  ];
  var STYLES = [
    ["mesh", "Silk", "Soft color fields"],
    ["aurora", "Aurora", "Northern lights"],
    ["peaks", "Peaks", "Layered mountains"],
    ["waves", "Waves", "Flowing bands"],
    ["dunes", "Dunes", "Sand at golden hour"],
    ["nebula", "Nebula", "Deep space"],
    ["bokeh", "Bokeh", "Blurred city lights"],
    ["prism", "Prism", "Low-poly crystal"],
    ["retro", "Retro", "Synthwave sun"],
    ["orbs", "Orbs", "Floating glass"]
  ];
  var DETAIL = [["calm", "Calm"], ["balanced", "Balanced"], ["rich", "Rich"]];
  var GRAIN = [["off", "Off"], ["soft", "Soft"], ["film", "Film"]];
  var LIGHT = [["dusk", "Dusk"], ["day", "Bright"], ["night", "Night"]];

  // ---------------------------------------------------------------- seeded randomness + noise

  function mulberry(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function noise1(rng) {          // smooth 1D value noise, period-free
    var pts = []; for (var i = 0; i < 64; i++) pts.push(rng());
    return function (x) {
      var i0 = Math.floor(x), f = x - i0, a = pts[((i0 % 64) + 64) % 64], b = pts[(((i0 + 1) % 64) + 64) % 64];
      f = f * f * (3 - 2 * f);
      return a + (b - a) * f;
    };
  }
  function noise2(rng) {          // smooth 2D value noise on a 128 lattice
    var N = 128, g = new Float32Array(N * N);
    for (var i = 0; i < g.length; i++) g[i] = rng();
    function at(x, y) { return g[((y % N + N) % N) * N + ((x % N + N) % N)]; }
    return function (x, y) {
      var x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      var a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
  }
  function fbm(n, x, y, oct) { var s = 0, amp = .5, f = 1; for (var i = 0; i < oct; i++) { s += amp * n(x * f, y * f); f *= 2; amp *= .5; } return s; }

  // ---------------------------------------------------------------- color helpers

  function hex(c) { c = c.replace("#", ""); return [parseInt(c.substr(0, 2), 16), parseInt(c.substr(2, 2), 16), parseInt(c.substr(4, 2), 16)]; }
  function mix(a, b, t) { var x = hex(a), y = hex(b); return [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]; }
  function rgba(c, a) { if (typeof c === "string") c = hex(c); return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (a == null ? 1 : a) + ")"; }
  function shade(c, k) { var x = typeof c === "string" ? hex(c) : c; return k < 0 ? [x[0] * (1 + k), x[1] * (1 + k), x[2] * (1 + k)] : [x[0] + (255 - x[0]) * k, x[1] + (255 - x[1]) * k, x[2] + (255 - x[2]) * k]; }
  function along(pal, t) {        // sample the palette as a continuous gradient, t in 0..1
    t = Math.max(0, Math.min(1, t)) * (pal.length - 1);
    var i = Math.min(pal.length - 2, Math.floor(t));
    return mix(pal[i], pal[i + 1], t - i);
  }
  function lightPal(pal, light) { // "day" lifts everything, "night" sinks it
    if (light === "day") return pal.map(function (c, i) { return rgbHex(shade(c, i < 2 ? .35 : .15)); });
    if (light === "night") return pal.map(function (c, i) { return rgbHex(shade(c, i < 3 ? -.45 : -.2)); });
    return pal;
  }
  function rgbHex(c) { return "#" + c.map(function (v) { return ("0" + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2); }).join(""); }

  // ---------------------------------------------------------------- shared painters

  function skyGradient(g, w, h, top, bottom, mid) {
    var gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, rgba(top)); if (mid) gr.addColorStop(.55, rgba(mid)); gr.addColorStop(1, rgba(bottom));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  function glow(g, x, y, r, color, alpha) {
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba(color, alpha)); gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function stars(g, w, h, rng, count, maxY) {
    for (var i = 0; i < count; i++) {
      var x = rng() * w, y = rng() * h * (maxY || 1), r = rng() < .93 ? rng() * 1.3 + .3 : rng() * 2.2 + 1;
      g.fillStyle = "rgba(255,255,255," + (.25 + rng() * .7) + ")";
      g.beginPath(); g.arc(x, y, r * w / 1920, 0, 6.283); g.fill();
    }
  }
  function ridge(rng, w, base, rough, steps) {     // midpoint displacement skyline, returns y values
    var n = 1 << steps, ys = new Array(n + 1);
    ys[0] = base + (rng() - .5) * rough; ys[n] = base + (rng() - .5) * rough;
    for (var s = n, r = rough; s > 1; s >>= 1, r *= .52) {
      for (var i = s >> 1; i < n; i += s) ys[i] = (ys[i - (s >> 1)] + ys[i + (s >> 1)]) / 2 + (rng() - .5) * r;
    }
    return ys;
  }
  function fillRidge(g, w, h, ys, style) {
    g.beginPath(); g.moveTo(0, h);
    for (var i = 0; i < ys.length; i++) g.lineTo(i / (ys.length - 1) * w, ys[i]);
    g.lineTo(w, h); g.closePath(); g.fillStyle = style; g.fill();
  }

  // ---------------------------------------------------------------- styles

  var paint = {};

  paint.mesh = function (g, w, h, rng, pal, k) {
    // a true mesh gradient: colour points blended by distance on a small grid, warped by noise, then scaled up
    var cw = 192, ch = 108, c = document.createElement("canvas"); c.width = cw; c.height = ch;
    var cg = c.getContext("2d"), img = cg.createImageData(cw, ch), d = img.data, n = noise2(rng);
    var pts = [], count = 4 + Math.round(k * 3);
    for (var i = 0; i < count; i++) pts.push({ x: rng() * 1.2 - .1, y: rng() * 1.2 - .1, c: hex(pal[1 + (i % (pal.length - 1))]) });
    pts.push({ x: rng(), y: rng(), c: hex(pal[pal.length - 2]) });
    var warp = .18 + k * .12;
    for (var y = 0; y < ch; y++) for (var x = 0; x < cw; x++) {
      var u = x / cw + (n(x / 40, y / 40) - .5) * warp, v = y / ch + (n(x / 40 + 9, y / 40 + 9) - .5) * warp;
      var r = 0, gg = 0, b = 0, ws = 0;
      for (var p = 0; p < pts.length; p++) {
        var dx = (u - pts[p].x) * 1.78, dy = v - pts[p].y, wgt = Math.exp(-(dx * dx + dy * dy) / .09) + 1e-6;
        r += pts[p].c[0] * wgt; gg += pts[p].c[1] * wgt; b += pts[p].c[2] * wgt; ws += wgt;
      }
      var o = (y * cw + x) * 4;
      d[o] = r / ws; d[o + 1] = gg / ws; d[o + 2] = b / ws; d[o + 3] = 255;
    }
    cg.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(c, 0, 0, w, h);
    // silk sheen
    g.globalCompositeOperation = "soft-light";
    var sw = g.createLinearGradient(0, h, w, 0);
    sw.addColorStop(0, "rgba(0,0,0,.5)"); sw.addColorStop(.45, "rgba(255,255,255,.35)"); sw.addColorStop(.55, "rgba(255,255,255,.1)"); sw.addColorStop(1, "rgba(0,0,0,.4)");
    g.fillStyle = sw; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "source-over";
  };

  paint.aurora = function (g, w, h, rng, pal, k) {
    skyGradient(g, w, h, pal[0], shade(pal[1], -.2), pal[0]);
    stars(g, w, h, rng, 260 + k * 300, .85);
    g.globalCompositeOperation = "lighter";
    var bands = 2 + Math.round(k * 2);
    for (var b = 0; b < bands; b++) {
      var n = noise1(rng), c1 = pal[2 + (b % 3)], base = h * (.22 + rng() * .3), amp = h * (.08 + rng() * .1), len = h * (.18 + rng() * .22);
      var phase = rng() * 20, freq = 2.2 + rng() * 2;
      for (var x = 0; x < w; x += 3) {
        var t = x / w, y = base + (n(t * freq + phase) - .5) * amp * 2 + Math.sin(t * 6.283 + phase) * amp * .4;
        var a = .14 + .2 * n(t * 9 + phase * 2);
        var gr = g.createLinearGradient(0, y - len, 0, y + len * .15);
        gr.addColorStop(0, rgba(c1, 0)); gr.addColorStop(.75, rgba(c1, a)); gr.addColorStop(.95, rgba(shade(c1, .4), a * 1.6)); gr.addColorStop(1, rgba(c1, 0));
        g.fillStyle = gr; g.fillRect(x, y - len, 3, len * 1.15);
      }
    }
    g.globalCompositeOperation = "source-over";
    // snowy foreground with pines
    var ys = ridge(rng, w, h * .84, h * .08, 7);
    fillRidge(g, w, h, ys, rgba(shade(pal[0], -.3)));
    g.fillStyle = rgba(shade(pal[0], -.5));
    for (var p = 0; p < 30 + k * 40; p++) {
      var px = rng() * w, ph = h * (.04 + rng() * .08), py = ys[Math.round(px / w * (ys.length - 1))] + 6;
      g.beginPath(); g.moveTo(px, py - ph); g.lineTo(px - ph * .28, py + 4); g.lineTo(px + ph * .28, py + 4); g.closePath(); g.fill();
    }
    var lake = g.createLinearGradient(0, h * .9, 0, h);
    lake.addColorStop(0, "rgba(0,0,0,0)"); lake.addColorStop(1, "rgba(0,0,0,.55)");
    g.fillStyle = lake; g.fillRect(0, h * .85, w, h * .15);
  };

  paint.peaks = function (g, w, h, rng, pal, k) {
    skyGradient(g, w, h, pal[3], pal[0], pal[4]);
    var sx = w * (.2 + rng() * .6), sy = h * (.28 + rng() * .16);
    glow(g, sx, sy, w * .35, pal[4], .55);
    g.fillStyle = rgba(shade(pal[4], .5), .95); g.beginPath(); g.arc(sx, sy, w * .045, 0, 6.283); g.fill();
    var layers = 4 + Math.round(k * 3);
    for (var i = 0; i < layers; i++) {
      var t = i / (layers - 1), base = h * (.45 + t * .42), c = mix(rgbHex(along([pal[3], pal[2], pal[1], pal[0]], .2 + t * .8)), "#000000", t * .35);
      var ys = ridge(rng, w, base, h * (.32 - t * .18), 8);
      fillRidge(g, w, h, ys, rgba(c));
      var haze = g.createLinearGradient(0, base - h * .15, 0, h);
      haze.addColorStop(0, rgba(pal[4], 0)); haze.addColorStop(1, rgba(pal[4], .08 * (1 - t)));
      g.fillStyle = haze; g.fillRect(0, base - h * .15, w, h);
    }
  };

  paint.waves = function (g, w, h, rng, pal, k) {
    skyGradient(g, w, h, pal[0], pal[1]);
    var bands = 6 + Math.round(k * 6);
    for (var i = 0; i < bands; i++) {
      var t = i / bands, n = noise1(rng), base = h * (.18 + t * .9), amp = h * (.05 + rng() * .08), ph = rng() * 10;
      var c = along(pal.slice(1), (t + rng() * .15) % 1);
      g.beginPath(); g.moveTo(0, h);
      for (var x = 0; x <= w; x += 8) {
        var u = x / w, y = base + Math.sin(u * 4 + ph) * amp + (n(u * 3 + ph) - .5) * amp * 1.6;
        g.lineTo(x, y);
      }
      g.lineTo(w, h); g.closePath();
      var gr = g.createLinearGradient(0, base - amp, 0, base + h * .35);
      gr.addColorStop(0, rgba(shade(c, .18), .92)); gr.addColorStop(1, rgba(shade(c, -.45), .96));
      g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 40 * w / 1920; g.shadowOffsetY = -6 * w / 1920;
      g.fillStyle = gr; g.fill();
    }
    g.shadowColor = "transparent"; g.shadowBlur = 0; g.shadowOffsetY = 0;
  };

  paint.dunes = function (g, w, h, rng, pal, k) {
    skyGradient(g, w, h, pal[2], pal[4], pal[3]);
    var sx = w * (.15 + rng() * .7), sy = h * (.32 + rng() * .1);
    glow(g, sx, sy, w * .3, "#ffffff", .35);
    var layers = 4 + Math.round(k * 3);
    for (var i = 0; i < layers; i++) {
      var t = i / (layers - 1), base = h * (.48 + t * .42), n = noise1(rng), ph = rng() * 9, amp = h * (.1 - t * .03);
      var pts = [], fq = 1.3 + rng() * .8;
      for (var x = 0; x <= w; x += 6) pts.push([x, base - Math.abs(Math.sin((x / w) * fq * 3.14 + ph)) * amp - (n(x / w * 2 + ph) - .5) * amp]);
      var lit = along([pal[4], pal[3], pal[2], pal[1]], t), dark = shade(lit, -.38 - t * .2);
      g.beginPath(); g.moveTo(0, h); pts.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.lineTo(w, h); g.closePath();
      var gr = g.createLinearGradient(sx, 0, w - sx, 0);
      gr.addColorStop(0, rgba(lit)); gr.addColorStop(1, rgba(dark));
      g.fillStyle = gr; g.fill();
      // ripples
      g.strokeStyle = rgba(shade(lit, -.25), .18); g.lineWidth = 1.4 * w / 1920;
      for (var r = 0; r < 6 + k * 8; r++) {
        var ry = base + h * .03 + r * h * .012;
        g.beginPath();
        for (var rx = 0; rx <= w; rx += 12) { var yy = ry + Math.sin(rx / w * 18 + r + ph) * h * .004; rx ? g.lineTo(rx, yy) : g.moveTo(rx, yy); }
        g.stroke();
      }
    }
  };

  paint.nebula = function (g, w, h, rng, pal, k, scale) {
    skyGradient(g, w, h, pal[0], shade(pal[1], -.4));
    glow(g, w * (.3 + rng() * .4), h * (.3 + rng() * .4), w * .6, pal[2], .35);
    // fractal clouds, painted small and scaled up (cheap and naturally soft)
    var cw = Math.max(64, Math.round(w / (scale > .5 ? 6 : 3))), ch = Math.round(cw * h / w);
    var c = document.createElement("canvas"); c.width = cw; c.height = ch;
    var cg = c.getContext("2d"), img = cg.createImageData(cw, ch), d = img.data, n = noise2(rng), n2 = noise2(rng);
    var ox = rng() * 50, oy = rng() * 50, fq = 3.2 / cw;
    for (var y = 0; y < ch; y++) for (var x = 0; x < cw; x++) {
      var v = fbm(n, x * fq * 1.4 + ox, y * fq * 1.4 + oy, 5), m = fbm(n2, x * fq + oy, y * fq + ox, 4);
      v = Math.max(0, (v - .34) * 2); v = Math.min(1, v * v * 1.15);
      var col = along(pal.slice(1), m * 1.3 - .1), i4 = (y * cw + x) * 4;
      d[i4] = col[0]; d[i4 + 1] = col[1]; d[i4 + 2] = col[2]; d[i4 + 3] = Math.min(255, v * 255);
    }
    cg.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.globalCompositeOperation = "lighter";
    g.drawImage(c, 0, 0, w, h);
    g.globalCompositeOperation = "source-over";
    stars(g, w, h, rng, 500 + k * 700);
    for (var s = 0; s < 3 + k * 4; s++) { var x2 = rng() * w, y2 = rng() * h; glow(g, x2, y2, w * .02, "#ffffff", .6); }
  };

  paint.bokeh = function (g, w, h, rng, pal, k) {
    skyGradient(g, w, h, shade(pal[1], -.5), pal[0]);
    g.globalCompositeOperation = "lighter";
    var count = 40 + Math.round(k * 70);
    for (var i = 0; i < count; i++) {
      var r = (rng() * rng()) * w * .09 + w * .012, x = rng() * w, y = h * (.15 + rng() * .8), c = pal[2 + Math.floor(rng() * 3)];
      var gr = g.createRadialGradient(x, y, r * .2, x, y, r);
      var a = .05 + rng() * .18;
      gr.addColorStop(0, rgba(c, a)); gr.addColorStop(.82, rgba(c, a * 1.25)); gr.addColorStop(.92, rgba(shade(c, .35), a * 1.6)); gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
    }
    g.globalCompositeOperation = "source-over";
  };

  paint.prism = function (g, w, h, rng, pal, k) {
    var cell = w / (10 + Math.round(k * 10)), cols = Math.ceil(w / cell) + 2, rows = Math.ceil(h / cell) + 2, P = [];
    for (var y = 0; y < rows; y++) { P.push([]); for (var x = 0; x < cols; x++) P[y].push([(x - .5 + (rng() - .5) * .8) * cell, (y - .5 + (rng() - .5) * .8) * cell]); }
    var lx = rng(), ly = rng() * .5;
    function tri(a, b, c) {
      var cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3;
      var t = (cx / w) * .55 + (cy / h) * .45, col = along(pal, 1 - t);
      var d = Math.hypot(cx / w - lx, cy / h - ly), lift = Math.max(-.35, .25 - d * .5) + (rng() - .5) * .12;
      g.fillStyle = rgba(shade(col, lift)); g.strokeStyle = g.fillStyle; g.lineWidth = 1;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.closePath(); g.fill(); g.stroke();
    }
    for (var yy = 0; yy < rows - 1; yy++) for (var xx = 0; xx < cols - 1; xx++) {
      var p = P[yy][xx], q = P[yy][xx + 1], r = P[yy + 1][xx], s = P[yy + 1][xx + 1];
      if (rng() < .5) { tri(p, q, s); tri(p, s, r); } else { tri(p, q, r); tri(q, s, r); }
    }
  };

  paint.retro = function (g, w, h, rng, pal, k) {
    var hz = h * .62;
    skyGradient(g, w, hz, pal[0], pal[2], pal[1]);
    stars(g, w, h, rng, 120 + k * 200, .5);
    var sx = w * .5, sy = hz - h * .02, sr = h * .26;
    glow(g, sx, sy - sr * .3, sr * 2.4, pal[3], .45);
    var sg = g.createLinearGradient(0, sy - sr, 0, sy);
    sg.addColorStop(0, rgba(pal[4])); sg.addColorStop(1, rgba(pal[2]));
    g.save(); g.beginPath(); g.arc(sx, sy, sr, Math.PI, 0); g.closePath(); g.clip();
    g.fillStyle = sg; g.fillRect(sx - sr, sy - sr, sr * 2, sr);
    g.fillStyle = rgba(pal[1]);
    for (var i = 0; i < 7; i++) { var by = sy - sr * .55 + i * sr * .085, bh = (i + 1) * sr * .012; g.fillRect(sx - sr, by, sr * 2, bh); }
    g.restore();
    var mts = ridge(rng, w, hz - h * .05, h * .1, 7);
    fillRidge(g, w, hz + 2, mts, rgba(shade(pal[1], -.4)));
    var fg = g.createLinearGradient(0, hz, 0, h);
    fg.addColorStop(0, rgba(shade(pal[1], -.3))); fg.addColorStop(1, rgba(pal[0]));
    g.fillStyle = fg; g.fillRect(0, hz, w, h - hz);
    g.strokeStyle = rgba(pal[3], .75); g.lineWidth = 2 * w / 1920; g.shadowColor = rgba(pal[3]); g.shadowBlur = 12 * w / 1920;
    for (var v = -14; v <= 14; v++) { g.beginPath(); g.moveTo(sx + v * w * .012, hz); g.lineTo(sx + v * w * .16, h); g.stroke(); }
    for (var j = 1; j < 16; j++) { var yy = hz + (h - hz) * Math.pow(j / 15, 2.1); g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke(); }
    g.shadowBlur = 0; g.shadowColor = "transparent";
  };

  paint.orbs = function (g, w, h, rng, pal, k) {
    paint.mesh(g, w, h, rng, pal, .2);
    var count = 3 + Math.round(k * 4);
    for (var i = 0; i < count; i++) {
      var r = h * (.08 + rng() * .22), x = rng() * w, y = rng() * h, c = pal[2 + Math.floor(rng() * 3)];
      g.save();
      g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = r * .5; g.shadowOffsetY = r * .12;
      var body = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
      body.addColorStop(0, rgba(shade(c, .55), .9)); body.addColorStop(.6, rgba(c, .55)); body.addColorStop(1, rgba(shade(c, -.4), .75));
      g.fillStyle = body; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      g.restore();
      var hl = g.createRadialGradient(x - r * .38, y - r * .45, 0, x - r * .38, y - r * .45, r * .55);
      hl.addColorStop(0, "rgba(255,255,255,.55)"); hl.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = hl; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = Math.max(1, r * .015); g.stroke();
    }
  };

  // ---------------------------------------------------------------- finishing: vignette + grain

  var grainTile = null;
  function grain(g, w, h, amount) {
    if (!grainTile) {
      grainTile = document.createElement("canvas"); grainTile.width = grainTile.height = 160;
      var gg = grainTile.getContext("2d"), im = gg.createImageData(160, 160), r = mulberry(7);
      for (var i = 0; i < im.data.length; i += 4) { var v = r() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
      gg.putImageData(im, 0, 0);
    }
    g.save(); g.globalAlpha = amount; g.globalCompositeOperation = "overlay";
    g.fillStyle = g.createPattern(grainTile, "repeat"); g.fillRect(0, 0, w, h);
    g.restore();
  }
  function vignette(g, w, h) {
    var v = g.createRadialGradient(w / 2, h * .45, h * .35, w / 2, h / 2, w * .75);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.45)");
    g.fillStyle = v; g.fillRect(0, 0, w, h);
  }

  // ---------------------------------------------------------------- public API

  function palette(id) { for (var i = 0; i < PALETTES.length; i++) if (PALETTES[i][0] === id) return PALETTES[i]; return PALETTES[0]; }
  function style(id) { for (var i = 0; i < STYLES.length; i++) if (STYLES[i][0] === id) return STYLES[i]; return STYLES[0]; }
  function normalize(r) {
    r = r || {};
    return { style: style(r.style)[0], palette: palette(r.palette)[0], seed: (r.seed >>> 0) || 1,
             detail: /^(calm|balanced|rich)$/.test(r.detail) ? r.detail : "balanced",
             grain: /^(off|soft|film)$/.test(r.grain) ? r.grain : "soft",
             light: /^(dusk|day|night)$/.test(r.light) ? r.light : "dusk" };
  }
  function key(r) { r = normalize(r); return [r.style, r.palette, r.seed, r.detail, r.grain, r.light].join("|"); }
  function name(r) { r = normalize(r); return palette(r.palette)[1] + " " + style(r.style)[1]; }
  function random(base) {
    var r = normalize(base);
    r.seed = (Math.random() * 4294967295) >>> 0 || 1;
    return r;
  }
  function surprise() {
    return normalize({ style: STYLES[Math.floor(Math.random() * STYLES.length)][0], palette: PALETTES[Math.floor(Math.random() * PALETTES.length)][0],
                       seed: (Math.random() * 4294967295) >>> 0, detail: "balanced", grain: "soft", light: "dusk" });
  }

  // Paints a recipe onto a canvas of any size. Same recipe + same aspect = same picture.
  function render(canvas, recipe, width, height) {
    var r = normalize(recipe), w = width || canvas.width, h = height || canvas.height;
    canvas.width = w; canvas.height = h;
    var g = canvas.getContext("2d"), rng = mulberry(r.seed);
    var pal = lightPal(palette(r.palette)[2], r.light), k = { calm: 0, balanced: .5, rich: 1 }[r.detail];
    g.save();
    // painters think in 1920x1080 units for line widths; scale keeps thumbnails identical in shape
    paint[r.style](g, w, h, rng, pal, k, w / 1920);
    g.restore();
    if (r.style !== "prism") vignette(g, w, h);
    if (r.grain !== "off") grain(g, w, h, r.grain === "film" ? .16 : .07);
    return canvas;
  }

  var cache = {}, order = [];
  // A JPEG data URL of the recipe at the given size, remembered for the session.
  function url(recipe, w, h) {
    var k = key(recipe) + "@" + w + "x" + h;
    if (cache[k]) return cache[k];
    var c = render(document.createElement("canvas"), recipe, w, h);
    var out = c.toDataURL("image/jpeg", w >= 1280 ? .92 : .82);
    cache[k] = out; order.push(k);
    while (order.length > 40) delete cache[order.shift()];
    return out;
  }

  root.Studio = { PALETTES: PALETTES, STYLES: STYLES, DETAIL: DETAIL, GRAIN: GRAIN, LIGHT: LIGHT,
                  render: render, url: url, normalize: normalize, key: key, name: name, random: random, surprise: surprise };
})(window);
