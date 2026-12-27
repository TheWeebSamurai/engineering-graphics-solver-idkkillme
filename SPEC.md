# Engineering Graphics Solver: internal spec

Plain HTML/CSS/JS. NO build step, NO ES modules, NO CDN or external assets: it must work when index.html
is opened from disk (file://). Every script is a classic script that attaches to `window.EG`
(start each file with `window.EG = window.EG || {};`, wrap internals in an IIFE).
Script order: js/engine.js, js/render.js, js/prompt.js, js/examples.js, js/app.js.

## Coordinates
Millimetres. x to the right, y UP. The XY reference line is y = 0: front views are above (y>0),
top views below (y<0). The renderer flips y for SVG.

## Solution JSON (produced by an LLM, consumed by engine.js)
```
{ "title": str, "question": str, "given": [str], "isoScale": 1 | 0.816,
  "steps": [ { "title": str, "explain": str, "tool": str?, "do": [Op] } ],
  "checks": [ { "label": str, <measure>, "equals": num, "tol": num? } ],
  "answers": [ { "label": str, <measure> | "text": str } ] }
```
<measure> = "distance":[P,Q]  (mm)  |  "angle":[P,Q] (acute angle of PQ with the XY line)
          | "angleAt":[A,V,B] (angle at V) | "height":P (signed distance above XY)

### Point spec (P). Anywhere a point is expected, any of these is allowed
- "name"                                   existing point
- [x, y]
- {"from":P, "dx":n, "dy":n}
- {"from":P, "angle":deg, "length":n}       angle CCW from +x
- {"x":P|num, "y":P|num}                    x of one, y of another (projectors and locus lines)
- {"midpoint":[P,P]}
- {"along":[P,P], "distance":n}  or "ratio":n
- {"rotate":P, "about":P, "angle":deg}
- {"foot":P, "on":[P,P]}                    foot of perpendicular
- {"intersect":[Curve,Curve], "pick":"left"|"right"|"top"|"bottom"}
- {"from":P, "iso":[x,y,z]}                 isometric offset: +x goes up-right at 30 deg, +y up-left at 30 deg, +z straight up; multiplied by isoScale
Curve: {"line":[P,P]} (infinite) | {"ray":P,"angle":deg} (infinite) | {"horizontal":P|y} | {"vertical":P|x}
     | {"circle":P,"radius":n} | {"circle":P,"through":P}

Any radius, "length" or "distance" value may be a number or {"distance":[P,Q]} (length stepped off from two existing points).

### Ops (all accept "style")
style: "outline" (visible edges, thick) | "hidden" (dashed) | "construction" (thin, default) |
       "projector" (thin) | "locus" (thin dash-dot) | "axis" (centre line) | "section" (cutting plane)
- {"op":"xy","x1":n,"x2":n}
- {"op":"point","id":str,"at":P,"label":str?}        label defaults to id; "" hides it
- {"op":"line","from":P,"to":P}
- {"op":"polyline","points":[P],"closed":bool}
- {"op":"curve","points":[P],"closed":bool}           smooth curve through points
- {"op":"circle","center":P,"radius":n | "through":P}
- {"op":"arc","center":P,"from":P,"to":P,"cw":bool?}  radius = |center-from|; or "radius","start","end" (deg, CCW)
- {"op":"isocircle","center":P,"radius":n,"plane":"top"|"front"|"side","start":deg?,"end":deg?}
- {"op":"dimension","from":P,"to":P,"offset":n,"text":str?}  positive offset = left of from->to
- {"op":"angle","vertex":P,"from":P,"to":P,"radius":n?,"text":str?}
- {"op":"text","at":P,"text":str}
- {"op":"hatch","points":[P]}                          closed region, section hatching

## engine.js API (already written; read js/engine.js)
`EG.parse(text)` -> result. Never throws.
```
{ ok: bool,                 // false only if nothing can be shown (bad JSON / no steps)
  title, question, given:[str],
  steps: [ { title, explain, tool, shapes:[Shape] } ],
  checks: [ { label, expected, actual (num|null), pass, unit } ],
  answers: [ { label, value: str } ],
  errors: [str],            // human readable, mention step and op number
  bounds: { minX, minY, maxX, maxY } }
```
Shape (all have `style`):
- {type:"line",x1,y1,x2,y2}
- {type:"polyline",pts:[{x,y}],closed,smooth}
- {type:"circle",cx,cy,r}
- {type:"arc",cx,cy,r,start,end}        degrees, CCW from start to end, y-up
- {type:"point",x,y,label}
- {type:"text",x,y,text}
- {type:"hatch",pts}
- {type:"dim",x1,y1,x2,y2,offset,text}
- {type:"angle",cx,cy,r,start,end,text}  CCW from start to end
- {type:"xy",x1,x2}

## render.js API (js/render.js)
`const r = EG.createRenderer(svgElement)`
- r.load(result)                 build the drawing, fit to view, show step 0
- r.show(i, {animate, duration}?) steps 0..i visible; step i highlighted (class "current"), later ones hidden.
                                 With animate, step i's shapes are drawn progressively over `duration` ms.
                                 Reduced motion (OS setting) draws instantly.
- r.showAll()                    everything visible, nothing highlighted. showAll, load and print cancel any animation.
- r.fit()                        reset zoom/pan to fit result.bounds
- r.zoom(factor)
- r.setConstruction(bool)        show/hide construction, projector, locus styles
- r.setLabels(bool)              show/hide point labels
Handles mouse wheel zoom (about cursor) and pointer drag pan itself.
Stroke widths and text must stay constant on screen at any zoom (vector-effect non-scaling-stroke; scale text on zoom).
Classes: each step is <g class="step" data-step="i">; each element gets class "s-<style>" and "t-<type>".
All drawing CSS lives in css/drawing.css (owned by the renderer author). Black ink on white sheet, current step in a single accent colour.

## DOM ids (index.html)
Top bar: #theme-toggle (button; light/dark, sets data-theme on <html>, saved as localStorage eg.theme, defaults to the OS setting; print is always light)
Input panel: #copy-prompt (button), #json-input (textarea), #load-btn, #example-select (select, first option value ""),
  #error-box (hidden attr when empty; app fills it), #copy-errors (button, inside #error-wrap), #error-wrap (container, hidden)
Sheet: <svg id="sheet">, #zoom-in, #zoom-out, #zoom-fit, #toggle-construction (checkbox, checked),
  #toggle-labels (checkbox, checked), #print-btn, #empty-state (shown before anything is loaded)
Step panel: #sol-title, #sol-question, #sol-given (ul), #step-count, #step-title, #step-explain, #step-tool,
  #first-btn, #prev-btn, #play-btn, #next-btn, #all-btn, #speed (select; values are ms per step),
  #step-list (ol, app fills with <li><button data-step="i">title</button></li>; current li gets class "active"),
  #checks (ul; li class "pass"/"fail"), #answers (dl)
Containers: #input-panel, #solution-panel (hidden attr until loaded).
The step controls and the speed row sit above the step card, so their position does not change with the step text.

## Other globals
`EG.PROMPT` (string, js/prompt.js): the text the user pastes into an LLM, followed by their question.
`EG.EXAMPLES` = [ {name, data} ] (js/examples.js; data is a solution object).
