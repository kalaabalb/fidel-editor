  // =====================================================================
  // EDITOR: document model and renderers
  // =====================================================================
  function $(id) { return document.getElementById(id); }
  function circ(x, y, r) { return "M" + (x - r) + " " + y + "a" + r + " " + r + " 0 1 0 " + (2 * r) + " 0a" + r + " " + r + " 0 1 0 " + (-2 * r) + " 0z"; }
  var ICONS = {
    heart: { n: "Heart", d: "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" },
    star: { n: "Star", d: "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" },
    circle: { n: "Disc", d: circ(12, 12, 10) },
    ring: { n: "Wheel", d: circ(12, 12, 10) + circ(12, 12, 6), eo: true },
    eye: { n: "Eye", d: "M12 5C7 5 2.73 8.11 1 12.5 2.73 16.89 7 20 12 20s9.27-3.11 11-7.5C21.27 8.11 17 5 12 5z" + circ(12, 12.5, 5) + circ(12, 12.5, 3), eo: true },
    crown: { n: "Crown", d: "M5 16L3 6l5.5 4L12 4l3.5 6L21 6l-2 10H5zM5 18h14v2H5z" },
    flame: { n: "Flame", d: "M12 2c.6 3.600 4.800 5.600 4.800 10.400A4.800 4.800 0 0 1 12 17.200a4.800 4.800 0 0 1-4.800-4.800c0-2 1-3.400 2-4.400.2 1.400.9 2.400 1.900 2.600C11.200 7.200 10.400 4.600 12 2z" },
    leaf: { n: "Leaf", d: "M20 4C10 4 4 10 4 17c0 1 .2 2 .5 2.800L6.600 18c.6.600 1.400 1 2.400 1C17 19 20 13 20 4z" },
    drop: { n: "Drop", d: "M12 2C8 8 5 11.500 5 15a7 7 0 0 0 14 0c0-3.500-3-7-7-13z" },
    cup: { n: "Coffee cup", d: "M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8zM17 10h1.500a2.500 2.500 0 0 1 0 5H17v-2h1.500a.5.5 0 0 0 0-1H17v-2z", s: "M8 2c-1 1.500 1 2.500 0 4M12 2c-1 1.500 1 2.500 0 4" },
    house: { n: "House", d: "M12 3L2 12h3v8h5v-6h4v6h5v-8h3L12 3z" },
    bolt: { n: "Bolt", d: "M13 2L4 14h6l-1 8 9-12h-6l1-8z" },
    sun: { n: "Sun", d: circ(12, 12, 5), s: "M12 1v3M12 20v3M1 12h3M20 12h3M4.200 4.200l2.100 2.100M17.700 17.700l2.100 2.100M4.200 19.800l2.100-2.100M17.700 6.300l2.100-2.100" },
    moon: { n: "Moon", d: "M21 12.800A9 9 0 1 1 11.200 3a7 7 0 0 0 9.800 9.800z" },
    paw: { n: "Paw", d: "M12 12c-3.500 0-6 3-6 5.500 0 1.800 1.400 2.500 2.800 2.500 1 0 1.900-.5 3.200-.5s2.200.5 3.200.5c1.400 0 2.800-.7 2.800-2.500 0-2.500-2.500-5.500-6-5.500z" + circ(5.500, 10, 2) + circ(9.500, 5.800, 2) + circ(14.500, 5.800, 2) + circ(18.500, 10, 2) },
    mountain: { n: "Mountain", d: "M2 20L9 7l4 7 3-4 6 10H2z" },
    cloud: { n: "Cloud", d: "M7 19a5 5 0 0 1-.5-9.980A6 6 0 0 1 18 9a4.500 4.500 0 0 1 0 10H7z" },
    arrow: { n: "Arrow", d: "M4 11h12l-5-5 1.400-1.400L20 12l-7.600 7.400L11 18l5-5H4z" },
    dumbbell: { n: "Dumbbell", d: "M2 9h2V7h2v10H4v-2H2V9zM18 7h2v2h2v6h-2v2h-2V7zM6 11h12v2H6z" },
    square: { n: "Square", d: "M3 3h18v18H3z" },
    diamond: { n: "Diamond", d: "M12 2l10 10-10 10L2 12z" },
    cross: { n: "Cross", d: "M10 2h4v8h8v4h-8v8h-4v-8H2v-4h8z" }
  };
  var ICON_CACHE = {};
  function iconPath(k) { var o = ICONS[k] || ICONS.star; if (!ICON_CACHE[k]) ICON_CACHE[k] = { d: new Path2D(o.d), s: o.s ? new Path2D(o.s) : null, eo: !!o.eo }; return ICON_CACHE[k]; }
  function drawIcon(g, k, cx, cy, size, color) {
    var ip = iconPath(k); g.save(); g.translate(cx - size / 2, cy - size / 2); g.scale(size / 24, size / 24);
    g.fillStyle = color; g.strokeStyle = color; g.lineWidth = 1.8; g.lineCap = "round"; g.lineJoin = "round";
    if (ip.eo) g.fill(ip.d, "evenodd"); else g.fill(ip.d);
    if (ip.s) g.stroke(ip.s); g.restore();
  }

  var CANVAS_SIZES = [["sq", "Square 1080", 1080, 1080], ["pt", "Portrait 1080×1350", 1080, 1350], ["st", "Story 1080×1920", 1080, 1920], ["ls", "Landscape 1920×1080", 1920, 1080], ["bn", "Banner 1500×500", 1500, 500], ["lg", "Logo 1000×1000", 1000, 1000]];
  var BGS = [
    { n: "Ink", kind: "grad", c1: "#1d2030", c2: "#07080c", ang: 160 },
    { n: "Paper", kind: "solid", c1: "#f3edde", c2: "#d8cfb8", ang: 0 },
    { n: "Midnight", kind: "grad", c1: "#143a7a", c2: "#050a1f", ang: 200 },
    { n: "Terracotta", kind: "grad", c1: "#d4552f", c2: "#5e1d0e", ang: 150 },
    { n: "Forest", kind: "grad", c1: "#0e6b3a", c2: "#03160c", ang: 170 },
    { n: "Gold", kind: "grad", c1: "#f4cf6a", c2: "#b6801f", ang: 150 },
    { n: "White", kind: "solid", c1: "#ffffff", c2: "#e6e6e6", ang: 0 },
    { n: "Black", kind: "solid", c1: "#050505", c2: "#202020", ang: 0 },
    { n: "Blueprint grid", kind: "grid", c1: "#134aa8", c2: "#2f6fd0", ang: 0 },
    { n: "Dots", kind: "dots", c1: "#f6f1e3", c2: "#cfc6ad", ang: 0 },
    { n: "Spotlight", kind: "radial", c1: "#3a3f5a", c2: "#0a0b10", ang: 0 },
    { n: "Transparent", kind: "none", c1: "#000000", c2: "#000000", ang: 0 }
  ];
  var ANIMS_LOGO = [["none", "None"], ["fade", "Fade in"], ["pop", "Pop in"], ["drop", "Drop in"], ["rise", "Rise"], ["slide", "Slide in"], ["type", "Typewriter"], ["spin", "Spin in"]];
  var ANIMS_ICON = [["none", "None"], ["fade", "Fade in"], ["pop", "Pop in"], ["drop", "Drop in"], ["slide", "Slide in"], ["spin", "Spin in"]];

  var DOC = null, HIST = [], HI = -1, SEL = null, TNOW = 0, PLAYING = false, LOOPING = true, DIRTY = true, EXPORTING = false, LASTTICK = 0;
  function newId() { return "l" + Math.random().toString(36).slice(2, 8); }
  function typeByKey(k) { for (var i = 0; i < TYPES.length; i++) if (TYPES[i].k === k) return TYPES[i]; return TYPES[1]; }
  function mkBase(type, name) { return { id: newId(), type: type, name: name, x: DOC.w / 2, y: DOC.h / 2, w: 400, h: 400, rot: 0, sc: 1, op: 1, blend: "source-over", start: 0, dur: DOC.dur, adur: 1.2, anim: "none", vis: true, lock: false }; }
  function mkStyled(style, wd) {
    var L = mkBase("styled", STY[style].name), w = Math.round(DOC.w * 0.86);
    L.word = wd || "selam"; L.style = style; L.pal = 0; L.mode = 0; L.font = "auto"; L.cut = true; L.w = w; L.h = Math.round(Math.min(DOC.h * 0.7, w * 0.55)); L.adur = Math.min(6, Math.max(3, STY[style].dur / 1700)); L.anim = "draw"; return L;
  }
  function mkLogo(wd) {
    var L = mkBase("logo", "Logo text"); L.word = wd || "selam"; L.font = "sansb"; L.color = "#ffffff"; L.size = Math.round(DOC.w * 0.24); L.track = 0; L.stretch = 1; L.outline = 0; L.outlineColor = "#000000"; L.strokeOnly = false;
    L.fall = -1; L.repl = -1; L.replIcon = "ring"; L.carve = -1; L.carveIcon = "heart"; L.carveSize = 0.45; L.perch = -1; L.perchIcon = "crown"; L.perchSize = 0.5; L.perchDx = 0; L.perchDy = 0; L.iconColor = ""; L.slice = false; L.sliceY = 0.5; L.sliceDx = 0.07; L.arc = 0; L.wave = 0; L.ext = 0; L.extColor = "#000000"; L.block = false; L.blockColor = "#e8b339"; L.blockPad = 0.08; L.grad = false; L.color2 = "#ff4d6d"; L.anim = "drop"; L.adur = 1.4; relayout(L); return L;
  }
  function mkIcon(k) { var L = mkBase("icon", ICONS[k].n); L.icon = k; L.color = "#ffffff"; L.w = L.h = Math.round(DOC.w * 0.26); L.anim = "pop"; L.adur = 0.8; return L; }

  // ---- logo text layout and drawing ----
  function logoGlyphs(L) {
    var T = typeByKey(L.font), txt = toFidel(L.word || ""), chars = Array.from(txt), sx = T.sx || 1, size = L.size, i, ws = [], xs = [], tot = 0;
    meas.font = (T.w || 800) + " " + size + "px " + (T.fam || FAM_SANS);
    for (i = 0; i < chars.length; i++) { ws.push(chars[i] === " " ? size * 0.32 : meas.measureText(chars[i]).width * sx); tot += ws[i]; }
    tot += L.track * Math.max(0, chars.length - 1); var x = -tot / 2;
    for (i = 0; i < chars.length; i++) { xs.push(x + ws[i] / 2); x += ws[i] + L.track; }
    return { chars: chars, ws: ws, xs: xs, tot: tot, T: T, size: size };
  }
  function relayout(L) { var G = logoGlyphs(L); L.w = Math.max(80, Math.round(G.tot + L.size * 0.9)); L.h = Math.round(L.size * 1.7); }
  function easeBounce(t) { var n1 = 7.5625, d1 = 2.75; if (t < 1 / d1) return n1 * t * t; if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75; if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375; return n1 * (t -= 2.625 / d1) * t + 0.984375; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function stag(p, i, n) { var s = n > 1 ? i / (n - 1) * 0.55 : 0; return clamp01((p - s) / 0.45); }
  function pose(anim, q, size) {
    var o = { a: 1, s: 1, dx: 0, dy: 0, r: 0 };
    if (anim === "fade") o.a = q; else if (anim === "pop") { o.s = q <= 0 ? 0 : backOut(q); o.a = q > 0 ? 1 : 0; }
    else if (anim === "drop") { o.dy = -(1 - easeBounce(q)) * size * 1.5; o.a = q > 0 ? 1 : 0; }
    else if (anim === "rise") { o.dy = (1 - easeOut(q)) * size * 0.8; o.a = q; }
    else if (anim === "slide") { o.dx = -(1 - easeOut(q)) * size * 1.1; o.a = q; }
    else if (anim === "type") o.a = q > 0 ? 1 : 0;
    else if (anim === "spin") { o.r = (1 - easeOut(q)) * -3.14; o.s = q; o.a = q; }
    return o;
  }
  function glyphPlace(L, G, i) {
    var size = L.size, dx = 0, dy = 0, rot = 0, x = G.xs[i];
    if (L.arc) { var th = L.arc * Math.PI * 0.9, R = G.tot / th, phi = x / R; dx = R * Math.sin(phi) - x; dy = R * (1 - Math.cos(phi)); rot = phi; }
    if (L.wave) dy += Math.sin(i * 0.95) * size * L.wave * 0.5;
    if (i === L.fall) { dy += size * 0.3; rot += 0.42; dx += size * 0.05; }
    return { dx: dx, dy: dy, rot: rot };
  }
  // ---- freehand path layers ----
  function mkPath(pts, color, lw) {
    var minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9; pts.forEach(function (p) { if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0]; if (p[1] < miny) miny = p[1]; if (p[1] > maxy) maxy = p[1]; });
    var L = mkBase("path", "Drawing"); L.x = Math.round((minx + maxx) / 2); L.y = Math.round((miny + maxy) / 2); L.w = Math.max(24, Math.round(maxx - minx + lw * 2)); L.h = Math.max(24, Math.round(maxy - miny + lw * 2));
    L.pts = pts.map(function (p) { return [Math.round((p[0] - L.x) * 10) / 10, Math.round((p[1] - L.y) * 10) / 10]; }); L.color = color; L.lw = lw; L.anim = "draw"; L.adur = 1.5; return L;
  }
  function pathLen(pts) { var s = 0, i; for (i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; }
  function tracePath(g, pts) {
    g.beginPath(); if (!pts.length) return; g.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 1) { g.lineTo(pts[0][0] + 0.01, pts[0][1]); return; }
    for (var i = 1; i < pts.length - 1; i++) { var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); }
    g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  }
  function pathD(pts) {
    if (!pts.length) return ""; var d = "M" + f1(pts[0][0]) + " " + f1(pts[0][1]); if (pts.length === 1) return d + "l.01 0";
    for (var i = 1; i < pts.length - 1; i++) d += "Q" + f1(pts[i][0]) + " " + f1(pts[i][1]) + " " + f1((pts[i][0] + pts[i + 1][0]) / 2) + " " + f1((pts[i][1] + pts[i + 1][1]) / 2);
    return d + "L" + f1(pts[pts.length - 1][0]) + " " + f1(pts[pts.length - 1][1]);
  }
  function f1(v) { return Math.round(v * 10) / 10; }
  function drawPath(g, L, tt) {
    var p = L.anim === "none" ? 1 : clamp01(tt / Math.max(0.1, L.adur)); if (L.anim === "fade") g.globalAlpha *= p;
    g.lineWidth = L.lw; g.strokeStyle = L.color; g.lineCap = "round"; g.lineJoin = "round"; tracePath(g, L.pts);
    if (L.anim === "draw") { var len = L._len || (L._len = pathLen(L.pts) * 1.04 + 4); g.setLineDash([len * easeOut(p), len + 10]); }
    g.stroke(); g.setLineDash([]);
  }
  function drawLogo(g, L, tt, W0, H0) { // g is translated to the layer center and scaled to doc units
    var G = logoGlyphs(L), n = G.chars.length, p = L.anim === "none" ? 1 : clamp01(tt / Math.max(0.1, L.adur)), size = L.size, T = G.T, skew = T.skew || 0, sx = T.sx || 1, i;
    var icol = L.iconColor || L.color, work = g, tmp = null;
    if (L.slice) { tmp = L._t || (L._t = mk(g.canvas.width, g.canvas.height)); if (tmp.width !== g.canvas.width || tmp.height !== g.canvas.height) { tmp.width = g.canvas.width; tmp.height = g.canvas.height; } work = tmp.getContext("2d"); work.setTransform(1, 0, 0, 1, 0, 0); work.clearRect(0, 0, tmp.width, tmp.height); var m = g.getTransform(); work.setTransform(m); }
    var cy = 0;
    for (i = 0; i < n; i++) {
      if (G.chars[i] === " ") continue;
      var q = stag(p, i, n), po = pose(L.anim, q, size), cx = G.xs[i], gp = glyphPlace(L, G, i), dx = po.dx + gp.dx, dy = po.dy + gp.dy, rot = po.r + gp.rot;
      if (po.a <= 0 || po.s <= 0) continue;
      work.save(); work.globalAlpha *= po.a; work.translate(cx + dx, cy + dy); work.rotate(rot);
      if (i === L.repl) { drawIcon(work, L.replIcon, 0, 0, size * 0.95 * po.s, icol); work.restore(); continue; }
      if (L.block) { var bw0 = G.ws[i] + size * L.blockPad * 2, bh0 = size * (1.05 + L.blockPad); work.fillStyle = L.blockColor; work.beginPath(); if (work.roundRect) work.roundRect(-bw0 / 2, -bh0 / 2, bw0, bh0, size * 0.14); else work.rect(-bw0 / 2, -bh0 / 2, bw0, bh0); work.fill(); }
      work.scale(po.s * sx, po.s * L.stretch); if (skew) work.transform(1, 0, -skew, 1, 0, 0);
      work.font = (T.w || 800) + " " + size + "px " + (T.fam || FAM_SANS); work.textAlign = "center"; work.textBaseline = "middle"; work.lineJoin = "round";
      if (L.ext > 0 && !L.strokeOnly) { work.fillStyle = L.extColor; for (var e = L.ext; e >= 1; e -= 1) work.fillText(G.chars[i], e * 0.7, e * 0.7); }
      if (L.outline > 0 || L.strokeOnly) { work.strokeStyle = L.strokeOnly ? L.color : L.outlineColor; work.lineWidth = Math.max(1, L.strokeOnly ? Math.max(2, L.outline || 5) : L.outline * 2); work.strokeText(G.chars[i], 0, 0); }
      if (!L.strokeOnly) { if (L.grad) { var gg = work.createLinearGradient(0, -size * 0.5, 0, size * 0.5); gg.addColorStop(0, L.color); gg.addColorStop(1, L.color2 || L.color); work.fillStyle = gg; } else work.fillStyle = L.color; work.fillText(G.chars[i], 0, 0); }
      work.restore();
    }
    if (L.carve >= 0 && L.carve < n && p >= 0.55) { work.save(); work.globalCompositeOperation = "destination-out"; var cp = glyphPlace(L, G, L.carve); work.translate(G.xs[L.carve] + cp.dx, cp.dy); work.rotate(cp.rot); drawIcon(work, L.carveIcon, 0, size * 0.02, size * L.carveSize, "#000"); work.restore(); }
    for (i = 0; i < n; i++) if (i === L.perch) {
      var q2 = stag(p, i, n), po2 = pose(L.anim, q2, size), s2 = size * L.perchSize; if (po2.a <= 0) break;
      work.save(); work.globalAlpha *= po2.a; var pp2 = glyphPlace(L, G, i); work.translate(G.xs[i] + pp2.dx + po2.dx, pp2.dy + po2.dy); work.rotate(pp2.rot); drawIcon(work, L.perchIcon, L.perchDx * size, -size * 0.4 - s2 * 0.42 + L.perchDy * size, s2 * Math.max(0.01, po2.s), icol); work.restore();
    }
    if (L.slice) {
      var cutY = (L.sliceY - 0.5) * size * 0.95, gap = size * 0.018, bw = L.w + size, bh = L.h + size;
      g.save(); g.beginPath(); g.rect(-bw / 2, cutY + gap, bw, bh); g.clip(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(tmp, 0, 0); g.restore();
      g.save(); g.beginPath(); g.rect(-bw / 2, -bh, bw, bh + cutY - gap); g.clip(); var m2 = g.getTransform(); g.setTransform(1, 0, 0, 1, 0, 0); g.translate(L.sliceDx * size * m2.a, 0); g.drawImage(tmp, 0, 0); g.restore();
    }
  }

  // ---- styled layers: each owns an offscreen canvas and its own engine state ----
  var CUT = { stitch: { g: 0.024 }, mosaic: { g: 0.02 }, henna: { g: 0.02 }, manuscript: { g: 0.012 }, gold: { g: 0.02 }, linocut: { g: 0.015 }, neon: { g: 0.12, light: 0.22 }, glass: { g: 0.03 }, led: { g: 0.05, light: 0.2 }, graffiti: { g: 0.08 }, water: { g: 0.03 }, blueprint: { g: 0.015 }, chalk: { g: 0.02 }, stone: { g: 0.015 }, wood: { g: 0.015 }, sand: { g: 0.03 }, fire: { g: 0.2, light: 0.07 }, frost: { g: 0.15, light: 0.08 }, stardust: { g: 0.2, light: 0.05 }, pixel: { g: 0.03 }, matrix: { g: 0.12, light: 0.35 } };
  function swapIn(L, rt) {
    var s = { styleKey: styleKey, palIdx: palIdx, modeIdx: modeIdx, typeKey: typeKey, word: word, S: S, P: P, LAY: LAY, cv: cv, ctx: ctx, W: W, H: H, DPR: DPR, bc: brickCache, fp: forceP };
    styleKey = L.style; palIdx = L.pal; modeIdx = L.mode; typeKey = L.font; word = toFidel(L.word || "a"); S = rt.S; P = rt.P; LAY = rt.LAY; cv = rt.cv; ctx = rt.ctx; W = L.w; H = L.h; DPR = rt.sc; brickCache = rt.bc || {}; forceP = null; return s;
  }
  function swapOut(s, rt) {
    rt.S = S; rt.P = P; rt.LAY = LAY; rt.bc = brickCache;
    styleKey = s.styleKey; palIdx = s.palIdx; modeIdx = s.modeIdx; typeKey = s.typeKey; word = s.word; S = s.S; P = s.P; LAY = s.LAY; cv = s.cv; ctx = s.ctx; W = s.W; H = s.H; DPR = s.DPR; brickCache = s.bc; forceP = s.fp;
  }
  function clr() { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.shadowBlur = 0; ctx.setLineDash([]); ctx.clearRect(0, 0, W, H); }
  function sigOf(L, sc) { return [L.style, L.pal, L.mode, L.font, L.word, L.w, L.h, L.cut ? 1 : 0, sc.toFixed(3)].join("|"); }
  function buildRT(L, sc, sig) {
    var rt = { sig: sig, cv: mk(L.w * sc, L.h * sc), S: null, P: null, LAY: null, bc: {}, lastP: -1, nocut: false }; rt.ctx = rt.cv.getContext("2d"); rt.sc = rt.cv.width / L.w; rt.oc = mk(rt.cv.width, rt.cv.height);
    var s = swapIn(L, rt), st = STY[L.style];
    try {
      LAY = null; st.setup(); clr(); st.frame(0, 0); rt.LAYv = LAY;
      var w = rt.cv.width, h = rt.cv.height;
      rt.b0 = ctx.getImageData(0, 0, w, h);
      if (LAY) {
        var cfg = CUT[L.style] || { g: 0.015 }, grow = Math.max(1.5, LAY.L.fs * cfg.g), m = mk(w, h), g = m.getContext("2d");
        g.setTransform(rt.sc, 0, 0, rt.sc, 0, 0); g.fillStyle = "#000"; g.strokeStyle = "#000"; g.lineJoin = "round"; g.lineWidth = grow * 2; drawLines(g, LAY.L, LAY.cx, LAY.cy, "stroke"); drawLines(g, LAY.L, LAY.cx, LAY.cy);
        var mm = m; if (cfg.light) { var m2 = mk(w, h), g2 = m2.getContext("2d"); if ("filter" in g2) g2.filter = "blur(" + (grow * 0.3 * rt.sc).toFixed(1) + "px)"; g2.drawImage(m, 0, 0); mm = m2; }
        var md = mm.getContext("2d").getImageData(0, 0, w, h).data; rt.ma = new Uint8Array(w * h); for (var i = 0; i < rt.ma.length; i++) rt.ma[i] = md[i * 4 + 3];
      } else rt.nocut = true;
    } finally { swapOut(s, rt); }
    return rt;
  }
  function stepStyled(L, rt, p, tms) {
    var s = swapIn(L, rt), st = STY[L.style], i;
    try {
      var rebuild = rt.lastP < 0 || p < rt.lastP - 1e-4 || p - rt.lastP > 0.15;
      if (rebuild) {
        LAY = null; st.setup(); var n = p > 0 ? Math.max(1, Math.ceil(p * 10)) : 0;
        if (n === 0) { clr(); st.frame(0, 0); } else for (i = 1; i <= n; i++) { var pp = p * i / n; clr(); st.frame(pp, pp * L.adur * 1000); }
      } else { clr(); st.frame(p, tms); }
      rt.lastP = p;
    } finally { swapOut(s, rt); }
  }
  function cutFrame(L, rt) {
    var w = rt.cv.width, h = rt.cv.height, id = rt.ctx.getImageData(0, 0, w, h), d = id.data, b = rt.b0.data, ma = rt.ma, cfg = CUT[L.style] || {}, th = cfg.light, i, j, m, a, mx, k, df;
    for (i = 0, j = 0; i < ma.length; i++, j += 4) {
      m = ma[i]; if (!m) { d[j + 3] = 0; continue; }
      if (th) { mx = Math.max(d[j], d[j + 1], d[j + 2]) / 255; a = (mx - th) / (1 - th); if (a <= 0) { d[j + 3] = 0; continue; } if (a > 1) a = 1; k = 1 / mx; d[j] = Math.min(255, d[j] * k); d[j + 1] = Math.min(255, d[j + 1] * k); d[j + 2] = Math.min(255, d[j + 2] * k); }
      else { df = Math.max(Math.abs(d[j] - b[j]), Math.abs(d[j + 1] - b[j + 1]), Math.abs(d[j + 2] - b[j + 2])) / 255; a = (df - 0.03) / 0.1; if (a <= 0) { d[j + 3] = 0; continue; } if (a > 1) a = 1; }
      d[j + 3] = Math.round(255 * a * m / 255);
    }
    rt.oc.getContext("2d").putImageData(id, 0, 0); return rt.oc;
  }
  function renderStyled(L, tt, slot, sc) {
    if (!L.word) return null;
    var rts = L._rt || (L._rt = {}), sig = sigOf(L, sc), rt = rts[slot];
    if (!rt || rt.sig !== sig) rt = rts[slot] = buildRT(L, sc, sig);
    var p = clamp01(tt / Math.max(0.2, L.adur));
    stepStyled(L, rt, p, tt * 1000);
    if (!L.cut || rt.nocut) return rt.cv;
    return cutFrame(L, rt);
  }

  // ---- background and composition ----
  function paintBg(g, k) {
    var B = DOC.bg, w = DOC.w * k, h = DOC.h * k; if (B.kind === "none") return;
    if (B.kind === "solid") { g.fillStyle = B.c1; g.fillRect(0, 0, w, h); return; }
    if (B.kind === "grad") { var a = B.ang * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), cxx = w / 2, cyy = h / 2, r = Math.abs(dx * w) / 2 + Math.abs(dy * h) / 2, gr = g.createLinearGradient(cxx - dx * r, cyy - dy * r, cxx + dx * r, cyy + dy * r); gr.addColorStop(0, B.c1); gr.addColorStop(1, B.c2); g.fillStyle = gr; g.fillRect(0, 0, w, h); return; }
    if (B.kind === "radial") { var rg = g.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h / 2, Math.max(w, h) * 0.7); rg.addColorStop(0, B.c1); rg.addColorStop(1, B.c2); g.fillStyle = rg; g.fillRect(0, 0, w, h); return; }
    g.fillStyle = B.kind === "grid" ? B.c1 : B.c1; g.fillRect(0, 0, w, h);
    if (B.kind === "dots") { g.fillStyle = B.c2; var st = 38 * k; for (var y = st / 2; y < h; y += st) for (var x = st / 2 + ((Math.round(y / st) % 2) * st / 2); x < w; x += st) { g.beginPath(); g.arc(x, y, 2.6 * k, 0, 6.283); g.fill(); } }
    if (B.kind === "grid") { g.strokeStyle = B.c2; g.globalAlpha = 0.5; g.lineWidth = Math.max(1, k); var s2 = 60 * k, v; g.beginPath(); for (v = 0; v < w; v += s2) { g.moveTo(v, 0); g.lineTo(v, h); } for (v = 0; v < h; v += s2) { g.moveTo(0, v); g.lineTo(w, v); } g.stroke(); g.globalAlpha = 1; }
  }
  function layerMods(L, tt) {
    if (L.type === "icon" && L.anim !== "none") { var q = clamp01(tt / Math.max(0.1, L.adur)); return pose(L.anim, q, Math.max(L.w, L.h)); }
    return { a: 1, s: 1, dx: 0, dy: 0, r: 0 };
  }
  function drawDoc(g, k, t, slot, lsc, opts) {
    opts = opts || {}; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    if (!opts.noBg) paintBg(g, k);
    DOC.layers.forEach(function (L) {
      if (!L.vis) return; var tt = t - L.start; if (tt < 0 || tt > L.dur) return;
      var mo = layerMods(L, tt); if (mo.a <= 0) return;
      g.save(); g.setTransform(k, 0, 0, k, 0, 0); g.translate(L.x + mo.dx, L.y + mo.dy); g.rotate(L.rot * Math.PI / 180 + mo.r); g.scale(L.sc * mo.s, L.sc * mo.s); g.globalAlpha = L.op * mo.a; g.globalCompositeOperation = L.blend || "source-over";
      if (L.type === "styled") { var c = renderStyled(L, tt, slot, lsc); if (c) g.drawImage(c, -L.w / 2, -L.h / 2, L.w, L.h); }
      else if (L.type === "logo") { var lc = L._c || (L._c = {}), key = slot, cvv = lc[key], pw = Math.round(L.w * k * L.sc), ph = Math.round(L.h * k * L.sc); pw = Math.max(2, Math.round(L.w * k)); ph = Math.max(2, Math.round(L.h * k));
        if (!cvv || cvv.width !== pw || cvv.height !== ph) cvv = lc[key] = mk(pw, ph);
        var lg = cvv.getContext("2d"); lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, pw, ph); lg.setTransform(k, 0, 0, k, pw / 2, ph / 2); lg.globalAlpha = 1; lg.globalCompositeOperation = "source-over";
        drawLogo(lg, L, tt); g.drawImage(cvv, -L.w / 2, -L.h / 2, L.w, L.h); }
      else if (L.type === "icon") { drawIcon(g, L.icon, 0, 0, L.w, L.color); }
      else if (L.type === "path") { drawPath(g, L, tt); }
      g.restore();
    });
    g.restore();
  }
