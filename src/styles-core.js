@ENGINE@
  var FAM = '"Noto Serif Ethiopic","Noto Sans Ethiopic",serif';
  var FAM_SANS = '"Noto Sans Ethiopic","Noto Serif Ethiopic",sans-serif';
  var TYPES = [
    { k: "auto", n: "Style default" },
    { k: "sansb", n: "Bold sans", w: 800, fam: FAM_SANS },
    { k: "sansr", n: "Regular sans", w: 500, fam: FAM_SANS },
    { k: "sansl", n: "Light sans", w: 300, fam: FAM_SANS },
    { k: "serifb", n: "Bold serif", w: 900, fam: FAM },
    { k: "serifl", n: "Light serif", w: 300, fam: FAM },
    { k: "abys", n: "Abyssinica (classic)", w: 400, fam: '"Abyssinica SIL","Noto Serif Ethiopic",serif' },
    { k: "ital", n: "Italic", w: 700, fam: FAM_SANS, skew: 0.22 },
    { k: "wide", n: "Wide", w: 800, fam: FAM_SANS, sx: 1.22 }
  ];
  var cv = document.createElement("canvas"), ctx = cv.getContext("2d");
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var W = 0, H = 0, DPR = 1, word = "", rawWord = "selam", styleKey = "stitch", raf = 0, t0 = 0, forceP = null, S = null, P = null;
  var typeKey = "auto", palIdx = 0, modeIdx = 0, LAY = null;

  // ---------- helpers ----------
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function hash(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function rgbOf(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function shade(hex, f) {
    var c = rgbOf(hex);
    function m(v) { return Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))); }
    return "rgb(" + m(c[0]) + "," + m(c[1]) + "," + m(c[2]) + ")";
  }
  function rgba(hex, a) { var c = rgbOf(hex); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  function lum(hex) { var c = rgbOf(hex); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function seg(p, a, b) { return clamp01((p - a) / (b - a)); }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function backOut(t) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function mk(w, h) { var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function layerWH(w, h) { var c = mk(w * DPR, h * DPR), g = c.getContext("2d"); g.setTransform(DPR, 0, 0, DPR, 0, 0); return { c: c, g: g }; }
  function layer() { return layerWH(W, H); }
  function put(l, x, y, w, h) { ctx.drawImage(l.c, x || 0, y || 0, w || W, h || H); }
  function pickType() { for (var i = 0; i < TYPES.length; i++) if (TYPES[i].k === typeKey) return TYPES[i]; return TYPES[0]; }
  var meas = mk(10, 10).getContext("2d");
  function fit(str, w, h, weight, fam, fill) {
    var T = pickType(); if (T.k !== "auto") { weight = T.w; fam = T.fam; }
    var sx = T.sx || 1, skew = T.skew || 0, lines = str.trim().split(/\s+/).filter(Boolean), maxW = 1;
    meas.font = weight + " 100px " + fam;
    lines.forEach(function (l) { maxW = Math.max(maxW, meas.measureText(l).width * sx); });
    var fs = Math.min(w * (fill || 0.86) / maxW * 100, h * (fill || 0.86) / (lines.length * 1.12), 700);
    return { lines: lines, fs: fs, lh: fs * 1.12, weight: weight, fam: fam, sx: sx, skew: skew };
  }
  function drawLines(g, L, cx, cy, mode) {
    g.font = L.weight + " " + L.fs + "px " + L.fam; g.textAlign = "center"; g.textBaseline = "middle";
    L.lines.forEach(function (ln, i) {
      var y = cy + (i - (L.lines.length - 1) / 2) * L.lh;
      if (L.sx !== 1 || L.skew) { g.save(); g.translate(cx, y); g.transform(L.sx, 0, -L.skew, 1, 0, 0); if (mode === "stroke") g.strokeText(ln, 0, 0); else g.fillText(ln, 0, 0); g.restore(); }
      else if (mode === "stroke") g.strokeText(ln, cx, y); else g.fillText(ln, cx, y);
    });
  }
  function textBB(L, cx, cy) {
    meas.font = L.weight + " " + L.fs + "px " + L.fam; var tw = 1; L.lines.forEach(function (l) { tw = Math.max(tw, meas.measureText(l).width * L.sx); });
    return { x0: cx - tw / 2, x1: cx + tw / 2, y0: cy - L.lines.length * L.lh / 2, y1: cy + L.lines.length * L.lh / 2 };
  }
  // Outline built from the filled letter shape (one clean line whatever the font's own contours are).
  function outline(L, cx, cy, lw, color) {
    var A = layer(), T = layer(), O = layer(), i, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    A.g.fillStyle = "#000"; drawLines(A.g, L, cx, cy);
    for (i = 0; i < 8; i++) {
      T.g.globalCompositeOperation = "source-over"; T.g.clearRect(0, 0, W, H); T.g.drawImage(A.c, 0, 0, W, H);
      T.g.globalCompositeOperation = "destination-out"; T.g.drawImage(A.c, dirs[i][0] * lw, dirs[i][1] * lw, W, H); O.g.drawImage(T.c, 0, 0, W, H);
    }
    O.g.globalCompositeOperation = "source-in"; O.g.fillStyle = color; O.g.fillRect(0, 0, W, H); O.g.globalCompositeOperation = "source-over"; return O;
  }
  function maskOf(str, w, h, weight, fam, fill) {
    var c = mk(w, h), g = c.getContext("2d"), L = fit(str, w, h, weight, fam, fill);
    g.fillStyle = "#fff"; drawLines(g, L, w / 2, h / 2 + L.fs * 0.03);
    return { c: c, g: g, w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data, L: L };
  }
  function cover(m, x, y) { x = x | 0; y = y | 0; if (x < 0 || y < 0 || x >= m.w || y >= m.h) return 0; return m.d[(y * m.w + x) * 4 + 3] / 255; }
  function bounds(m) {
    var l = m.w, r = 0, t = m.h, b = 0, x, y;
    for (y = 0; y < m.h; y += 3) for (x = 0; x < m.w; x += 3) if (m.d[(y * m.w + x) * 4 + 3] > 128) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
    return { l: l, r: r, t: t, b: b, w: Math.max(1, r - l), h: Math.max(1, b - t) };
  }
  function paperNoise(g, w, h, rgb, count, a) {
    var r = rng(11);
    for (var i = 0; i < count; i++) { g.fillStyle = "rgba(" + rgb + "," + (r() * a).toFixed(3) + ")"; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  }
  function ethCross(g, x, y, s, col) {
    g.fillStyle = col; g.fillRect(x - s * 0.12, y - s * 0.5, s * 0.24, s); g.fillRect(x - s * 0.5, y - s * 0.12, s, s * 0.24);
    [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].forEach(function (p) { g.beginPath(); g.arc(x + p[0] * s * 0.8, y + p[1] * s * 0.8, s * 0.11, 0, 6.283); g.fill(); });
    g.beginPath(); g.arc(x, y, s * 0.2, 0, 6.283); g.fill();
  }
  function roundRectPath(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r); g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
    g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r); g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath();
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function multi(stops, u) { // piecewise-linear value through an array of numbers
    if (stops.length === 1) return stops[0]; var x = clamp01(u) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)); return lerp(stops[i], stops[i + 1], x - i);
  }

  // ---------- the writer: centre-lines of the letters, written stroke by stroke ----------
  var wcache = { k: "", v: null };
  function buildWriter(L, cx, cy) {
    LAY = { L: L, cx: cx, cy: cy };
    var key = [word, typeKey, W, H, Math.round(L.fs), Math.round(cx), Math.round(cy)].join("|");
    if (wcache.k === key) { wcache.v.k = 0; return wcache.v; }
    var f = 2, w = Math.ceil(W / f), h = Math.ceil(H / f), c = mk(w, h), g = c.getContext("2d"), i, j, x, y;
    var L2 = { lines: L.lines, fs: L.fs / f, lh: L.lh / f, weight: L.weight, fam: L.fam, sx: L.sx, skew: L.skew };
    g.fillStyle = "#fff"; drawLines(g, L2, cx / f, cy / f);
    var d = g.getImageData(0, 0, w, h).data, B = new Uint8Array(w * h);
    for (i = 0; i < w * h; i++) B[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    var x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (B[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    x0 = Math.max(1, x0 - 1); y0 = Math.max(1, y0 - 1); x1 = Math.min(w - 2, x1 + 1); y1 = Math.min(h - 2, y1 + 1);
    // Zhang-Suen thinning
    var Sk = B.slice(), changed = true, iter = 0, step, del, idx;
    while (changed && iter++ < 90) {
      changed = false;
      for (step = 0; step < 2; step++) {
        del = [];
        for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
          idx = y * w + x; if (!Sk[idx]) continue;
          var p2 = Sk[idx - w], p3 = Sk[idx - w + 1], p4 = Sk[idx + 1], p5 = Sk[idx + w + 1], p6 = Sk[idx + w], p7 = Sk[idx + w - 1], p8 = Sk[idx - 1], p9 = Sk[idx - w - 1];
          var Bn = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (Bn < 2 || Bn > 6) continue;
          var A = (p2 === 0 && p3 === 1 ? 1 : 0) + (p3 === 0 && p4 === 1 ? 1 : 0) + (p4 === 0 && p5 === 1 ? 1 : 0) + (p5 === 0 && p6 === 1 ? 1 : 0) + (p6 === 0 && p7 === 1 ? 1 : 0) + (p7 === 0 && p8 === 1 ? 1 : 0) + (p8 === 0 && p9 === 1 ? 1 : 0) + (p9 === 0 && p2 === 1 ? 1 : 0);
          if (A !== 1) continue;
          if (step === 0) { if (p2 * p4 * p6 !== 0 || p4 * p6 * p8 !== 0) continue; } else { if (p2 * p4 * p8 !== 0 || p2 * p6 * p8 !== 0) continue; }
          del.push(idx);
        }
        if (del.length) { changed = true; for (j = 0; j < del.length; j++) Sk[del[j]] = 0; }
      }
    }
    // distance transform (half-width of the stroke at each skeleton pixel)
    var D = new Float32Array(w * h), BIG = 1e6;
    for (i = 0; i < w * h; i++) D[i] = B[i] ? BIG : 0;
    for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) { idx = y * w + x; if (D[idx]) D[idx] = Math.min(D[idx], D[idx - 1] + 1, D[idx - w] + 1, D[idx - w - 1] + 1.414, D[idx - w + 1] + 1.414); }
    for (y = h - 2; y > 0; y--) for (x = w - 2; x > 0; x--) { idx = y * w + x; if (D[idx]) D[idx] = Math.min(D[idx], D[idx + 1] + 1, D[idx + w] + 1, D[idx + w + 1] + 1.414, D[idx + w - 1] + 1.414); }
    // connected components of the filled shape
    var lab = new Int32Array(w * h).fill(-1), comps = [], stack, nb;
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
      idx = y * w + x; if (!B[idx] || lab[idx] >= 0) continue;
      var ci = comps.length, sx2 = 0, sy2 = 0, cnt = 0; stack = [idx]; lab[idx] = ci;
      while (stack.length) { var q = stack.pop(), qx = q % w, qy = (q / w) | 0; sx2 += qx; sy2 += qy; cnt++; for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { nb = (qy + dy) * w + qx + dx; if (qx + dx >= 0 && qx + dx < w && qy + dy >= 0 && qy + dy < h && B[nb] && lab[nb] < 0) { lab[nb] = ci; stack.push(nb); } } }
      comps.push({ id: ci, cx: sx2 / cnt * f, cy: sy2 / cnt * f, n: cnt });
    }
    var topLine = cy - (L.lines.length - 1) * L.lh / 2 - L.lh / 2;
    comps.forEach(function (cp) { cp.row = Math.max(0, Math.min(L.lines.length - 1, Math.floor((cp.cy - topLine) / L.lh))); });
    comps = comps.filter(function (cp) { return cp.n > 6; });
    comps.sort(function (a, b) { return a.row - b.row || a.cx - b.cx; });
    var dirs = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]], vis = new Uint8Array(w * h);
    function neigh(id, unvisitedOnly) { var r = [], ax = id % w, ay = (id / w) | 0, k, n2; for (k = 0; k < 8; k++) { n2 = (ay + dirs[k][1]) * w + ax + dirs[k][0]; if (Sk[n2] && (!unvisitedOnly || !vis[n2])) r.push(n2); } return r; }
    var X = [], Y = [], R = [], ST = [], CI = [];
    comps.forEach(function (cp, cpi) {
      var px = [], k; for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) { idx = y * w + x; if (Sk[idx] && lab[idx] === cp.id) px.push(idx); }
      var left = px.length;
      while (left > 0) {
        var start = -1, pre = -1, best = 1e12, sc, pass;
        for (pass = 0; pass < 3 && start < 0; pass++) {
          best = 1e12;
          for (k = 0; k < px.length; k++) {
            var id = px[k]; if (vis[id]) continue; var nbs = neigh(id, false), ok = false, pv = -1;
            if (pass === 0) { for (j = 0; j < nbs.length; j++) if (vis[nbs[j]]) { ok = true; pv = nbs[j]; break; } }
            else if (pass === 1) ok = nbs.length <= 1; else ok = true;
            if (!ok) continue; sc = ((id / w) | 0) * 1000 + id % w; if (sc < best) { best = sc; start = id; pre = pv; }
          }
        }
        if (start < 0) break;
        var path = []; if (pre >= 0) path.push(pre); path.push(start); vis[start] = 1; left--;
        var cur = start, dvx = 0, dvy = 0;
        while (true) {
          var cands = neigh(cur, true); if (!cands.length) break; var bi = -1, bs = -9;
          for (j = 0; j < cands.length; j++) { var ex = cands[j] % w - cur % w, ey = ((cands[j] / w) | 0) - ((cur / w) | 0), s2 = ex * dvx + ey * dvy + (ex === 0 || ey === 0 ? 0.2 : 0); if (s2 > bs) { bs = s2; bi = j; } }
          var nx = cands[bi]; dvx = nx % w - cur % w; dvy = ((nx / w) | 0) - ((cur / w) | 0); cur = nx; vis[cur] = 1; left--; path.push(cur);
        }
        if (path.length < 3) continue;
        var pts = path.map(function (id2) { return [id2 % w, (id2 / w) | 0, D[id2]]; }), sm = pts.map(function (p0, i2) {
          var a0 = Math.max(0, i2 - 2), b0 = Math.min(pts.length - 1, i2 + 2), sx3 = 0, sy3 = 0, sr = 0, n3 = 0, m2;
          for (m2 = a0; m2 <= b0; m2++) { sx3 += pts[m2][0]; sy3 += pts[m2][1]; sr += pts[m2][2]; n3++; } return [sx3 / n3, sy3 / n3, sr / n3];
        });
        sm.forEach(function (p0, i2) { X.push(p0[0] * f + f / 2); Y.push(p0[1] * f + f / 2); R.push((p0[2] + 0.2) * f); ST.push(i2 === 0 ? 1 : 0); CI.push(cpi); });
      }
    });
    var N = X.length, cum = new Float32Array(N), LIFT = 34;
    for (i = 1; i < N; i++) cum[i] = cum[i - 1] + (ST[i] ? LIFT : Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]));
    var total = Math.max(1, cum[N - 1] || 1), grid = {}, cs = 24;
    for (i = 0; i < N; i++) { var gk = ((X[i] / cs) | 0) + "," + ((Y[i] / cs) | 0); (grid[gk] = grid[gk] || []).push(i); }
    var wr = {
      N: N, X: X, Y: Y, R: R, ST: ST, CI: CI, cum: cum, total: total, comps: comps, k: 0,
      advance: function (dist, fn) { while (this.k < N && cum[this.k] <= dist) { var k = this.k; if (!ST[k] && k > 0) fn(X[k - 1], Y[k - 1], R[k - 1], X[k], Y[k], R[k], k, CI[k]); else fn(null, null, null, X[k], Y[k], R[k], k, CI[k]); this.k++; } },
      tip: function (dist) {
        var k = this.k - 1; if (k < 0) k = 0; if (k + 1 >= N) return { x: X[N - 1], y: Y[N - 1], r: R[N - 1], on: false };
        var t = clamp01((dist - cum[k]) / Math.max(0.001, cum[k + 1] - cum[k])); return { x: lerp(X[k], X[k + 1], t), y: lerp(Y[k], Y[k + 1], t), r: lerp(R[k], R[k + 1], t), on: !ST[k + 1] };
      },
      key: function (x, y) {
        var gx = (x / cs) | 0, gy = (y / cs) | 0, best = 1e12, bi = 0, ring, a, b, lst, q2;
        for (ring = 0; ring < 14; ring++) {
          for (a = -ring; a <= ring; a++) for (b = -ring; b <= ring; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== ring) continue; lst = grid[(gx + a) + "," + (gy + b)]; if (!lst) continue; for (q2 = 0; q2 < lst.length; q2++) { var dd = (X[lst[q2]] - x) * (X[lst[q2]] - x) + (Y[lst[q2]] - y) * (Y[lst[q2]] - y); if (dd < best) { best = dd; bi = lst[q2]; } } }
          if (best < 1e12 && Math.sqrt(best) < ring * cs) break;
        }
        return cum[bi] / total;
      }
    };
    wcache.k = key; wcache.v = wr; return wr;
  }
  function brushSeg(g, x0, y0, r0, x1, y1, r1, mul, add) {
    var r = r1 * mul + add; g.lineCap = "round"; g.lineJoin = "round";
    if (x0 === null) { g.beginPath(); g.arc(x1, y1, r, 0, 6.283); g.fill(); }
    else { g.lineWidth = Math.max(0.5, (r0 + r1) * mul + add * 2); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  }
  function revealed(C, M, tmp, alpha) {
    var g = tmp.g; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.drawImage(C.c, 0, 0, W, H);
    g.globalCompositeOperation = "destination-in"; g.drawImage(M.c, 0, 0, W, H); g.globalCompositeOperation = "source-over";
    if (alpha !== undefined) ctx.globalAlpha = alpha; put(tmp); ctx.globalAlpha = 1;
  }
  function curPal() { var a = STY[styleKey].pal; return a[palIdx % a.length]; }
  function sprite(color, size, a0) { // soft round glow
    var c = mk(size, size), g = c.getContext("2d"), rg = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2), cc = rgbOf(color);
    rg.addColorStop(0, "rgba(" + cc[0] + "," + cc[1] + "," + cc[2] + "," + (a0 === undefined ? 1 : a0) + ")"); rg.addColorStop(1, "rgba(" + cc[0] + "," + cc[1] + "," + cc[2] + ",0)"); g.fillStyle = rg; g.fillRect(0, 0, size, size); return c;
  }
  var STY = {};

  // ================= THREAD & TILE =================
  var clothCache = {};
  function clothTexture(base) {
    if (clothCache[base]) return clothCache[base];
    var s = 192, c = mk(s, s), x = c.getContext("2d"), r = rng(7), i, j, nz = lum(base) < 0.4 ? "255,255,255" : "90,70,40";
    x.fillStyle = base; x.fillRect(0, 0, s, s);
    for (i = 0; i < s; i += 2) for (j = 0; j < s; j += 2) if (((i + j) / 2) % 2 === 0) { x.fillStyle = "rgba(" + nz + ",0.07)"; x.fillRect(i, j, 2, 2); }
    for (i = 0; i < s; i += 2) { x.fillStyle = "rgba(" + nz + "," + (0.03 + r() * 0.06).toFixed(3) + ")"; x.fillRect(i, 0, 1, s); }
    for (j = 0; j < s; j += 2) { x.fillStyle = "rgba(" + nz + "," + (0.03 + r() * 0.06).toFixed(3) + ")"; x.fillRect(0, j, s, 1); }
    clothCache[base] = c; return c;
  }
  function stitchX(g, x, y, s, color, j) {
    var p = s * 0.14, w = s * 0.3, dark = shade(color, -0.32), light = shade(color, 0.38);
    g.lineCap = "round";
    g.strokeStyle = dark; g.lineWidth = w; g.beginPath(); g.moveTo(x + p + j[0], y + s - p + j[1]); g.lineTo(x + s - p + j[2], y + p + j[3]); g.stroke();
    g.strokeStyle = color; g.lineWidth = w * 0.78; g.beginPath(); g.moveTo(x + p + j[0], y + s - p + j[1]); g.lineTo(x + s - p + j[2], y + p + j[3]); g.stroke();
    g.strokeStyle = dark; g.lineWidth = w; g.beginPath(); g.moveTo(x + p + j[4], y + p + j[5]); g.lineTo(x + s - p + j[6], y + s - p + j[7]); g.stroke();
    g.strokeStyle = color; g.lineWidth = w * 0.8; g.beginPath(); g.moveTo(x + p + j[4], y + p + j[5]); g.lineTo(x + s - p + j[6], y + s - p + j[7]); g.stroke();
    g.strokeStyle = light; g.lineWidth = Math.max(1, w * 0.16); g.globalAlpha = 0.7;
    g.beginPath(); g.moveTo(x + p + 1 + j[4], y + p + j[5] - w * 0.12); g.lineTo(x + s - p - 1 + j[6], y + s - p + j[7] - w * 0.12); g.stroke(); g.globalAlpha = 1;
  }
  function stitchTent(g, x, y, s, color, j) {
    var p = s * 0.06, w = s * 0.62, dark = shade(color, -0.35), light = shade(color, 0.4); g.lineCap = "round";
    g.strokeStyle = dark; g.lineWidth = w; g.beginPath(); g.moveTo(x + p + j[0], y + s - p + j[1]); g.lineTo(x + s - p + j[2], y + p + j[3]); g.stroke();
    g.strokeStyle = color; g.lineWidth = w * 0.8; g.beginPath(); g.moveTo(x + p + j[0], y + s - p + j[1]); g.lineTo(x + s - p + j[2], y + p + j[3]); g.stroke();
    g.strokeStyle = light; g.globalAlpha = 0.6; g.lineWidth = Math.max(1, w * 0.14); g.beginPath(); g.moveTo(x + p + 1, y + s - p - w * 0.18); g.lineTo(x + s - p - 1, y + p - w * 0.18); g.stroke(); g.globalAlpha = 1;
  }
  function stitchBead(g, x, y, s, color, j) {
    var cx = x + s / 2 + j[0], cy = y + s / 2 + j[1], r = s * 0.44;
    g.fillStyle = "rgba(0,0,0,0.3)"; g.beginPath(); g.arc(cx + 1, cy + 1.5, r, 0, 6.283); g.fill();
    var rg = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r); rg.addColorStop(0, shade(color, 0.7)); rg.addColorStop(0.45, color); rg.addColorStop(1, shade(color, -0.45));
    g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.fill();
    g.fillStyle = "rgba(255,255,255,0.85)"; g.beginPath(); g.arc(cx - r * 0.38, cy - r * 0.42, Math.max(0.8, r * 0.16), 0, 6.283); g.fill();
  }
  function stitchThread(g, s, w, color) {
    g.lineCap = "round"; g.strokeStyle = shade(color, -0.35); g.lineWidth = w; g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); g.stroke();
    g.strokeStyle = color; g.lineWidth = w * 0.78; g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); g.stroke();
    g.strokeStyle = shade(color, 0.55); g.globalAlpha = 0.7; g.lineWidth = Math.max(1, w * 0.18); g.beginPath(); g.moveTo(s[0] - 1, s[1] - 1); g.lineTo(s[2] - 1, s[3] - 1); g.stroke(); g.globalAlpha = 1;
  }
  STY.stitch = { name: "Embroidery", dur: 8000, modes: ["Cross", "Tent", "Beads", "Satin"],
    about: "A needle and thread work live on cloth. The tibeb borders go in first, then the letters, in the technique you pick: cross-stitch, tent stitch, beadwork or satin stitch.",
    pal: [
      { n: "Traditional", sw: ["#b3122f", "#1d2a8a"], cloth: "#f2ecdc", black: "#1a1a22", z1: "#b3122f", z2: "#0b8a5f", dot: "#1d2a8a", edge: "#1d2a8a", fill: "#b3122f", spark: "#e39a00" },
      { n: "Green gold red", sw: ["#078930", "#fcdd09"], cloth: "#f6f1e3", black: "#1b1b1b", z1: "#e11d2e", z2: "#078930", dot: "#d9b400", edge: "#078930", fill: "#fcdd09", spark: "#e11d2e" },
      { n: "Indigo", sw: ["#274690", "#14213d"], cloth: "#f4f1ea", black: "#14213d", z1: "#274690", z2: "#14213d", dot: "#576ca8", edge: "#14213d", fill: "#274690", spark: "#8fa5e6" },
      { n: "Neon on black", sw: ["#ff4d8d", "#27e0c3"], cloth: "#17171f", black: "#e8e8f0", z1: "#ff4d8d", z2: "#27e0c3", dot: "#ffd23f", edge: "#ff4d8d", fill: "#27e0c3", spark: "#ffd23f" }
    ],
    setup: function () {
      P = curPal(); var mode = modeIdx % 4;
      var cell = Math.max(5, Math.min(12, Math.floor(Math.min(W / 84, H / 46))));
      var cols = Math.floor((W - cell * 2) / cell), rows = Math.floor((H - cell * 2) / cell);
      var x0 = Math.floor((W - cols * cell) / 2), y0 = Math.floor((H - rows * cell) / 2);
      var bandRows = 6, innerRows = rows - bandRows * 2 - 2, border = [], lets = [], x, y, k, zz = [0, 1, 2, 1];
      var m = maskOf(word, cols * 4, innerRows * 4, 900, FAM_SANS, 0.96), qs = cell / 4;
      LAY = { L: { lines: m.L.lines, fs: m.L.fs * qs, lh: m.L.lh * qs, weight: m.L.weight, fam: m.L.fam, sx: m.L.sx, skew: m.L.skew }, cx: x0 + cols * cell / 2, cy: y0 + 7 * cell + innerRows * cell / 2 + m.L.fs * qs * 0.03 };
      function pb(cx, cy, col) { border.push({ k: 0, x: cx, y: cy, c: col }); }
      for (x = 0; x < cols; x++) {
        [0, rows - 1].forEach(function (ry) { if (x % 3 !== 2) pb(x, ry, P.black); });
        pb(x, 1 + zz[x % 4], P.z1); pb(x, 1 + zz[(x + 2) % 4], P.z2); pb(x, rows - 2 - zz[x % 4], P.z1); pb(x, rows - 2 - zz[(x + 2) % 4], P.z2);
        if (x % 2 === 0) { pb(x, 5, P.dot); pb(x, rows - 6, P.dot); }
      }
      if (mode < 3) {
        var on = [];
        for (y = 0; y < innerRows; y++) { on[y] = []; for (x = 0; x < cols; x++) { var s = 0; for (k = 0; k < 16; k++) s += cover(m, x * 4 + (k & 3), y * 4 + (k >> 2)); on[y][x] = s / 16 > 0.4; } }
        for (y = 0; y < innerRows; y++) for (x = 0; x < cols; x++) {
          if (!on[y][x]) continue;
          var edge = !(on[y - 1] && on[y - 1][x]) || !(on[y + 1] && on[y + 1][x]) || !on[y][x - 1] || !on[y][x + 1];
          lets.push({ k: mode, x: x, y: 7 + y, c: edge ? P.edge : ((x + y) % 5 === 0 ? P.spark : P.fill) });
        }
        lets.sort(function (a, b) { return a.x - b.x || a.y - b.y; });
      } else {
        var sc = cell / 4, ox = x0, oy = y0 + 7 * cell, ang = 1.12, dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, mw = m.w, mh = m.h, Dg = Math.hypot(mw, mh) / 2, stp = 3.1, o, t;
        var nch = Math.max(1, Array.from(word.replace(/\s+/g, "")).length), cols3 = [P.fill, P.edge, P.spark];
        for (o = -Dg; o <= Dg; o += stp) {
          var inRun = false, sx0 = 0, sy0 = 0, ex = 0, ey = 0;
          for (t = -Dg; t <= Dg + 1; t += 1) {
            var px = mw / 2 + dx * t + nx * o, py = mh / 2 + dy * t + ny * o, inside = cover(m, px, py) > 0.5 && t <= Dg;
            if (inside && !inRun) { inRun = true; sx0 = px; sy0 = py; }
            if (inside) { ex = px; ey = py; }
            if (!inside && inRun) { inRun = false; if (Math.hypot(ex - sx0, ey - sy0) > 3) { var mx = (sx0 + ex) / 2; lets.push({ k: 3, mx: mx, my: (sy0 + ey) / 2, s: [ox + sx0 * sc, oy + sy0 * sc, ox + ex * sc, oy + ey * sc], c: cols3[Math.min(nch - 1, Math.floor(mx / (mw / nch))) % 3] }); } }
          }
        }
        lets.sort(function (a, b) { return a.mx - b.mx || a.my - b.my; });
      }
      border.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
      var A = layer(); A.g.fillStyle = A.g.createPattern(clothTexture(P.cloth), "repeat"); A.g.fillRect(0, 0, W, H);
      A.g.strokeStyle = lum(P.cloth) < 0.4 ? "rgba(255,255,255,0.25)" : "rgba(60,45,20,0.3)"; A.g.strokeRect(x0 - cell * 0.8, y0 - cell * 0.8, cols * cell + cell * 1.6, rows * cell + cell * 1.6);
      S = { cells: border.concat(lets), done: 0, A: A, cell: cell, x0: x0, y0: y0, jr: rng(5), mode: mode };
    },
    frame: function (p, t) {
      var n = S.cells.length, target = Math.floor(p * n), j, k, g = S.A.g, cell = S.cell;
      while (S.done < target) {
        var c = S.cells[S.done++]; j = []; for (k = 0; k < 8; k++) j.push((S.jr() - 0.5) * cell * 0.06);
        if (c.k === 3) stitchThread(g, c.s, cell * 0.9, c.c);
        else if (c.k === 1) stitchTent(g, S.x0 + c.x * cell, S.y0 + c.y * cell, cell, c.c, j);
        else if (c.k === 2) stitchBead(g, S.x0 + c.x * cell, S.y0 + c.y * cell, cell, c.c, j);
        else stitchX(g, S.x0 + c.x * cell, S.y0 + c.y * cell, cell, c.c, j);
      }
      put(S.A);
      var dk = lum(P.cloth) < 0.4, vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, dk ? "rgba(0,0,0,0.45)" : "rgba(40,25,5,0.3)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      var wood = ctx.createLinearGradient(0, 0, W, H); wood.addColorStop(0, "#c58f55"); wood.addColorStop(0.5, "#8d5b2c"); wood.addColorStop(1, "#b07c45");
      ctx.strokeStyle = wood; ctx.lineWidth = 14; ctx.strokeRect(7, 7, W - 14, H - 14); ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 1.5; ctx.strokeRect(14.5, 14.5, W - 29, H - 29);
      if (S.done > 0 && S.done < n) {
        var c2 = S.cells[S.done - 1], px = c2.k === 3 ? c2.s[2] : S.x0 + c2.x * cell + cell / 2, py = c2.k === 3 ? c2.s[3] : S.y0 + c2.y * cell + cell / 2, bob = Math.sin(t / 55) * 2, L = cell * 7;
        var ex = px + L * 0.62, ey = py - L * 0.78 + bob;
        ctx.strokeStyle = c2.c; ctx.lineWidth = Math.max(1.5, cell * 0.22); ctx.lineCap = "round"; ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.moveTo(ex, ey); ctx.quadraticCurveTo(ex + 90, ey + 60, W - 40, H - 36); ctx.stroke(); ctx.globalAlpha = 1;
        var ng = ctx.createLinearGradient(px, py, ex, ey); ng.addColorStop(0, "#9aa3ad"); ng.addColorStop(0.5, "#f4f7fa"); ng.addColorStop(1, "#8b94a0");
        ctx.strokeStyle = ng; ctx.lineWidth = Math.max(2, cell * 0.3); ctx.beginPath(); ctx.moveTo(px, py + bob); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.fillStyle = "#14151b"; ctx.beginPath(); ctx.ellipse(ex - 1, ey + 1, 1.6, 4, 0.65, 0, 6.283); ctx.fill();
      }
    } };

  STY.mosaic = { name: "Mosaic", dur: 7000,
    about: "Tesserae are laid one by one: the dark ground first, then the letter tiles follow the pen strokes of each letter.",
    pal: [
      { n: "Terracotta", sw: ["#c8452c", "#1f7a78"], c: ["#c8452c", "#e2a52f", "#1f7a78"], out: "#f1e6cb", base: "#1e1814", bg: ["#3a302b", "#41362f", "#352c28", "#4a3c33", "#2f2824"] },
      { n: "Marine", sw: ["#1f6fb2", "#49b6d6"], c: ["#1f6fb2", "#49b6d6", "#e8f4f8"], out: "#f4ecd0", base: "#0b1a2b", bg: ["#16324f", "#1b3b5c", "#122a44", "#21476b", "#0f2237"] },
      { n: "Byzantine", sw: ["#d4a017", "#0f7a4a"], c: ["#d4a017", "#0f7a4a", "#8c1c2b"], out: "#fff2c4", base: "#14101f", bg: ["#2a2340", "#312a4a", "#251f3a", "#38305a", "#1f1a30"] },
      { n: "Marble", sw: ["#f4f1ea", "#9a9488"], c: ["#f4f1ea", "#cfc8bb", "#9a9488"], out: "#1c1c1c", base: "#161616", bg: ["#2b2b2b", "#333333", "#262626", "#3a3a3a", "#202020"] }
    ],
    setup: function () {
      P = curPal(); var m = maskOf(word, W, H, 900, FAM_SANS, 0.88), r = rng(3), s = Math.max(5, Math.round(Math.min(W, H * 1.4) / 120)), tiles = [], wr = buildWriter(m.L, W / 2, H / 2 + m.L.fs * 0.03);
      for (var y = 0; y < H + s; y += s) for (var x = 0; x < W + s; x += s) {
        var cx = x + s / 2 + (r() - 0.5) * s * 0.18, cy = y + s / 2 + (r() - 0.5) * s * 0.18, inG = cover(m, cx, cy) > 0.5, col, key;
        if (inG) {
          var nb = cover(m, cx - s, cy) > 0.5 && cover(m, cx + s, cy) > 0.5 && cover(m, cx, cy - s) > 0.5 && cover(m, cx, cy + s) > 0.5;
          col = nb ? P.c[Math.floor(vnoise(x / (s * 7), y / (s * 7)) * 3.2) % 3] : P.out; key = 0.3 + 0.69 * wr.key(cx, cy) + r() * 0.01;
        } else { if (r() < 0.12) continue; col = P.bg[(r() * P.bg.length) | 0]; key = r() * 0.4; }
        tiles.push({ x: cx, y: cy, rot: (r() - 0.5) * 0.4, ss: s * (inG ? 0.88 : 0.84), col: col, g: inG, k: key });
      }
      tiles.sort(function (a, b) { return a.k - b.k; });
      var A = layer(); A.g.fillStyle = P.base; A.g.fillRect(0, 0, W, H); S = { tiles: tiles, done: 0, A: A };
    },
    frame: function (p) {
      var g = S.A.g, T;
      while (S.done < S.tiles.length && S.tiles[S.done].k <= p) {
        T = S.tiles[S.done++]; g.save(); g.translate(T.x, T.y); g.rotate(T.rot);
        g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(-T.ss / 2 + 1, -T.ss / 2 + 1.5, T.ss, T.ss); g.fillStyle = T.col; g.fillRect(-T.ss / 2, -T.ss / 2, T.ss, T.ss);
        g.fillStyle = "rgba(255,255,255," + (T.g ? 0.22 : 0.06) + ")"; g.fillRect(-T.ss / 2, -T.ss / 2, T.ss, T.ss * 0.18); g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(-T.ss / 2, T.ss * 0.32, T.ss, T.ss * 0.18); g.restore();
      }
      put(S.A);
      if (p < 0.99 && S.done > 0) { var c = S.tiles[S.done - 1]; ctx.strokeStyle = "rgba(255,240,200,0.9)"; ctx.lineWidth = 2; ctx.strokeRect(c.x - c.ss * 0.7, c.y - c.ss * 0.7, c.ss * 1.4, c.ss * 1.4); }
    } };

  STY.henna = { name: "Henna", dur: 9000,
    about: "A henna cone draws the vines, then writes each letter stroke by stroke in thick paste, and a texture of dots dries into it.",
    pal: [
      { n: "Henna on warm skin", sw: ["#4b1b0d", "#e4b98d"], bg: ["#f0d3ae", "#d9a979"], ink: "#4b1b0d", hi: "#e8b88c", nz: "120,70,30" },
      { n: "Burgundy on pale", sw: ["#7a1f2b", "#f2dccb"], bg: ["#f7e9dc", "#ecd2bb"], ink: "#7a1f2b", hi: "#e8a0a8", nz: "140,90,80" },
      { n: "White henna", sw: ["#f4efe6", "#4a2e20"], bg: ["#5a3a2a", "#3b2418"], ink: "#f4efe6", hi: "#a89a88", nz: "255,255,255" },
      { n: "Jagua blue", sw: ["#1c2340", "#d9b894"], bg: ["#e8d5bf", "#cfae8a"], ink: "#1c2340", hi: "#8d97c8", nz: "100,80,60" }
    ],
    setup: function () {
      P = curPal(); var r = rng(41), i, B = layer(), g = B.g, bg = g.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, P.bg[0]); bg.addColorStop(1, P.bg[1]); g.fillStyle = bg; g.fillRect(0, 0, W, H); paperNoise(g, W, H, P.nz, Math.round(W * H / 50), 0.12);
      var m = maskOf(word, W, H, 900, FAM_SANS, 0.7), L = m.L, pts = [], tries = 0, mb = bounds(m), cy = H / 2 + L.fs * 0.03, wr = buildWriter(L, W / 2, cy);
      while (pts.length < 2600 && tries++ < 40000) { var x = r() * W, y = r() * H; if (cover(m, x, y) > 0.5 && cover(m, x - 5, y) > 0.5 && cover(m, x + 5, y) > 0.5) pts.push([x, y, 0.8 + r() * 1.4, wr.key(x, y)]); }
      pts.sort(function (a, b) { return a[3] - b[3]; });
      function vine(yc, dir) {
        var v = [], x1 = W * 0.94, x;
        for (x = W * 0.06; x <= x1; x += 4) v.push([x, yc + Math.sin(x / 34) * 9 * dir + Math.sin(x / 91) * 6]);
        for (var a = 0; a < 5.2; a += 0.12) { var rr = 22 * (1 - a / 6); v.push([x1 + 2 + Math.cos(a * dir - 1.5) * rr, yc + Math.sin(x1 / 34) * 9 * dir + Math.sin(a * dir - 1.5) * rr - 16 * dir]); }
        return v;
      }
      S = { B: B, L: L, wr: wr, pts: pts, WR: layer(), O: outline(L, W / 2, cy, Math.max(2, L.fs * 0.02), P.ink), vines: [vine(Math.max(34, mb.t - H * 0.1), 1), vine(Math.min(H - 34, mb.b + H * 0.1), -1)] };
    },
    frame: function (p) {
      put(S.B); var i, k; ctx.strokeStyle = P.ink; ctx.fillStyle = P.ink; ctx.lineCap = "round"; ctx.lineJoin = "round";
      var vp = ease(seg(p, 0, 0.35));
      S.vines.forEach(function (v, vi) {
        var n = Math.floor(v.length * vp); if (n < 2) return;
        ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(v[0][0], v[0][1]); for (i = 1; i < n; i++) ctx.lineTo(v[i][0], v[i][1]); ctx.stroke();
        for (i = 8; i < Math.min(n, v.length - 40); i += 9) {
          var up = ((i / 9) | 0) % 2 ? 1 : -1, d = vi ? -1 : 1, lx = v[i][0], ly = v[i][1], sz = 12 + (i % 5);
          ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo(lx + 6, ly + up * d * sz * 1.2, lx + sz * 1.4, ly + up * d * sz * 0.9); ctx.quadraticCurveTo(lx + sz * 0.3, ly + up * d * sz * 0.2, lx, ly); ctx.fill();
        }
      });
      var dist = seg(p, 0.12, 0.88) * S.wr.total, g = S.WR.g; g.fillStyle = P.ink; g.strokeStyle = P.ink;
      S.wr.advance(dist, function (x0, y0, r0, x1, y1, r1) { brushSeg(g, x0, y0, r0, x1, y1, r1, 1, 0.8); });
      put(S.WR);
      var prog = dist / S.wr.total, np = 0; while (np < S.pts.length && S.pts[np][3] <= prog - 0.03) np++;
      ctx.fillStyle = P.hi; ctx.globalAlpha = 0.55; for (k = 0; k < np; k++) { var q = S.pts[k]; ctx.beginPath(); ctx.arc(q[0], q[1], q[2], 0, 6.283); ctx.fill(); } ctx.globalAlpha = 1;
      ctx.globalAlpha = seg(p, 0.86, 1); put(S.O); ctx.globalAlpha = 1;
      if (p < 0.88 && p > 0.1) { var tp = S.wr.tip(dist); ctx.fillStyle = "#c9a86a"; ctx.strokeStyle = "#7a5a2a"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(tp.x, tp.y); ctx.lineTo(tp.x + 16, tp.y - 44); ctx.lineTo(tp.x + 34, tp.y - 38); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.globalAlpha = 0.5 * seg(p, 0, 0.2); ctx.lineWidth = 1.4; ctx.setLineDash([2, 9]); ctx.strokeRect(14, 14, W - 28, H - 28); ctx.setLineDash([]); ctx.globalAlpha = 1;
    } };

  // ================= SCRIBE'S DESK =================
  function charWidth(L, c) { meas.font = L.weight + " " + L.fs + "px " + L.fam; return meas.measureText(c).width * L.sx; }
  function glyphAt(g, L, ch, x, y) { g.save(); g.translate(x, y); g.transform(L.sx, 0, -L.skew, 1, 0, 0); g.fillText(ch, 0, 0); g.restore(); }
  STY.manuscript = { name: "Manuscript", dur: 10000,
    about: "A quill writes the word stroke by stroke in ink, the first letter in red, inside a red frame with Ethiopian crosses.",
    pal: [
      { n: "Parchment", sw: ["#17120e", "#a3201f"], paper: ["#ead9ad", "#d8be86"], ink: "#17120e", acc: "#a3201f", frame: "#9c1f1f", stain: "120,80,30" },
      { n: "Blue ink on vellum", sw: ["#1d2b4a", "#b23a1e"], paper: ["#f3ecd8", "#e1d5b4"], ink: "#1d2b4a", acc: "#b23a1e", frame: "#b23a1e", stain: "130,100,50" },
      { n: "Gold on night", sw: ["#e9c46a", "#d1495b"], paper: ["#2b2320", "#171210"], ink: "#e9c46a", acc: "#d1495b", frame: "#c9a227", stain: "0,0,0", dark: true },
      { n: "Green papyrus", sw: ["#1f3d2b", "#8c2f1b"], paper: ["#d9d3a0", "#c2ba7d"], ink: "#1f3d2b", acc: "#8c2f1b", frame: "#8c2f1b", stain: "90,90,30" }
    ],
    setup: function () {
      P = curPal(); var r = rng(21), i, B = layer(), g = B.g, F = layer(), fg = F.g;
      var bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, P.paper[0]); bg.addColorStop(1, P.paper[1]); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      paperNoise(g, W, H, P.dark ? "255,255,255" : "110,80,40", Math.round(W * H / 40), P.dark ? 0.05 : 0.11);
      for (i = 0; i < 9; i++) { var sx = r() * W, sy = r() * H, sr = 60 + r() * 200, sg = g.createRadialGradient(sx, sy, 0, sx, sy, sr); sg.addColorStop(0, "rgba(" + P.stain + "," + (0.07 + r() * 0.09).toFixed(3) + ")"); sg.addColorStop(1, "rgba(" + P.stain + ",0)"); g.fillStyle = sg; g.fillRect(sx - sr, sy - sr, sr * 2, sr * 2); }
      g.strokeStyle = P.dark ? "rgba(255,255,255,0.05)" : "rgba(90,60,30,0.10)"; g.lineWidth = 1; for (var ly = H * 0.1; ly < H * 0.92; ly += 26) { g.beginPath(); g.moveTo(W * 0.07, ly); g.lineTo(W * 0.93, ly); g.stroke(); }
      var ed = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7); ed.addColorStop(0, "rgba(0,0,0,0)"); ed.addColorStop(1, "rgba(30,15,0," + (P.dark ? 0.5 : 0.4) + ")"); g.fillStyle = ed; g.fillRect(0, 0, W, H);
      var mI = Math.max(14, Math.min(W, H) * 0.045); fg.strokeStyle = P.frame; fg.lineWidth = 3; fg.strokeRect(mI, mI, W - mI * 2, H - mI * 2); fg.strokeStyle = P.ink; fg.lineWidth = 1; fg.strokeRect(mI + 8, mI + 8, W - mI * 2 - 16, H - mI * 2 - 16);
      var cs = Math.min(26, mI * 1.1);
      [[mI + 8, mI + 8], [W - mI - 8, mI + 8], [mI + 8, H - mI - 8], [W - mI - 8, H - mI - 8]].forEach(function (q) { ethCross(fg, q[0], q[1], cs, P.frame); }); ethCross(fg, W / 2, mI + 8, cs * 0.8, P.ink); ethCross(fg, W / 2, H - mI - 8, cs * 0.8, P.ink);
      var L = fit(word, W - mI * 4, H - mI * 5, 700, FAM, 0.9), ink = layer(), ig = ink.g, redX1 = 0;
      ig.font = L.weight + " " + L.fs + "px " + L.fam; ig.textAlign = "left"; ig.textBaseline = "middle";
      L.lines.forEach(function (ln, li) {
        var chars = Array.from(ln), widths = chars.map(function (c) { return charWidth(L, c); }), total = widths.reduce(function (a, b) { return a + b; }, 0), x = (W - total) / 2, y = H * 0.47 + (li - (L.lines.length - 1) / 2) * L.lh;
        if (li === 0) redX1 = x + widths[0] + 2;
        ig.font = L.weight + " " + L.fs + "px " + L.fam;
        chars.forEach(function (c, ci) { ig.fillStyle = ci === 0 && li === 0 ? P.acc : P.ink; ig.globalAlpha = 0.55; glyphAt(ig, L, c, x + 0.8, y + 0.6); ig.globalAlpha = 1; glyphAt(ig, L, c, x, y); x += widths[ci]; });
      });
      ig.globalCompositeOperation = "destination-out"; for (i = 0; i < W * H / 55; i++) { ig.fillStyle = "rgba(0,0,0," + (0.25 + r() * 0.6).toFixed(2) + ")"; ig.fillRect(r() * W, r() * H, 1 + r() * 1.5, 1 + r() * 1.5); }
      S = { B: B, F: F, ink: ink, WR: layer(), L: L, mI: mI, redX1: redX1, wr: buildWriter(L, W / 2, H * 0.47) };
    },
    frame: function (p) {
      put(S.B); ctx.globalAlpha = ease(seg(p, 0, 0.08)); put(S.F); ctx.globalAlpha = 1;
      var dist = seg(p, 0.06, 0.9) * S.wr.total, g = S.WR.g, wr = S.wr;
      wr.advance(dist, function (x0, y0, r0, x1, y1, r1, k, ci) { var cp = wr.comps[ci]; var red = cp.row === 0 && cp.cx < S.redX1; g.fillStyle = g.strokeStyle = red ? P.acc : P.ink; brushSeg(g, x0, y0, r0, x1, y1, r1, 0.97, 0.4); });
      var fade = seg(p, 0.9, 0.99), op = P.dark ? "source-over" : "multiply";
      ctx.globalCompositeOperation = op; ctx.globalAlpha = 1 - fade; put(S.WR); ctx.globalAlpha = fade; put(S.ink); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (p < 0.92) {
        var tp = wr.tip(dist), qx = tp.x, qy = tp.y, len = 150; ctx.save(); ctx.lineCap = "round";
        ctx.strokeStyle = "#5a4630"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(qx + len * 0.45, qy - len * 0.9); ctx.stroke();
        ctx.fillStyle = "#efe4cb"; ctx.strokeStyle = "#8a7350"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(qx + len * 0.18, qy - len * 0.36); ctx.bezierCurveTo(qx + len * 0.9, qy - len * 0.6, qx + len * 0.8, qy - len * 1.3, qx + len * 0.45, qy - len * 0.95); ctx.bezierCurveTo(qx + len * 0.42, qy - len * 0.7, qx + len * 0.3, qy - len * 0.5, qx + len * 0.18, qy - len * 0.36); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      ctx.globalAlpha = seg(p, 0.94, 1); ctx.fillStyle = P.dark ? "#c9a227" : "#5b3a1e"; ctx.font = 'italic 16px Georgia, "Times New Roman", serif'; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillText(rawWord, W / 2, H - S.mI * 1.5 - 4); ctx.globalAlpha = 1;
    } };

  STY.gold = { name: "Gold icon", dur: 9000,
    about: "A halo opens, then a fine brush loaded with metal writes each letter stroke by stroke. The fill settles in and catches the light.",
    pal: [
      { n: "Gold on lapis", sw: ["#f2cf72", "#1b2a66"], bg: ["#1b2a66", "#05070f"], m: ["#8a5a12", "#f2cf72", "#b8802a", "#7a4b0b"], ring: "#f4d06e", line: "#f6d98a" },
      { n: "Silver on black", sw: ["#e5e9ee", "#1a1d24"], bg: ["#2a2f3a", "#06070a"], m: ["#6c7480", "#f4f7fb", "#a9b2bf", "#5b626d"], ring: "#d9dee6", line: "#f1f4f8" },
      { n: "Copper on teal", sw: ["#d9824b", "#0e4a4a"], bg: ["#0e4a4a", "#031414"], m: ["#8c4a22", "#f0a46a", "#c06a35", "#7a3a16"], ring: "#e8a070", line: "#f3b588" },
      { n: "Gold on crimson", sw: ["#f2cf72", "#7a1424"], bg: ["#7a1424", "#1d0309"], m: ["#8a5a12", "#f6d98a", "#b8802a", "#7a4b0b"], ring: "#f4d06e", line: "#f6d98a" }
    ],
    setup: function () {
      P = curPal(); var r = rng(8), B = layer(), g = B.g, bg = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, Math.max(W, H) * 0.7);
      bg.addColorStop(0, P.bg[0]); bg.addColorStop(1, P.bg[1]); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      for (var i = 0; i < 90; i++) { g.fillStyle = rgba(P.ring, (0.1 + r() * 0.4).toFixed(2)); g.fillRect(r() * W, r() * H, 1.4, 1.4); }
      var L = fit(word, W * 0.82, H * 0.6, 900, FAM_SANS, 0.9), cy = H / 2 + L.fs * 0.03, gg = ctx.createLinearGradient(W * 0.2, H * 0.25, W * 0.8, H * 0.75);
      gg.addColorStop(0, P.m[0]); gg.addColorStop(0.35, P.m[1]); gg.addColorStop(0.65, P.m[2]); gg.addColorStop(1, P.m[3]);
      S = { B: B, L: L, cy: cy, WR: layer(), wr: buildWriter(L, W / 2, cy), gold: gg };
    },
    frame: function (p) {
      put(S.B); var cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.44 * ease(seg(p, 0, 0.25)), L = S.L, i;
      if (R > 2) {
        var hg = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R); hg.addColorStop(0, rgba(P.ring, 0.34)); hg.addColorStop(1, rgba(P.ring, 0)); ctx.fillStyle = hg; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = rgba(P.ring, 0.85); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke(); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, R * 0.93, 0, 6.283); ctx.stroke();
        for (i = 0; i < 48; i++) { var a = i / 48 * 6.283; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 1.02, cy + Math.sin(a) * R * 1.02); ctx.lineTo(cx + Math.cos(a) * R * (1.1 + (i % 2) * 0.08), cy + Math.sin(a) * R * (1.1 + (i % 2) * 0.08)); ctx.stroke(); }
      }
      var dist = seg(p, 0.1, 0.8) * S.wr.total, g = S.WR.g; g.strokeStyle = g.fillStyle = S.gold;
      S.wr.advance(dist, function (x0, y0, r0, x1, y1, r1) { brushSeg(g, x0, y0, r0, x1, y1, r1, 0.98, 0.5); });
      ctx.globalAlpha = 1 - seg(p, 0.84, 0.94) * 0.0; put(S.WR);
      ctx.globalAlpha = seg(p, 0.78, 0.92); ctx.fillStyle = S.gold; drawLines(ctx, L, cx, S.cy);
      var s = seg(p, 0.88, 1), sx = -0.2 + 1.4 * s, sh = ctx.createLinearGradient(W * 0.1, H * 0.2, W * 0.9, H * 0.8);
      sh.addColorStop(clamp01(sx - 0.1), "rgba(255,255,255,0)"); sh.addColorStop(clamp01(sx), "rgba(255,248,220,0.9)"); sh.addColorStop(clamp01(sx + 0.1), "rgba(255,255,255,0)");
      ctx.fillStyle = sh; if (s > 0 && s < 1) { ctx.globalAlpha = 1; drawLines(ctx, L, cx, S.cy); } ctx.globalAlpha = 1;
      if (p < 0.82) { var tp = S.wr.tip(dist); var gl = ctx.createRadialGradient(tp.x, tp.y, 0, tp.x, tp.y, 26); gl.addColorStop(0, "rgba(255,245,200,0.95)"); gl.addColorStop(1, "rgba(255,220,120,0)"); ctx.fillStyle = gl; ctx.fillRect(tp.x - 26, tp.y - 26, 52, 52); }
      var m = Math.max(12, Math.min(W, H) * 0.04), fl = seg(p, 0.05, 0.3);
      ctx.globalAlpha = fl; ctx.strokeStyle = P.ring; ctx.lineWidth = 2; ctx.strokeRect(m, m, W - m * 2, H - m * 2); ctx.lineWidth = 1; ctx.strokeRect(m + 7, m + 7, W - m * 2 - 14, H - m * 2 - 14);
      ethCross(ctx, W / 2, m + 7, 20, P.ring); [[m + 7, m + 7], [W - m - 7, m + 7], [m + 7, H - m - 7], [W - m - 7, H - m - 7]].forEach(function (q) { ethCross(ctx, q[0], q[1], 14, P.ring); }); ctx.globalAlpha = 1;
    } };

  STY.linocut = { name: "Linocut", dur: 8000,
    about: "A pencil writes the letters first, then the carved block is pressed down twice: a red print, then the black one over it.",
    pal: [
      { n: "Black & red", sw: ["#12141a", "#d8402a"], ink: "#12141a", paper: "#e9edf0", red: "#d8402a" },
      { n: "Indigo & ochre", sw: ["#1b2447", "#d98e1f"], ink: "#1b2447", paper: "#efe6d0", red: "#d98e1f" },
      { n: "Forest & pink", sw: ["#16311f", "#e0537a"], ink: "#16311f", paper: "#f3ece4", red: "#e0537a" },
      { n: "White on black", sw: ["#f2f2f2", "#e5484d"], ink: "#f2f2f2", paper: "#101114", red: "#e5484d", dark: true }
    ],
    setup: function () {
      P = curPal(); var r = rng(17), i, B = layer(), g = B.g;
      g.fillStyle = P.paper; g.fillRect(0, 0, W, H); paperNoise(g, W, H, P.dark ? "255,255,255" : "60,70,80", Math.round(W * H / 90), 0.13);
      var m = Math.max(14, Math.min(W, H) * 0.04); g.fillStyle = P.ink; g.fillRect(m, m, W - m * 2, H - m * 2); g.fillStyle = P.paper; g.fillRect(m + 12, m + 12, W - m * 2 - 24, H - m * 2 - 24);
      g.fillStyle = P.ink; var tw = 18;
      for (i = m + 12; i < W - m - 24; i += tw) { g.beginPath(); g.moveTo(i, m + 12); g.lineTo(i + tw / 2, m + 12 + tw * 0.7); g.lineTo(i + tw, m + 12); g.fill(); g.beginPath(); g.moveTo(i, H - m - 12); g.lineTo(i + tw / 2, H - m - 12 - tw * 0.7); g.lineTo(i + tw, H - m - 12); g.fill(); }
      var L = fit(word, W - m * 5, H - m * 6, 900, FAM_SANS, 0.9), red = layer(), rg = red.g;
      rg.fillStyle = P.red; drawLines(rg, L, W / 2 + L.fs * 0.035, H / 2 + L.fs * 0.045); rg.globalCompositeOperation = "destination-out"; rg.strokeStyle = "#000"; rg.lineWidth = 2;
      for (var hy = 0; hy < H; hy += 7) { rg.beginPath(); rg.moveTo(0, hy); rg.lineTo(W, hy + 3); rg.stroke(); }
      var blk = layer(), bg = blk.g; bg.fillStyle = P.ink; drawLines(bg, L, W / 2, H / 2); bg.globalCompositeOperation = "destination-out"; bg.lineCap = "round";
      for (i = 0; i < W * H / 260; i++) { var x = r() * W, y = r() * H, a = -0.35 + (r() - 0.5) * 0.3, len = L.fs * (0.04 + r() * 0.12); bg.strokeStyle = "rgba(0,0,0," + (0.7 + r() * 0.3) + ")"; bg.lineWidth = 1 + r() * 2.6; bg.beginPath(); bg.moveTo(x, y); bg.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); bg.stroke(); }
      for (i = 0; i < W * H / 500; i++) { bg.fillStyle = "rgba(0,0,0,0.9)"; bg.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
      S = { B: B, red: red, blk: blk, L: L, PEN: layer(), wr: buildWriter(L, W / 2, H / 2), pen: outline(L, W / 2, H / 2, 1.6, P.dark ? "#aaaaaa" : "#4a4d58") };
    },
    frame: function (p) {
      put(S.B); var op = P.dark ? "source-over" : "multiply", dist = seg(p, 0.02, 0.3) * S.wr.total, g = S.PEN.g;
      g.strokeStyle = g.fillStyle = P.dark ? "rgba(200,200,200,0.8)" : "rgba(60,64,74,0.8)";
      S.wr.advance(dist, function (x0, y0, r0, x1, y1, r1) { g.lineWidth = 2; g.lineCap = "round"; if (x0 !== null) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } });
      var penA = 1 - seg(p, 0.5, 0.62); ctx.globalAlpha = penA; put(S.PEN); ctx.globalAlpha = penA * seg(p, 0.3, 0.4); put(S.pen); ctx.globalAlpha = 1;
      if (p < 0.34) { var tp = S.wr.tip(dist); ctx.strokeStyle = "#e0b04a"; ctx.lineWidth = 7; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(tp.x, tp.y); ctx.lineTo(tp.x + 30, tp.y - 60); ctx.stroke(); ctx.strokeStyle = "#333"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tp.x, tp.y); ctx.lineTo(tp.x + 5, tp.y - 10); ctx.stroke(); }
      function stamp(l, t) {
        if (t <= 0) return; var e = ease(t), s = 1 + 0.16 * (1 - e);
        ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.globalCompositeOperation = op; ctx.globalAlpha = Math.min(1, e * 1.4); put(l, -W / 2, -H / 2); ctx.restore();
      }
      stamp(S.red, seg(p, 0.42, 0.58)); stamp(S.blk, seg(p, 0.66, 0.84));
    } };

  // ================= LIGHT LAB =================
  var brickCache = {};
  function bricks(tint) {
    var key = W + "x" + H + tint.join(","); if (brickCache[key]) return brickCache[key];
    var l = layer(), g = l.g, r = rng(9); g.fillStyle = "#0d0a0c"; g.fillRect(0, 0, W, H); var bw = 64, bh = 26;
    for (var y = 0, row = 0; y < H; y += bh, row++) for (var x = -(row % 2) * bw / 2; x < W; x += bw) { var v = 26 + r() * 22; g.fillStyle = "rgb(" + Math.max(0, v + tint[0]) + "," + Math.max(0, v + tint[1]) + "," + Math.max(0, v + tint[2]) + ")"; g.fillRect(x + 2, y + 2, bw - 4, bh - 4); }
    var vg = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.75)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    brickCache = {}; brickCache[key] = l.c; return l.c;
  }
  STY.neon = { name: "Neon", dur: 8000, live: true,
    about: "A neon bender at work: the frame lights around its edge, then a glowing glass tube is bent along the center line of each letter, stroke by stroke.",
    pal: [
      { n: "Cyan & magenta", sw: ["#17e6ff", "#ff2d95"], tube: "#17e6ff", frame: "#ff2d95", tint: [14, -4, -2] },
      { n: "Green & orange", sw: ["#39ff88", "#ff8a1f"], tube: "#39ff88", frame: "#ff8a1f", tint: [-4, 10, -2] },
      { n: "Pink & blue", sw: ["#ff5fa8", "#3d7bff"], tube: "#ff5fa8", frame: "#3d7bff", tint: [6, -4, 10] },
      { n: "Amber & red", sw: ["#ffc247", "#ff3b3b"], tube: "#ffc247", frame: "#ff3b3b", tint: [12, 4, -4] }
    ],
    setup: function () {
      P = curPal(); var L = fit(word, W * 0.84, H * 0.78, 800, FAM_SANS, 0.88);
      S = { L: L, wr: buildWriter(L, W / 2, H / 2), path: new Path2D(), lw: Math.max(3.5, L.fs * 0.045) };
    },
    frame: function (p, t) {
      ctx.drawImage(bricks(P.tint), 0, 0, W, H);
      var flick = p < 1 ? 0.8 + 0.2 * (Math.sin(t * 0.09) * Math.sin(t * 0.041) > -0.3 ? 1 : 0) : ((Math.sin(t / 90) > 0.992 || (t / 1000 % 6.5) < 0.1) ? 0.55 : 1);
      var pw = W * 0.9, ph = H * 0.86, px = (W - pw) / 2, py = (H - ph) / 2, per = (pw + ph) * 2, d = ease(seg(p, 0, 0.25)), lw = S.lw;
      function tube(draw, color, w, dash) {
        [[w * 2.6, 40, 0.3], [w * 1.6, 20, 0.7], [w, 8, 1]].forEach(function (q) { ctx.save(); ctx.globalAlpha = q[2] * flick; ctx.lineJoin = "round"; ctx.lineCap = "round"; if (dash) ctx.setLineDash([dash, 1e6]); ctx.strokeStyle = color; ctx.shadowColor = color; ctx.shadowBlur = q[1]; ctx.lineWidth = q[0]; draw(); ctx.restore(); });
        ctx.save(); ctx.globalAlpha = flick; ctx.strokeStyle = "#f8ffff"; ctx.lineWidth = Math.max(1.2, w * 0.3); ctx.lineJoin = "round"; ctx.lineCap = "round"; if (dash) ctx.setLineDash([dash, 1e6]); draw(); ctx.restore();
      }
      if (d > 0) tube(function () { roundRectPath(ctx, px, py, pw, ph, 26); ctx.stroke(); }, P.frame, 5, d < 1 ? d * per : 0);
      var dist = seg(p, 0.18, 0.92) * S.wr.total, path = S.path;
      S.wr.advance(dist, function (x0, y0, r0, x1, y1) { if (x0 === null) path.moveTo(x1, y1); else path.lineTo(x1, y1); });
      tube(function () { ctx.stroke(path); }, P.tube, lw, 0);
      if (p < 0.94) { var tp = S.wr.tip(dist), gl = ctx.createRadialGradient(tp.x, tp.y, 0, tp.x, tp.y, 24); gl.addColorStop(0, "rgba(255,255,255,0.95)"); gl.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = gl; ctx.fillRect(tp.x - 24, tp.y - 24, 48, 48); }
    } };

  STY.glass = { name: "Stained glass", dur: 7000,
    about: "The lead lines are set first, then the pieces of colored glass light up one by one, following the strokes of the letters.",
    pal: [
      { n: "Jewel", sw: ["#e63950", "#2f7de1"], hues: [352, 38, 152, 214, 276], bg: 230 },
      { n: "Flag colors", sw: ["#078930", "#fcdd09"], hues: [140, 52, 4], bg: 200 },
      { n: "Ocean", sw: ["#1fb6d6", "#3f5fd8"], hues: [180, 200, 220, 245, 160], bg: 215 },
      { n: "Sunset", sw: ["#ff7a3d", "#c43fa8"], hues: [10, 28, 46, 320, 345], bg: 280 }
    ],
    setup: function () {
      P = curPal(); var q = 2, w = Math.ceil(W / q), h = Math.ceil(H / q), m = maskOf(word, w, h, 900, FAM_SANS, 0.9), r = rng(5);
      var gp = [], bp = [], tries = 0, ms = Math.max(9, Math.min(w, h) / 17), minG = ms * 0.8, minB = ms * 1.7, j;
      function ok(list, x, y, md) { for (var k = 0; k < list.length; k++) { var dx = list[k][0] - x, dy = list[k][1] - y; if (dx * dx + dy * dy < md * md) return false; } return true; }
      while (tries++ < 9000) { var x = r() * w, y = r() * h; if (cover(m, x, y) > 0.5) { if (gp.length < 400 && ok(gp, x, y, minG)) gp.push([x, y]); } else if (bp.length < 260 && ok(bp, x, y, minB)) bp.push([x, y]); }
      var cc = gp.map(function () { return "hsl(" + P.hues[(r() * P.hues.length) | 0] + "," + Math.round(68 + r() * 18) + "%," + Math.round(38 + r() * 20) + "%)"; });
      var bc = bp.map(function () { return "hsl(" + Math.round(P.bg + r() * 30 - 8) + ",42%," + Math.round(13 + r() * 12) + "%)"; });
      var lab = new Int32Array(w * h), px2, py2;
      for (py2 = 0; py2 < h; py2++) for (px2 = 0; px2 < w; px2++) {
        var inG = cover(m, px2, py2) > 0.5, list = inG ? gp : bp, best = 1e9, bi = 0;
        for (j = 0; j < list.length; j++) { var dx = list[j][0] - px2, dy = list[j][1] - py2, dd = dx * dx + dy * dy; if (dd < best) { best = dd; bi = j; } }
        lab[py2 * w + px2] = inG ? bi : 10000 + bi;
      }
      var out = mk(w, h), og = out.getContext("2d"), img = og.createImageData(w, h), skel = mk(w, h), sg = skel.getContext("2d"), simg = sg.createImageData(w, h), cache = {};
      function rgbCss(css) { if (cache[css]) return cache[css]; var t = mk(1, 1).getContext("2d"); t.fillStyle = css; t.fillRect(0, 0, 1, 1); var d = t.getImageData(0, 0, 1, 1).data; return (cache[css] = [d[0], d[1], d[2]]); }
      var gpix = gp.map(function () { return []; }), bpix = bp.map(function () { return []; });
      for (py2 = 0; py2 < h; py2++) for (px2 = 0; px2 < w; px2++) {
        var idx = py2 * w + px2, l = lab[idx], rgb, lead = false;
        if (px2 + 1 < w && lab[idx + 1] !== l) lead = true; if (py2 + 1 < h && lab[idx + w] !== l) lead = true;
        var glyph = l < 10000; if (glyph && ((px2 > 0 && lab[idx - 1] !== l) || (py2 > 0 && lab[idx - w] !== l))) lead = true;
        if (lead) rgb = [12, 12, 16]; else { rgb = rgbCss(glyph ? cc[l] : bc[l - 10000]).slice(); var gl = (px2 / w + py2 / h) * 0.5, f = glyph ? 0.78 + 0.55 * (1 - gl) * (0.6 + vnoise(px2 / 9, py2 / 9) * 0.8) : 0.9; rgb = [rgb[0] * f, rgb[1] * f, rgb[2] * f]; }
        var o = idx * 4; img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = 255;
        var sc = lead ? [54, 54, 66] : (glyph ? [24, 24, 32] : [14, 14, 20]); simg.data[o] = sc[0]; simg.data[o + 1] = sc[1]; simg.data[o + 2] = sc[2]; simg.data[o + 3] = 255;
        (glyph ? gpix[l] : bpix[l - 10000]).push(idx);
      }
      var Lf = { lines: m.L.lines, fs: m.L.fs * q, lh: m.L.lh * q, weight: m.L.weight, fam: m.L.fam, sx: m.L.sx, skew: m.L.skew }, wr = buildWriter(Lf, W / 2, H / 2 + Lf.fs * 0.03), pieces = [], i;
      for (i = 0; i < gp.length; i++) if (gpix[i].length) pieces.push({ ix: gpix[i], k: 0.04 + 0.86 * wr.key(gp[i][0] * q, gp[i][1] * q) });
      for (i = 0; i < bp.length; i++) if (bpix[i].length) pieces.push({ ix: bpix[i], k: 0.06 + 0.9 * r() });
      pieces.sort(function (a, b) { return a.k - b.k; });
      var disp = mk(w, h), dg = disp.getContext("2d"), dimg = dg.createImageData(w, h); dimg.data.set(simg.data); dg.putImageData(dimg, 0, 0);
      S = { disp: disp, dg: dg, dimg: dimg, odata: img.data, pieces: pieces, done: 0 };
    },
    frame: function (p) {
      var ch = false, k, pc, i, d = S.dimg.data, od = S.odata;
      while (S.done < S.pieces.length && S.pieces[S.done].k <= p) { pc = S.pieces[S.done++]; for (i = 0; i < pc.ix.length; i++) { k = pc.ix[i] * 4; d[k] = od[k]; d[k + 1] = od[k + 1]; d[k + 2] = od[k + 2]; } ch = true; }
      if (ch) S.dg.putImageData(S.dimg, 0, 0);
      ctx.imageSmoothingEnabled = true; ctx.drawImage(S.disp, 0, 0, W, H);
      ctx.strokeStyle = "#0c0c10"; ctx.lineWidth = 14; ctx.strokeRect(0, 0, W, H);
      var sheen = ctx.createLinearGradient(0, 0, W, H); sheen.addColorStop(0, "rgba(255,255,255," + (0.1 * p).toFixed(3) + ")"); sheen.addColorStop(0.5, "rgba(255,255,255,0)"); sheen.addColorStop(1, "rgba(255,255,255," + (0.05 * p).toFixed(3) + ")"); ctx.fillStyle = sheen; ctx.fillRect(0, 0, W, H);
    } };

  STY.led = { name: "LED panel", dur: 6000,
    about: "A dot-matrix sign: each LED switches on in the order a pen would write the letter, flashing white-hot before it settles.",
    pal: [
      { n: "Red", sw: ["#ff5a36", "#2a1112"], on: "#ff5a36", hot: "#fff0b0", off: "#2a1112" },
      { n: "Green", sw: ["#3dff7a", "#0f2a18"], on: "#3dff7a", hot: "#eaffd0", off: "#0f2a18" },
      { n: "Amber", sw: ["#ffb02e", "#2a1d0a"], on: "#ffb02e", hot: "#fff6cf", off: "#2a1d0a" },
      { n: "Ice blue", sw: ["#4db8ff", "#0d1d2e"], on: "#4db8ff", hot: "#e8f6ff", off: "#0d1d2e" }
    ],
    setup: function () {
      P = curPal(); var pt = Math.max(6, Math.floor(Math.min((W - 40) / 120, (H - 40) / 56))), cols = Math.floor((W - 44) / pt), rows = Math.floor((H - 44) / pt);
      var m = maskOf(word, cols, rows, 900, FAM_SANS, 0.92), ox = Math.floor((W - cols * pt) / 2), oy = Math.floor((H - rows * pt) / 2);
      var Lf = { lines: m.L.lines, fs: m.L.fs * pt, lh: m.L.lh * pt, weight: m.L.weight, fam: m.L.fam, sx: m.L.sx, skew: m.L.skew }, wr = buildWriter(Lf, ox + cols * pt / 2, oy + rows * pt / 2 + Lf.fs * 0.03), dots = [], x, y;
      for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) { var cx = ox + x * pt + pt / 2, cy = oy + y * pt + pt / 2, isOn = cover(m, x + 0.5, y + 0.5) > 0.5; dots.push({ cx: cx, cy: cy, on: isOn, k: isOn ? 0.02 + 0.96 * wr.key(cx, cy) : 2 }); }
      var B = layer(), g = B.g; g.fillStyle = "#0a0a0c"; g.fillRect(0, 0, W, H);
      var pg = g.createLinearGradient(0, 0, 0, H); pg.addColorStop(0, "#1b1b20"); pg.addColorStop(1, "#0b0b0e"); g.fillStyle = pg; roundRectPath(g, 8, 8, W - 16, H - 16, 14); g.fill();
      [[18, 18], [W - 18, 18], [18, H - 18], [W - 18, H - 18]].forEach(function (q) { g.fillStyle = "#3a3a44"; g.beginPath(); g.arc(q[0], q[1], 4, 0, 6.283); g.fill(); });
      S = { pt: pt, dots: dots, gs: sprite(P.on, 64, 0.9), B: B };
    },
    frame: function (p) {
      put(S.B); var pt = S.pt, i;
      for (i = 0; i < S.dots.length; i++) {
        var d = S.dots[i];
        if (d.on && d.k <= p) {
          ctx.globalAlpha = 0.8; ctx.drawImage(S.gs, d.cx - pt * 1.5, d.cy - pt * 1.5, pt * 3, pt * 3); ctx.globalAlpha = 1;
          ctx.fillStyle = p - d.k < 0.05 && p < 1 ? P.hot : P.on; ctx.beginPath(); ctx.arc(d.cx, d.cy, pt * 0.34, 0, 6.283); ctx.fill();
        } else { ctx.fillStyle = P.off; ctx.beginPath(); ctx.arc(d.cx, d.cy, pt * 0.3, 0, 6.283); ctx.fill(); }
      }
    } };

  // ================= PAINT & WALL =================
  STY.pop = { name: "Pop art", dur: 3600,
    about: "Four comic panels slam onto the page one after another, each with its own clashing colors and halftone dots.",
    pal: [
      { n: "Classic", sw: ["#ff3d8b", "#00e0ff"], sch: [["#ff3d8b", "#00e0ff", "#2b0a3d"], ["#ff8a1f", "#14206b", "#fff0d0"], ["#b6f23a", "#e0107a", "#101a0a"], ["#17c7ff", "#ff2a2a", "#06243a"]] },
      { n: "Flag colors", sw: ["#078930", "#fcdd09"], sch: [["#078930", "#fcdd09", "#06240f"], ["#fcdd09", "#da121a", "#3a2a00"], ["#da121a", "#fcdd09", "#2a0507"], ["#0b6b2a", "#fff3a0", "#031a0a"]] },
      { n: "Sunset", sw: ["#ff7a3d", "#7a2fd0"], sch: [["#ff7a3d", "#ffe45e", "#3a1200"], ["#7a2fd0", "#ff9ad5", "#1b0833"], ["#ff4f81", "#ffe0a0", "#3a0618"], ["#ffd166", "#d6336c", "#3a2200"]] },
      { n: "Blue riso", sw: ["#2f6fe8", "#f5d54a"], sch: [["#2f6fe8", "#f5d54a", "#06173a"], ["#f5d54a", "#2f6fe8", "#2a2200"], ["#e8eef9", "#2f6fe8", "#06173a"], ["#14307a", "#9dc0ff", "#02081a"]] }
    ],
    setup: function () {
      P = curPal(); var pw = W / 2, ph = H / 2, panels = [];
      for (var i = 0; i < 4; i++) {
        var sc = P.sch[i], Pn = layerWH(pw, ph), g = Pn.g, d = Math.max(7, Math.round(pw / 55)), yy, xx;
        g.fillStyle = sc[0]; g.fillRect(0, 0, pw, ph); g.fillStyle = shade(sc[0], -0.18);
        for (yy = 0; yy < ph + d; yy += d) for (xx = ((yy / d) % 2) * d / 2; xx < pw + d; xx += d) { g.beginPath(); g.arc(xx, yy, d * 0.2, 0, 6.283); g.fill(); }
        var L = fit(word, pw * 0.9, ph * 0.84, 900, FAM_SANS, 0.9), cx = pw / 2, cy = ph / 2;
        g.fillStyle = sc[2]; g.globalAlpha = 0.9; drawLines(g, L, cx + L.fs * 0.05, cy + L.fs * 0.06); g.globalAlpha = 1;
        g.strokeStyle = sc[2]; g.lineWidth = Math.max(4, L.fs * 0.06); g.lineJoin = "round"; drawLines(g, L, cx, cy, "stroke"); g.fillStyle = sc[1]; drawLines(g, L, cx, cy);
        var hl = layerWH(pw, ph), hg = hl.g; hg.fillStyle = "#fff"; drawLines(hg, L, cx, cy); hg.globalCompositeOperation = "source-in"; hg.fillStyle = "rgba(255,255,255,0.55)";
        for (yy = 0; yy < ph; yy += d) for (xx = ((yy / d) % 2) * d / 2; xx < pw * 0.5; xx += d) { hg.beginPath(); hg.arc(xx, yy, Math.max(0.6, d * 0.34 * (1 - xx / (pw * 0.5))), 0, 6.283); hg.fill(); }
        g.drawImage(hl.c, 0, 0, pw, ph); g.strokeStyle = "#0a0a0a"; g.lineWidth = 6; g.strokeRect(3, 3, pw - 6, ph - 6); panels.push(Pn);
      }
      S = { panels: panels, pw: pw, ph: ph };
    },
    frame: function (p) {
      ctx.fillStyle = "#0a0a0a"; ctx.fillRect(0, 0, W, H);
      for (var i = 0; i < 4; i++) {
        var t = seg(p, i * 0.2, i * 0.2 + 0.3); if (t <= 0) continue; var px = (i % 2) * S.pw + S.pw / 2, py = Math.floor(i / 2) * S.ph + S.ph / 2, s = backOut(t);
        ctx.save(); ctx.translate(px, py); ctx.rotate((1 - t) * (i % 2 ? 0.1 : -0.1)); ctx.scale(s, s); ctx.globalAlpha = Math.min(1, t * 3); put(S.panels[i], -S.pw / 2, -S.ph / 2, S.pw, S.ph); ctx.restore();
      }
    } };

  STY.graffiti = { name: "Graffiti", dur: 11000,
    about: "A spray can follows the strokes of each letter along a concrete wall, building up the color, then adds an outline and drips.",
    pal: [
      { n: "Sunset", sw: ["#ff8a1f", "#e0107a"], hues: [28, -10, -42], wall: ["#74747a", "#55555b"] },
      { n: "Flag colors", sw: ["#078930", "#da121a"], hues: [140, 52, 4], wall: ["#6c6a66", "#4d4b47"] },
      { n: "Ocean", sw: ["#17c7ff", "#8a3dff"], hues: [190, 230, 270], wall: ["#5f6a74", "#434c55"] },
      { n: "Toxic", sw: ["#b6f23a", "#00e0a0"], hues: [78, 110, 160], wall: ["#2f3236", "#1b1d20"] }
    ],
    setup: function () {
      P = curPal(); var r = rng(13), i, B = layer(), g = B.g, wg = g.createLinearGradient(0, 0, W, H); wg.addColorStop(0, P.wall[0]); wg.addColorStop(1, P.wall[1]); g.fillStyle = wg; g.fillRect(0, 0, W, H);
      for (i = 0; i < W * H / 25; i++) { var v = r() < 0.5 ? 0 : 255; g.fillStyle = "rgba(" + v + "," + v + "," + v + "," + (r() * 0.09).toFixed(3) + ")"; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
      g.strokeStyle = "rgba(0,0,0,0.28)"; g.lineWidth = 2; for (i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, H * i / 4); g.lineTo(W, H * i / 4); g.stroke(); }
      for (i = 0; i < 7; i++) { var sx = r() * W, sy = r() * H, sr = 50 + r() * 150, sg2 = g.createRadialGradient(sx, sy, 0, sx, sy, sr); sg2.addColorStop(0, "rgba(20,20,25,0.18)"); sg2.addColorStop(1, "rgba(20,20,25,0)"); g.fillStyle = sg2; g.fillRect(sx - sr, sy - sr, sr * 2, sr * 2); }
      var m = maskOf(word, W, H, 900, FAM_SANS, 0.84), bb = bounds(m), L = m.L, cy = H / 2 + L.fs * 0.03, wr = buildWriter(L, W / 2, cy), drips = [], tries = 0;
      while (drips.length < 9 && tries++ < 300) { var dx = bb.l + r() * bb.w, dy; for (dy = bb.b; dy > bb.t; dy -= 2) if (cover(m, dx, dy) > 0.5) break; if (dy > bb.t && cover(m, dx, dy + 6) < 0.3) drips.push({ x: dx, y: dy - 2, len: 24 + r() * 60, w: 3 + r() * 2 }); }
      S = { B: B, bb: bb, L: L, cy: cy, wr: wr, drips: drips, art: layer(), r: rng(99), ol: outline(L, W / 2, cy, 3, "rgba(255,255,255,0.95)") };
    },
    frame: function (p) {
      var g = S.art.g, bb = S.bb, wr = S.wr, dist = seg(p, 0.02, 0.84) * wr.total;
      function col(x, a) { var u = clamp01((x - bb.l) / bb.w); return "hsla(" + Math.round(multi(P.hues, u)) + ",95%,58%," + a + ")"; }
      wr.advance(dist, function (x0, y0, r0, x1, y1, r1) {
        var len = x0 === null ? 1 : Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(len * Math.max(1, r1 * 0.35)), i;
        for (i = 0; i < n; i++) {
          var t = S.r(), px = x0 === null ? x1 : lerp(x0, x1, t), py = x0 === null ? y1 : lerp(y0, y1, t), rad = lerp(r0 === null ? r1 : r0, r1, t) * 1.04, a = S.r() * 6.283, dd = Math.sqrt(S.r()) * rad, over = S.r() < 0.07;
          if (over) dd += S.r() * 14; var dx = px + Math.cos(a) * dd, dy = py + Math.sin(a) * dd;
          g.fillStyle = col(dx, over ? 0.3 : 0.45); g.beginPath(); g.arc(dx, dy, over ? 1 + S.r() * 2 : 1.8 + S.r() * 4.5, 0, 6.283); g.fill();
        }
      });
      put(S.B);
      var sh = seg(p, 0.8, 1); if (sh > 0) { ctx.globalAlpha = 0.35 * sh; ctx.fillStyle = "#000"; drawLines(ctx, S.L, W / 2 + 7, S.cy + 8); ctx.globalAlpha = 1; }
      put(S.art);
      var ol = seg(p, 0.84, 0.96); if (ol > 0) { ctx.globalAlpha = ol; put(S.ol); ctx.globalAlpha = 1; }
      var dp = ease(seg(p, 0.86, 1)); S.drips.forEach(function (d) { ctx.strokeStyle = col(d.x, 0.95); ctx.lineWidth = d.w; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y + d.len * dp); ctx.stroke(); });
      if (p < 0.86) {
        var tp = wr.tip(dist), can = ctx.createLinearGradient(tp.x + 40, 0, tp.x + 80, 0); can.addColorStop(0, "#c7ccd3"); can.addColorStop(0.5, "#f4f6f8"); can.addColorStop(1, "#8c929a");
        ctx.save(); ctx.translate(tp.x + 56, tp.y - 62); ctx.rotate(-0.5); ctx.fillStyle = can; ctx.fillRect(0, 0, 34, 70); ctx.fillStyle = "#e11d48"; ctx.fillRect(0, 0, 34, 18); ctx.fillStyle = "#222"; ctx.fillRect(10, -10, 14, 10); ctx.restore();
        var mist = ctx.createRadialGradient(tp.x, tp.y, 0, tp.x, tp.y, 60); mist.addColorStop(0, col(tp.x, 0.3)); mist.addColorStop(1, col(tp.x, 0)); ctx.fillStyle = mist; ctx.fillRect(tp.x - 60, tp.y - 60, 120, 120);
      }
    } };

  STY.water = { name: "Watercolor", dur: 6500,
    about: "Translucent washes bloom one after another across wet paper, then an edge line and splatter finish the painting.",
    pal: [
      { n: "Rose", sw: ["#e0507a", "#f2a65a"], h0: 335, step: 9 },
      { n: "Ocean", sw: ["#2f8fd6", "#28c4b0"], h0: 205, step: 8 },
      { n: "Meadow", sw: ["#59b04a", "#e8c53a"], h0: 105, step: 9 },
      { n: "Violet dusk", sw: ["#7a4fd6", "#e05fb0"], h0: 262, step: 10 }
    ],
    setup: function () {
      P = curPal(); var r = rng(31), i, B = layer(), g = B.g; g.fillStyle = "#f8f6f1"; g.fillRect(0, 0, W, H); paperNoise(g, W, H, "120,110,90", Math.round(W * H / 60), 0.1);
      for (i = 0; i < 8; i++) { var bx = r() * W, by = r() * H, br = 120 + r() * 240, hue = P.h0 - 40 + r() * 90, bgr = g.createRadialGradient(bx, by, 0, bx, by, br); bgr.addColorStop(0, "hsla(" + hue + ",55%,72%,0.16)"); bgr.addColorStop(1, "hsla(" + hue + ",55%,72%,0)"); g.fillStyle = bgr; g.fillRect(bx - br, by - br, br * 2, br * 2); }
      var L = fit(word, W * 0.9, H * 0.82, 900, FAM_SANS, 0.9), washes = []; LAY = { L: L, cx: W / 2, cy: H / 2 };
      for (i = 0; i < 7; i++) { var wl = layer(), wg = wl.g; if ("filter" in wg) wg.filter = "blur(" + (1 + i * 0.9) + "px)"; wg.fillStyle = "hsla(" + (P.h0 + i * P.step + r() * 10) + ",72%," + (52 + r() * 8) + "%,0.2)"; drawLines(wg, L, W / 2 + (r() - 0.5) * L.fs * 0.04, H / 2 + (r() - 0.5) * L.fs * 0.04); washes.push(wl); }
      var E = outline(L, W / 2, H / 2, 1.8, "hsla(" + P.h0 + ",60%,34%,0.45)"), sp = [];
      for (i = 0; i < 90; i++) sp.push([W / 2 + (r() - 0.5) * W * 0.9, H / 2 + (r() - 0.5) * H * 0.8, 0.8 + r() * r() * 7, "hsla(" + (P.h0 + r() * 70) + ",65%,50%," + (0.15 + r() * 0.3).toFixed(2) + ")"]);
      S = { B: B, washes: washes, E: E, sp: sp };
    },
    frame: function (p) {
      put(S.B); ctx.globalCompositeOperation = "multiply";
      S.washes.forEach(function (w, i) { var t = ease(seg(p, i * 0.09, i * 0.09 + 0.34)); if (t > 0) { ctx.globalAlpha = t; var s = 0.97 + 0.03 * t; ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(s, s); put(w, -W / 2, -H / 2); ctx.restore(); } });
      ctx.globalAlpha = seg(p, 0.7, 0.9); put(S.E); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      var n = Math.floor(S.sp.length * seg(p, 0.85, 1)); for (var i = 0; i < n; i++) { var q = S.sp[i]; ctx.fillStyle = q[3]; ctx.beginPath(); ctx.arc(q[0], q[1], q[2], 0, 6.283); ctx.fill(); }
    } };

  // ================= DRAFTING ROOM =================
  STY.blueprint = { name: "Blueprint", dur: 9000,
    about: "An engineer's drawing: a technical pen first draws the construction center-lines of each letter, then the outline, hatching, measurements and a title block appear.",
    pal: [
      { n: "Classic blue", sw: ["#134aa8", "#ffffff"], bg: ["#134aa8", "#0b2d70"], line: "#ffffff", grid: "255,255,255", guide: "#9fd0ff" },
      { n: "Whiteprint", sw: ["#f4f7fb", "#1f4fa8"], bg: ["#f4f7fb", "#e2e9f4"], line: "#1f4fa8", grid: "31,79,168", guide: "#4b78c8" },
      { n: "Green phosphor", sw: ["#0c2a1a", "#5dff9a"], bg: ["#0c2a1a", "#04120a"], line: "#5dff9a", grid: "93,255,154", guide: "#38c776" },
      { n: "Amber terminal", sw: ["#2a1a05", "#ffb02e"], bg: ["#2a1a05", "#120a02"], line: "#ffb02e", grid: "255,176,46", guide: "#d98a14" }
    ],
    setup: function () {
      P = curPal(); var B = layer(), g = B.g, bg = g.createLinearGradient(0, 0, W, H), x, y; bg.addColorStop(0, P.bg[0]); bg.addColorStop(1, P.bg[1]); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.lineWidth = 1; for (x = 0; x < W; x += 20) { g.strokeStyle = "rgba(" + P.grid + "," + (x % 100 === 0 ? 0.22 : 0.08) + ")"; g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke(); }
      for (y = 0; y < H; y += 20) { g.strokeStyle = "rgba(" + P.grid + "," + (y % 100 === 0 ? 0.22 : 0.08) + ")"; g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
      var hc = mk(8, 8), hg = hc.getContext("2d"); hg.strokeStyle = rgba(P.line, 0.4); hg.lineWidth = 1; hg.beginPath(); hg.moveTo(0, 8); hg.lineTo(8, 0); hg.stroke();
      var L = fit(word, W * 0.66, H * 0.46, 800, FAM_SANS, 0.88), cx = W / 2, cy0 = H * 0.46, cy = cy0 + L.fs * 0.03; meas.font = L.weight + " " + L.fs + "px " + L.fam;
      var tw = 0; L.lines.forEach(function (l) { tw = Math.max(tw, meas.measureText(l).width * L.sx); });
      var first = Array.from(L.lines[0]), cw = first.map(function (c) { return charWidth(L, c); }), tot = cw.reduce(function (a, b) { return a + b; }, 0);
      S = { B: B, L: L, WR: layer(), wr: buildWriter(L, cx, cy), O: outline(L, cx, cy, 2.4, P.line), hatch: g.createPattern(hc, "repeat"), cx: cx, cy0: cy0, cy: cy, tw: tw, th: L.lh * L.lines.length * 0.78, first: first, cw: cw, tot: tot };
    },
    frame: function (p) {
      put(S.B); var L = S.L, cx = S.cx, cy = S.cy, left = cx - S.tw / 2, right = cx + S.tw / 2, top = S.cy0 - S.th / 2, bot = S.cy0 + S.th / 2, i;
      var ha = seg(p, 0.55, 0.8); if (ha > 0) { ctx.globalAlpha = ha; ctx.fillStyle = S.hatch; drawLines(ctx, L, cx, cy); ctx.globalAlpha = 1; }
      var dist = seg(p, 0.03, 0.5) * S.wr.total, g = S.WR.g; g.strokeStyle = P.line; g.lineWidth = 1.8; g.lineCap = "round";
      S.wr.advance(dist, function (x0, y0, r0, x1, y1) { if (x0 !== null) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } });
      ctx.globalAlpha = 1 - 0.65 * seg(p, 0.55, 0.7); put(S.WR); ctx.globalAlpha = seg(p, 0.46, 0.62); put(S.O); ctx.globalAlpha = 1;
      if (p < 0.52) { var tp = S.wr.tip(dist); ctx.strokeStyle = P.guide; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(tp.x - 12, tp.y); ctx.lineTo(tp.x + 12, tp.y); ctx.moveTo(tp.x, tp.y - 12); ctx.lineTo(tp.x, tp.y + 12); ctx.stroke(); ctx.beginPath(); ctx.arc(tp.x, tp.y, 5, 0, 6.283); ctx.stroke(); }
      var gd = seg(p, 0.5, 0.65); if (gd > 0) { ctx.save(); ctx.globalAlpha = 0.7; ctx.strokeStyle = P.guide; ctx.lineWidth = 1; ctx.setLineDash([10, 6]); [top, bot].forEach(function (yy) { ctx.beginPath(); ctx.moveTo(W * 0.05, yy); ctx.lineTo(W * 0.05 + (W * 0.9) * gd, yy); ctx.stroke(); }); ctx.restore(); }
      var dm = seg(p, 0.62, 0.8); if (dm > 0) {
        var yy = bot + 34, e = left + (right - left) * dm; ctx.strokeStyle = P.line; ctx.fillStyle = P.line; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(left, yy); ctx.lineTo(e, yy); ctx.moveTo(left, yy - 8); ctx.lineTo(left, yy + 8); ctx.stroke(); ctx.beginPath(); ctx.moveTo(left, yy); ctx.lineTo(left + 10, yy - 4); ctx.lineTo(left + 10, yy + 4); ctx.fill();
        if (dm >= 1) { ctx.beginPath(); ctx.moveTo(right, yy - 8); ctx.lineTo(right, yy + 8); ctx.stroke(); ctx.beginPath(); ctx.moveTo(right, yy); ctx.lineTo(right - 10, yy - 4); ctx.lineTo(right - 10, yy + 4); ctx.fill(); }
        ctx.font = "13px ui-monospace, Menlo, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.globalAlpha = dm; ctx.fillText(Math.round(S.tw) + " px", cx, yy - 5); ctx.globalAlpha = 1;
      }
      var bx = seg(p, 0.76, 0.92); if (bx > 0 && S.first.length > 1) {
        ctx.save(); ctx.globalAlpha = bx; ctx.strokeStyle = P.guide; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.font = "12px ui-monospace, Menlo, monospace"; ctx.fillStyle = P.guide; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        var x = cx - S.tot / 2, lyc = S.cy0 - (L.lines.length - 1) * L.lh / 2; for (i = 0; i < S.first.length; i++) { ctx.strokeRect(x + 2, lyc - L.fs * 0.5, S.cw[i] - 4, L.fs); ctx.fillText("0" + (i + 1), x + S.cw[i] / 2, lyc - L.fs * 0.5 - 4); x += S.cw[i]; } ctx.restore();
      }
      var tb = seg(p, 0.88, 1); if (tb > 0) {
        var bw = Math.min(250, W * 0.5), bh = 58, bx0 = W - bw - 24, by0 = H - bh - 24; ctx.save(); ctx.globalAlpha = tb; ctx.strokeStyle = P.line; ctx.lineWidth = 1.5; ctx.strokeRect(bx0, by0, bw, bh); ctx.beginPath(); ctx.moveTo(bx0, by0 + bh / 2); ctx.lineTo(bx0 + bw, by0 + bh / 2); ctx.stroke();
        ctx.fillStyle = P.line; ctx.font = "12px ui-monospace, Menlo, monospace"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText("FIDEL STUDIO  SHEET 1/1", bx0 + 10, by0 + bh * 0.25); ctx.fillText("DWG: " + rawWord.toUpperCase().slice(0, 18), bx0 + 10, by0 + bh * 0.75); ctx.restore();
      }
    } };

  STY.chalk = { name: "Chalkboard", dur: 10000,
    about: "A stick of chalk writes the word stroke by stroke, hatching it in with the side of the stick, then outlines it and draws an underline.",
    pal: [
      { n: "Green board", sw: ["#26372f", "#f3f1e6"], board: ["#26372f", "#1b2923"], chalk: "#f3f1e6" },
      { n: "Black & yellow", sw: ["#151515", "#ffd84a"], board: ["#1c1c1e", "#0e0e10"], chalk: "#ffd84a" },
      { n: "Blue & white", sw: ["#1f3b63", "#ffffff"], board: ["#1f3b63", "#122540"], chalk: "#f4f8ff" },
      { n: "Slate & pink", sw: ["#3a3f47", "#ff9ec4"], board: ["#3a3f47", "#262a30"], chalk: "#ff9ec4" }
    ],
    setup: function () {
      P = curPal(); var r = rng(4), i, B = layer(), g = B.g, bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, P.board[0]); bg.addColorStop(1, P.board[1]); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      for (i = 0; i < 12; i++) { var sx = r() * W, sy = r() * H, sr = 80 + r() * 220, sg = g.createRadialGradient(sx, sy, 0, sx, sy, sr); sg.addColorStop(0, "rgba(235,240,230,0.06)"); sg.addColorStop(1, "rgba(235,240,230,0)"); g.fillStyle = sg; g.fillRect(sx - sr, sy - sr, sr * 2, sr * 2); }
      var wood = g.createLinearGradient(0, 0, W, 0); wood.addColorStop(0, "#7a5230"); wood.addColorStop(0.5, "#a06f42"); wood.addColorStop(1, "#6b4526"); g.strokeStyle = wood; g.lineWidth = 18; g.strokeRect(9, 9, W - 18, H - 18);
      g.fillStyle = "#5e3d22"; g.fillRect(9, H - 22, W - 18, 13); g.fillStyle = P.chalk; g.fillRect(W * 0.2, H - 31, 38, 9); g.fillStyle = "#f0c9d6"; g.fillRect(W * 0.2 + 50, H - 31, 30, 9);
      var dust = layer(); for (i = 0; i < W * H / 22; i++) { dust.g.fillStyle = "rgba(0,0,0," + (0.2 + r() * 0.8).toFixed(2) + ")"; dust.g.fillRect(r() * W, r() * H, 1 + r() * 1.5, 1 + r() * 1.5); }
      var hc = mk(6, 6), hg = hc.getContext("2d"); hg.strokeStyle = rgba(P.chalk, 0.85); hg.lineWidth = 1.3; hg.beginPath(); hg.moveTo(0, 6); hg.lineTo(6, 0); hg.stroke();
      var L = fit(word, W * 0.84, H * 0.62, 900, FAM_SANS, 0.88), cy = H * 0.47 + L.fs * 0.03; meas.font = L.weight + " " + L.fs + "px " + L.fam; var tw = 0; L.lines.forEach(function (l) { tw = Math.max(tw, meas.measureText(l).width * L.sx); });
      var WR = layer(); S = { B: B, dust: dust, WR: WR, lay: layer(), L: L, tw: tw, wr: buildWriter(L, W / 2, cy), O: outline(L, W / 2, cy, 3.4, P.chalk), hatch: WR.g.createPattern(hc, "repeat") };
    },
    frame: function (p) {
      put(S.B); var g = S.lay.g, L = S.L, dist = seg(p, 0.02, 0.8) * S.wr.total, wg = S.WR.g; wg.strokeStyle = S.hatch; wg.fillStyle = S.hatch;
      S.wr.advance(dist, function (x0, y0, r0, x1, y1, r1) { brushSeg(wg, x0, y0, r0, x1, y1, r1, 0.98, 0.4); });
      g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.drawImage(S.WR.c, 0, 0, W, H);
      g.globalAlpha = seg(p, 0.8, 0.94); g.drawImage(S.O.c, 0, 0, W, H); g.globalAlpha = 1;
      var u = seg(p, 0.9, 1); if (u > 0) { var uy = H * 0.47 + L.lh * L.lines.length * 0.5 + 18, x0 = W / 2 - S.tw / 2, x1 = x0 + S.tw * u; g.strokeStyle = rgba(P.chalk, 0.8); g.lineWidth = 3.4; g.lineCap = "round"; g.beginPath(); for (var x = x0; x <= x1; x += 6) { var yy = uy + Math.sin((x - x0) / 26) * 5; if (x === x0) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke(); }
      g.globalCompositeOperation = "destination-out"; g.drawImage(S.dust.c, 0, 0, W, H); g.globalCompositeOperation = "source-over"; put(S.lay);
      if (p < 0.82) { var tp = S.wr.tip(dist); ctx.save(); ctx.translate(tp.x, tp.y); ctx.rotate(-0.9); ctx.fillStyle = P.chalk; ctx.fillRect(0, -6, 70, 12); ctx.fillStyle = "rgba(0,0,0,0.15)"; ctx.fillRect(40, -6, 30, 12); ctx.restore(); }
    } };

  // ================= STONE & WOOD =================
  STY.stone = { name: "Carved stone", dur: 10000,
    about: "A chisel carves each letter into the stone stroke by stroke, with dust flying and shadow forming inside the cut.",
    pal: [
      { n: "Granite", sw: ["#8a8d91", "#2c2f33"], base: "#8a8d91", dark: "#1c1e21", vein: "40,42,46", dust: "#d8dadd" },
      { n: "Sandstone", sw: ["#c9a574", "#6b4a26"], base: "#c9a574", dark: "#3b2710", vein: "90,60,30", dust: "#f0dcb8" },
      { n: "Basalt & gold", sw: ["#34363b", "#d9b25a"], base: "#34363b", dark: "#0c0d0f", vein: "0,0,0", dust: "#9a9da3", inlay: "#d9b25a" },
      { n: "Marble", sw: ["#e9e8e4", "#4a5568"], base: "#e9e8e4", dark: "#3b4352", vein: "70,80,100", dust: "#ffffff" }
    ],
    setup: function () {
      P = curPal(); var r = rng(2), i, B = layer(), g = B.g, bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, shade(P.base, 0.08)); bg.addColorStop(1, shade(P.base, -0.15)); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      for (i = 0; i < W * H / 12; i++) { var v = r() < 0.5 ? "0,0,0" : "255,255,255"; g.fillStyle = "rgba(" + v + "," + (r() * 0.09).toFixed(3) + ")"; g.fillRect(r() * W, r() * H, 1 + r() * 2.5, 1 + r() * 2.5); }
      g.lineCap = "round"; for (i = 0; i < 7; i++) { var x = r() * W, y = r() * H; g.strokeStyle = "rgba(" + P.vein + "," + (0.12 + r() * 0.14).toFixed(2) + ")"; g.lineWidth = 0.8 + r() * 1.4; g.beginPath(); g.moveTo(x, y); for (var k = 0; k < 14; k++) { x += (r() - 0.35) * 40; y += (r() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
      var L = fit(word, W * 0.84, H * 0.7, 900, FAM_SANS, 0.9), cy = H / 2 + L.fs * 0.03, C = layer(), cg = C.g;
      cg.fillStyle = P.inlay || rgba(P.dark, 0.55); drawLines(cg, L, W / 2, cy);
      function edgeLayer(dx, dy, color) { var T = layer(), t = T.g; t.fillStyle = "#000"; t.fillRect(0, 0, W, H); t.globalCompositeOperation = "destination-out"; drawLines(t, L, W / 2 + dx, cy + dy); t.globalCompositeOperation = "destination-in"; drawLines(t, L, W / 2, cy); if (color) { t.globalCompositeOperation = "source-in"; t.fillStyle = color; t.fillRect(0, 0, W, H); } return T; }
      cg.globalAlpha = 0.8; cg.drawImage(edgeLayer(6, 7).c, 0, 0, W, H); cg.globalAlpha = 0.4; cg.drawImage(edgeLayer(-3, -3, "#ffffff").c, 0, 0, W, H); cg.globalAlpha = 1;
      S = { B: B, C: C, M: layer(), tmp: layer(), L: L, wr: buildWriter(L, W / 2, cy), parts: [], r: rng(6) };
    },
    frame: function (p) {
      put(S.B); var dist = seg(p, 0.03, 0.95) * S.wr.total, g = S.M.g; g.fillStyle = g.strokeStyle = "#fff";
      S.wr.advance(dist, function (x0, y0, r0, x1, y1, r1) { brushSeg(g, x0, y0, r0, x1, y1, r1, 1.2, 4); });
      revealed(S.C, S.M, S.tmp);
      var tp = S.wr.tip(dist), i, q;
      if (p < 0.96 && tp.on) for (i = 0; i < 3; i++) S.parts.push({ x: tp.x, y: tp.y, vx: (S.r() - 0.5) * 3.5, vy: -S.r() * 2.6, l: 1 });
      ctx.fillStyle = P.dust; for (i = S.parts.length - 1; i >= 0; i--) { q = S.parts[i]; q.x += q.vx; q.y += q.vy; q.vy += 0.12; q.l -= 0.03; if (q.l <= 0) { S.parts.splice(i, 1); continue; } ctx.globalAlpha = q.l; ctx.fillRect(q.x, q.y, 2.2, 2.2); } ctx.globalAlpha = 1;
      if (p < 0.96) { var cg = ctx.createLinearGradient(tp.x, tp.y, tp.x + 40, tp.y - 70); cg.addColorStop(0, "#e8edf2"); cg.addColorStop(1, "#6a727c"); ctx.strokeStyle = cg; ctx.lineWidth = 9; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(tp.x, tp.y); ctx.lineTo(tp.x + 40, tp.y - 70); ctx.stroke(); ctx.strokeStyle = "#7a4f2a"; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(tp.x + 40, tp.y - 70); ctx.lineTo(tp.x + 62, tp.y - 108); ctx.stroke(); }
    } };

  STY.wood = { name: "Wood-burning", dur: 10000,
    about: "A hot iron burns each letter into the wood stroke by stroke. The tip glows and smoke curls up while the grain darkens around the burn.",
    pal: [
      { n: "Oak", sw: ["#c9955b", "#2e170a"], w: ["#c9955b", "#a8743c"], grain: "90,50,20", burn: "#2e170a" },
      { n: "Walnut", sw: ["#6b4a33", "#e8a35a"], w: ["#6b4a33", "#4a3022"], grain: "20,10,5", burn: "#e8a35a" },
      { n: "Birch", sw: ["#ecd7b2", "#6b3a14"], w: ["#ecd7b2", "#d8bd8c"], grain: "120,80,40", burn: "#6b3a14" },
      { n: "Pine", sw: ["#e0b46a", "#4a1f0a"], w: ["#e0b46a", "#c4903f"], grain: "130,70,20", burn: "#4a1f0a" }
    ],
    setup: function () {
      P = curPal(); var r = rng(15), i, B = layer(), g = B.g, bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, P.w[0]); bg.addColorStop(1, P.w[1]); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      for (i = 0; i < 90; i++) { var y0 = r() * H, amp = 3 + r() * 10, fr = 120 + r() * 220; g.strokeStyle = "rgba(" + P.grain + "," + (0.05 + r() * 0.12).toFixed(3) + ")"; g.lineWidth = 0.6 + r() * 1.6; g.beginPath(); for (var x = 0; x <= W; x += 8) { var yy = y0 + Math.sin(x / fr + i) * amp + vnoise(x / 70, i) * 8; if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke(); }
      g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 2; for (i = 1; i < 3; i++) { g.beginPath(); g.moveTo(0, H * i / 3); g.lineTo(W, H * i / 3); g.stroke(); }
      var vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.35)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
      var L = fit(word, W * 0.84, H * 0.7, 900, FAM_SANS, 0.9), cy = H / 2 + L.fs * 0.03, C = layer(), cg = C.g, halo = layer();
      if ("filter" in halo.g) halo.g.filter = "blur(9px)"; halo.g.fillStyle = P.burn; drawLines(halo.g, L, W / 2, cy); cg.globalAlpha = 0.5; cg.drawImage(halo.c, 0, 0, W, H); cg.globalAlpha = 0.96; cg.fillStyle = P.burn; drawLines(cg, L, W / 2, cy); cg.globalAlpha = 1;
      cg.globalCompositeOperation = "destination-out"; for (i = 0; i < W * H / 40; i++) { cg.fillStyle = "rgba(0,0,0," + (0.15 + r() * 0.4).toFixed(2) + ")"; cg.fillRect(r() * W, r() * H, 1 + r() * 2, 1); }
      S = { B: B, C: C, M: layer(), tmp: layer(), wr: buildWriter(L, W / 2, cy), smoke: [], r: rng(8) };
    },
    frame: function (p) {
      put(S.B); var dist = seg(p, 0.03, 0.95) * S.wr.total, g = S.M.g; g.fillStyle = g.strokeStyle = "#fff";
      S.wr.advance(dist, function (x0, y0, r0, x1, y1, r1) { brushSeg(g, x0, y0, r0, x1, y1, r1, 1.12, 3); });
      revealed(S.C, S.M, S.tmp); var tp = S.wr.tip(dist), i, q;
      if (p < 0.96 && tp.on && S.r() < 0.7) S.smoke.push({ x: tp.x, y: tp.y, vx: (S.r() - 0.5) * 0.6, vy: -0.6 - S.r() * 0.9, s: 3, l: 1 });
      for (i = S.smoke.length - 1; i >= 0; i--) { q = S.smoke[i]; q.x += q.vx + Math.sin(q.y / 14) * 0.3; q.y += q.vy; q.s += 0.5; q.l -= 0.014; if (q.l <= 0) { S.smoke.splice(i, 1); continue; } ctx.fillStyle = "rgba(235,235,235," + (q.l * 0.22).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(q.x, q.y, q.s, 0, 6.283); ctx.fill(); }
      if (p < 0.96) { var gl = ctx.createRadialGradient(tp.x, tp.y, 0, tp.x, tp.y, 30); gl.addColorStop(0, "rgba(255,200,90,0.95)"); gl.addColorStop(0.4, "rgba(255,110,30,0.5)"); gl.addColorStop(1, "rgba(255,60,0,0)"); ctx.fillStyle = gl; ctx.fillRect(tp.x - 30, tp.y - 30, 60, 60);
        ctx.strokeStyle = "#5a5f66"; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(tp.x + 3, tp.y - 3); ctx.lineTo(tp.x + 50, tp.y - 90); ctx.stroke(); ctx.strokeStyle = "#8a5a2a"; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(tp.x + 50, tp.y - 90); ctx.lineTo(tp.x + 80, tp.y - 138); ctx.stroke(); }
    } };

  STY.sand = { name: "Sand art", dur: 10000,
    about: "Sand art in a glass jar: colored layers of sand fill the jar, and pale grains pour along each stroke to form the letters.",
    pal: [
      { n: "Desert", sw: ["#d9733a", "#f6e7c1"], strata: ["#b5532a", "#d9733a", "#e8a45a", "#9a3f22", "#c9824a"], letter: ["#f6e7c1", "#fff6dc", "#efd9a0"] },
      { n: "Ocean", sw: ["#1d6fa5", "#e8f6f9"], strata: ["#0b3d63", "#1d6fa5", "#2fa4c9", "#0f5278", "#58c0d8"], letter: ["#e8f6f9", "#ffffff", "#bfe6ee"] },
      { n: "Forest", sw: ["#2f7d4a", "#f4e9b8"], strata: ["#1b4d2e", "#2f7d4a", "#5aa05c", "#164028", "#7bbd6a"], letter: ["#f4e9b8", "#fff6d0", "#e2d894"] },
      { n: "Dusk", sw: ["#7a3fa8", "#ffe0a8"], strata: ["#3a1a5c", "#7a3fa8", "#c04a8c", "#2a1244", "#e0687a"], letter: ["#ffe0a8", "#fff3d6", "#ffc98a"] }
    ],
    setup: function () {
      P = curPal(); var r = rng(23), i, B = layer(), g = B.g, n = P.strata.length, x, y;
      g.fillStyle = "#101014"; g.fillRect(0, 0, W, H);
      for (i = 0; i < n; i++) { g.fillStyle = P.strata[i]; g.beginPath(); g.moveTo(0, H); for (x = 0; x <= W; x += 10) g.lineTo(x, H * (0.12 + 0.88 * i / n) + Math.sin(x / 80 + i * 1.7) * 12 + vnoise(x / 60, i * 3) * 14); g.lineTo(W, H); g.closePath(); g.fill(); }
      for (i = 0; i < W * H / 6; i++) { var v = r() < 0.5 ? "0,0,0" : "255,255,255"; g.fillStyle = "rgba(" + v + "," + (r() * 0.16).toFixed(3) + ")"; g.fillRect(r() * W, r() * H, 1 + r(), 1 + r()); }
      var hg = g.createLinearGradient(0, 0, W, 0); hg.addColorStop(0, "rgba(255,255,255,0.18)"); hg.addColorStop(0.06, "rgba(255,255,255,0)"); hg.addColorStop(0.93, "rgba(255,255,255,0)"); hg.addColorStop(1, "rgba(255,255,255,0.12)"); g.fillStyle = hg; g.fillRect(0, 0, W, H);
      g.fillStyle = "rgba(255,255,255,0.16)"; g.fillRect(W * 0.035, H * 0.08, 7, H * 0.8); g.strokeStyle = "rgba(0,0,0,0.6)"; g.lineWidth = 12; g.strokeRect(0, 0, W, H);
      var L = fit(word, W * 0.84, H * 0.7, 900, FAM_SANS, 0.9), cy = H / 2 + L.fs * 0.03;
      S = { B: B, art: layer(), wr: buildWriter(L, W / 2, cy), r: rng(77) };
    },
    frame: function (p) {
      var g = S.art.g, dist = seg(p, 0.03, 0.95) * S.wr.total;
      S.wr.advance(dist, function (x0, y0, r0, x1, y1, r1) {
        var len = x0 === null ? 1 : Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(len * r1 * 1.4), i;
        for (i = 0; i < n; i++) { var t = S.r(), px = x0 === null ? x1 : lerp(x0, x1, t), py = x0 === null ? y1 : lerp(y0, y1, t), rad = lerp(r0 === null ? r1 : r0, r1, t), a = S.r() * 6.283, dd = Math.sqrt(S.r()) * rad * 1.02; g.fillStyle = P.letter[(S.r() * 3) | 0]; g.fillRect(px + Math.cos(a) * dd, py + Math.sin(a) * dd, 1 + S.r() * 1.2, 1 + S.r() * 1.2); }
      });
      put(S.B); put(S.art);
      if (p < 0.96) { var tp = S.wr.tip(dist), i; ctx.fillStyle = P.letter[1]; for (i = 0; i < 10; i++) ctx.fillRect(tp.x + (S.r() - 0.5) * 6, tp.y - S.r() * 70, 1.6, 1.6);
        ctx.fillStyle = "#9aa3ad"; ctx.beginPath(); ctx.moveTo(tp.x - 16, tp.y - 96); ctx.lineTo(tp.x + 16, tp.y - 96); ctx.lineTo(tp.x + 3, tp.y - 70); ctx.lineTo(tp.x - 3, tp.y - 70); ctx.closePath(); ctx.fill(); }
    } };

  // ================= FIRE & ICE =================
  STY.fire = { name: "Fire", dur: 10000, live: true,
    about: "Glowing embers are written stroke by stroke, and flames rise from everything already written.",
    pal: [
      { n: "Wood fire", sw: ["#ff8a1f", "#ffe08a"], c: [[255, 244, 190], [255, 150, 30], [210, 50, 10]], ember: "#ff7a1a", dark: "#2a0f06" },
      { n: "Blue flame", sw: ["#3db0ff", "#d8f2ff"], c: [[225, 245, 255], [60, 160, 255], [20, 60, 200]], ember: "#3db0ff", dark: "#06142a" },
      { n: "Copper green", sw: ["#35e08a", "#e4ffd0"], c: [[230, 255, 220], [60, 220, 120], [10, 120, 70]], ember: "#35e08a", dark: "#04200f" },
      { n: "Magic violet", sw: ["#c05cff", "#ffd8ff"], c: [[255, 230, 255], [190, 90, 255], [90, 30, 190]], ember: "#c05cff", dark: "#14062a" }
    ],
    setup: function () {
      P = curPal(); var i, B = layer(), g = B.g, bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#050304"); bg.addColorStop(1, P.dark); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      var L = fit(word, W * 0.8, H * 0.55, 900, FAM_SANS, 0.9), cy = H * 0.6 + L.fs * 0.03, C = layer(), cg = C.g, eg = cg.createLinearGradient(0, cy - L.fs * 0.6, 0, cy + L.fs * 0.6);
      eg.addColorStop(0, shade(P.ember, 0.25)); eg.addColorStop(1, P.dark); cg.shadowColor = P.ember; cg.shadowBlur = 26 * DPR; cg.fillStyle = eg; drawLines(cg, L, W / 2, cy); cg.shadowBlur = 0; cg.drawImage(outline(L, W / 2, cy, 2.6, shade(P.ember, 0.5)).c, 0, 0, W, H);
      var sp = []; for (i = 0; i < 24; i++) { var u = i / 23, col = u < 0.4 ? P.c[0].map(function (v, k) { return lerp(v, P.c[1][k], u / 0.4); }) : u < 0.8 ? P.c[1].map(function (v, k) { return lerp(v, P.c[2][k], (u - 0.4) / 0.4); }) : P.c[2].map(function (v) { return v * (1 - (u - 0.8) / 0.2 * 0.8); });
        var s = mk(48, 48), sg = s.getContext("2d"), rg = sg.createRadialGradient(24, 24, 0, 24, 24, 24); rg.addColorStop(0, "rgba(" + col.map(Math.round).join(",") + ",1)"); rg.addColorStop(1, "rgba(" + col.map(Math.round).join(",") + ",0)"); sg.fillStyle = rg; sg.fillRect(0, 0, 48, 48); sp.push(s); }
      S = { B: B, C: C, M: layer(), tmp: layer(), wr: buildWriter(L, W / 2, cy), parts: [], sp: sp, r: rng(12) };
    },
    frame: function (p, t) {
      put(S.B); var dist = seg(p, 0.03, 0.8) * S.wr.total, g = S.M.g, wr = S.wr, i, q; g.fillStyle = g.strokeStyle = "#fff";
      wr.advance(dist, function (x0, y0, r0, x1, y1, r1) { brushSeg(g, x0, y0, r0, x1, y1, r1, 1.15, 3); });
      var n = wr.k > 0 ? (p < 1 ? 9 : 8) : 0;
      for (i = 0; i < n && S.parts.length < 1100; i++) { var k = (S.r() * wr.k) | 0, rr = wr.R[k] * 0.6; S.parts.push({ x: wr.X[k] + (S.r() - 0.5) * rr * 2, y: wr.Y[k] + (S.r() - 0.5) * rr, vx: (S.r() - 0.5) * 0.8, vy: -(1 + S.r() * 2.6), l: 1, d: 0.014 + S.r() * 0.018, s: 14 + S.r() * 24, ph: S.r() * 6 }); }
      ctx.globalCompositeOperation = "lighter";
      for (i = S.parts.length - 1; i >= 0; i--) { q = S.parts[i]; q.x += q.vx + Math.sin(q.y / 20 + q.ph) * 0.4; q.y += q.vy; q.l -= q.d; q.s *= 0.992; if (q.l <= 0) { S.parts.splice(i, 1); continue; } ctx.globalAlpha = Math.min(1, q.l * 1.5) * 0.4; var sz = q.s * 2; ctx.drawImage(S.sp[Math.min(23, Math.floor((1 - q.l) * 24))], q.x - sz / 2, q.y - sz / 2, sz, sz); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      revealed(S.C, S.M, S.tmp, 0.92 + 0.08 * Math.sin(t / 70));
    } };

  STY.frost = { name: "Frost", dur: 9000,
    about: "Ice crystals grow along the strokes of each letter on a frozen window pane, branching as they go, until the letters glitter.",
    pal: [
      { n: "Ice blue", sw: ["#9fdcff", "#0b2540"], bg: ["#0b2540", "#04101e"], ice: "#9fdcff", glow: "#6fc8ff" },
      { n: "Aurora", sw: ["#7dffc0", "#0a2a2e"], bg: ["#0a2a2e", "#030f14"], ice: "#9dffd6", glow: "#40ffb0" },
      { n: "Rose quartz", sw: ["#ffb8d8", "#2a1030"], bg: ["#2a1030", "#0e0412"], ice: "#ffc8e2", glow: "#ff7ab8" },
      { n: "Moonlight", sw: ["#e6ecf5", "#1b2230"], bg: ["#1b2230", "#080b12"], ice: "#e6ecf5", glow: "#b8c8e8" }
    ],
    setup: function () {
      P = curPal(); var r = rng(19), i, B = layer(), g = B.g, bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, P.bg[0]); bg.addColorStop(1, P.bg[1]); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      for (i = 0; i < 2600; i++) { var side = r(), x = side < 0.5 ? r() * r() * W * 0.35 : W - r() * r() * W * 0.35, y = r() * H; if (r() < 0.4) { x = r() * W; y = r() < 0.5 ? r() * r() * H * 0.3 : H - r() * r() * H * 0.3; } g.fillStyle = "rgba(235,245,255," + (0.05 + r() * 0.2).toFixed(3) + ")"; g.beginPath(); g.arc(x, y, 0.6 + r() * 2.6, 0, 6.283); g.fill(); }
      var L = fit(word, W * 0.82, H * 0.62, 900, FAM_SANS, 0.9), cy = H / 2 + L.fs * 0.03, C = layer(), cg = C.g, ig = cg.createLinearGradient(0, cy - L.fs * 0.6, 0, cy + L.fs * 0.6);
      ig.addColorStop(0, "rgba(255,255,255,0.95)"); ig.addColorStop(1, rgba(P.ice, 0.7)); cg.shadowColor = P.glow; cg.shadowBlur = 22 * DPR; cg.fillStyle = ig; drawLines(cg, L, W / 2, cy); cg.shadowBlur = 0; cg.drawImage(outline(L, W / 2, cy, 2.2, "#ffffff").c, 0, 0, W, H);
      S = { B: B, C: C, M: layer(), tmp: layer(), DEN: layer(), wr: buildWriter(L, W / 2, cy), r: rng(30), n: 0 };
    },
    frame: function (p, t) {
      put(S.B); var dist = seg(p, 0.03, 0.85) * S.wr.total, g = S.M.g, d = S.DEN.g, wr = S.wr; g.fillStyle = g.strokeStyle = "#fff";
      function branch(x, y, a, len, depth) { var ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; d.lineWidth = 0.6 + depth * 0.4; d.beginPath(); d.moveTo(x, y); d.lineTo(ex, ey); d.stroke(); if (depth > 0) { branch(ex, ey, a - 0.75, len * 0.6, depth - 1); branch(ex, ey, a + 0.75, len * 0.6, depth - 1); branch(x + (ex - x) * 0.5, y + (ey - y) * 0.5, a + (S.r() < 0.5 ? 0.9 : -0.9), len * 0.45, depth - 1); } }
      d.strokeStyle = "rgba(255,255,255,0.85)"; d.shadowColor = P.glow; d.shadowBlur = 5 * DPR; d.lineCap = "round";
      wr.advance(dist, function (x0, y0, r0, x1, y1, r1, k) { brushSeg(g, x0, y0, r0, x1, y1, r1, 1.15, 3); if (x0 !== null && k % 6 === 0) { var a0 = Math.atan2(y1 - y0, x1 - x0); branch(x1, y1, a0 + 1.2, r1 * 1.1 + 8, 2); branch(x1, y1, a0 - 1.2, r1 * 1.1 + 8, 2); } });
      revealed(S.C, S.M, S.tmp); put(S.DEN);
      if (p > 0.7) { var i; ctx.fillStyle = "#fff"; for (i = 0; i < 26; i++) { var k = (hash(i, 3) * wr.N) | 0, tw = Math.max(0, Math.sin(t / 260 + i * 2.1)), sz = 2 + tw * 7 * seg(p, 0.7, 0.9); ctx.globalAlpha = tw; ctx.beginPath(); ctx.moveTo(wr.X[k] - sz, wr.Y[k]); ctx.lineTo(wr.X[k], wr.Y[k] - sz * 0.18); ctx.lineTo(wr.X[k] + sz, wr.Y[k]); ctx.lineTo(wr.X[k], wr.Y[k] + sz * 0.18); ctx.closePath(); ctx.moveTo(wr.X[k], wr.Y[k] - sz); ctx.lineTo(wr.X[k] + sz * 0.18, wr.Y[k]); ctx.lineTo(wr.X[k], wr.Y[k] + sz); ctx.lineTo(wr.X[k] - sz * 0.18, wr.Y[k]); ctx.closePath(); ctx.fill(); } ctx.globalAlpha = 1; }
    } };

  STY.stardust = { name: "Stardust", dur: 10000,
    about: "Stars fly in from the dark and settle along the strokes of each letter, joining up with fine lines like a constellation.",
    pal: [
      { n: "Golden night", sw: ["#ffe9a0", "#0b1030"], bg: ["#141a45", "#04050f"], stars: ["#ffe9a0", "#fff7d6", "#ffd166"], glow: "#ffe9a0", line: "255,233,160" },
      { n: "Aurora", sw: ["#7dffd0", "#06242a"], bg: ["#0a3a3a", "#02090c"], stars: ["#7dffd0", "#b6fff0", "#6fd8ff"], glow: "#7dffd0", line: "125,255,208" },
      { n: "Dusk pink", sw: ["#ff9ad5", "#241040"], bg: ["#3a1a5c", "#0b0414"], stars: ["#ff9ad5", "#ffd0ec", "#c9a0ff"], glow: "#ff9ad5", line: "255,154,213" },
      { n: "Flag colors", sw: ["#fcdd09", "#078930"], bg: ["#0a1f14", "#020805"], stars: ["#fcdd09", "#3ddc6a", "#ff4d4d"], glow: "#fcdd09", line: "252,221,9" }
    ],
    setup: function () {
      P = curPal(); var r = rng(27), i, B = layer(), g = B.g, bg = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, Math.max(W, H) * 0.7); bg.addColorStop(0, P.bg[0]); bg.addColorStop(1, P.bg[1]); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      var L = fit(word, W * 0.82, H * 0.6, 900, FAM_SANS, 0.9), cy = H / 2 + L.fs * 0.03, wr = buildWriter(L, W / 2, cy), stars = [], last = -99, Rmax = Math.max(W, H) * 0.6, sprites = P.stars.map(function (c) { return sprite(c, 48); });
      for (i = 0; i < wr.N; i++) {
        if (wr.ST[i] || wr.cum[i] - last >= 11) {
          last = wr.cum[i]; var a = r() * 6.283, k = wr.cum[i] / wr.total, si = stars.length;
          stars.push({ tx: wr.X[i], ty: wr.Y[i], sx: W / 2 + Math.cos(a) * Rmax, sy: H / 2 + Math.sin(a) * Rmax, k: k, st: wr.ST[i], sz: 5 + r() * 5, c: (r() * sprites.length) | 0, ph: r() * 6, line: true });
          for (var j = 0; j < 3; j++) { var b = r() * 6.283, rr = wr.R[i] * 0.85 * Math.sqrt(r()), a2 = r() * 6.283; stars.push({ tx: wr.X[i] + Math.cos(b) * rr, ty: wr.Y[i] + Math.sin(b) * rr, sx: W / 2 + Math.cos(a2) * Rmax, sy: H / 2 + Math.sin(a2) * Rmax, k: Math.min(1, k + r() * 0.03), sz: 3 + r() * 4, c: (r() * sprites.length) | 0, ph: r() * 6, line: false }); }
        }
      }
      var bgs = []; for (i = 0; i < 140; i++) bgs.push([r() * W, r() * H, 0.6 + r() * 1.4, r() * 6]);
      S = { B: B, L: L, cy: cy, stars: stars, sprites: sprites, bgs: bgs };
    },
    frame: function (p, t) {
      put(S.B); var i, s, u, bs; ctx.fillStyle = "#fff";
      S.bgs.forEach(function (b) { ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(t / 700 + b[3])); ctx.fillRect(b[0], b[1], b[2], b[2]); }); ctx.globalAlpha = 1;
      var ga = seg(p, 0.86, 1); if (ga > 0) { ctx.globalAlpha = ga * 0.22; ctx.shadowColor = P.glow; ctx.shadowBlur = 30; ctx.fillStyle = P.glow; drawLines(ctx, S.L, W / 2, S.cy); ctx.shadowBlur = 0; ctx.globalAlpha = 1; }
      var prev = null, prevU = 0; ctx.lineWidth = 1.1;
      for (i = 0; i < S.stars.length; i++) { s = S.stars[i]; if (!s.line) continue; u = ease(seg(p, 0.03 + 0.8 * s.k, 0.03 + 0.8 * s.k + 0.14)); s._u = u; if (prev && !s.st && u >= 1 && prevU >= 1) { ctx.strokeStyle = "rgba(" + P.line + ",0.55)"; ctx.beginPath(); ctx.moveTo(prev.tx, prev.ty); ctx.lineTo(s.tx, s.ty); ctx.stroke(); } prev = s; prevU = u; }
      ctx.globalCompositeOperation = "lighter";
      for (i = 0; i < S.stars.length; i++) {
        s = S.stars[i]; u = s.line ? s._u : ease(seg(p, 0.03 + 0.8 * s.k, 0.03 + 0.8 * s.k + 0.14)); if (u <= 0) continue;
        var x = lerp(s.sx, s.tx, u), y = lerp(s.sy, s.ty, u), tw = 0.75 + 0.25 * Math.sin(t / 300 + s.ph), sz = s.sz * (u < 1 ? 1.3 : 1) * tw * 2.4;
        ctx.globalAlpha = Math.min(1, u * 2) * (s.line ? 1 : 0.8); ctx.drawImage(S.sprites[s.c], x - sz, y - sz, sz * 2, sz * 2);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    }, live: true };

  // ================= RETRO SCREENS =================
  STY.pixel = { name: "Pixel arcade", dur: 6500,
    about: "Chunky pixels pop in along the strokes of each letter on an old CRT screen, with scanlines, a bezel and a blinking cursor.",
    pal: [
      { n: "Arcade", sw: ["#ffd23f", "#e63946"], bg: "#0a0a1a", b: ["#ffd23f", "#ff6b35", "#e63946"], fr: "#2b2d42" },
      { n: "Game Boy", sw: ["#9bbc0f", "#0f380f"], bg: "#0f380f", b: ["#9bbc0f", "#8bac0f", "#639a2f"], fr: "#8b8c7a" },
      { n: "Sky blue", sw: ["#ffffff", "#5c94fc"], bg: "#5c94fc", b: ["#ffffff", "#fcbcb0", "#d82800"], fr: "#2038a8" },
      { n: "Home computer", sw: ["#a0a0ff", "#40318d"], bg: "#40318d", b: ["#ffffff", "#a0a0ff", "#7869c4"], fr: "#a0a0ff" }
    ],
    setup: function () {
      P = curPal(); var px = Math.max(6, Math.floor(Math.min((W - 40) / 82, (H - 40) / 40))), cols = Math.floor((W - 40) / px), rows = Math.floor((H - 40) / px), ox = Math.floor((W - cols * px) / 2), oy = Math.floor((H - rows * px) / 2);
      var m = maskOf(word, cols, rows, 900, FAM_SANS, 0.9), Lf = { lines: m.L.lines, fs: m.L.fs * px, lh: m.L.lh * px, weight: m.L.weight, fam: m.L.fam, sx: m.L.sx, skew: m.L.skew }, wr = buildWriter(Lf, ox + cols * px / 2, oy + rows * px / 2 + Lf.fs * 0.03), cells = [], x, y;
      for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) if (cover(m, x + 0.5, y + 0.5) > 0.5) cells.push({ x: x, y: y, k: 0.02 + 0.94 * wr.key(ox + x * px + px / 2, oy + y * px + px / 2), s: Math.min(2, Math.floor(y / rows * 3 + ((x + y) % 2 ? 0.45 : 0))) });
      var CRT = layer(), g = CRT.g; g.fillStyle = "rgba(0,0,0,0.22)"; for (y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
      var vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.5)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
      g.strokeStyle = P.fr; g.lineWidth = 16; g.strokeRect(8, 8, W - 16, H - 16);
      S = { px: px, ox: ox, oy: oy, cells: cells, wr: wr, CRT: CRT };
    },
    frame: function (p, t) {
      ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H); var px = S.px, i;
      for (i = 0; i < S.cells.length; i++) {
        var c = S.cells[i]; if (c.k > p) continue; var age = clamp01((p - c.k) / 0.035), sc = 1 + 0.5 * (1 - age), sz = px * sc, x = S.ox + c.x * px - (sz - px) / 2, y = S.oy + c.y * px - (sz - px) / 2;
        ctx.globalAlpha = 0.4 + 0.6 * age; ctx.fillStyle = P.b[c.s]; ctx.fillRect(x, y, sz - 1, sz - 1); ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.fillRect(x, y, sz - 1, Math.max(1, px * 0.18)); ctx.globalAlpha = 1;
      }
      if (p < 1 && Math.floor(t / 250) % 2 === 0) { var tp = S.wr.tip(seg(p, 0.02, 0.96) * S.wr.total); ctx.fillStyle = P.b[0]; ctx.fillRect(tp.x - px / 2, tp.y - px / 2, px, px); }
      put(S.CRT);
    } };

  var GLYPHS = "ሀሁሂሃሄህሆለሉሊላሌልሎሐመሙሚማሜምሞሠረሩሪራሬርሮሰሱሲሳሴስሶቀበተነአከወዘየደገጠጨጰጸፈፐ";
  STY.matrix = { name: "Matrix rain", dur: 8000, live: true,
    about: "Ge'ez characters rain down the screen, and the letters of your word light up where the code lands, following the pen strokes.",
    pal: [
      { n: "Green", sw: ["#00ff66", "#001a0a"], bg: "#000a04", rain: "0,200,90", head: "#d8ffe6", hi: "#7dffb0" },
      { n: "Red", sw: ["#ff3b3b", "#1a0000"], bg: "#0a0202", rain: "210,40,40", head: "#ffe0e0", hi: "#ff8a8a" },
      { n: "Amber", sw: ["#ffb02e", "#1a1000"], bg: "#080500", rain: "220,150,20", head: "#fff3d0", hi: "#ffd37a" },
      { n: "Ice", sw: ["#4db8ff", "#00101a"], bg: "#020a10", rain: "50,150,230", head: "#e6f6ff", hi: "#9ad8ff" }
    ],
    setup: function () {
      P = curPal(); var cs = Math.max(12, Math.round(W / 88)), cols = Math.floor(W / cs), rows = Math.floor(H / cs), r = rng(33), m = maskOf(word, W, H, 900, FAM_SANS, 0.86), wr = buildWriter(m.L, W / 2, H / 2 + m.L.fs * 0.03), cells = [], x, y, colsA = [];
      for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) { var cx = x * cs + cs / 2, cy = y * cs + cs / 2; if (cover(m, cx, cy) > 0.5) cells.push({ cx: cx, cy: cy, k: 0.03 + 0.9 * wr.key(cx, cy), ch: GLYPHS[(r() * GLYPHS.length) | 0] }); }
      for (x = 0; x < cols; x++) colsA.push({ off: r() * (rows + 30), sp: 7 + r() * 14, len: 8 + ((r() * 16) | 0) });
      S = { cs: cs, cols: cols, rows: rows, cells: cells, colsA: colsA, gs: sprite(P.hi, 40, 0.5) };
    },
    frame: function (p, t) {
      ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H); var cs = S.cs, i, c, x, row;
      ctx.font = "400 " + (cs - 2) + "px " + FAM_SANS; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (x = 0; x < S.cols; x++) {
        c = S.colsA[x]; var head = (t / 1000 * c.sp + c.off) % (S.rows + c.len);
        for (i = 0; i < c.len; i++) { row = Math.floor(head) - i; if (row < 0 || row >= S.rows) continue; var a = Math.pow(1 - i / c.len, 1.6) * 0.8; ctx.fillStyle = i === 0 ? P.head : "rgba(" + P.rain + "," + a.toFixed(2) + ")"; ctx.fillText(GLYPHS[Math.floor(hash(x, row + Math.floor(t / 160 + x)) * GLYPHS.length)], x * cs + cs / 2, row * cs + cs / 2); }
      }
      for (i = 0; i < S.cells.length; i++) {
        c = S.cells[i]; var a2 = clamp01((p - c.k) * 22); if (a2 <= 0) continue;
        ctx.globalAlpha = a2 * 0.55; ctx.drawImage(S.gs, c.cx - cs * 1.1, c.cy - cs * 1.1, cs * 2.2, cs * 2.2); ctx.globalAlpha = a2; ctx.fillStyle = a2 < 1 ? P.head : P.hi; ctx.fillText(c.ch, c.cx, c.cy);
      }
      ctx.globalAlpha = 1;
    } };

  // ---------- studios ----------
  var STUDIOS = [
    { k: "craft", name: "Thread & tile", accent: "#ff7a59", on: "#1a0f0b", styles: ["stitch", "mosaic", "henna"] },
    { k: "ink", name: "Scribe's desk", accent: "#e5484d", on: "#ffffff", styles: ["manuscript", "gold", "linocut"] },
    { k: "light", name: "Light lab", accent: "#2fe3ff", on: "#04202a", styles: ["neon", "glass", "led"] },
    { k: "paint", name: "Paint & wall", accent: "#c6f23a", on: "#14200a", styles: ["pop", "graffiti", "water"] },
    { k: "draft", name: "Drafting room", accent: "#7fb2ff", on: "#06182f", styles: ["blueprint", "chalk"] },
    { k: "earth", name: "Stone & wood", accent: "#d9a066", on: "#1f1308", styles: ["stone", "wood", "sand"] },
    { k: "elem", name: "Fire & ice", accent: "#ff8a3d", on: "#240e02", styles: ["fire", "frost", "stardust"] },
    { k: "retro", name: "Retro screens", accent: "#4dff88", on: "#04210f", styles: ["pixel", "matrix"] }
  ];
  function studioOf(k) { for (var i = 0; i < STUDIOS.length; i++) if (STUDIOS[i].styles.indexOf(k) >= 0) return STUDIOS[i]; return STUDIOS[0]; }

