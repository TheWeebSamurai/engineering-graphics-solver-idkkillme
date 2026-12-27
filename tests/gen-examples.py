#!/usr/bin/env python3
"""Regenerates examples/*.json and js/examples.js."""
import json, math, pathlib
root = pathlib.Path(__file__).resolve().parent.parent

def op(o, style=None, **kw):
    d = {"op": o, **kw}
    if style: d["style"] = style
    return d
def pt(i, at, label=None, style=None):
    d = op("point", style, id=i, at=at)
    if label is not None: d["label"] = label
    return d
def ln(a, b, style=None): return op("line", style, **{"from": a, "to": b})
def poly(p, style=None, closed=True): return op("polyline", style, points=p, closed=closed)
def step(t, e, ops, tool=""): return {"title": t, "explain": e, "tool": tool, "do": ops}
def dim(a, b, off, text=None):
    d = op("dimension", **{"from": a, "to": b}, offset=off)
    if text: d["text"] = text
    return d
def xy(a, b): return op("xy", x1=a, x2=b)

# ---------------- Q1: line inclined to both planes ----------------
q1 = {
 "title": "Q1. Projections of line AB inclined to both planes",
 "question": "A line AB, 100 mm long, is inclined 45° to VP and 30° to HP. One end is 30 mm above HP and in the VP. Draw the projections, measure the front view and top view, and determine the inclinations.",
 "given": ["True length AB = 100 mm", "θ (with HP) = 30°", "φ (with VP) = 45°", "A is 30 mm above HP and in VP (end B taken in the first quadrant)"],
 "steps": [
  step("Draw the XY line and mark end A", "A is 30 mm above HP, so its front view a′ is 30 mm above XY. A is in the VP, so its top view a lies on XY. Both are on the same projector.",
       [xy(-25, 125), pt("a'", [0, 30], "a′"), pt("a", [0, 0]), ln("a", "a'", "projector"), dim("a", "a'", 10, "30")], "Mini-drafter and scale"),
  step("Assume AB is parallel to VP", "The front view now shows the true length at the true inclination θ. From a′ draw 100 mm at 30° to XY and call the end b1′.",
       [pt("b1'", {"from": "a'", "angle": 30, "length": 100}, "b1′"), ln("a'", "b1'"),
        op("angle", vertex="a'", **{"from": {"from": "a'", "dx": 40}, "to": "b1'"}, radius=22, text="θ = 30°")], "Protractor"),
  step("Project b1′ to get the top view length", "Drop a projector from b1′ to meet the horizontal through a at b1. The length ab1 is the length of the final top view.",
       [pt("b1", {"x": "b1'", "y": "a"}), ln("b1'", "b1", "projector"), ln("a", "b1")], "Set square"),
  step("Assume AB is parallel to HP", "Now the top view shows the true length at the true inclination φ. From a draw 100 mm at 45° below XY and call the end b2.",
       [pt("b2", {"from": "a", "angle": -45, "length": 100}), ln("a", "b2"),
        op("angle", vertex="a", **{"from": "b2", "to": "b1"}, radius=18, text="φ = 45°")], "45° set square"),
  step("Project b2 to get the front view length", "Project b2 up to meet the horizontal through a′ at b2′. The length a′b2′ is the length of the final front view.",
       [pt("b2'", {"x": "b2", "y": "a'"}, "b2′"), ln("b2", "b2'", "projector"), ln("a'", "b2'")], "Set square"),
  step("Draw the locus lines", "B stays at the same height above HP, so b′ lies on the horizontal through b1′. It stays the same distance from VP, so b lies on the horizontal through b2.",
       [ln({"x": -10, "y": "b1'"}, {"x": 110, "y": "b1'"}, "locus"),
        ln({"x": -10, "y": "b2"}, {"x": 110, "y": "b2"}, "locus")], "Mini-drafter"),
  step("Swing the front view length to get b′", "With centre a′ and radius a′b2′, cut the locus of b′. Join a′b′: this is the final front view.",
       [pt("b'", {"intersect": [{"circle": "a'", "through": "b2'"}, {"horizontal": "b1'"}], "pick": "right"}, "b′"),
        op("arc", center="a'", **{"from": "b2'", "to": "b'"}), ln("a'", "b'", "outline")], "Compass"),
  step("Swing the top view length to get b", "With centre a and radius ab1, cut the locus of b. Join ab: this is the final top view.",
       [pt("b", {"intersect": [{"circle": "a", "through": "b1"}, {"horizontal": "b2"}], "pick": "right"}),
        op("arc", center="a", **{"from": "b1", "to": "b", "cw": True}), ln("a", "b", "outline")], "Compass"),
  step("Check the projector and measure", "b′ and b must fall on one vertical projector; this confirms the construction. Measure the two views and their angles with XY.",
       [ln("b'", "b", "projector"), dim("a'", "b'", 7), dim("a", "b", -7),
        op("angle", vertex="a'", **{"from": {"from": "a'", "dx": 40}, "to": "b'"}, radius=46, text="α = 45°"),
        op("angle", vertex="a", **{"from": "b", "to": "b1"}, radius=46, text="β = 54.7°")], "Scale and protractor"),
 ],
 "checks": [
  {"label": "True length in front view position", "distance": ["a'", "b1'"], "equals": 100},
  {"label": "True inclination with HP", "angle": ["a'", "b1'"], "equals": 30},
  {"label": "True inclination with VP", "angle": ["a", "b2"], "equals": 45},
  {"label": "b′ and b on one projector (top view length)", "distance": ["a", "b"], "equals": 86.6},
  {"label": "A above HP", "height": "a'", "equals": 30},
 ],
 "answers": [
  {"label": "Front view length a′b′", "distance": ["a'", "b'"]},
  {"label": "Top view length ab", "distance": ["a", "b"]},
  {"label": "Apparent inclination α (front view)", "angle": ["a'", "b'"]},
  {"label": "Apparent inclination β (top view)", "angle": ["a", "b"]},
  {"label": "True inclinations", "text": "30° with HP, 45° with VP"},
 ],
}

