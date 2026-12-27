// Cheap safety net: the built page must contain the key parts and parse as JavaScript.
import { readFileSync } from "node:fs";
import vm from "node:vm";
const html = readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
for (const needle of ["<!doctype html>", "id=\"stage\"", "function renderStyled", "function drawLogo", "window.__ed"]) {
  if (!html.includes(needle)) { console.error("missing:", needle); process.exit(1); }
}
const m = html.match(/<script>\n([\s\S]*)<\/script>/);
try { new vm.Script(m[1]); } catch (e) { console.error("script does not parse:", e.message); process.exit(1); }
console.log("ok: page builds and its script parses");
