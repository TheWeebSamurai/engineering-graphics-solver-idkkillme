window.EG = window.EG || {};
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const D = Math.PI / 180;
  // Sizes in screen pixels; converted to user units (mm) using the current pixels-per-unit.
  const PX = { point: 3, font: 14, labelGap: 6, arrow: 10, arrowHalf: 3.2, gap: 3, over: 4, hatch: 5, ang: 8 };
  let uid = 0;

  const f = (n) => Math.round(n * 1000) / 1000;
  const mk = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const setA = (el, o) => { for (const k in o) el.setAttribute(k, o[k]); };
  // Animation helpers. mix is exact at k = 1 so the final state equals the static drawing.
  const mix = (a, b, k) => (k >= 1 ? b : a + (b - a) * k);
  const pt = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) });
  const stage = (q, a, b) => Math.max(0, Math.min(1, (q - a) / (b - a)));
  const vis = (el, on) => (on ? el.removeAttribute('visibility') : el.setAttribute('visibility', 'hidden'));
  const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  // world (y up) -> svg (y down)
  const sy = (y) => -y;
  const polyStr = (P) => P.map((q) => `${f(q.x)},${f(q.y)}`).join(' ');

  // Cubic pieces [p0, p1, p2, p3] (svg space) of a polyline. Catmull-Rom when smooth, straight thirds otherwise.
  function pieces(P, closed, smooth) {
    const n = P.length, out = [];
    const at = (i) => (closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      if (smooth) {
        out.push([p1,
          { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
          { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }, p2]);
      } else {
        out.push([p1, pt(p1, p2, 1 / 3), pt(p1, p2, 2 / 3), p2]);
      }
    }
    return out;
  }
  const cmd = (g) => `C${f(g[1].x)} ${f(g[1].y)} ${f(g[2].x)} ${f(g[2].y)} ${f(g[3].x)} ${f(g[3].y)}`;
  const head = (P) => `M${f(P[0].x)} ${f(P[0].y)}`;
  // left part of a cubic piece, cut at t (de Casteljau)
  function cut(g, t) {
    const ab = pt(g[0], g[1], t), bc = pt(g[1], g[2], t), cd = pt(g[2], g[3], t);
    const abc = pt(ab, bc, t), bcd = pt(bc, cd, t);
    return [g[0], ab, abc, pt(abc, bcd, t)];
  }
  // the first q (0..1) of a piece list, measured along the control polygons
  function partial(P, segs, q) {
    const len = segs.map((g) => dist(g[0], g[1]) + dist(g[1], g[2]) + dist(g[2], g[3]));
    let left = q * len.reduce((a, b) => a + b, 0), d = head(P);
    for (let i = 0; i < segs.length; i++) {
      if (left >= len[i]) { d += cmd(segs[i]); left -= len[i]; continue; }
      d += cmd(cut(segs[i], len[i] ? left / len[i] : 0));
      break;
    }
    return d;
  }

  // Arc in world coords, CCW from start for sweep degrees (y up), drawn in svg space.
  function arcD(cx, cy, r, start, sweep) {
    const P = (a) => `${f(cx + r * Math.cos(a * D))},${f(sy(cy + r * Math.sin(a * D)))}`;
    const large = sweep > 180 ? 1 : 0;
    // CCW in y-up is CCW-decreasing svg angle, so sweep-flag is 0
    return `M${P(start)} A${f(r)} ${f(r)} 0 ${large} 0 ${P(start + sweep)}`;
  }

  // Progressive shape. paint(q, p) draws it at progress q (0 = nothing, 1 = final state) for p px per unit.
  // Dynamic repaints (zoom, resize) keep the current progress.
  function prog(c, w, paint) {
    let q = 1;
    c.add((p) => paint(q, p));
    c.anim(w, (v, p) => { q = v; paint(v, p); });
  }

  // A full circle as a ring (final state) plus a path that sweeps from angle 0 while animating.
  function circleShape(c, cls, s, w) {
    const ring = mk('circle', { class: cls, cx: f(s.cx), cy: f(sy(s.cy)), r: f(s.r) }, c.g);
    const part = mk('path', { class: cls });
    prog(c, w, (q) => {
      // the sweeping path is in the DOM only while it draws, so the final state is the plain circle
      if (q >= 1) { if (part.parentNode) part.parentNode.removeChild(part); }
      else if (!part.parentNode) c.g.appendChild(part);
      vis(ring, q >= 1);
      vis(part, q > 0);
      part.setAttribute('d', q >= 1 ? '' : arcD(s.cx, s.cy, s.r, 0, 360 * q));
    });
  }

  function drawShape(c, s) {
    const style = `s-${s.style || 'construction'}`;
    switch (s.type) {
      case 'line': {
        const ln = mk('line', { class: `${style} t-line`, x1: f(s.x1), y1: f(sy(s.y1)), x2: f(s.x2), y2: f(sy(s.y2)) }, c.g);
        prog(c, 1, (q) => {
          ln.setAttribute('x2', f(mix(s.x1, s.x2, q)));
          ln.setAttribute('y2', f(mix(sy(s.y1), sy(s.y2), q)));
          vis(ln, q > 0);
        });
        return;
      }
      case 'polyline': {
        const P = s.pts.map((q) => ({ x: q.x, y: sy(q.y) }));
        const segs = pieces(P, s.closed, s.smooth);
        const d = s.smooth
          ? head(P) + segs.map(cmd).join('') + (s.closed ? 'Z' : '')
          : 'M' + P.map((q) => `${f(q.x)} ${f(q.y)}`).join('L') + (s.closed ? 'Z' : '');
        const el = mk('path', { class: `${style} t-polyline`, d }, c.g);
        prog(c, 1, (q) => {
          el.setAttribute('d', q >= 1 ? d : partial(P, segs, q));
          vis(el, q > 0);
        });
        return;
      }
      case 'circle':
        if (s.r > 0) circleShape(c, `${style} t-circle`, s, 1);
        return;
      case 'arc': {
        const raw = s.end - s.start;
        if (s.r <= 0) return;
        if (Math.abs(raw) >= 359.99) {
          circleShape(c, `${style} t-arc`, s, 1);
          return;
        }
        const sweep = ((raw % 360) + 360) % 360;
        if (sweep < 1e-9) return;
        const el = mk('path', { class: `${style} t-arc`, d: arcD(s.cx, s.cy, s.r, s.start, sweep) }, c.g);
        prog(c, 1, (q) => {
          el.setAttribute('d', arcD(s.cx, s.cy, s.r, s.start, mix(0, sweep, q)));
          vis(el, q > 0);
        });
        return;
      }
      case 'point': {
        if (!s.label) return; // unnamed helper points are not drawn
        const dot = mk('circle', { class: `${style} t-point`, cx: f(s.x), cy: f(sy(s.y)), r: 2 }, c.g);
        const t = mk('text', { class: 't-label', x: f(s.x), y: f(sy(s.y)) }, c.g);
        t.textContent = s.label;
        prog(c, 0.4, (q, p) => {
          dot.setAttribute('r', f(PX.point / p));
          setA(t, {
            x: f(s.x + PX.labelGap / p),
            y: f(sy(s.y) - PX.labelGap / p),
            'font-size': f(PX.font / p),
          });
          vis(dot, q > 0);
          vis(t, q > 0);
        });
        return;
      }
      case 'text': {
        const t = mk('text', { class: `${style} t-text`, x: f(s.x), y: f(sy(s.y)) }, c.g);
        t.textContent = s.text;
        prog(c, 0.4, (q, p) => {
          t.setAttribute('font-size', f(PX.font / p));
          vis(t, q > 0);
        });
        return;
      }
      case 'xy': {
        const g = mk('g', { class: `${style} t-xy` }, c.g);
        const ln = mk('line', { x1: f(s.x1), y1: 0, x2: f(s.x2), y2: 0 }, g);
        const tx = mk('text', { class: 't-axislbl', 'text-anchor': 'end' }, g);
        const ty = mk('text', { class: 't-axislbl', 'text-anchor': 'start' }, g);
        tx.textContent = 'X';
        ty.textContent = 'Y';
        prog(c, 1, (q, p) => {
          const k = stage(q, 0, 0.7), fs = f(PX.font / p), off = f(PX.labelGap / p);
          ln.setAttribute('x2', f(mix(s.x1, s.x2, k)));
          vis(ln, k > 0);
          setA(tx, { x: f(s.x1 - (PX.labelGap + 2) / p), y: f(-off), 'font-size': fs });
          setA(ty, { x: f(s.x2 + (PX.labelGap + 2) / p), y: f(-off), 'font-size': fs });
          vis(tx, q >= 0.7);
          vis(ty, q >= 0.85);
        });
        return;
      }
      case 'hatch':
        drawHatch(c, s);
        return;
      case 'dim':
        drawDim(c, s);
        return;
      case 'angle':
        drawAngle(c, s);
        return;
      default:
        return;
    }
  }

  function drawHatch(c, s) {
    const id = `eg-clip-${++uid}`;
    const clip = mk('clipPath', { id }, c.defs);
    const poly = mk('polygon', {}, clip);
    const path = mk('path', { class: 's-section t-hatch', 'clip-path': `url(#${id})` }, c.g);
    const Q = s.pts.map((q) => ({ x: q.x, y: sy(q.y) }));
    poly.setAttribute('points', polyStr(Q));
    const xs = Q.map((q) => q.x), ys = Q.map((q) => q.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    prog(c, 1, (q, p) => {
      // 45 degree lines x - y = k, spaced PX.hatch screen pixels apart; progress reveals them one by one
      const cmin = x0 - y1, cmax = x1 - y0;
      if (cmax <= cmin) { path.setAttribute('d', ''); return; }
      let step = (PX.hatch / p) * Math.SQRT2;
      if ((cmax - cmin) / step > 600) step = (cmax - cmin) / 600;
      const ks = [];
      for (let k = cmin; k <= cmax; k += step) ks.push(k);
      const m = q >= 1 ? ks.length : Math.ceil(q * ks.length);
      let d = '';
      for (let i = 0; i < m; i++) {
        const k = ks[i];
        d += `M${f(x0 - 1)} ${f(x0 - 1 - k)}L${f(x1 + 1)} ${f(x1 + 1 - k)}`;
      }
      path.setAttribute('d', d);
      vis(path, m > 0);
    });
  }

  function drawDim(c, s) {
    const A = { x: s.x1, y: s.y1 }, B = { x: s.x2, y: s.y2 };
    const L = Math.hypot(B.x - A.x, B.y - A.y);
    const grp = mk('g', { class: 's-construction t-dim' }, c.g);
    if (L < 1e-9) { grp.style.display = 'none'; return; }
    const u = { x: (B.x - A.x) / L, y: (B.y - A.y) / L };
    const n = { x: -u.y, y: u.x }; // left of from -> to
    const o = s.offset, sg = o < 0 ? -1 : 1;
    const ext1 = mk('line', { class: 't-ext' }, grp), ext2 = mk('line', { class: 't-ext' }, grp);
    const dl1 = mk('line', { class: 't-dimline' }, grp), dl2 = mk('line', { class: 't-dimline' }, grp);
    const arr1 = mk('polygon', { class: 't-arrow' }, grp), arr2 = mk('polygon', { class: 't-arrow' }, grp);
    const t = mk('text', { class: 't-text', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, grp);
    t.textContent = s.text;
    // segment from p towards q, drawn to fraction k of its length
    const seg = (el, p, q, k) => {
      el.setAttribute('x1', f(p.x)); el.setAttribute('y1', f(sy(p.y)));
      el.setAttribute('x2', f(mix(p.x, q.x, k))); el.setAttribute('y2', f(sy(mix(p.y, q.y, k))));
    };
    const at = (P, v, k) => ({ x: P.x + v.x * k, y: P.y + v.y * k });

    // stages: extension lines (0-0.3), dimension line (0.3-0.7), arrowheads (0.7), text (0.85)
    prog(c, 2, (q, p) => {
      const gap = PX.gap / p, over = PX.over / p, al = PX.arrow / p, ah = PX.arrowHalf / p;
      const A2 = at(A, n, o), B2 = at(B, n, o);
      const e = stage(q, 0, 0.3);
      // extension lines: start a small gap off the object, overshoot the dimension line
      seg(ext1, at(A, n, sg * gap), at(A, n, o + sg * over), e);
      seg(ext2, at(B, n, sg * gap), at(B, n, o + sg * over), e);
      vis(ext1, e > 0); vis(ext2, e > 0);
      // arrowheads, tips on the dimension line
      const a1 = [A2, { x: A2.x + u.x * al + n.x * ah, y: A2.y + u.y * al + n.y * ah }, { x: A2.x + u.x * al - n.x * ah, y: A2.y + u.y * al - n.y * ah }];
      const a2 = [B2, { x: B2.x - u.x * al + n.x * ah, y: B2.y - u.y * al + n.y * ah }, { x: B2.x - u.x * al - n.x * ah, y: B2.y - u.y * al - n.y * ah }];
      const flip = (q) => ({ x: q.x, y: sy(q.y) });
      arr1.setAttribute('points', polyStr(a1.map(flip)));
      arr2.setAttribute('points', polyStr(a2.map(flip)));
      // text in a gap of the dimension line, if there is room
      const textPx = String(s.text).length * PX.font * 0.6 + 6;
      const M = { x: (A2.x + B2.x) / 2, y: (A2.y + B2.y) / 2 };
      const fits = L * p > textPx + 2 * PX.arrow + 8;
      const half = textPx / p / 2;
      const dk = stage(q, 0.3, 0.7);
      if (fits) {
        seg(dl1, A2, { x: M.x - u.x * half, y: M.y - u.y * half }, Math.min(1, dk * 2));
        seg(dl2, { x: M.x + u.x * half, y: M.y + u.y * half }, B2, Math.max(0, dk * 2 - 1));
        dl2.style.display = '';
        vis(dl1, dk > 0);
        vis(dl2, dk > 0.5);
      } else {
        seg(dl1, A2, B2, dk);
        dl2.style.display = 'none';
        vis(dl1, dk > 0);
      }
      vis(arr1, q >= 0.7); vis(arr2, q >= 0.7);
      // text reads left to right, never upside down
      let deg = Math.atan2(-u.y, u.x) / D;
      if (deg > 90) deg -= 180;
      else if (deg <= -90) deg += 180;
      const T = fits ? M : at(M, n, sg * (PX.font * 1.1) / p);
      t.setAttribute('x', f(T.x));
      t.setAttribute('y', f(sy(T.y)));
      t.setAttribute('transform', `rotate(${f(deg)} ${f(T.x)} ${f(sy(T.y))})`);
      t.setAttribute('font-size', f(PX.font / p));
      vis(t, q >= 0.85);
    });
  }

  function drawAngle(c, s) {
    const grp = mk('g', { class: 's-construction t-angle' }, c.g);
    const arc = mk('path', { class: 't-anglearc' }, grp);
    const t = mk('text', { class: 't-text', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, grp);
    t.textContent = s.text;
    const sweep = ((s.end - s.start) % 360 + 360) % 360;
    if (sweep < 1e-9 || s.r <= 0) { grp.style.display = 'none'; return; }
    prog(c, 1.5, (q, p) => {
      const k = stage(q, 0, 0.7);
      arc.setAttribute('d', arcD(s.cx, s.cy, s.r, s.start, mix(0, sweep, k)));
      vis(arc, k > 0);
      const mid = (s.start + sweep / 2) * D;
      const R = s.r + (PX.font * 1.1) / p;
      const x = s.cx + R * Math.cos(mid), y = s.cy + R * Math.sin(mid);
      t.setAttribute('x', f(x));
      t.setAttribute('y', f(sy(y)));
      t.setAttribute('font-size', f(PX.font / p));
      vis(t, q >= 0.7);
    });
  }

  EG.createRenderer = function (svg) {
    svg.classList.add('eg-sheet');
    const defs = mk('defs', null, svg);
    const root = mk('g', { class: 'root' }, svg);
    let result = null, steps = [], dyn = [], stepParts = [];
    let run = null; // running animation: { parts, raf }
    let view = { left: 0, top: 100, vw: 200 }; // world units: left edge, top edge, width
    let W = 1, H = 1, ppu = 1, sized = false, drag = null;
    let construction = true, labels = true;

    const vh = () => (view.vw * H) / W;
    function measure() {
      const r = svg.getBoundingClientRect();
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      sized = r.width > 1;
    }

    // Stop a running animation and leave its shapes in their final state.
    function stop() {
      if (!run) return;
      cancelAnimationFrame(run.raf);
      for (const part of run.parts) if (part.q !== 1) { part.q = 1; part.fn(1, ppu); }
      run = null;
    }
    // Draw the parts of one step over ms milliseconds, each in its share of the time (by weight).
    function animate(parts, ms) {
      const total = parts.reduce((a, part) => a + part.w, 0);
      let acc = 0;
      for (const part of parts) {
        part.a = acc / total; acc += part.w; part.b = acc / total;
        part.q = 0; part.fn(0, ppu);
      }
      const t0 = performance.now();
      run = { parts, raf: 0 };
      const tick = (now) => {
        const u = Math.max(0, Math.min(1, (now - t0) / ms));
        for (const part of parts) {
          const q = stage(u, part.a, part.b);
          if (q !== part.q) { part.q = q; part.fn(q, ppu); }
        }
        if (u < 1) run.raf = requestAnimationFrame(tick);
        else run = null;
      };
      run.raf = requestAnimationFrame(tick);
    }
    const reduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    // Printing: frame exactly the drawing and let preserveAspectRatio fit it to whatever paper is used.
    let printing = false;
    window.addEventListener('beforeprint', () => {
      stop();
      if (!result) return;
      printing = true;
      const b = result.bounds, m = 16;
      const vw = b.maxX - b.minX + 2 * m, h = b.maxY - b.minY + 2 * m;
      svg.setAttribute('viewBox', `${b.minX - m} ${-(b.maxY + m)} ${vw} ${h}`);
      // px per mm on an A4 landscape sheet area (about 1000 x 640 px)
      for (const fn of dyn) fn(Math.min(1000 / vw, 640 / h));
    });
    window.addEventListener('afterprint', () => {
      printing = false;
      if (result) refresh();
    });

    function refresh() {
      if (printing) return;
      measure();
      const h = vh();
      svg.setAttribute('viewBox', `${view.left} ${-view.top} ${view.vw} ${h}`);
      ppu = W / view.vw;
      for (const fn of dyn) fn(ppu);
    }
    function fit() {
      if (!result) return;
      measure();
      const b = result.bounds;
      const bw = b.maxX - b.minX, bh = b.maxY - b.minY;
      const m = Math.max(bw, bh, 20) * 0.06 + 12;
      const A = W / H;
      const vw = Math.max(bw + 2 * m, (bh + 2 * m) * A);
      const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
      view = { vw, left: cx - vw / 2, top: cy + vw / A / 2 };
      refresh();
    }
    function zoomAt(mx, my, factor) {
      if (!result) return;
      measure();
      const wx = view.left + (mx / W) * view.vw;
      const wy = view.top - (my / H) * vh();
      const vw = Math.min(1e5, Math.max(0.2, view.vw / factor));
      const k = vw / view.vw;
      view.left = wx - (wx - view.left) * k;
      view.top = wy + (view.top - wy) * k;
      view.vw = vw;
      refresh();
    }

    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
    svg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !result) return;
      drag = { x: e.clientX, y: e.clientY };
      svg.setPointerCapture(e.pointerId);
      svg.classList.add('dragging');
    });
    svg.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag = { x: e.clientX, y: e.clientY };
      view.left -= dx / ppu;
      view.top += dy / ppu;
      refresh();
    });
    const endDrag = () => { drag = null; svg.classList.remove('dragging'); };
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', endDrag);
    if (window.ResizeObserver) {
      new ResizeObserver(() => {
        if (!result) return;
        if (sized) refresh(); else fit();
      }).observe(svg);
    }

    function applyToggles() {
      svg.classList.toggle('no-construction', !construction);
      svg.classList.toggle('no-labels', !labels);
    }

    return {
      load(res) {
        stop();
        result = res;
        while (root.firstChild) root.removeChild(root.firstChild);
        while (defs.firstChild) defs.removeChild(defs.firstChild);
        dyn = [];
        stepParts = [];
        const add = (fn) => dyn.push(fn);
        steps = res.steps.map((st, i) => {
          const g = mk('g', { class: 'step', 'data-step': i }, root);
          const parts = [];
          stepParts[i] = parts;
          const c = { g, defs, add, anim: (w, fn) => parts.push({ w, fn, q: 1, a: 0, b: 1 }) };
          for (const s of st.shapes) {
            try { drawShape(c, s); } catch (e) { /* skip a bad shape */ }
          }
          return g;
        });
        applyToggles();
        fit();
        this.show(0);
      },
      // opts (optional): { animate: true, duration: ms } draws step i progressively; default is instant
      show(i, opts) {
        stop();
        steps.forEach((g, k) => {
          g.classList.toggle('hidden', k > i);
          g.classList.toggle('current', k === i);
        });
        const ms = opts && opts.animate ? (opts.duration ?? 600) : 0;
        if (ms > 0 && stepParts[i] && stepParts[i].length && !reduced()) animate(stepParts[i], ms);
      },
      showAll() {
        stop();
        steps.forEach((g) => g.classList.remove('hidden', 'current'));
      },
      fit,
      zoom(factor) {
        if (!result) return;
        measure();
        zoomAt(W / 2, H / 2, factor);
      },
      setConstruction(b) { construction = !!b; applyToggles(); },
      setLabels(b) { labels = !!b; applyToggles(); },
    };
  };
})();
