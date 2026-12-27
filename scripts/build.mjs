// Builds one self-contained dist/index.html from the files in src/.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const r = (f) => readFileSync(new URL("../src/" + f, import.meta.url), "utf8");
const page = r("page.html");
const cut = page.indexOf("</style>") + "</style>".length;
const script = "<script>\n(function () {\n  \"use strict\";\n" + r("styles-core.js").replace("@ENGINE@", r("engine.js")) + "\n" + r("editor-model.js") + "\n" + r("editor-ui.js") + "\n})();\n</script>\n";
const html = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' + page.slice(0, cut) + "\n</head>\n<body>\n" + page.slice(cut) + script + "</body>\n</html>\n";
mkdirSync(new URL("../dist/", import.meta.url), { recursive: true });
writeFileSync(new URL("../dist/index.html", import.meta.url), html);
console.log("dist/index.html", html.length, "bytes");
