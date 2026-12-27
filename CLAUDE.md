# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

An Engineering Graphics solver (KTU syllabus, first-angle projection, BIS conventions). The user copies a prompt into any LLM along with their question, pastes the JSON reply into the page, and steps through the rendered drawing. The app itself never calls an LLM.

## Commands

There is no build, lint or package manager. Open `index.html` in a browser to run the app.

```sh
node tests/test.js            # all tests (one assert script, no test runner)
python3 tests/gen-examples.py # regenerate examples/*.json and js/examples.js
```

To check a single solution file:

```sh
node -e "global.window=global;require('./js/engine.js');const r=EG.parse(require('fs').readFileSync(process.argv[1],'utf8'));console.log(r.errors,r.checks,r.answers)" examples/q1-line.json
```

## Constraints

The app must work from `file://`: no ES modules, no CDN or external assets, no build step. Each script is a classic script that starts with `window.EG = window.EG || {};` and wraps its internals in an IIFE. Load order in `index.html`: `engine`, `render`, `prompt`, `examples`, `app`.

## Architecture

`SPEC.md` is the contract between the parts: the solution JSON schema, the `EG.parse` result and Shape types, the renderer API and the DOM ids. Read it before changing any interface.

Data flows one way: LLM JSON → `js/engine.js` (`EG.parse`) → shapes in millimetres → `js/render.js` (SVG) ← `js/app.js` (input, step playback, checks and answers panels, printing).

- **engine.js** is DOM-free, which is why Node can test it. It resolves declarative point specs (projectors, intersections, isometric offsets and so on) into coordinates, so the LLM never has to compute them. It never throws: a bad op is skipped and reported in `errors` with its step and op number, and the app's "Copy errors" button turns those into a repair prompt for the LLM. Points exist only once a `point` op has run, in step order; checks and answers are measured after all steps.
- **render.js** works in y-up world coordinates and flips to SVG's y-down. Text, arrowheads and hatch spacing keep a constant on-screen size, so they are recomputed on every zoom or resize (and again for print) through callbacks registered per shape. Step drawing is animated by changing geometry attributes (not `stroke-dashoffset`, which breaks the dashed, non-scaling styles): each shape has a `paint(progress, pxPerUnit)` whose progress 1 is the static drawing, so a new shape type needs one too. Line appearance lives in `css/drawing.css` (renderer-owned); page layout in `css/style.css`.
- **prompt.js** (`EG.PROMPT`) is the LLM-facing copy of the schema. A change to any op, point spec, measure or style must be made in `engine.js`, `prompt.js` and `SPEC.md` together, and in `render.js` if it produces a new shape type.

The checks only confirm that the drawing matches the numbers in the JSON, not that the question was read correctly.

## Examples

`js/examples.js` and `examples/*.json` are generated. Edit the solutions in `tests/gen-examples.py` and rerun it; a hand edit to the generated files is lost on the next run. `tests/test.js` requires every example to parse with no errors and all checks passing.

## Testing in a browser

The page restores the last loaded JSON from `localStorage` (`eg.lastJson`) on startup, so it may not open in the empty state.
