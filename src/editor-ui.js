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
    var L = selL(); if (L && L.vis) drawSel(L, k); placeHead();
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
    if (!drag) return; var p = toDoc(ev), L = drag.L;
    if (drag.m === "mov") { L.x = Math.round(drag.x0 + p.x - drag.px); L.y = Math.round(drag.y0 + p.y - drag.py); }
    else if (drag.m === "scl") { L.sc = clamp(drag.s0 * Math.hypot(p.x - L.x, p.y - L.y) / Math.max(1, drag.d0), 0.1, 6); }
    else { var a = Math.atan2(p.y - L.y, p.x - L.x); L.rot = Math.round((drag.r0 + (a - drag.a0) * 180 / Math.PI) * 10) / 10; if (Math.abs(L.rot % 90) < 3 || Math.abs(L.rot % 90) > 87) L.rot = Math.round(L.rot / 90) * 90; }
    touch();
  });
  function endDrag() { if (drag) { drag = null; commit(); buildProps(); } }
  vcv.addEventListener("pointerup", endDrag); vcv.addEventListener("pointercancel", endDrag);
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---- layers panel ----
  var TYPE_LABEL = { styled: "Style", logo: "Logo", icon: "Icon" };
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
  function buildRail() {
    var r = $("rail"); r.textContent = "";
    [["ሰ", "Styled text", openStylePicker], ["አ", "Logo text", function () { addLayer(mkLogo("selam")); }], ["★", "Icon", openIconPicker], ["▦", "Templates", openTemplates]].forEach(function (a) {
      var b = document.createElement("button"); b.type = "button"; b.className = "rb"; b.innerHTML = "<b></b>" + a[1]; b.firstChild.textContent = a[0]; b.addEventListener("click", a[2]); r.appendChild(b);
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
      sub(el, "Animation"); el.appendChild(fld("In", inSel(ANIMS_LOGO, function () { return L.anim; }, function (v) { L.anim = v; })));
      el.appendChild(fld("Speed (s)", inRange(function () { return L.adur; }, function (v) { L.adur = v; }, 0.3, 6, 0.1)));
    } else {
      sub(el, "Icon"); el.appendChild(fld("Shape", iconSel(function () { return L.icon; }, function (v) { L.icon = v; L.name = ICONS[v].n; }))); el.appendChild(fld("Color", inColor(function () { return L.color; }, function (v) { L.color = v; })));
      el.appendChild(fld("Size", inRange(function () { return L.w; }, function (v) { L.w = L.h = Math.round(v); }, 40, 1200, 2)));
      sub(el, "Animation"); el.appendChild(fld("In", inSel(ANIMS_ICON, function () { return L.anim; }, function (v) { L.anim = v; }))); el.appendChild(fld("Speed (s)", inRange(function () { return L.adur; }, function (v) { L.adur = v; }, 0.2, 5, 0.1)));
    }
    commonProps(el, L);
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
  function syncExport() { var f = $("xfmt").value; $("xsz").hidden = f === "json"; $("xhint").textContent = f === "png" ? "The current frame (the playhead position) with the background." : f === "pngt" ? "The current frame without the background, for placing over other designs." : f === "video" ? "Records the whole timeline in real time as MP4 or WebM. Complex styles can look choppy if your device is slow; use Half size then." : "Saves everything so you can open it again later. Your work is also saved in this browser automatically."; }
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
