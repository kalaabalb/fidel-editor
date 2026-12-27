# fidel-editor

A layer-based editor for Ge'ez (Ethiopic) lettering, for people who make logos, posters and short animations with Amharic text. It runs in the browser with no server, no account and no network access (apart from loading fonts).

Status: early (v0.1). It works, but it is not finished. See "What is missing" below.

## What it does

- **Layers:** styled text, logo text, icons and a background. Move, scale, rotate, reorder, duplicate, hide and lock them.
- **22 live-drawn art styles** for styled text (cross-stitch, mosaic, henna, quill, gold, linocut, neon, stained glass, LED, pop art, graffiti, watercolor, blueprint, chalk, carved stone, wood-burning, sand, fire, frost, stardust, pixel, matrix). Each has color sets, some have techniques, and all take a typeface. The lettering is drawn stroke by stroke by a pen, brush or tool.
- **Concept effects on logo text:** make a letter fall, replace a letter with an icon, carve an icon out of a letter, put an object on a letter, slice the word. 19 built-in icons.
- **Timeline:** drag and resize each layer's bar, scrub, loop, set the length. Text animations: drop, pop, rise, slide, typewriter, spin, fade.
- **Export:** PNG, PNG with a transparent background, video (MP4 or WebM, recorded in real time), and a project file you can open again.
- Type in Latin letters ("selam") or Fidel; Latin is converted with the strict transliteration scheme from [fidelkit](https://github.com/kalaabalb/fidelkit).
- Undo and redo, autosave in the browser, keyboard shortcuts, phone layout.

## Run it

```bash
npm test      # builds dist/index.html and checks it
```

Open `dist/index.html` in a browser. There are no dependencies.

## What is missing (honest list)

- No SVG export yet. The vector letters exist in the older studio page and are planned here.
- Concept effects are generic: a letter can be replaced, carved or topped with a built-in icon, but there is no drawing tool for your own shapes yet.
- Video is recorded in real time, so very heavy styles can look choppy on slow devices.
- Styled text cut-outs work by removing the style's own background; Pop art cannot be cut out.
- Fonts come from Google Fonts. Offline, the browser falls back to whatever Ethiopic font the device has.
- Not tested with screen readers; the artboard is a canvas.
- The spelling of Amharic words in templates and the casual-typing rules need native-speaker review.

## Layout

```
src/page.html          page shell and styles
src/styles-core.js     the 22 art styles and the pen/brush writer
src/editor-model.js    layers, icons, logo text effects, rendering
src/editor-ui.js       canvas interaction, panels, timeline, history, export
src/engine.js          Latin to Fidel transliteration (from fidelkit)
scripts/build.mjs      assembles dist/index.html
```

## License

MIT
