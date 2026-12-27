  // ---- Latin to Fidel (same scheme as the fidelkit library) ----
  var ORDERS = ["e", "u", "i", "a", "ie", "", "o"];
  var ROWS = [[0x1200,"h"],[0x1208,"l"],[0x1218,"m"],[0x1228,"r"],[0x1230,"s"],[0x1238,"sh"],[0x1240,"q"],[0x1260,"b"],[0x1268,"v"],[0x1270,"t"],[0x1278,"ch"],[0x1290,"n"],[0x1298,"ny"],[0x12a8,"k"],[0x12b8,"kh"],[0x12c8,"w"],[0x12d8,"z"],[0x12e0,"zh"],[0x12e8,"y"],[0x12f0,"d"],[0x12f8,"dh"],[0x1300,"j"],[0x1308,"g"],[0x1320,"tt"],[0x1328,"chh"],[0x1330,"pp"],[0x1338,"ts"],[0x1348,"f"],[0x1350,"p"]];
  var WA = {l:1,m:1,r:1,s:1,sh:1,b:1,v:1,t:1,ch:1,n:1,ny:1,z:1,zh:1,d:1,dh:1,j:1,tt:1,chh:1,pp:1,ts:1,f:1,p:1};
  var LAB = [[0x1248,"qw"],[0x1288,"hw"],[0x12b0,"kw"],[0x1310,"gw"]];
  var LAB_SLOTS = [[0,"e"],[2,"i"],[3,"a"],[4,"ie"],[5,""]];
  var GLOTTAL = ["a","u","i","aa","ie","e","o"];
  var T = new Map(), MAXK = 1, GLYPHS = [];
  function add(latin, cp) { T.set(latin, cp); if (latin.length > MAXK) MAXK = latin.length; GLYPHS.push(String.fromCodePoint(cp)); }
  ROWS.forEach(function (r) {
    ORDERS.forEach(function (o, i) { add(r[1] + o, r[0] + i); });
    if (WA[r[1]]) add(r[1] + "wa", r[0] + 7);
  });
  LAB.forEach(function (r) { LAB_SLOTS.forEach(function (s) { add(r[1] + s[1], r[0] + s[0]); }); });
  GLOTTAL.forEach(function (g, i) { add(g, 0x12a0 + i); });

  function toFidel(text) {
    var s = text.toLowerCase(), out = "", i = 0, after = false;
    function match(at) {
      for (var n = Math.min(MAXK, s.length - at); n > 0; n--) {
        var cp = T.get(s.substr(at, n));
        if (cp !== undefined) return [cp, n];
      }
      return null;
    }
    while (i < s.length) {
      var m = match(i);
      if (m) { out += String.fromCodePoint(m[0]); i += m[1]; after = true; }
      else if (s[i] === "'" && after && match(i + 1)) { i++; }
      else { out += s[i]; i++; after = false; }
    }
    return out;
  }
  window.__toFidel = toFidel;
