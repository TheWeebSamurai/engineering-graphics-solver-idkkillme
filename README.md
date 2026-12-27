# Engineering Graphics Solver

Turns an LLM's step-by-step JSON solution into a rendered, step-through engineering drawing.

## How to use

1. Open `index.html` in a browser (no server or build step needed).
2. Click "Copy prompt" and paste it into any LLM, followed by your question.
3. Paste the JSON reply into the input box and click "Draw solution".
4. Step through the construction. The step controls sit above the step text. You can also click the drawing (without dragging) or use the arrow keys to move through steps: Left/Up goes back, Right/Down or clicking the drawing goes forward. Space plays or pauses.

New steps are drawn progressively. Going back or jumping to a step draws instantly, and so does everything when the OS reduced-motion setting is on.

The button in the top bar switches between light and dark mode. Printing is always black on white.

## Add an example

`examples/*.json` and `js/examples.js` are generated. Do not edit them by hand. To add an example, define the solution dict in `tests/gen-examples.py` and add it to the `examples` list at the bottom of that script. Then run:

```
python3 tests/gen-examples.py
node tests/test.js
```

## Tests

```
node tests/test.js
```

## Limitation

Checks verify that the drawing is geometrically consistent with the numbers in the JSON (for example, a 60 mm line really is 60 mm). They do not verify that the LLM read the question correctly. Always compare the given values and answers with the question yourself.