# ---------------- Q6: sectioned square pyramid + development ----------------
def onc(y): return {"intersect": [{"line": ["o'", "c'"]}, {"horizontal": y}]}
R = {"distance": ["o'", "c'"]}
def tl(p): return {"distance": ["o'", p]}
q6 = {
 "title": "Q6. Section and development of a square pyramid",
 "question": "A square pyramid, base 40 mm side and axis 70 mm, has its base on HP with all base edges equally inclined to VP. It is cut by a section plane perpendicular to VP, inclined 45° to HP and bisecting the axis. Draw the sectional top view and the development of the remaining solid.",
 "given": ["Base side = 40 mm, axis = 70 mm", "Base on HP, base edges at 45° to VP", "Section plane ⟂ VP, 45° to HP, through the mid-point of the axis", "Plane taken as rising towards the right"],
 "steps": [
  step("Top view of the pyramid", "All base edges are equally inclined to VP, so draw the square with its sides at 45° to XY. Its diagonals are the slant edges and they meet at o.",
       [xy(-50, 205), pt("o", [0, -50]), pt("a", {"from": "o", "angle": 180, "length": 28.284}), pt("b", {"from": "o", "angle": 270, "length": 28.284}),
        pt("c", {"from": "o", "angle": 0, "length": 28.284}), pt("d", {"from": "o", "angle": 90, "length": 28.284}),
        poly(["a", "b", "c", "d"]), ln("a", "c"), ln("b", "d"), dim("a", "b", -8, "40")], "45° set square"),
  step("Front view of the pyramid", "Project the corners up to XY. Mark the apex o′ 70 mm above XY and join it to the base corners.",
       [pt("a'", {"x": "a", "y": 0}, "a′"), pt("b'", {"x": "b", "y": 0}, "b′ d′"), pt("c'", {"x": "c", "y": 0}, "c′"), pt("o'", [0, 70], "o′"),
        ln("a", "a'", "projector"), ln("c", "c'", "projector"), ln("o", "o'", "projector"),
        ln("o'", "a'"), ln("o'", "b'"), ln("o'", "c'"), ln("a'", "c'", "outline"), dim("c'", {"x": "c'", "y": "o'"}, -8, "70")], "Mini-drafter"),
  step("Draw the cutting plane", "The plane is seen as a line in the front view. Draw it at 45° to XY through the mid-point of the axis. Name the points where it cuts the slant edges p′, q′, r′, s′.",
       [pt("m", [0, 35], ""), ln({"from": "m", "angle": 225, "length": 45}, {"from": "m", "angle": 45, "length": 28}, "section"),
        pt("p'", {"intersect": [{"ray": "m", "angle": 45}, {"line": ["o'", "a'"]}]}, "p′"),
        pt("q'", "m", "q′ s′"),
        pt("r'", {"intersect": [{"ray": "m", "angle": 45}, {"line": ["o'", "c'"]}]}, "r′"),
        op("angle", vertex="p'", **{"from": {"from": "p'", "dx": 20}, "to": "r'"}, radius=10, text="45°")], "45° set square"),
  step("Project p′ and r′ to the top view", "p′ is on edge oa and r′ is on edge oc, so drop projectors to those edges to get p and r.",
       [pt("p", {"x": "p'", "y": "o"}), pt("r", {"x": "r'", "y": "o"}), ln("p'", "p", "projector"), ln("r'", "r", "projector")], "Set square"),
  step("Find q and s", "Edges ob and od are vertical in the top view, so a projector cannot locate q. Draw a horizontal from q′ to o′c′, project it down to oc, then swing it about o onto ob and od.",
       [pt("q1'", onc("q'"), "q1′"), ln("q'", "q1'", "projector"), pt("q1", {"x": "q1'", "y": "o"}), ln("q1'", "q1", "projector"),
        pt("q", {"rotate": "q1", "about": "o", "angle": -90}), pt("s", {"rotate": "q1", "about": "o", "angle": 90}),
        op("arc", center="o", **{"from": "q", "to": "s"})], "Compass"),
  step("Complete the sectional top view", "Join p, q, r, s and hatch the cut surface at 45°. Darken the base and the parts of the slant edges that remain.",
       [op("hatch", points=["p", "q", "r", "s"]), poly(["p", "q", "r", "s"], "outline"), poly(["a", "b", "c", "d"], "outline"),
        ln("a", "p", "outline"), ln("b", "q", "outline"), ln("c", "r", "outline"), ln("d", "s", "outline"),
        ln("a'", "p'", "outline"), ln("b'", "q'", "outline"), ln("c'", "r'", "outline"), ln("p'", "r'", "outline")], "HB pencil"),
  step("Find true lengths of the cut edges", "o′c′ is parallel to VP, so it shows the true slant length. Carry p′ and q′ horizontally onto o′c′; distances from o′ along this line are true lengths.",
       [pt("p1'", onc("p'"), "p1′"), ln("p'", "p1'", "projector")], "Mini-drafter"),
  step("Draw the development arc", "With any point O as centre and radius equal to the true slant length o′c′, draw an arc.",
       [pt("O", [130, 80]), op("arc", center="O", radius=R, start=205, end=335)], "Compass"),
  step("Step off the four base edges", "Set the compass to 40 mm and step off A, B, C, D and A again along the arc. Join them to each other and to O.",
       [pt("A", {"from": "O", "angle": 208.54, "length": R}),
        pt("B", {"intersect": [{"circle": "O", "radius": R}, {"circle": "A", "radius": 40}], "pick": "right"}),
        pt("C", {"intersect": [{"circle": "O", "radius": R}, {"circle": "B", "radius": 40}], "pick": "right"}),
        pt("D", {"intersect": [{"circle": "O", "radius": R}, {"circle": "C", "radius": 40}], "pick": "right"}),
        pt("A1", {"intersect": [{"circle": "O", "radius": R}, {"circle": "D", "radius": 40}], "pick": "right"}, "A"),
        poly(["A", "B", "C", "D", "A1"], closed=False), ln("O", "A"), ln("O", "B"), ln("O", "C"), ln("O", "D"), ln("O", "A1")], "Compass"),
  step("Transfer the section points", "Mark OP = o′p1′ on OA, OQ = o′q1′ on OB, OR = o′r′ on OC and OS = o′q1′ on OD. Repeat OP on the last edge.",
       [pt("P", {"along": ["O", "A"], "distance": tl("p1'")}), pt("Q", {"along": ["O", "B"], "distance": tl("q1'")}),
        pt("Rr", {"along": ["O", "C"], "distance": tl("r'")}, "R"), pt("S", {"along": ["O", "D"], "distance": tl("q1'")}),
        pt("P1", {"along": ["O", "A1"], "distance": tl("p1'")}, "P")], "Divider"),
  step("Darken the development", "Join the section points with straight lines and darken the outline of the remaining lateral surface.",
       [poly(["P", "Q", "Rr", "S", "P1"], "outline", False), poly(["A", "B", "C", "D", "A1"], "outline", False),
        ln("P", "A", "outline"), ln("Q", "B", "outline"), ln("Rr", "C", "outline"), ln("S", "D", "outline"), ln("P1", "A1", "outline"),
        op("text", at={"x": "O", "y": -12}, text="Development of lateral surface")], "HB pencil"),
 ],
 "checks": [
  {"label": "Base side", "distance": ["a", "b"], "equals": 40},
  {"label": "Axis height", "height": "o'", "equals": 70},
  {"label": "Section plane angle", "angle": ["p'", "r'"], "equals": 45},
  {"label": "True slant edge", "distance": ["O", "A"], "equals": 75.5},
  {"label": "Developed base edge", "distance": ["D", "A1"], "equals": 40},
 ],
 "answers": [
  {"label": "True slant edge length", "distance": ["o'", "c'"]},
  {"label": "OP", "distance": ["O", "P"]}, {"label": "OQ = OS", "distance": ["O", "Q"]}, {"label": "OR", "distance": ["O", "Rr"]},
 ],
}

