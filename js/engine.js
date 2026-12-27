window.EG = window.EG || {};
(function () {
  'use strict';
  const D = Math.PI / 180;
  const STYLES = ['outline', 'hidden', 'construction', 'projector', 'locus', 'axis', 'section'];
  const EPS = 1e-7;

  const fin = (n, what) => {
    if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error(`${what} must be a number, got ${JSON.stringify(n)}`);
    return n;
  };
  const pair = (a, what) => {
    if (!Array.isArray(a) || a.length !== 2) throw new Error(`${what} must be a list of 2 points`);
    return a;
  };
  const list = (a, what, min) => {
    if (!Array.isArray(a) || a.length < min) throw new Error(`${what} must be a list of at least ${min} points`);
    return a;
  };
  const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const dir = (a, b) => Math.atan2(b.y - a.y, b.x - a.x) / D;
  const polar = (c, deg, r) => ({ x: c.x + r * Math.cos(deg * D), y: c.y + r * Math.sin(deg * D) });
  const norm = (d) => ((d % 360) + 360) % 360;

  function context(isoScale) {
    const points = Object.create(null);

    // a length is a number, or {"distance":[P,Q]} to step off an existing length (compass/divider)
    function len(v, what) {
      if (v && typeof v === 'object' && v.distance) {
        const [a, b] = pair(v.distance, 'distance').map(P);
        return dist(a, b);
      }
      return fin(v, what);
    }

    function P(s) {
      if (typeof s === 'string') {
        if (!points[s]) throw new Error(`unknown point "${s}" (define it with a "point" op before using it)`);
        return points[s];
      }
      if (Array.isArray(s)) return { x: fin(s[0], 'x'), y: fin(s[1], 'y') };
      if (!s || typeof s !== 'object') throw new Error(`invalid point ${JSON.stringify(s)}`);
      if ('intersect' in s) return intersect(s);
      if ('midpoint' in s) {
        const [a, b] = pair(s.midpoint, 'midpoint').map(P);
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      }
      if ('along' in s) {
        const [a, b] = pair(s.along, 'along').map(P);
        const total = dist(a, b);
        if (total < EPS) throw new Error('"along" points coincide');
        const t = 'ratio' in s ? fin(s.ratio, 'ratio') : len(s.distance, 'distance') / total;
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      }
      if ('rotate' in s) {
        const p = P(s.rotate), c = P(s.about);
        return polar(c, dir(c, p) + fin(s.angle, 'angle'), dist(c, p));
      }
      if ('foot' in s) {
        const p = P(s.foot);
        const [a, b] = pair(s.on, 'on').map(P);
        const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
        if (l2 < EPS) throw new Error('"on" points coincide');
        const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
        return { x: a.x + t * dx, y: a.y + t * dy };
      }
      if ('iso' in s) {
        const o = P(s.from);
        if (!Array.isArray(s.iso) || s.iso.length !== 3) throw new Error('"iso" must be [x,y,z]');
        const [x, y, z] = s.iso.map((n) => fin(n, 'iso value') * isoScale);
        return { x: o.x + (x - y) * Math.cos(30 * D), y: o.y + (x + y) * 0.5 + z };
      }
      if ('x' in s && 'y' in s) {
        return {
          x: typeof s.x === 'number' ? s.x : P(s.x).x,
          y: typeof s.y === 'number' ? s.y : P(s.y).y,
        };
      }
      if ('from' in s) {
        const o = P(s.from);
        if ('angle' in s) return polar(o, fin(s.angle, 'angle'), len(s.length, 'length'));
        return { x: o.x + fin(s.dx || 0, 'dx'), y: o.y + fin(s.dy || 0, 'dy') };
      }
      throw new Error(`invalid point ${JSON.stringify(s)}`);
    }

    function curve(c) {
      if (!c || typeof c !== 'object') throw new Error(`invalid curve ${JSON.stringify(c)}`);
      if ('line' in c) {
        const [a, b] = pair(c.line, 'line').map(P);
        if (dist(a, b) < EPS) throw new Error('line points coincide');
        return { p: a, d: { x: b.x - a.x, y: b.y - a.y } };
      }
      if ('ray' in c) {
        const a = fin(c.angle, 'angle') * D;
        return { p: P(c.ray), d: { x: Math.cos(a), y: Math.sin(a) } };
      }
      if ('horizontal' in c) {
        const y = typeof c.horizontal === 'number' ? c.horizontal : P(c.horizontal).y;
        return { p: { x: 0, y }, d: { x: 1, y: 0 } };
      }
      if ('vertical' in c) {
        const x = typeof c.vertical === 'number' ? c.vertical : P(c.vertical).x;
        return { p: { x, y: 0 }, d: { x: 0, y: 1 } };
      }
      if ('circle' in c) {
        const o = P(c.circle);
        const r = 'through' in c ? dist(o, P(c.through)) : len(c.radius, 'radius');
        return { c: o, r };
      }
      throw new Error(`invalid curve ${JSON.stringify(c)}`);
    }

    function intersect(s) {
      let [a, b] = pair(s.intersect, 'intersect').map(curve);
      let hits = [];
      if (a.d && b.d) {
        const den = a.d.x * b.d.y - a.d.y * b.d.x;
        if (Math.abs(den) < EPS * Math.hypot(a.d.x, a.d.y) * Math.hypot(b.d.x, b.d.y)) throw new Error('lines are parallel, no intersection');
        const t = ((b.p.x - a.p.x) * b.d.y - (b.p.y - a.p.y) * b.d.x) / den;
        hits = [{ x: a.p.x + t * a.d.x, y: a.p.y + t * a.d.y }];
      } else if (a.d || b.d) {
        const l = a.d ? a : b, c = a.d ? b : a;
        const len = Math.hypot(l.d.x, l.d.y), ux = l.d.x / len, uy = l.d.y / len;
        const t = (c.c.x - l.p.x) * ux + (c.c.y - l.p.y) * uy;
        const foot = { x: l.p.x + t * ux, y: l.p.y + t * uy };
        const h2 = c.r * c.r - dist(foot, c.c) ** 2;
        if (h2 < -0.5 * c.r) throw new Error('line does not reach the circle (radius too small)');
        const h = Math.sqrt(Math.max(0, h2));
        hits = [{ x: foot.x - h * ux, y: foot.y - h * uy }, { x: foot.x + h * ux, y: foot.y + h * uy }];
      } else {
        const d = dist(a.c, b.c);
        if (d < EPS || d > a.r + b.r + 0.05 || d < Math.abs(a.r - b.r) - 0.05) throw new Error('circles do not intersect');
        const l = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
        const h = Math.sqrt(Math.max(0, a.r * a.r - l * l));
        const ux = (b.c.x - a.c.x) / d, uy = (b.c.y - a.c.y) / d;
        const m = { x: a.c.x + l * ux, y: a.c.y + l * uy };
        hits = [{ x: m.x - h * uy, y: m.y + h * ux }, { x: m.x + h * uy, y: m.y - h * ux }];
      }
      if (hits.length === 1) return hits[0];
      const key = { left: (p) => -p.x, right: (p) => p.x, top: (p) => p.y, bottom: (p) => -p.y }[s.pick];
      if (!key) throw new Error('two intersections: add "pick": "left", "right", "top" or "bottom"');
      return key(hits[0]) >= key(hits[1]) ? hits[0] : hits[1];
    }

    return { points, P, len };
  }

  function measure(m, P) {
    if (m.distance) { const [a, b] = pair(m.distance, 'distance').map(P); return { v: dist(a, b), unit: 'mm' }; }
    if (m.angle) {
      const [a, b] = pair(m.angle, 'angle').map(P);
      return { v: Math.atan2(Math.abs(b.y - a.y), Math.abs(b.x - a.x)) / D, unit: '°' };
    }
    if (m.angleAt) {
      const [a, v, b] = list(m.angleAt, 'angleAt', 3).map(P);
      const d = norm(dir(v, b) - dir(v, a));
      return { v: d > 180 ? 360 - d : d, unit: '°' };
    }
    if ('height' in m) return { v: P(m.height).y, unit: 'mm' };
    throw new Error('needs "distance", "angle", "angleAt" or "height"');
  }

  function build(op, P, points, isoScale, len) {
    const style = STYLES.includes(op.style) ? op.style : 'construction';
    const circ = () => {
      const c = P(op.center);
      return { c, r: 'through' in op ? dist(c, P(op.through)) : len(op.radius, 'radius') };
    };
    switch (op.op) {
      case 'xy':
        return { type: 'xy', x1: fin(op.x1, 'x1'), x2: fin(op.x2, 'x2'), style: 'outline' };
      case 'point': {
        if (typeof op.id !== 'string' || !op.id) throw new Error('point needs an "id"');
        const p = P(op.at);
        points[op.id] = p;
        return { type: 'point', x: p.x, y: p.y, label: op.label !== undefined ? String(op.label) : op.id, style };
      }
      case 'line': {
        const a = P(op.from), b = P(op.to);
        return { type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y, style };
      }
      case 'polyline':
      case 'curve':
        return { type: 'polyline', pts: list(op.points, 'points', 2).map(P), closed: !!op.closed, smooth: op.op === 'curve', style };
      case 'hatch':
        return { type: 'hatch', pts: list(op.points, 'points', 3).map(P), style: 'section' };
      case 'circle': {
        const { c, r } = circ();
        return { type: 'circle', cx: c.x, cy: c.y, r, style };
      }
      case 'arc': {
        const c = P(op.center);
        if (op.from !== undefined) {
          const a = P(op.from), b = P(op.to);
          let start = dir(c, a), end = dir(c, b);
          if (op.cw) [start, end] = [end, start];
          return { type: 'arc', cx: c.x, cy: c.y, r: dist(c, a), start, end, style };
        }
        return { type: 'arc', cx: c.x, cy: c.y, r: len(op.radius, 'radius'), start: fin(op.start, 'start'), end: fin(op.end, 'end'), style };
      }
      case 'isocircle': {
        const c = P(op.center), r = len(op.radius, 'radius');
        const start = op.start === undefined ? 0 : fin(op.start, 'start');
        const end = op.end === undefined ? 360 : fin(op.end, 'end');
        const sweep = end - start === 360 ? 360 : norm(end - start);
        const n = Math.max(8, Math.ceil(sweep / 5));
        const full = sweep === 360;
        const pts = [];
        for (let i = 0; i < (full ? n : n + 1); i++) {
          const t = (start + (sweep * i) / n) * D;
          const u = r * Math.cos(t), v = r * Math.sin(t);
          const iso = { top: [u, v, 0], front: [u, 0, v], side: [0, u, v] }[op.plane || 'top'];
          if (!iso) throw new Error('isocircle "plane" must be "top", "front" or "side"');
          pts.push(P({ from: [c.x, c.y], iso }));
        }
        return { type: 'polyline', pts, closed: full, smooth: false, style };
      }
      case 'dimension': {
        const a = P(op.from), b = P(op.to);
        const text = op.text !== undefined ? String(op.text) : String(Math.round((dist(a, b) / 1) * 10) / 10);
        return { type: 'dim', x1: a.x, y1: a.y, x2: b.x, y2: b.y, offset: op.offset === undefined ? 8 : fin(op.offset, 'offset'), text, style: 'construction' };
      }
      case 'angle': {
        const v = P(op.vertex);
        let start = dir(v, P(op.from)), end = dir(v, P(op.to));
        if (norm(end - start) > 180) [start, end] = [end, start];
        const text = op.text !== undefined ? String(op.text) : `${Math.round(norm(end - start) * 10) / 10}°`;
        return { type: 'angle', cx: v.x, cy: v.y, r: op.radius === undefined ? 12 : fin(op.radius, 'radius'), start, end, text, style: 'construction' };
      }
      case 'text': {
        const p = P(op.at);
        return { type: 'text', x: p.x, y: p.y, text: String(op.text), style };
      }
      default:
        throw new Error(`unknown op "${op.op}"`);
    }
  }

  function extract(text) {
    if (typeof text !== 'string') return text;
    const s = text.indexOf('{'), e = text.lastIndexOf('}');
    if (s < 0 || e < s) throw new Error('No JSON object found. Paste the reply that starts with { and ends with }.');
    return JSON.parse(text.slice(s, e + 1));
  }

  function boundsOf(steps) {
    const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    const add = (x, y) => {
      b.minX = Math.min(b.minX, x); b.maxX = Math.max(b.maxX, x);
      b.minY = Math.min(b.minY, y); b.maxY = Math.max(b.maxY, y);
    };
    for (const st of steps) for (const s of st.shapes) {
      if (s.type === 'line' || s.type === 'dim') { add(s.x1, s.y1); add(s.x2, s.y2); }
      else if (s.pts) s.pts.forEach((p) => add(p.x, p.y));
      else if (s.type === 'circle' || s.type === 'arc') { add(s.cx - s.r, s.cy - s.r); add(s.cx + s.r, s.cy + s.r); }
      else if (s.type === 'xy') { add(s.x1, 0); add(s.x2, 0); }
      else if (s.type === 'angle') add(s.cx, s.cy);
      else add(s.x, s.y);
    }
    if (b.minX === Infinity) return { minX: -100, minY: -100, maxX: 100, maxY: 100 };
    return b;
  }

  EG.parse = function (text) {
    const res = { ok: false, title: '', question: '', given: [], steps: [], checks: [], answers: [], errors: [], bounds: boundsOf([]) };
    let data;
    try { data = extract(text); } catch (e) { res.errors.push(`Invalid JSON: ${e.message}`); return res; }
    if (!data || !Array.isArray(data.steps) || !data.steps.length) {
      res.errors.push('The JSON needs a non-empty "steps" list.');
      return res;
    }
    res.title = String(data.title || 'Solution');
    res.question = String(data.question || '');
    res.given = Array.isArray(data.given) ? data.given.map(String) : [];
    const isoScale = typeof data.isoScale === 'number' ? data.isoScale : 1;
    const { points, P, len } = context(isoScale);

    data.steps.forEach((st, i) => {
      const step = { title: String((st && st.title) || `Step ${i + 1}`), explain: String((st && st.explain) || ''), tool: String((st && st.tool) || ''), shapes: [] };
      const ops = st && Array.isArray(st.do) ? st.do : [];
      ops.forEach((op, j) => {
        try { step.shapes.push(build(op || {}, P, points, isoScale, len)); }
        catch (e) { res.errors.push(`Step ${i + 1}, op ${j + 1} (${(op && op.op) || '?'}${op && op.id ? ' ' + op.id : ''}): ${e.message}`); }
      });
      res.steps.push(step);
    });

    (Array.isArray(data.checks) ? data.checks : []).forEach((c, i) => {
      const out = { label: String((c && c.label) || `Check ${i + 1}`), expected: c && c.equals, actual: null, pass: false, unit: '' };
      try {
        const m = measure(c, P);
        fin(c.equals, 'equals');
        out.actual = Math.round(m.v * 100) / 100;
        out.unit = m.unit;
        out.pass = Math.abs(m.v - c.equals) <= (typeof c.tol === 'number' ? c.tol : 0.5);
        if (!out.pass) res.errors.push(`Check failed "${out.label}": expected ${c.equals}${m.unit}, drawing gives ${out.actual}${m.unit}`);
      } catch (e) { res.errors.push(`Check ${i + 1}: ${e.message}`); }
      res.checks.push(out);
    });

    (Array.isArray(data.answers) ? data.answers : []).forEach((a, i) => {
      try {
        let value;
        if (a.text !== undefined) value = String(a.text);
        else { const m = measure(a, P); value = `${Math.round(m.v * 10) / 10}${m.unit === 'mm' ? ' mm' : m.unit}`; }
        res.answers.push({ label: String(a.label || `Answer ${i + 1}`), value });
      } catch (e) { res.errors.push(`Answer ${i + 1}: ${e.message}`); }
    });

    res.bounds = boundsOf(res.steps);
    res.ok = res.steps.some((s) => s.shapes.length);
    return res;
  };

  if (typeof module !== 'undefined') module.exports = EG;
})();
