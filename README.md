# Engineering Graphics Solver

Turns an LLM's step-by-step JSON solution into a rendered, step-through engineering drawing.

## How to use

1. Open `index.html` in a browser (no server or build step needed).
2. Click "Copy prompt" and paste it into any LLM, followed by your question.
3. Paste the JSON reply into the input box and click "Load".
4. Step through the construction with the step controls.

## Add an example

Add a solution object to `js/examples.js` (`EG.EXAMPLES` is a list of `{name, data}`). Check it parses with no errors before committing.

## Tests

```
node tests/test.js
```

## Limitation

Checks verify that the drawing is geometrically consistent with the numbers in the JSON (for example, a 60 mm line really is 60 mm). They do not verify that the LLM read the question correctly. Always compare the given values and answers with the question yourself.
# engineering-graphics-solver-idkkillme
# engineering-graphics-solver-idkkillme
# engineering-graphics-solver-idkkillme
