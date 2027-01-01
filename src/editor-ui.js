  // =====================================================================
  // EDITOR: view, interaction, panels, timeline, history, export
  // =====================================================================
  var vcv = $("stage"), vg = vcv.getContext("2d"), VIEW = { k: 1, dpr: 1 }, fontsReady = false;
  function getL(id) { for (var i = 0; i < DOC.layers.length; i++) if (DOC.layers[i].id === id) return DOC.layers[i]; return null; }
  function selL() { return SEL && SEL !== "bg" ? getL(SEL) : null; }
  function touch() { DIRTY = true; }
  function ser() { return JSON.stringify(DOC, function (k, v) { return k.charAt(0) === "_" ? undefined : v; }); }
  var saveTimer = 0;
  function persist(s) { clearTimeout(saveTimer); saveTimer = setTimeout(function () { try { localStorage.setItem("fidel-editor-v1", s); } catch (e) { /* storage can be blocked */ } }, 500); }
  function commit() { var s = ser(); if (HIST[HI] === s) return; HIST = HIST.slice(0, HI + 1); HIST.push(s); if (HIST.length > 60) HIST.shift(); HI = HIST.length - 1; persist(s); updUndo(); }
  function loadDoc(s) {
    var d = JSON.parse(s); if (!d || !d.layers || !d.w) throw new Error("bad project"); DOC = d; DOC.bg = DOC.bg || BGS[0]; if (!getL(SEL) && SEL !== "bg") SEL = DOC.layers.length ? DOC.layers[DOC.layers.length - 1].id : null; TNOW = Math.min(TNOW, DOC.dur);
    DOC.layers.forEach(function (L) { if (L.type === "logo") relayout(L); });
    fullRefresh();
  }
  function undo() { if (HI > 0) { HI--; loadDoc(HIST[HI]); persist(HIST[HI]); updUndo(); } }
  function redo() { if (HI < HIST.length - 1) { HI++; loadDoc(HIST[HI]); persist(HIST[HI]); updUndo(); } }
  function updUndo() { $("undo").disabled = HI <= 0; $("redo").disabled = HI >= HIST.length - 1; }

  function resizeView() {
    var wrap = $("stagewrap"), cs = getComputedStyle(wrap), aw = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ah = wrap.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (aw < 20 || ah < 20) return; var k = Math.min(aw / DOC.w, ah / DOC.h), dpr = Math.min(window.devicePixelRatio || 1, 2);
    VIEW.k = k; VIEW.dpr = dpr; vcv.style.width = Math.round(DOC.w * k) + "px"; vcv.style.height = Math.round(DOC.h * k) + "px"; vcv.width = Math.round(DOC.w * k * dpr); vcv.height = Math.round(DOC.h * k * dpr); touch();
  }
  function lscView() { return Math.min(1.1, Math.max(0.2, VIEW.k * VIEW.dpr)); }
  function paint() {
    if (!DOC || EXPORTING) return; var k = VIEW.k * VIEW.dpr;
    try { drawDoc(vg, k, TNOW, "v", lscView()); } catch (e) { if (window.console) console.error(e); }
    if (DRAW.cur) { vg.save(); vg.setTransform(k, 0, 0, k, 0, 0); vg.lineWidth = DRAW.w; vg.strokeStyle = DRAW.color; vg.lineCap = "round"; vg.lineJoin = "round"; tracePath(vg, DRAW.cur.pts); vg.stroke(); vg.restore(); }
    var L = selL(); if (L && L.vis && !DRAW.on) drawSel(L, k); placeHead();
  }
  function corners(L) {
    var c = Math.cos(L.rot * Math.PI / 180), s = Math.sin(L.rot * Math.PI / 180), hw = L.w * L.sc / 2, hh = L.h * L.sc / 2;
    function P(x, y) { return { x: L.x + x * c - y * s, y: L.y + x * s + y * c }; }
    return [P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh)];
  }
  function rotHandle(L) { var c = Math.cos(L.rot * Math.PI / 180), s = Math.sin(L.rot * Math.PI / 180), d = L.h * L.sc / 2 + 34 / VIEW.k; return { x: L.x + d * s, y: L.y - d * c }; }
  function drawSel(L, k) {
    var cs = corners(L), rh = rotHandle(L); vg.save(); vg.setTransform(1, 0, 0, 1, 0, 0); vg.strokeStyle = "#3da9ff"; vg.lineWidth = 1.5 * VIEW.dpr; vg.beginPath();
    cs.forEach(function (p, i) { if (i) vg.lineTo(p.x * k, p.y * k); else vg.moveTo(p.x * k, p.y * k); }); vg.closePath(); vg.stroke();
    var top = { x: (cs[0].x + cs[1].x) / 2, y: (cs[0].y + cs[1].y) / 2 }; vg.beginPath(); vg.moveTo(top.x * k, top.y * k); vg.lineTo(rh.x * k, rh.y * k); vg.stroke();
    vg.fillStyle = "#fff"; [cs[2], rh].forEach(function (p, i) { vg.beginPath(); vg.arc(p.x * k, p.y * k, (i ? 6 : 5) * VIEW.dpr, 0, 6.283); vg.fill(); vg.stroke(); }); vg.restore();
  }
  function toDoc(ev) { var r = vcv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * DOC.w, y: (ev.clientY - r.top) / r.height * DOC.h }; }
  function hit(L, p) {
    var c = Math.cos(-L.rot * Math.PI / 180), s = Math.sin(-L.rot * Math.PI / 180), dx = p.x - L.x, dy = p.y - L.y, lx = (dx * c - dy * s) / L.sc, ly = (dx * s + dy * c) / L.sc;
    return Math.abs(lx) <= L.w / 2 && Math.abs(ly) <= L.h / 2;
  }
  var drag = null;
  vcv.addEventListener("pointerdown", function (ev) {
    if (DRAW.on) { var q = toDoc(ev); DRAW.cur = { pts: [[q.x, q.y]] }; vcv.setPointerCapture(ev.pointerId); touch(); return; }
    if (PLAYING) return; var p = toDoc(ev), L = selL(), tol = 18 / VIEW.k;
    if (L && !L.lock) {
      var cs = corners(L), rh = rotHandle(L);
      if (Math.hypot(p.x - rh.x, p.y - rh.y) < tol) { drag = { m: "rot", L: L, a0: Math.atan2(p.y - L.y, p.x - L.x), r0: L.rot }; vcv.setPointerCapture(ev.pointerId); return; }
      if (Math.hypot(p.x - cs[2].x, p.y - cs[2].y) < tol) { drag = { m: "scl", L: L, d0: Math.hypot(p.x - L.x, p.y - L.y), s0: L.sc }; vcv.setPointerCapture(ev.pointerId); return; }
    }
    for (var i = DOC.layers.length - 1; i >= 0; i--) { var Q = DOC.layers[i]; if (Q.vis && hit(Q, p)) { SEL = Q.id; buildProps(); buildLayers(); buildTL(); touch(); if (!Q.lock) { drag = { m: "mov", L: Q, px: p.x, py: p.y, x0: Q.x, y0: Q.y }; vcv.setPointerCapture(ev.pointerId); } return; } }
    SEL = "bg"; buildProps(); buildLayers(); buildTL(); touch();
  });
  vcv.addEventListener("pointermove", function (ev) {
    if (DRAW.on && DRAW.cur) { var q = toDoc(ev), pts = DRAW.cur.pts, lp = pts[pts.length - 1]; if (DRAW.straight) { pts[1] = [q.x, q.y]; } else if (Math.hypot(q.x - lp[0], q.y - lp[1]) > 3) pts.push([q.x, q.y]); touch(); return; }
    if (!drag) return; var p = toDoc(ev), L = drag.L;
    if (drag.m === "mov") { L.x = Math.round(drag.x0 + p.x - drag.px); L.y = Math.round(drag.y0 + p.y - drag.py); }
    else if (drag.m === "scl") { L.sc = clamp(drag.s0 * Math.hypot(p.x - L.x, p.y - L.y) / Math.max(1, drag.d0), 0.1, 6); }
    else { var a = Math.atan2(p.y - L.y, p.x - L.x); L.rot = Math.round((drag.r0 + (a - drag.a0) * 180 / Math.PI) * 10) / 10; if (Math.abs(L.rot % 90) < 3 || Math.abs(L.rot % 90) > 87) L.rot = Math.round(L.rot / 90) * 90; }
    touch();
  });
  function endDraw() { if (DRAW.on && DRAW.cur) { var pts = DRAW.cur.pts; DRAW.cur = null; if (pts.length < 2) pts.push([pts[0][0] + 0.5, pts[0][1] + 0.5]); var L = mkPath(pts, DRAW.color, DRAW.w); DOC.layers.push(L); SEL = L.id; commit(); buildLayers(); buildTL(); touch(); } }
  function endDrag() { endDraw(); if (drag) { drag = null; commit(); buildProps(); } }
  vcv.addEventListener("pointerup", endDrag); vcv.addEventListener("pointercancel", endDrag);
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---- layers panel ----
  var TYPE_LABEL = { styled: "Style", logo: "Logo", icon: "Icon", path: "Draw" };
  var DRAW = { on: false, w: 12, color: "#ffffff", straight: false, cur: null };
  function mkBtn(txt, title, fn, cls) { var b = document.createElement("button"); b.type = "button"; b.className = cls || "ib"; b.textContent = txt; if (title) { b.title = title; b.setAttribute("aria-label", title); } b.addEventListener("click", function (e) { e.stopPropagation(); fn(e); }); return b; }
  function buildLayers() {
    var el = $("layers"); el.textContent = ""; var h = document.createElement("p"); h.className = "ph"; h.textContent = "Layers"; el.appendChild(h);
    DOC.layers.slice().reverse().forEach(function (L) {
      var r = document.createElement("div"); r.className = "lrow"; r.setAttribute("aria-selected", SEL === L.id ? "true" : "false");
      var ty = document.createElement("span"); ty.className = "ty"; ty.textContent = TYPE_LABEL[L.type]; var nm = document.createElement("span"); nm.className = "nm"; nm.textContent = L.name + (L.type !== "icon" ? "  " + toFidel(L.word || "") : "");
      var eye = mkBtn(L.vis ? "Show" : "Hide", L.vis ? "Hide layer" : "Show layer", function () { L.vis = !L.vis; commit(); touch(); buildLayers(); }); eye.setAttribute("aria-pressed", L.vis ? "true" : "false");
      var lk = mkBtn(L.lock ? "Locked" : "Lock", "Lock layer", function () { L.lock = !L.lock; commit(); buildLayers(); }); lk.setAttribute("aria-pressed", L.lock ? "true" : "false");
      r.appendChild(ty); r.appendChild(nm); r.appendChild(eye); r.appendChild(lk);
      r.addEventListener("click", function () { SEL = L.id; fullRefresh(); }); el.appendChild(r);
    });
    var bgr = document.createElement("div"); bgr.className = "lrow"; bgr.setAttribute("aria-selected", SEL === "bg" ? "true" : "false"); bgr.innerHTML = '<span class="ty">Canvas</span><span class="nm">Background</span>'; bgr.addEventListener("click", function () { SEL = "bg"; fullRefresh(); }); el.appendChild(bgr);
    var L = selL(); if (L) {
      var row = document.createElement("div"); row.className = "row";
      var idx = DOC.layers.indexOf(L);
      row.appendChild(mkBtn("Up", "Bring forward", function () { if (idx < DOC.layers.length - 1) { DOC.layers.splice(idx, 1); DOC.layers.splice(idx + 1, 0, L); commit(); fullRefresh(); } }, "tb"));
      row.appendChild(mkBtn("Down", "Send backward", function () { if (idx > 0) { DOC.layers.splice(idx, 1); DOC.layers.splice(idx - 1, 0, L); commit(); fullRefresh(); } }, "tb"));
      row.appendChild(mkBtn("Duplicate", "Duplicate layer", dupSel, "tb")); row.appendChild(mkBtn("Delete", "Delete layer", delSel, "tb")); el.appendChild(row);
    }
  }
  function dupSel() { var L = selL(); if (!L) return; var c = JSON.parse(JSON.stringify(L, function (k, v) { return k.charAt(0) === "_" ? undefined : v; })); c.id = newId(); c.name = L.name + " copy"; c.x += 30; c.y += 30; DOC.layers.push(c); SEL = c.id; commit(); fullRefresh(); }
  function delSel() { var L = selL(); if (!L) return; DOC.layers.splice(DOC.layers.indexOf(L), 1); SEL = DOC.layers.length ? DOC.layers[DOC.layers.length - 1].id : "bg"; commit(); fullRefresh(); }
  function addLayer(L) { DOC.layers.push(L); SEL = L.id; TNOW = Math.max(TNOW, 0); commit(); fullRefresh(); setTab("edit"); }

  // ---- add rail ----

  function toggleDraw() {
    DRAW.on = !DRAW.on; DRAW.cur = null; var b = $("drawbtn"); if (b) b.setAttribute("aria-pressed", DRAW.on ? "true" : "false"); vcv.style.cursor = DRAW.on ? "crosshair" : "";
    if (DRAW.on) { PLAYING = false; updPlay(); pickerPanel("Draw", function (el) {
      p2(el, "Drag on the canvas to draw. Each stroke becomes its own layer that draws itself on the timeline. Tap Draw again to stop.");
      el.appendChild(fld("Brush size", inRange(function () { return DRAW.w; }, function (v) { DRAW.w = v; }, 2, 60, 1)));
      el.appendChild(fld("Color", inColor(function () { return DRAW.color; }, function (v) { DRAW.color = v; })));
      el.appendChild(fld("Straight line", inCheck(function () { return DRAW.straight; }, function (v) { DRAW.straight = v; })));
      var rw = document.createElement("div"); rw.className = "row"; rw.appendChild(mkBtn("Done drawing", "Stop drawing", function () { if (DRAW.on) toggleDraw(); }, "tb pri")); el.appendChild(rw);
    }); } else buildProps();
  }
  function buildRail() {
    var r = $("rail"); r.textContent = "";
    [["ሰ", "Styled text", openStylePicker], ["አ", "Logo text", function () { addLayer(mkLogo("selam")); }], ["★", "Icon", openIconPicker], ["✎", "Draw", toggleDraw], ["▦", "Templates", openTemplates]].forEach(function (a) {
      var b = document.createElement("button"); b.type = "button"; b.className = "rb"; b.innerHTML = "<b></b>" + a[1]; b.firstChild.textContent = a[0]; if (a[1] === "Draw") { b.id = "drawbtn"; b.setAttribute("aria-pressed", DRAW.on ? "true" : "false"); } b.addEventListener("click", a[2]); r.appendChild(b);
    });
  }
  function pickerPanel(title, build) { SEL = SEL; var el = $("props"); el.textContent = ""; var h = document.createElement("p"); h.className = "ph"; h.textContent = title; el.appendChild(h); build(el); setTab("edit"); }
  function openStylePicker() {
    pickerPanel("Add styled text", function (el) {
      STUDIOS.forEach(function (sd) {
        var s = document.createElement("p"); s.className = "sub"; s.textContent = sd.name; el.appendChild(s); var g = document.createElement("div"); g.className = "grid";
        sd.styles.forEach(function (k) { var b = document.createElement("button"); b.type = "button"; b.className = "gb"; b.textContent = STY[k].name; b.addEventListener("click", function () { addLayer(mkStyled(k, "selam")); }); g.appendChild(b); }); el.appendChild(g);
      });
    });
  }
  function iconThumb(k, sz) { var c = document.createElement("canvas"); c.width = c.height = sz * 2; c.style.width = c.style.height = sz + "px"; drawIcon(c.getContext("2d"), k, sz, sz, sz * 1.6, "#eceef5"); return c; }
  function openIconPicker() {
    pickerPanel("Add icon", function (el) { var g = document.createElement("div"); g.className = "grid"; Object.keys(ICONS).forEach(function (k) { var b = document.createElement("button"); b.type = "button"; b.className = "gb"; b.appendChild(iconThumb(k, 30)); b.appendChild(document.createTextNode(ICONS[k].n)); b.addEventListener("click", function () { addLayer(mkIcon(k)); }); g.appendChild(b); }); el.appendChild(g); });
  }

  // ---- property controls ----
  function fld(label, el) { var d = document.createElement("label"); d.className = "fld"; var s = document.createElement("span"); s.textContent = label; d.appendChild(s); d.appendChild(el); return d; }
  function sub(el, t) { var s = document.createElement("p"); s.className = "sub"; s.textContent = t; el.appendChild(s); }
  function inRange(get, set, mn, mx, st, after) { var e = document.createElement("input"); e.type = "range"; e.min = mn; e.max = mx; e.step = st || 1; e.value = get(); e.addEventListener("input", function () { set(+e.value); if (after) after(); touch(); }); e.addEventListener("change", commit); return e; }
  function inSel(opts, get, set, after) { var e = document.createElement("select"); opts.forEach(function (o) { var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; e.appendChild(op); }); e.value = get(); e.addEventListener("change", function () { set(e.value); if (after) after(); touch(); commit(); }); return e; }
  function inColor(get, set) { var e = document.createElement("input"); e.type = "color"; e.value = get(); e.addEventListener("input", function () { set(e.value); touch(); }); e.addEventListener("change", commit); return e; }
  function inText(get, set, delay) { var e = document.createElement("input"); e.type = "text"; e.value = get(); e.setAttribute("spellcheck", "false"); var tm = 0; e.addEventListener("input", function () { clearTimeout(tm); tm = setTimeout(function () { set(e.value); touch(); buildLayers(); buildTL(); }, delay || 0); }); e.addEventListener("change", function () { set(e.value); touch(); commit(); }); return e; }
  function inCheck(get, set, after) { var e = document.createElement("input"); e.type = "checkbox"; e.checked = !!get(); e.addEventListener("change", function () { set(e.checked); if (after) after(); touch(); commit(); }); return e; }
  function letterChips(L, key, none) {
    var wrap = document.createElement("div"); wrap.className = "chipr"; var chars = Array.from(toFidel(L.word || "")).filter(function (c) { return c !== " "; }), all = Array.from(toFidel(L.word || ""));
    var b0 = document.createElement("button"); b0.type = "button"; b0.className = "chip"; b0.textContent = none || "none"; b0.style.fontFamily = "var(--font-ui)"; b0.style.fontSize = "12px"; b0.setAttribute("aria-pressed", L[key] < 0 ? "true" : "false"); b0.addEventListener("click", function () { L[key] = -1; commit(); touch(); buildProps(); }); wrap.appendChild(b0);
    all.forEach(function (ch, i) { if (ch === " ") return; var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = ch; b.setAttribute("aria-pressed", L[key] === i ? "true" : "false"); b.addEventListener("click", function () { L[key] = i; commit(); touch(); buildProps(); }); wrap.appendChild(b); });
    return wrap;
  }
  function iconSel(get, set) { return inSel(Object.keys(ICONS).map(function (k) { return [k, ICONS[k].n]; }), get, set); }
  function commonProps(el, L) {
    sub(el, "Transform");
    el.appendChild(fld("Opacity", inRange(function () { return L.op; }, function (v) { L.op = v; }, 0, 1, 0.01)));
    el.appendChild(fld("Scale", inRange(function () { return L.sc; }, function (v) { L.sc = v; }, 0.1, 4, 0.01)));
    el.appendChild(fld("Rotate", inRange(function () { return L.rot; }, function (v) { L.rot = v; }, -180, 180, 1)));
    el.appendChild(fld("Blend", inSel([["source-over", "Normal"], ["multiply", "Multiply"], ["screen", "Screen"], ["overlay", "Overlay"], ["difference", "Difference"]], function () { return L.blend; }, function (v) { L.blend = v; })));
    var r = document.createElement("div"); r.className = "row";
    [["Center", function () { L.x = DOC.w / 2; L.y = DOC.h / 2; }], ["Left", function () { L.x = L.w * L.sc / 2 + 40; }], ["Right", function () { L.x = DOC.w - L.w * L.sc / 2 - 40; }], ["Top", function () { L.y = L.h * L.sc / 2 + 40; }], ["Bottom", function () { L.y = DOC.h - L.h * L.sc / 2 - 40; }]].forEach(function (a) { r.appendChild(mkBtn(a[0], "Align " + a[0], function () { a[1](); touch(); commit(); }, "tb")); });
    el.appendChild(r);
  }
  function buildProps() {
    var el = $("props"); el.textContent = ""; var L = selL(), h = document.createElement("p"); h.className = "ph";
    if (SEL === "bg" || !L) { h.textContent = "Canvas"; el.appendChild(h); canvasProps(el); return; }
    h.textContent = L.name; el.appendChild(h); el.appendChild(fld("Name", inText(function () { return L.name; }, function (v) { L.name = v; }, 200)));
    if (L.type === "styled") {
      var st = STY[L.style];
      sub(el, "Text"); el.appendChild(fld("Word", inText(function () { return L.word; }, function (v) { L.word = v; }, 450)));
      sub(el, "Style");
      var opts = []; STUDIOS.forEach(function (sd) { sd.styles.forEach(function (k) { opts.push([k, sd.name + ": " + STY[k].name]); }); });
      el.appendChild(fld("Style", inSel(opts, function () { return L.style; }, function (v) { L.style = v; L.pal = 0; L.mode = 0; L.name = STY[v].name; }, function () { buildProps(); buildLayers(); })));
      var sw = document.createElement("div"); sw.className = "sw"; st.pal.forEach(function (pl, i) { var b = document.createElement("button"); b.type = "button"; b.className = "swb"; b.style.background = "linear-gradient(135deg," + pl.sw[0] + " 50%," + pl.sw[1] + " 50%)"; b.title = pl.n; b.setAttribute("aria-label", pl.n); b.setAttribute("aria-pressed", L.pal === i ? "true" : "false"); b.addEventListener("click", function () { L.pal = i; touch(); commit(); buildProps(); }); sw.appendChild(b); }); el.appendChild(fld("Colors", sw));
      if (st.modes) { var mr = document.createElement("div"); mr.className = "chipr"; st.modes.forEach(function (n, i) { var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.style.fontFamily = "var(--font-ui)"; b.style.fontSize = "12px"; b.textContent = n; b.setAttribute("aria-pressed", L.mode === i ? "true" : "false"); b.addEventListener("click", function () { L.mode = i; touch(); commit(); buildProps(); }); mr.appendChild(b); }); el.appendChild(fld("Technique", mr)); }
      el.appendChild(fld("Font", inSel(TYPES.map(function (T) { return [T.k, T.n]; }), function () { return L.font; }, function (v) { L.font = v; })));
      el.appendChild(fld("Cut out", inCheck(function () { return L.cut; }, function (v) { L.cut = v; })));
      p2(el, "On: the background of the style is removed so the lettering sits on your canvas. Not available for Pop art.");
      sub(el, "Box"); el.appendChild(fld("Width", inRange(function () { return L.w; }, function (v) { L.w = Math.round(v); }, 200, 2000, 10)));
      el.appendChild(fld("Height", inRange(function () { return L.h; }, function (v) { L.h = Math.round(v); }, 120, 1600, 10)));
      sub(el, "Drawing"); el.appendChild(fld("Draw time", inRange(function () { return L.adur; }, function (v) { L.adur = v; }, 0.5, 20, 0.1)));
    } else if (L.type === "logo") {
      sub(el, "Text"); el.appendChild(fld("Word", inText(function () { return L.word; }, function (v) { L.word = v; relayout(L); }, 0)));
      el.appendChild(fld("Font", inSel(TYPES.filter(function (T) { return T.k !== "auto"; }).map(function (T) { return [T.k, T.n]; }), function () { return L.font; }, function (v) { L.font = v; relayout(L); })));
      el.appendChild(fld("Color", inColor(function () { return L.color; }, function (v) { L.color = v; })));
      el.appendChild(fld("Size", inRange(function () { return L.size; }, function (v) { L.size = v; relayout(L); }, 60, 700, 2)));
      el.appendChild(fld("Spacing", inRange(function () { return L.track; }, function (v) { L.track = v; relayout(L); }, -40, 160, 1)));
      el.appendChild(fld("Tall / short", inRange(function () { return L.stretch; }, function (v) { L.stretch = v; }, 0.5, 2, 0.01)));
      el.appendChild(fld("Outline", inRange(function () { return L.outline; }, function (v) { L.outline = v; }, 0, 24, 1)));
      el.appendChild(fld("Outline color", inColor(function () { return L.outlineColor; }, function (v) { L.outlineColor = v; })));
      el.appendChild(fld("Outline only", inCheck(function () { return L.strokeOnly; }, function (v) { L.strokeOnly = v; })));
      sub(el, "Concept effects"); p2(el, "Turn a letter into an idea. Pick a letter, then tune it.");
      el.appendChild(fld("Falling letter", letterChips(L, "fall")));
      el.appendChild(fld("Icon replaces", letterChips(L, "repl"))); if (L.repl >= 0) el.appendChild(fld("Icon", iconSel(function () { return L.replIcon; }, function (v) { L.replIcon = v; })));
      el.appendChild(fld("Carve icon in", letterChips(L, "carve"))); if (L.carve >= 0) { el.appendChild(fld("Icon", iconSel(function () { return L.carveIcon; }, function (v) { L.carveIcon = v; }))); el.appendChild(fld("Icon size", inRange(function () { return L.carveSize; }, function (v) { L.carveSize = v; }, 0.15, 0.9, 0.01))); }
      el.appendChild(fld("Object on top of", letterChips(L, "perch"))); if (L.perch >= 0) { el.appendChild(fld("Object", iconSel(function () { return L.perchIcon; }, function (v) { L.perchIcon = v; }))); el.appendChild(fld("Object size", inRange(function () { return L.perchSize; }, function (v) { L.perchSize = v; }, 0.15, 1.2, 0.01))); el.appendChild(fld("Shift x", inRange(function () { return L.perchDx; }, function (v) { L.perchDx = v; }, -0.5, 0.5, 0.01))); el.appendChild(fld("Shift y", inRange(function () { return L.perchDy; }, function (v) { L.perchDy = v; }, -0.5, 0.5, 0.01))); }
      el.appendChild(fld("Icon color", inColor(function () { return L.iconColor || L.color; }, function (v) { L.iconColor = v; })));
      el.appendChild(fld("Slice", inCheck(function () { return L.slice; }, function (v) { L.slice = v; }))); if (L.slice) { el.appendChild(fld("Cut height", inRange(function () { return L.sliceY; }, function (v) { L.sliceY = v; }, 0.1, 0.9, 0.01))); el.appendChild(fld("Shift", inRange(function () { return L.sliceDx; }, function (v) { L.sliceDx = v; }, -0.4, 0.4, 0.01))); }
      sub(el, "Shape and depth");
      el.appendChild(fld("Curve", inRange(function () { return L.arc; }, function (v) { L.arc = v; }, -1, 1, 0.01)));
      el.appendChild(fld("Wave", inRange(function () { return L.wave; }, function (v) { L.wave = v; }, 0, 1, 0.01)));
      el.appendChild(fld("3D depth", inRange(function () { return L.ext; }, function (v) { L.ext = v; }, 0, 40, 1))); el.appendChild(fld("Depth color", inColor(function () { return L.extColor; }, function (v) { L.extColor = v; })));
      sub(el, "Style");
      el.appendChild(fld("Gradient fill", inCheck(function () { return L.grad; }, function (v) { L.grad = v; }))); el.appendChild(fld("Second color", inColor(function () { return L.color2 || "#ff4d6d"; }, function (v) { L.color2 = v; })));
      el.appendChild(fld("Block behind", inCheck(function () { return L.block; }, function (v) { L.block = v; }))); el.appendChild(fld("Block color", inColor(function () { return L.blockColor; }, function (v) { L.blockColor = v; })));
      sub(el, "Ideas"); ideasUI(el, L);
      sub(el, "Animation"); el.appendChild(fld("In", inSel(ANIMS_LOGO, function () { return L.anim; }, function (v) { L.anim = v; })));
      el.appendChild(fld("Speed (s)", inRange(function () { return L.adur; }, function (v) { L.adur = v; }, 0.3, 6, 0.1)));
    } else if (L.type === "path") {
      sub(el, "Stroke"); el.appendChild(fld("Color", inColor(function () { return L.color; }, function (v) { L.color = v; }))); el.appendChild(fld("Width", inRange(function () { return L.lw; }, function (v) { L.lw = v; }, 2, 80, 1)));
      sub(el, "Animation"); el.appendChild(fld("In", inSel([["none", "None"], ["draw", "Draw on"], ["fade", "Fade in"]], function () { return L.anim; }, function (v) { L.anim = v; }))); el.appendChild(fld("Speed (s)", inRange(function () { return L.adur; }, function (v) { L.adur = v; }, 0.2, 8, 0.1)));
    } else {
      sub(el, "Icon"); el.appendChild(fld("Shape", iconSel(function () { return L.icon; }, function (v) { L.icon = v; L.name = ICONS[v].n; }))); el.appendChild(fld("Color", inColor(function () { return L.color; }, function (v) { L.color = v; })));
      el.appendChild(fld("Size", inRange(function () { return L.w; }, function (v) { L.w = L.h = Math.round(v); }, 40, 1200, 2)));
      sub(el, "Animation"); el.appendChild(fld("In", inSel(ANIMS_ICON, function () { return L.anim; }, function (v) { L.anim = v; }))); el.appendChild(fld("Speed (s)", inRange(function () { return L.adur; }, function (v) { L.adur = v; }, 0.2, 5, 0.1)));
    }
    commonProps(el, L);
  }

  // ---- ideas for a word, and A/B/C versions ----
  var IDEAS = [["buna", "cup", "repl", 0, "Cup instead of the first letter"], ["bunna", "cup", "repl", 0, "Cup instead of the first letter"], ["fikir", "heart", "perch", 0, "Heart on top"], ["lib", "heart", "repl", 1, "Heart instead of the last letter"], ["tsehay", "sun", "perch", 1, "Sun rising over the word"], ["chereka", "moon", "perch", 1, "Moon on top"], ["bet", "house", "repl", 0, "House instead of the first letter"], ["eshat", "flame", "perch", 1, "Flame on top"], ["wuha", "drop", "repl", 1, "Water drop instead of a letter"], ["terara", "mountain", "repl", 1, "Mountain instead of a letter"], ["demena", "cloud", "perch", 1, "Cloud on top"], ["negus", "crown", "perch", 1, "Crown on top"], ["kokeb", "star", "perch", 0, "Star on top"], ["ayn", "eye", "repl", 0, "Eye instead of the first letter"], ["selam", "sun", "perch", 1, "Sun over the word of peace"], ["ityopia", "star", "perch", 2, "Star over the word"], ["gobez", "crown", "perch", 0, "Crown for the brave"], ["konjo", "heart", "perch", 2, "Heart on top"], ["mulu", "star", "perch", 1, "Star on top"], ["dink", "leaf", "perch", 0, "Leaf on top"], ["abeba", "leaf", "repl", 0, "Flower leaf instead of a letter"], ["meskel", "star", "perch", 2, "Meskel star on top"], ["genna", "star", "perch", 0, "Star for Genna"], ["timket", "drop", "repl", 0, "Water drop for Timket"], ["enkutatash", "sun", "perch", 2, "Sun for New Year"], ["hulum", "star", "perch", 0, "Star on top"], ["fikr", "heart", "repl", 0, "Heart instead of a letter"], ["rihab", "cup", "repl", 0, "Cup instead of a letter"], ["shay", "cup", "repl", 0, "Tea cup instead of a letter"], ["injera", "circle", "repl", 1, "Round injera instead of a letter"], ["zeytuna", "leaf", "perch", 1, "Olive leaf on top"], ["hayl", "bolt", "repl", 0, "Bolt for strength"], ["bahir", "drop", "repl", 0, "Water drop"], ["wenz", "drop", "repl", 0, "Water drop"], ["kulkual", "leaf", "perch", 0, "Leaf on top"], ["libse", "heart", "perch", 1, "Heart on top"], ["ayne", "eye", "repl", 0, "Eye instead of a letter"], ["yene", "heart", "perch", 0, "Heart on top"]];
  function ideaFor(L) {
    var fw = toFidel(L.word || ""), out = []; IDEAS.forEach(function (a) { if (toFidel(a[0]) === fw) out.push({ n: a[4], mode: a[2], icon: a[1], i: a[3] }); }); return out;
  }
  function clearFx(L) { L.fall = -1; L.repl = -1; L.carve = -1; L.perch = -1; L.slice = false; L.arc = 0; L.wave = 0; L.ext = 0; }
  function applyIdea(L, a) { clearFx(L); var n = Array.from(toFidel(L.word)).length, i = Math.min(a.i, n - 1); if (a.mode === "repl") { L.repl = i; L.replIcon = a.icon; } else if (a.mode === "perch") { L.perch = i; L.perchIcon = a.icon; L.perchSize = 0.5; L.perchDx = 0; L.perchDy = 0; } else if (a.mode === "carve") { L.carve = i; L.carveIcon = a.icon; } else if (a.mode === "fall") L.fall = i; else if (a.mode === "wave") L.wave = 0.5; else if (a.mode === "arc") L.arc = 0.6; else if (a.mode === "slice") { L.slice = true; } touch(); commit(); buildProps(); }
  function ideasUI(el, L) {
    var list = ideaFor(L), n = Array.from(toFidel(L.word || "")).length; if (n < 2) { p2(el, "Type a word of two or more letters for ideas."); return; }
    list.push({ n: "Letter falling", mode: "fall", i: Math.min(1, n - 1) }, { n: "Crown on top", mode: "perch", icon: "crown", i: 0 }, { n: "Heart carved in a letter", mode: "carve", icon: "heart", i: Math.min(1, n - 1) }, { n: "Wavy", mode: "wave", i: 0 }, { n: "Arched", mode: "arc", i: 0 }, { n: "Sliced", mode: "slice", i: 0 });
    var wrap = document.createElement("div"); wrap.className = "chipr"; list.forEach(function (a, k) { var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.style.fontFamily = "var(--font-ui)"; b.style.fontSize = "12px"; b.textContent = (k < list.length - 6 ? "★ " : "") + a.n; b.addEventListener("click", function () { applyIdea(L, a); }); wrap.appendChild(b); }); el.appendChild(wrap);
    var r = document.createElement("div"); r.className = "row"; r.appendChild(mkBtn("Show 3 versions (A, B, C)", "Show three versions", function () { openVariants(L); }, "tb")); el.appendChild(r);
  }
  function openVariants(L) {
    var n = Array.from(toFidel(L.word || "")).length, base = JSON.parse(JSON.stringify(L, function (k, v) { return k.charAt(0) === "_" ? undefined : v; })), ic = ["heart", "star", "leaf", "drop", "crown", "flame", "sun", "moon", "bolt", "eye", "paw", "cloud"], vs = [], j;
    function pick(a) { return a[Math.floor(Math.random() * a.length)]; } function ri() { return Math.floor(Math.random() * n); }
    for (j = 0; j < 3; j++) { var V = JSON.parse(JSON.stringify(base)); clearFx(V); var kind = [["repl", "perch", "carve"], ["fall", "slice", "wave"], ["arc", "perch", "repl"]][j]; var a = { mode: pick(kind), icon: pick(ic), i: ri() }; V.anim = "none"; if (a.mode === "fall") V.fall = a.i; else if (a.mode === "slice") V.slice = true; else if (a.mode === "wave") V.wave = 0.5; else if (a.mode === "arc") V.arc = 0.55; else if (a.mode === "repl") { V.repl = a.i; V.replIcon = a.icon; } else if (a.mode === "perch") { V.perch = a.i; V.perchIcon = a.icon; V.perchSize = 0.5; } else { V.carve = a.i; V.carveIcon = a.icon; V.carveSize = 0.5; } relayout(V); vs.push(V); }
    var ov = $("vx"); ov.textContent = ""; var box = document.createElement("div"); box.className = "xbox"; var h = document.createElement("h2"); h.textContent = "Pick a version"; box.appendChild(h);
    var grid = document.createElement("div"); grid.className = "grid"; grid.style.gridTemplateColumns = "repeat(3, minmax(0,1fr))";
    vs.forEach(function (V, k) {
      var c = mk(300, 200), g = c.getContext("2d"), s = Math.min(280 / V.w, 180 / V.h); g.fillStyle = "#2a2d3c"; g.fillRect(0, 0, 300, 200); g.setTransform(s, 0, 0, s, 150, 100); drawLogo(g, V, 99);
      var b = document.createElement("button"); b.type = "button"; b.className = "gb"; c.style.width = "100%"; c.style.height = "auto"; b.appendChild(c); b.appendChild(document.createTextNode("ABC".charAt(k))); b.addEventListener("click", function () { var keep = L.anim, kd = L.adur; Object.keys(V).forEach(function (key) { if (["id", "x", "y", "start", "dur", "name", "anim", "adur"].indexOf(key) < 0) L[key] = V[key]; }); relayout(L); ov.hidden = true; touch(); commit(); buildProps(); }); grid.appendChild(b);
    });
    box.appendChild(grid); var row = document.createElement("div"); row.className = "row"; row.appendChild(mkBtn("Shuffle", "Shuffle", function () { openVariants(L); }, "tb")); row.appendChild(mkBtn("Close", "Close", function () { ov.hidden = true; }, "tb")); box.appendChild(row); ov.appendChild(box); ov.hidden = false;
  }
  function p2(el, t) { var p = document.createElement("p"); p.className = "hint"; p.textContent = t; el.appendChild(p); }
  function canvasProps(el) {
    sub(el, "Background"); var sw = document.createElement("div"); sw.className = "sw";
    BGS.forEach(function (b) { var bt = document.createElement("button"); bt.type = "button"; bt.className = "swb"; bt.style.background = b.kind === "none" ? "repeating-conic-gradient(#888 0% 25%, #bbb 0% 50%) 50% / 10px 10px" : "linear-gradient(135deg," + b.c1 + " 50%," + b.c2 + " 50%)"; bt.title = b.n; bt.setAttribute("aria-label", b.n); bt.addEventListener("click", function () { DOC.bg = JSON.parse(JSON.stringify(b)); touch(); commit(); buildProps(); }); sw.appendChild(bt); }); el.appendChild(sw);
    el.appendChild(fld("Kind", inSel([["solid", "Solid"], ["grad", "Gradient"], ["radial", "Spotlight"], ["dots", "Dots"], ["grid", "Grid"], ["none", "Transparent"]], function () { return DOC.bg.kind; }, function (v) { DOC.bg.kind = v; })));
    el.appendChild(fld("Color 1", inColor(function () { return DOC.bg.c1; }, function (v) { DOC.bg.c1 = v; })));
    el.appendChild(fld("Color 2", inColor(function () { return DOC.bg.c2; }, function (v) { DOC.bg.c2 = v; })));
    el.appendChild(fld("Angle", inRange(function () { return DOC.bg.ang; }, function (v) { DOC.bg.ang = v; }, 0, 360, 1)));
    p2(el, "Tap a layer on the canvas to edit it. Add things from the Add tab.");
  }

  // ---- templates ----
  function setDoc(d) { DOC = d; HIST = []; HI = -1; SEL = DOC.layers.length ? DOC.layers[DOC.layers.length - 1].id : "bg"; TNOW = 0; $("dur").value = DOC.dur; $("csize").value = sizeKey(); commit(); fullRefresh(); }
  function sizeKey() { for (var i = 0; i < CANVAS_SIZES.length; i++) if (CANVAS_SIZES[i][2] === DOC.w && CANVAS_SIZES[i][3] === DOC.h) return CANVAS_SIZES[i][0]; return "sq"; }
  function blankDoc(w, h, bg) { return { w: w || 1080, h: h || 1080, dur: 8, bg: JSON.parse(JSON.stringify(bg || BGS[0])), layers: [] }; }
  var TEMPLATES = [
    ["Gold seal", function () { var d = blankDoc(1080, 1080, BGS[0]); DOC = d; var a = mkStyled("gold", "selam"); a.h = 560; d.layers.push(a); var b = mkIcon("star"); b.y = 170; b.w = b.h = 110; b.color = "#f2cf72"; b.start = 1.5; d.layers.push(b); return d; }],
    ["Falling idea", function () { var d = blankDoc(1080, 1080, BGS[1]); DOC = d; var a = mkLogo("selam"); a.color = "#14151b"; a.fall = 1; a.slice = true; a.sliceY = 0.55; a.sliceDx = 0.06; a.anim = "drop"; d.layers.push(a); return d; }],
    ["Coffee mark", function () { var d = blankDoc(1080, 1080, BGS[3]); DOC = d; var a = mkLogo("buna"); a.color = "#fff3e0"; a.repl = 0; a.replIcon = "cup"; a.size = 300; relayout(a); a.anim = "pop"; d.layers.push(a); return d; }],
    ["Crowned", function () { var d = blankDoc(1080, 1080, BGS[4]); DOC = d; var a = mkLogo("negus"); a.color = "#fcdd09"; a.perch = 1; a.perchIcon = "crown"; a.perchSize = 0.6; a.perchDy = 0.02; a.outline = 0; a.anim = "rise"; d.layers.push(a); return d; }],
    ["Neon night", function () { var d = blankDoc(1920, 1080, BGS[2]); DOC = d; var a = mkStyled("neon", "selam"); a.w = 1500; a.h = 800; d.layers.push(a); return d; }],
    ["Chalk and heart", function () { var d = blankDoc(1080, 1350, BGS[7]); DOC = d; var a = mkStyled("chalk", "fikir"); a.h = 640; d.layers.push(a); var b = mkIcon("heart"); b.color = "#ff6b8b"; b.y = 1020; b.start = 3; d.layers.push(b); return d; }]
  ];
  function openTemplates() {
    pickerPanel("Templates", function (el) {
      p2(el, "Start from a ready design. This replaces the current project (you can undo).");
      var g = document.createElement("div"); g.className = "grid";
      TEMPLATES.forEach(function (T) { var b = document.createElement("button"); b.type = "button"; b.className = "gb"; b.textContent = T[0]; b.addEventListener("click", function () { var old = DOC; var d = T[1](); DOC = old; var snap = JSON.stringify(d); commit(); loadTemplate(snap); }); g.appendChild(b); });
      el.appendChild(g);
    });
  }
  function loadTemplate(s) { var d = JSON.parse(s); DOC = d; SEL = DOC.layers.length ? DOC.layers[0].id : "bg"; TNOW = 0; $("dur").value = DOC.dur; $("csize").value = sizeKey(); DOC.layers.forEach(function (L) { if (L.type === "logo") relayout(L); }); commit(); fullRefresh(); setTab("edit"); }

  // ---- timeline ----
  function buildTL() {
    var nm = $("tlnames"), ln = $("tllanes"); nm.textContent = ""; ln.textContent = ""; var rl = document.createElement("div"); rl.className = "rl"; nm.appendChild(rl);
    var ruler = document.createElement("div"); ruler.className = "ruler"; ruler.id = "ruler"; var step = DOC.dur > 30 ? 5 : DOC.dur > 12 ? 2 : 1;
    for (var s = 0; s <= DOC.dur; s += step) { var tk = document.createElement("i"); tk.style.left = (s / DOC.dur * 100) + "%"; tk.textContent = s + "s"; ruler.appendChild(tk); }
    ln.appendChild(ruler); bindScrub(ruler);
    DOC.layers.slice().reverse().forEach(function (L) {
      var n = document.createElement("div"); n.textContent = L.name; n.setAttribute("aria-selected", SEL === L.id ? "true" : "false"); n.addEventListener("click", function () { SEL = L.id; fullRefresh(); }); nm.appendChild(n);
      var lane = document.createElement("div"); lane.className = "lane"; var bar = document.createElement("div"); bar.className = "bar"; bar.setAttribute("data-t", L.type); bar.setAttribute("aria-selected", SEL === L.id ? "true" : "false");
      bar.style.left = (L.start / DOC.dur * 100) + "%"; bar.style.width = (L.dur / DOC.dur * 100) + "%";
      var bl = document.createElement("b"); bl.className = "l"; var br = document.createElement("b"); br.className = "r"; bar.appendChild(bl); bar.appendChild(br); lane.appendChild(bar); ln.appendChild(lane);
      bindBar(bar, bl, br, L, lane);
    });
    var ph = document.createElement("div"); ph.className = "phead"; ph.id = "phead"; ln.appendChild(ph); placeHead(); $("dur").value = DOC.dur;
  }
  function placeHead() { var ph = $("phead"); if (ph) ph.style.left = (TNOW / DOC.dur * 100) + "%"; $("time").textContent = TNOW.toFixed(1) + " / " + DOC.dur.toFixed(1) + " s"; }
  function bindScrub(el) {
    var on = false; function at(ev) { var r = el.getBoundingClientRect(); TNOW = clamp((ev.clientX - r.left) / r.width, 0, 1) * DOC.dur; PLAYING = false; updPlay(); placeHead(); touch(); }
    el.addEventListener("pointerdown", function (ev) { on = true; el.setPointerCapture(ev.pointerId); at(ev); }); el.addEventListener("pointermove", function (ev) { if (on) at(ev); }); el.addEventListener("pointerup", function () { on = false; });
  }
  function bindBar(bar, bl, br, L, lane) {
    var m = null;
    bar.addEventListener("pointerdown", function (ev) { SEL = L.id; var r = lane.getBoundingClientRect(); m = { mode: ev.target === bl ? "l" : ev.target === br ? "r" : "m", x: ev.clientX, w: r.width, s: L.start, d: L.dur }; bar.setPointerCapture(ev.pointerId); ev.preventDefault(); buildProps(); buildLayers(); });
    bar.addEventListener("pointermove", function (ev) {
      if (!m) return; var dt = (ev.clientX - m.x) / m.w * DOC.dur;
      if (m.mode === "m") L.start = clamp(Math.round((m.s + dt) * 10) / 10, 0, DOC.dur - 0.2);
      else if (m.mode === "l") { var ns = clamp(m.s + dt, 0, m.s + m.d - 0.2); L.dur = Math.round((m.d + (m.s - ns)) * 10) / 10; L.start = Math.round(ns * 10) / 10; }
      else L.dur = Math.round(clamp(m.d + dt, 0.2, DOC.dur - L.start) * 10) / 10;
      bar.style.left = (L.start / DOC.dur * 100) + "%"; bar.style.width = (L.dur / DOC.dur * 100) + "%"; touch();
    });
    function up() { if (m) { m = null; commit(); } } bar.addEventListener("pointerup", up); bar.addEventListener("pointercancel", up);
  }
  function updPlay() { $("play").textContent = PLAYING ? "Pause" : "Play"; $("tplay").textContent = PLAYING ? "Pause" : "Play"; }
  function togglePlay() { if (!PLAYING && TNOW >= DOC.dur - 0.05) TNOW = 0; PLAYING = !PLAYING; LASTTICK = performance.now(); updPlay(); touch(); }
  function fullRefresh() { buildLayers(); buildProps(); buildTL(); resizeView(); touch(); updUndo(); }
  function setTab(t) { document.body.setAttribute("data-tab", t); Array.prototype.forEach.call($("tabs").children, function (b) { b.setAttribute("aria-selected", b.getAttribute("data-tab") === t ? "true" : "false"); }); setTimeout(resizeView, 30); }

  // ---- export ----
  function xmsg(t) { $("xmsg").textContent = t || ""; }
  function saveBlob(name, blob) {
    var cl = window.claude && window.claude.use ? window.claude.use("downloads") : Promise.resolve(null);
    return Promise.resolve(cl).catch(function () { return null; }).then(function (dl) {
      if (dl && dl.save) return dl.save({ filename: name, data: blob });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); return null;
    });
  }
  function clearExportCache() { DOC.layers.forEach(function (L) { if (L._rt) delete L._rt.x; if (L._c) delete L._c.x; }); }
  function renderPNG(scale, transparent) {
    var sc = Math.min(scale, 4096 / Math.max(DOC.w, DOC.h)), c = mk(DOC.w * sc, DOC.h * sc), g = c.getContext("2d"); EXPORTING = true;
    try { drawDoc(g, c.width / DOC.w, TNOW, "x", Math.min(2, c.width / DOC.w), { noBg: transparent }); } finally { EXPORTING = false; clearExportCache(); touch(); }
    return c;
  }
  function recordVideo(scale) {
    return new Promise(function (resolve, reject) {
      if (!window.MediaRecorder) { reject(new Error("novideo")); return; }
      var sc = Math.min(scale, 1920 / Math.max(DOC.w, DOC.h)), c = mk(DOC.w * sc, DOC.h * sc); c.width &= ~1; c.height &= ~1; var g = c.getContext("2d"), k = c.width / DOC.w;
      var cands = ["video/mp4;codecs=avc1.42E01E", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"], mime = "", i, rec, chunks = [], wasP = PLAYING;
      for (i = 0; i < cands.length; i++) if (MediaRecorder.isTypeSupported(cands[i])) { mime = cands[i]; break; }
      PLAYING = false; EXPORTING = true; clearExportCache();
      try { drawDoc(g, k, 0, "x", Math.min(1, k)); rec = new MediaRecorder(c.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 8000000 } : {}); } catch (e) { EXPORTING = false; reject(e); return; }
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () { EXPORTING = false; clearExportCache(); PLAYING = wasP; touch(); var type = rec.mimeType || mime || "video/webm"; resolve({ blob: new Blob(chunks, { type: type }), ext: /mp4/.test(type) ? "mp4" : "webm" }); };
      rec.start(); var t0v = performance.now(), total = DOC.dur * 1000 + 300;
      (function tick(now) { var t = now - t0v; drawDoc(g, k, Math.min(DOC.dur, t / 1000), "x", Math.min(1, k)); xmsg("Recording… " + Math.max(0, Math.ceil((total - t) / 1000)) + "s left"); if (t < total) requestAnimationFrame(tick); else rec.stop(); })(t0v);
    });
  }
  // ---- SVG export: icons and drawings are real vector paths, letters are traced outlines ----
  var OUT_CACHE = {};
  function traceMask(d, w, h, eps) {
    var W1 = w + 1, filled = function (x, y) { return x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127; }, from = {}, x, y;
    function add(ax, ay, bx, by) { var k = ay * W1 + ax; (from[k] || (from[k] = [])).push([bx, by, false]); }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (filled(x, y)) {
      if (!filled(x, y - 1)) add(x, y, x + 1, y); if (!filled(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!filled(x, y + 1)) add(x + 1, y + 1, x, y + 1); if (!filled(x - 1, y)) add(x, y + 1, x, y);
    }
    var loops = [], k;
    for (k in from) { var list = from[k]; for (var li = 0; li < list.length; li++) { if (list[li][2]) continue; var sx = +k % W1, sy = Math.floor(+k / W1), pts = [[sx, sy]], e = list[li], cx = sx, cy = sy, guard = 0; e[2] = true; cx = e[0]; cy = e[1];
      while (guard++ < 400000) { pts.push([cx, cy]); if (cx === sx && cy === sy) break; var nl = from[cy * W1 + cx], ne = null, j; if (!nl) break; for (j = 0; j < nl.length; j++) if (!nl[j][2]) { ne = nl[j]; break; } if (!ne) break; ne[2] = true; cx = ne[0]; cy = ne[1]; }
      if (pts.length > 3) loops.push(pts); } }
    return loops.map(function (p) { return rdp(p, eps); });
  }
  function rdp(p, eps) {
    if (p.length < 5) return p; var out = [p[0]], i; // closed loop: split at the farthest point from the start
    var far = 0, fd = -1; for (i = 1; i < p.length; i++) { var dd = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (dd > fd) { fd = dd; far = i; } }
    function seg(a, b) { var keep = [], s = []; (function rec(lo, hi) { var m = -1, md = 0, A = p[lo], B = p[hi], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, q; for (q = lo + 1; q < hi; q++) { var dist = Math.abs(dy * (p[q][0] - A[0]) - dx * (p[q][1] - A[1])) / L; if (dist > md) { md = dist; m = q; } } if (md > eps && m > 0) { rec(lo, m); keep.push(p[m]); rec(m, hi); } })(a, b); return keep; }
    var r = [p[0]].concat(seg(0, far), [p[far]], seg(far, p.length - 1)); return r;
  }
  function glyphOutline(ch, T, size) {
    var key = [ch, T.fam, T.w, size].join("|"); if (OUT_CACHE[key]) return OUT_CACHE[key];
    var K = Math.max(1, Math.min(5, 520 / size)), cw = Math.ceil(size * 2.2 * K), chh = Math.ceil(size * 1.9 * K), c = mk(cw, chh), g = c.getContext("2d");
    g.font = (T.w || 800) + " " + (size * K) + "px " + (T.fam || FAM_SANS); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#000"; g.fillText(ch, cw / 2, chh / 2);
    var loops = traceMask(g.getImageData(0, 0, cw, chh).data, cw, chh, 0.8), d = "";
    loops.forEach(function (lp) { lp.forEach(function (q, i) { d += (i ? "L" : "M") + f1((q[0] - cw / 2) / K) + " " + f1((q[1] - chh / 2) / K); }); d += "Z"; });
    return OUT_CACHE[key] = d;
  }
  function xe(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  function svgLogo(L, tt, uid) {
    var G = logoGlyphs(L), n = G.chars.length, p = L.anim === "none" ? 1 : clamp01(tt / Math.max(0.1, L.adur)), size = L.size, T = G.T, skew = T.skew || 0, sx = T.sx || 1, icol = L.iconColor || L.color, i, body = "", defs = "", defs0 = "", q;
    function ic(k, cx, cy, s, col, extra) { var o = ICONS[k] || ICONS.star; return '<g transform="translate(' + f1(cx - s / 2) + " " + f1(cy - s / 2) + ") scale(" + (s / 24).toFixed(4) + ')"' + (extra || "") + ' fill="' + col + '" stroke="' + (o.s ? col : "none") + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + o.d + '"' + (o.eo ? ' fill-rule="evenodd"' : "") + "/>" + (o.s ? '<path d="' + o.s + '" fill="none"/>' : "") + "</g>"; }
    for (i = 0; i < n; i++) {
      if (G.chars[i] === " ") continue; q = stag(p, i, n); var po = pose(L.anim, q, size), gp = glyphPlace(L, G, i); if (po.a <= 0 || po.s <= 0) continue;
      var tr = "translate(" + f1(G.xs[i] + po.dx + gp.dx) + " " + f1(po.dy + gp.dy) + ") rotate(" + f1((po.r + gp.rot) * 180 / Math.PI) + ")", op = po.a < 1 ? ' opacity="' + po.a.toFixed(3) + '"' : "";
      if (i === L.repl) { body += '<g transform="' + tr + '"' + op + ">" + ic(L.replIcon, 0, 0, size * 0.95 * po.s, icol) + "</g>"; continue; }
      var d = glyphOutline(G.chars[i], T, size), blk = "";
      if (L.block) { var bw0 = G.ws[i] + size * L.blockPad * 2, bh0 = size * (1.05 + L.blockPad); blk = '<rect x="' + f1(-bw0 / 2) + '" y="' + f1(-bh0 / 2) + '" width="' + f1(bw0) + '" height="' + f1(bh0) + '" rx="' + f1(size * 0.14) + '" fill="' + L.blockColor + '"/>'; }
      var fillv = L.color; if (L.grad) { defs0 += '<linearGradient id="lg' + uid + "_" + i + '" gradientUnits="userSpaceOnUse" x1="0" y1="' + f1(-size * 0.5) + '" x2="0" y2="' + f1(size * 0.5) + '"><stop offset="0" stop-color="' + L.color + '"/><stop offset="1" stop-color="' + (L.color2 || L.color) + '"/></linearGradient>'; fillv = "url(#lg" + uid + "_" + i + ")"; }
      var mt = "scale(" + f1(po.s * sx) + " " + f1(po.s * L.stretch) + ")" + (skew ? " matrix(1 0 " + (-skew) + " 1 0 0)" : ""), g2 = "";
      if (L.ext > 0 && !L.strokeOnly) for (var e = L.ext; e >= 1; e -= 2) g2 += '<path d="' + d + '" transform="translate(' + f1(e * 0.7) + " " + f1(e * 0.7) + ')" fill="' + L.extColor + '"/>';
      if (L.strokeOnly) g2 += '<path d="' + d + '" fill="none" stroke="' + L.color + '" stroke-width="' + Math.max(2, L.outline || 5) + '" stroke-linejoin="round"/>';
      else g2 += '<path d="' + d + '" fill="' + fillv + '"' + (L.outline > 0 ? ' stroke="' + L.outlineColor + '" stroke-width="' + L.outline * 2 + '" stroke-linejoin="round" paint-order="stroke"' : "") + "/>";
      body += '<g transform="' + tr + '"' + op + ">" + blk + '<g transform="' + mt + '">' + g2 + "</g></g>";
    }
    for (i = 0; i < n; i++) if (i === L.perch) { q = stag(p, i, n); var po2 = pose(L.anim, q, size), s2 = size * L.perchSize; if (po2.a <= 0) break; var pp = glyphPlace(L, G, i);
      body += '<g transform="translate(' + f1(G.xs[i] + pp.dx + po2.dx) + " " + f1(pp.dy + po2.dy) + ") rotate(" + f1(pp.rot * 180 / Math.PI) + ')"' + (po2.a < 1 ? ' opacity="' + po2.a.toFixed(3) + '"' : "") + ">" + ic(L.perchIcon, L.perchDx * size, -size * 0.4 - s2 * 0.42 + L.perchDy * size, s2 * Math.max(0.01, po2.s), icol) + "</g>"; }
    defs += defs0; var out;
    if (L.carve >= 0 && L.carve < n && p >= 0.55) {
      var cp = glyphPlace(L, G, L.carve), big = L.w + size * 2, bh = L.h + size * 2;
      defs += '<mask id="cv' + uid + '" maskUnits="userSpaceOnUse" x="' + f1(-big / 2) + '" y="' + f1(-bh / 2) + '" width="' + f1(big) + '" height="' + f1(bh) + '"><rect x="' + f1(-big / 2) + '" y="' + f1(-bh / 2) + '" width="' + f1(big) + '" height="' + f1(bh) + '" fill="#fff"/><g transform="translate(' + f1(G.xs[L.carve] + cp.dx) + " " + f1(cp.dy) + ") rotate(" + f1(cp.rot * 180 / Math.PI) + ')">' + ic(L.carveIcon, 0, size * 0.02, size * L.carveSize, "#000") + "</g></mask>";
      out = '<g mask="url(#cv' + uid + ')">' + body + "</g>";
    } else out = "<g>" + body + "</g>";
    if (L.slice) {
      var cutY = (L.sliceY - 0.5) * size * 0.95, gap = size * 0.018, bw = L.w + size, bh2 = L.h + size, cid = "sl" + uid;
      defs += '<clipPath id="' + cid + 'a"><rect x="' + f1(-bw / 2) + '" y="' + f1(cutY + gap) + '" width="' + f1(bw) + '" height="' + f1(bh2) + '"/></clipPath><clipPath id="' + cid + 'b"><rect x="' + f1(-bw / 2) + '" y="' + f1(-bh2) + '" width="' + f1(bw) + '" height="' + f1(bh2 + cutY - gap) + '"/></clipPath>';
      out = '<g clip-path="url(#' + cid + 'a)">' + out + '</g><g transform="translate(' + f1(L.sliceDx * size) + ' 0)"><g clip-path="url(#' + cid + 'b)">' + out + "</g></g>";
    }
    return { defs: defs, body: out };
  }
  function svgBg() {
    var B = DOC.bg, w = DOC.w, h = DOC.h, defs = "", body = ""; if (B.kind === "none") return { defs: "", body: "" };
    if (B.kind === "solid") body = '<rect width="' + w + '" height="' + h + '" fill="' + B.c1 + '"/>';
    else if (B.kind === "grad") { var a = B.ang * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), r = Math.abs(dx * w) / 2 + Math.abs(dy * h) / 2; defs = '<linearGradient id="bgg" gradientUnits="userSpaceOnUse" x1="' + f1(w / 2 - dx * r) + '" y1="' + f1(h / 2 - dy * r) + '" x2="' + f1(w / 2 + dx * r) + '" y2="' + f1(h / 2 + dy * r) + '"><stop offset="0" stop-color="' + B.c1 + '"/><stop offset="1" stop-color="' + B.c2 + '"/></linearGradient>'; body = '<rect width="' + w + '" height="' + h + '" fill="url(#bgg)"/>'; }
    else if (B.kind === "radial") { defs = '<radialGradient id="bgg" gradientUnits="userSpaceOnUse" cx="' + w / 2 + '" cy="' + f1(h * 0.45) + '" fx="' + w / 2 + '" fy="' + f1(h * 0.45) + '" r="' + f1(Math.max(w, h) * 0.7) + '"><stop offset="0" stop-color="' + B.c1 + '"/><stop offset="1" stop-color="' + B.c2 + '"/></radialGradient>'; body = '<rect width="' + w + '" height="' + h + '" fill="url(#bgg)"/>'; }
    else { body = '<rect width="' + w + '" height="' + h + '" fill="' + B.c1 + '"/>';
      if (B.kind === "dots") { defs = '<pattern id="bgp" width="38" height="76" patternUnits="userSpaceOnUse"><circle cx="19" cy="19" r="2.6" fill="' + B.c2 + '"/><circle cx="0" cy="57" r="2.6" fill="' + B.c2 + '"/><circle cx="38" cy="57" r="2.6" fill="' + B.c2 + '"/></pattern>'; body += '<rect width="' + w + '" height="' + h + '" fill="url(#bgp)"/>'; }
      if (B.kind === "grid") { defs = '<pattern id="bgp" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M0 0H60M0 0V60" fill="none" stroke="' + B.c2 + '" stroke-opacity=".5" stroke-width="1"/></pattern>'; body += '<rect width="' + w + '" height="' + h + '" fill="url(#bgp)"/>'; } }
    return { defs: defs, body: body };
  }
  var SVG_BLEND = { multiply: 1, screen: 1, overlay: 1, darken: 1, lighten: 1, "color-dodge": 1, "color-burn": 1, "hard-light": 1, "soft-light": 1, difference: 1, exclusion: 1 };
  function buildSVG(transparent) {
    var defs = "", body = "", uid = 0, t = TNOW, notes = 0;
    if (!transparent) { var b = svgBg(); defs += b.defs; body += b.body; }
    EXPORTING = true;
    try {
      DOC.layers.forEach(function (L) {
        if (!L.vis) return; var tt = t - L.start; if (tt < 0 || tt > L.dur) return; var mo = layerMods(L, tt); if (mo.a <= 0) return; uid++;
        var tf = "translate(" + f1(L.x + mo.dx) + " " + f1(L.y + mo.dy) + ") rotate(" + f1(L.rot + mo.r * 180 / Math.PI) + ") scale(" + (L.sc * mo.s).toFixed(4) + ")", op = L.op * mo.a, st = (op < 1 ? ' opacity="' + op.toFixed(3) + '"' : "") + (SVG_BLEND[L.blend] ? ' style="mix-blend-mode:' + L.blend + '"' : ""), inner = "";
        if (L.type === "icon") { var o = ICONS[L.icon] || ICONS.star, s = L.w; inner = '<g transform="translate(' + f1(-s / 2) + " " + f1(-s / 2) + ") scale(" + (s / 24).toFixed(4) + ')" fill="' + L.color + '" stroke="' + (o.s ? L.color : "none") + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + o.d + '"' + (o.eo ? ' fill-rule="evenodd"' : "") + "/>" + (o.s ? '<path d="' + o.s + '" fill="none"/>' : "") + "</g>"; }
        else if (L.type === "path") { var pr = L.anim === "none" ? 1 : clamp01(tt / Math.max(0.1, L.adur)), len = pathLen(L.pts) * 1.04 + 4, dash = ""; if (L.anim === "draw") dash = ' stroke-dasharray="' + f1(len * easeOut(pr)) + " " + f1(len + 10) + '"'; if (L.anim === "fade") st += ""; inner = '<path d="' + pathD(L.pts) + '" fill="none" stroke="' + L.color + '" stroke-width="' + L.lw + '" stroke-linecap="round" stroke-linejoin="round"' + dash + (L.anim === "fade" ? ' opacity="' + pr.toFixed(3) + '"' : "") + "/>"; }
        else if (L.type === "logo") { var r = svgLogo(L, tt, uid); defs += r.defs; inner = r.body; }
        else if (L.type === "styled") { var c = renderStyled(L, tt, "x", 2); if (c) { notes++; inner = '<image href="' + c.toDataURL("image/png") + '" x="' + f1(-L.w / 2) + '" y="' + f1(-L.h / 2) + '" width="' + L.w + '" height="' + L.h + '"/>'; } }
        if (inner) body += '<g transform="' + tf + '"' + st + ">" + inner + "</g>";
      });
    } finally { EXPORTING = false; clearExportCache(); touch(); }
    return { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + DOC.w + " " + DOC.h + '" width="' + DOC.w + '" height="' + DOC.h + '"><title>Fidel editor design</title>' + (defs ? "<defs>" + defs + "</defs>" : "") + body + "</svg>", raster: notes };
  }
  function syncExport() { var f = $("xfmt").value; $("xsz").hidden = f === "json" || f === "svg"; $("xhint").textContent = f === "png" ? "The current frame (the playhead position) with the background." : f === "pngt" ? "The current frame without the background, for placing over other designs." : f === "svg" ? "Vector file of the current frame. Icons, drawings and letters become real shapes you can edit in Figma or Illustrator; letters are traced outlines, not live text. Effects such as Fire or Neon are included as an embedded image." : f === "video" ? "Records the whole timeline in real time as MP4 or WebM. Complex styles can look choppy if your device is slow; use Half size then." : "Saves everything so you can open it again later. Your work is also saved in this browser automatically."; }
  function bindExport() {
    $("xopen").addEventListener("click", function () { PLAYING = false; updPlay(); $("xp").hidden = false; xmsg(""); syncExport(); $("xclose").focus(); });
    $("xclose").addEventListener("click", function () { if (!EXPORTING) $("xp").hidden = true; });
    $("xfmt").addEventListener("change", syncExport);
    $("xopenfile").addEventListener("click", function () { $("xfile").click(); });
    $("xfile").addEventListener("change", function () { var f = $("xfile").files[0]; if (!f) return; var fr = new FileReader(); fr.onload = function () { try { var d = JSON.parse(fr.result); if (!d.layers || !d.w) throw new Error("x"); DOC = d; DOC.layers.forEach(function (L) { if (L.type === "logo") relayout(L); }); SEL = DOC.layers.length ? DOC.layers[0].id : "bg"; TNOW = 0; HIST = []; HI = -1; $("dur").value = DOC.dur; $("csize").value = sizeKey(); commit(); fullRefresh(); $("xp").hidden = true; } catch (e) { xmsg("That file is not a Fidel editor project."); } }; fr.readAsText(f); $("xfile").value = ""; });
    $("xdl").addEventListener("click", function () {
      if (EXPORTING) return; var f = $("xfmt").value, sc = +$("xscale").value, btn = $("xdl"); btn.disabled = true; xmsg(f === "video" ? "Preparing the recording…" : "Rendering…");
      setTimeout(function () {
        var job;
        try {
          if (f === "json") job = Promise.resolve({ blob: new Blob([ser()], { type: "application/json" }), name: "fidel-project.json" });
          else if (f === "svg") { var rs = buildSVG(false); job = Promise.resolve({ blob: new Blob([rs.svg], { type: "image/svg+xml" }), name: "fidel-design.svg" }); }
          else if (f === "video") job = recordVideo(sc).then(function (r) { return { blob: r.blob, name: "fidel-video." + r.ext }; });
          else { var c = renderPNG(sc, f === "pngt"); job = new Promise(function (res) { c.toBlob(function (b) { res({ blob: b, name: f === "pngt" ? "fidel-transparent.png" : "fidel-design.png" }); }, "image/png"); }); }
        } catch (e) { job = Promise.reject(e); }
        job.then(function (o) { xmsg("Choose where to save " + o.name + "…"); return saveBlob(o.name, o.blob).then(function () { xmsg("Saved " + o.name + "."); }); })
          .catch(function (e) { xmsg(e && e.code === "declined" ? "Cancelled." : e && e.message === "novideo" ? "This browser cannot record video here. Use PNG." : "Could not save the file" + (e && e.message ? ": " + e.message : ".")); })
          .then(function () { btn.disabled = false; });
      }, 40);
    });
  }

  // ---- init ----
  function initUI() {
    var cs = $("csize"); CANVAS_SIZES.forEach(function (s) { var o = document.createElement("option"); o.value = s[0]; o.textContent = s[1]; cs.appendChild(o); });
    cs.addEventListener("change", function () { var s = CANVAS_SIZES.filter(function (q) { return q[0] === cs.value; })[0], ow = DOC.w, oh = DOC.h; DOC.w = s[2]; DOC.h = s[3]; DOC.layers.forEach(function (L) { L.x = L.x / ow * DOC.w; L.y = L.y / oh * DOC.h; }); commit(); fullRefresh(); });
    $("undo").addEventListener("click", undo); $("redo").addEventListener("click", redo); $("play").addEventListener("click", togglePlay); $("tplay").addEventListener("click", togglePlay);
    $("tstop").addEventListener("click", function () { TNOW = 0; PLAYING = false; updPlay(); placeHead(); touch(); });
    $("loop").addEventListener("change", function () { LOOPING = $("loop").checked; });
    $("dur").addEventListener("change", function () { DOC.dur = clamp(+$("dur").value || 8, 2, 60); DOC.layers.forEach(function (L) { L.dur = Math.min(L.dur, Math.max(0.2, DOC.dur - L.start)); }); commit(); buildTL(); touch(); });
    Array.prototype.forEach.call($("tabs").children, function (b) { b.addEventListener("click", function () { setTab(b.getAttribute("data-tab")); }); });
    document.addEventListener("keydown", function (e) {
      var t = e.target && e.target.tagName; if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA") return; if (!$("xp").hidden) return;
      var L = selL(), mod = e.ctrlKey || e.metaKey;
      if (e.key === " ") { e.preventDefault(); togglePlay(); } else if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); } else if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); dupSel(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && L) { e.preventDefault(); delSel(); }
      else if (L && !L.lock && e.key.indexOf("Arrow") === 0) { e.preventDefault(); var d = e.shiftKey ? 10 : 1; if (e.key === "ArrowLeft") L.x -= d; if (e.key === "ArrowRight") L.x += d; if (e.key === "ArrowUp") L.y -= d; if (e.key === "ArrowDown") L.y += d; touch(); clearTimeout(initUI._k); initUI._k = setTimeout(commit, 400); }
    });
    bindExport(); buildRail(); var ro = window.ResizeObserver ? new ResizeObserver(function () { resizeView(); }) : null; if (ro) ro.observe($("stagewrap")); window.addEventListener("resize", resizeView);
  }
  function tick(now) {
    if (PLAYING) { var dt = Math.min(0.1, (now - LASTTICK) / 1000); LASTTICK = now; TNOW += dt; if (TNOW >= DOC.dur) { if (LOOPING) TNOW = 0; else { TNOW = DOC.dur; PLAYING = false; updPlay(); } } placeHead(); touch(); } else LASTTICK = now;
    if (DIRTY) { DIRTY = false; paint(); }
    requestAnimationFrame(tick);
  }
  var firstDoc = null; try { firstDoc = localStorage.getItem("fidel-editor-v1"); } catch (e) { firstDoc = null; }
  initUI(); setTab("edit");
  DOC = TEMPLATES[0][1](); try { if (firstDoc) { var pd = JSON.parse(firstDoc); if (pd && pd.layers && pd.w) DOC = pd; } } catch (e2) { /* start fresh */ }
  DOC.layers.forEach(function (L) { if (L.type === "logo") relayout(L); }); SEL = DOC.layers.length ? DOC.layers[0].id : "bg"; $("dur").value = DOC.dur; $("csize").value = sizeKey(); commit(); fullRefresh();
  var ready = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('800 40px "Noto Sans Ethiopic"', "ሰላም"), document.fonts.load('700 40px "Noto Serif Ethiopic"', "ሰላም"), document.fonts.load('300 40px "Noto Sans Ethiopic"', "ሰላም"), document.fonts.load('900 40px "Noto Serif Ethiopic"', "ሰላም"), document.fonts.load('400 40px "Abyssinica SIL"', "ሰላም")]).catch(function () { }) : Promise.resolve();
  ready.then(function () { fontsReady = true; DOC.layers.forEach(function (L) { delete L._rt; delete L._c; if (L.type === "logo") relayout(L); }); fullRefresh(); });
  requestAnimationFrame(tick);
  window.__ed = { doc: function () { return DOC; }, setT: function (t) { TNOW = t; PLAYING = false; touch(); }, paint: paint, add: function (L) { addLayer(L); }, mkStyled: mkStyled, mkLogo: mkLogo, mkIcon: mkIcon, sel: function (id) { SEL = id; fullRefresh(); }, relayout: relayout, touch: touch, commit: commit, png: function (s, t) { return renderPNG(s || 1, !!t).toDataURL("image/png"); }, tpl: function (i) { loadTemplate(JSON.stringify(TEMPLATES[i][1]())); }, view: function () { return VIEW; } };