# ---------------- Q8: isometric projection ----------------
def I(x, y, z): return {"from": "G", "iso": [x, y, z]}
def circle(c, start=None, end=None, style="outline"):
    d = op("isocircle", style, center=c, radius=25, plane="top")
    if start is not None: d.update(start=start, end=end)
    return d
def corners(pre, h, z):
    return [pt(pre + n, I(sx * h, sy * h, z), "") for n, sx, sy in (("F", -1, -1), ("R", 1, -1), ("K", 1, 1), ("L", -1, 1))]
g = 25 * math.cos(math.pi / 4)
q8 = {
 "title": "Q8. Isometric projection of block, cylinder and pyramid",
 "question": "A square pyramid rests centrally over a cylindrical block which rests centrally on a square block. Draw the isometric projection. Pyramid: base 25 mm, axis 40 mm. Cylinder: 50 mm diameter, 20 mm thick. Square block: 70 mm side, 15 mm thick.",
 "given": ["Square block 70 × 70 × 15", "Cylinder Ø50 × 20", "Square pyramid base 25, axis 40", "Isometric projection: all lengths × 0.816 (use the isometric scale)"],
 "isoScale": 0.816,
 "steps": [
  step("Start the square block", "Mark the centre G of the bottom face. Draw the bottom square with its sides at 30° to the horizontal, using isometric lengths.",
       [pt("G", [0, 0], ""), *corners("B", 35, 0), poly(["BF", "BR", "BK", "BL"]),
        dim("BF", "BR", -10, "70"), dim("BL", "BF", -10, "70")], "30° set square and isometric scale"),
  step("Raise the block by 15 mm", "Draw verticals of 15 mm (isometric) at each corner and join the top square.",
       [*corners("T", 35, 15), poly(["TF", "TR", "TK", "TL"]), ln("BF", "TF"), ln("BR", "TR"), ln("BL", "TL"), ln("BK", "TK"),
        dim("BR", "TR", -10, "15")], "30° set square"),
  step("Cylinder bottom face", "Find the centre of the top face. A circle on a horizontal face appears as an ellipse: draw it by the four-centre method in an isometric square of side 50.",
       [pt("M", I(0, 0, 15), ""), poly([I(-25, -25, 15), I(25, -25, 15), I(25, 25, 15), I(-25, 25, 15)]), circle("M", style="construction")], "Compass"),
  step("Cylinder top face", "Move the centre up 20 mm and draw the same ellipse again.",
       [pt("N", I(0, 0, 35), ""), ln("M", "N", "axis"), circle("N", style="construction"), dim(I(g, -g, 15), I(g, -g, 35), -12, "20")], "Compass"),
  step("Pyramid base and apex", "On the top of the cylinder draw the isometric square of side 25 about N. Set the apex 40 mm above N.",
       [*corners("P", 12.5, 35), poly(["PF", "PR", "PK", "PL"]), pt("V", I(0, 0, 75), ""), ln("N", "V", "axis"), dim("N", "V", -30, "40")], "30° set square"),
  step("Darken the visible edges of the block", "Draw only what can be seen. The back corner of the top face is hidden behind the cylinder, so stop those two edges where they disappear.",
       [poly(["TL", "BL", "BF", "BR", "TR"], "outline", False), ln("BF", "TF", "outline"), ln("TL", "TF", "outline"), ln("TF", "TR", "outline"),
        ln("TL", I(-0.4, 35, 15), "outline"), ln("TR", I(35, -0.4, 15), "outline")], "HB pencil"),
  step("Darken the cylinder", "Draw the front half of the bottom ellipse, the two vertical tangent lines, and the top ellipse except the part hidden by the pyramid.",
       [circle("M", 135, 315), ln(I(-g, g, 15), I(-g, g, 35), "outline"), ln(I(g, -g, 15), I(g, -g, 35), "outline"), circle("N", 70.1, 19.9)], "French curve or compass"),
  step("Darken the pyramid", "Join the apex to the three visible base corners and darken the two front base edges.",
       [ln("V", "PL", "outline"), ln("V", "PF", "outline"), ln("V", "PR", "outline"), ln("PL", "PF", "outline"), ln("PF", "PR", "outline")], "HB pencil"),
 ],
 "checks": [
  {"label": "Block side (70 × 0.816)", "distance": ["BF", "BR"], "equals": 57.12},
  {"label": "Block thickness (15 × 0.816)", "distance": ["BF", "TF"], "equals": 12.24},
  {"label": "Pyramid axis (40 × 0.816)", "distance": ["N", "V"], "equals": 32.64},
 ],
 "answers": [{"label": "Total height (true)", "text": "15 + 20 + 40 = 75 mm"}],
}

examples = [("q1-line", "Q1: Line inclined to HP and VP", q1), ("q6-pyramid-section", "Q6: Pyramid section and development", q6), ("q8-isometric", "Q8: Isometric combination", q8)]
(root / "examples").mkdir(exist_ok=True)
for f, _, d in examples:
    (root / "examples" / f"{f}.json").write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n")
(root / "js" / "examples.js").write_text("// generated by tests/gen-examples.py\nwindow.EG = window.EG || {};\nEG.EXAMPLES = "
    + json.dumps([{"name": n, "data": d} for _, n, d in examples], ensure_ascii=False) + ";\n")
