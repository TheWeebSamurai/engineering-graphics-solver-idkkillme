window.EG = window.EG || {};
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = 'eg.lastJson';
  const DEFAULT_SPEED = 1500;
  const THEME_KEY = 'eg.theme';

  const els = {
    copyPrompt: $('copy-prompt'),
    input: $('json-input'),
    loadBtn: $('load-btn'),
    exampleSelect: $('example-select'),
    errorWrap: $('error-wrap'),
    errorBox: $('error-box'),
    copyErrors: $('copy-errors'),
    sheet: $('sheet'),
    zoomIn: $('zoom-in'),
    zoomOut: $('zoom-out'),
    zoomFit: $('zoom-fit'),
    toggleConstruction: $('toggle-construction'),
    toggleLabels: $('toggle-labels'),
    printBtn: $('print-btn'),
    emptyState: $('empty-state'),
    panel: $('solution-panel'),
    solTitle: $('sol-title'),
    solQuestion: $('sol-question'),
    solGiven: $('sol-given'),
    stepCount: $('step-count'),
    stepTitle: $('step-title'),
    stepExplain: $('step-explain'),
    stepTool: $('step-tool'),
    firstBtn: $('first-btn'),
    prevBtn: $('prev-btn'),
    playBtn: $('play-btn'),
    nextBtn: $('next-btn'),
    allBtn: $('all-btn'),
    speed: $('speed'),
    stepList: $('step-list'),
    checks: $('checks'),
    answers: $('answers'),
    themeToggle: $('theme-toggle'),
  };

  const r = EG.createRenderer(els.sheet);

  let result = null;      // last successfully loaded parse result
  let current = -1;       // current step index, -1 means "all shown"
  let playing = false;
  let timer = null;
  let lastErrors = [];
  let printRestore = null;

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  // ---------- clipboard ----------

  function fallbackCopy(text) {
    const ta = el('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => fallbackCopy(text)
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function flash(btn, message) {
    if (!btn.dataset.orig) btn.dataset.orig = btn.textContent;
    btn.textContent = message;
    clearTimeout(btn._flashTimer);
    btn._flashTimer = setTimeout(() => {
      btn.textContent = btn.dataset.orig;
    }, 1500);
  }

  function copyWithFeedback(btn, text) {
    copyText(text).then((ok) => flash(btn, ok ? 'Copied' : 'Copy failed'));
  }

  // ---------- error box ----------

  function showErrors(list) {
    lastErrors = list.slice();
    clear(els.errorBox);
    list.forEach((msg) => els.errorBox.appendChild(el('p', 'error-line', msg)));
    els.errorBox.hidden = list.length === 0;
    els.errorWrap.hidden = list.length === 0;
  }

  function fixMessage() {
    const lines = [
      'The JSON below is a step-by-step solution for an engineering graphics question. It failed to load in my solver.',
      'Fix the JSON so it follows the schema exactly, and return the full corrected JSON only, with no other text.',
      '',
      'Errors:',
    ];
    if (lastErrors.length) {
      lastErrors.forEach((msg) => lines.push('- ' + msg));
    } else {
      lines.push('- (no specific error listed; the JSON could not be read)');
    }
    lines.push('', 'JSON:', els.input.value);
    return lines.join('\n');
  }

  // ---------- filling the solution ----------

  function fillSolution(res) {
    els.solTitle.textContent = res.title;
    els.solQuestion.textContent = res.question;

    clear(els.solGiven);
    res.given.forEach((g) => els.solGiven.appendChild(el('li', '', g)));

    clear(els.stepList);
    res.steps.forEach((st, i) => {
      const li = el('li');
      const btn = el('button', '', st.title || `Step ${i + 1}`);
      btn.type = 'button';
      btn.dataset.step = String(i);
      li.appendChild(btn);
      li.appendChild(el('span', 'step-explain', st.explain));
      els.stepList.appendChild(li);
    });

    clear(els.checks);
    res.checks.forEach((c) => {
      const li = el('li', c.pass ? 'pass' : 'fail');
      const unit = c.unit ? ' ' + c.unit : '';
      li.appendChild(el('span', 'check-label', c.label));
      const actual = c.actual === null ? 'not measurable' : c.actual + unit;
      li.appendChild(el('span', 'check-values', `expected ${c.expected}${unit}, actual ${actual}`));
      li.appendChild(el('span', 'check-status', c.pass ? 'PASS' : 'FAIL'));
      els.checks.appendChild(li);
    });

    clear(els.answers);
    res.answers.forEach((a) => {
      els.answers.appendChild(el('dt', '', a.label));
      els.answers.appendChild(el('dd', '', a.value));
    });
  }

  function applyToggles() {
    r.setConstruction(els.toggleConstruction.checked);
    r.setLabels(els.toggleLabels.checked);
  }

  // ---------- step navigation ----------

  function setPlayButton() {
    els.playBtn.textContent = playing ? 'Pause' : 'Play';
  }

  function highlightList() {
    const items = els.stepList.querySelectorAll('li');
    items.forEach((li, i) => li.classList.toggle('active', i === current));
  }

  function updateStepPanel() {
    const n = result.steps.length;
    if (current < 0) {
      els.stepCount.textContent = `All ${n} steps`;
      els.stepTitle.textContent = '';
      els.stepExplain.textContent = '';
      els.stepTool.textContent = '';
      els.stepTool.hidden = true;
    } else {
      const st = result.steps[current];
      els.stepCount.textContent = `Step ${current + 1} of ${n}`;
      els.stepTitle.textContent = st.title;
      els.stepExplain.textContent = st.explain;
      els.stepTool.textContent = st.tool ? 'Tool: ' + st.tool : '';
      els.stepTool.hidden = !st.tool;
    }
    highlightList();
  }

  function animDuration() {
    return Math.round(speedMs() * 0.8);
  }

  function goTo(i, animate) {
    if (!result) return;
    const n = result.steps.length;
    current = Math.max(0, Math.min(n - 1, i));
    if (animate) r.show(current, { animate: true, duration: animDuration() });
    else r.show(current);
    updateStepPanel();
  }

  function showAll() {
    if (!result) return;
    current = -1;
    r.showAll();
    updateStepPanel();
  }

  function stopPlay() {
    playing = false;
    clearTimeout(timer);
    timer = null;
    setPlayButton();
  }

  function tick() {
    timer = setTimeout(() => {
      timer = null;
      if (!playing || !result) return;
      if (current >= result.steps.length - 1) {
        stopPlay();
        return;
      }
      goTo(current + 1, true);
      tick();
    }, speedMs());
  }

  function speedMs() {
    const v = parseInt(els.speed.value, 10);
    return v > 0 ? v : DEFAULT_SPEED;
  }

  function startPlay() {
    if (!result || playing) return;
    if (current < 0 || current >= result.steps.length - 1) goTo(0, true);
    playing = true;
    setPlayButton();
    tick();
  }

  function togglePlay() {
    if (playing) stopPlay();
    else startPlay();
  }

  // Animate only a forward move of exactly one step; from "All" the jump to step 0 is instant
  function next() {
    stopPlay();
    if (result && current >= 0 && current < result.steps.length - 1) goTo(current + 1, true);
    else goTo(current < 0 ? 0 : current + 1);
  }
  function prev() { stopPlay(); goTo(current < 0 ? 0 : current - 1); }
  function first() { stopPlay(); goTo(0); }

  // ---------- loading ----------

  function saveText(text) {
    try { localStorage.setItem(STORAGE_KEY, text); } catch (e) { /* storage unavailable */ }
  }

  function loadText(text) {
    const res = EG.parse(text);
    if (!res.ok) {
      showErrors(res.errors.length ? res.errors : ['Nothing to show in this JSON.']);
      return false;
    }
    stopPlay();
    result = res;
    r.load(res);
    applyToggles();
    r.show(0, { animate: true, duration: animDuration() });
    current = 0;
    fillSolution(res);
    updateStepPanel();
    els.emptyState.hidden = true;
    els.panel.hidden = false;
    showErrors(res.errors);
    saveText(text);
    return true;
  }

  // ---------- printing ----------

  function afterPrint() {
    if (printRestore === null) return;
    const s = printRestore;
    printRestore = null;
    if (!result) return;
    if (s >= 0) goTo(s);
    else showAll();
  }

  function print() {
    if (!result) { window.print(); return; }
    stopPlay();
    printRestore = current;
    r.showAll();
    window.print();
  }

  // ---------- theme ----------

  // index.html sets data-theme before first paint; this keeps the button in step with it
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const dark = theme === 'dark';
    els.themeToggle.textContent = dark ? 'Light mode' : 'Dark mode';
  }

  function toggleTheme() {
    const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* storage unavailable */ }
  }

  // ---------- wiring ----------

  function populateExamples() {
    const list = Array.isArray(EG.EXAMPLES) ? EG.EXAMPLES : [];
    list.forEach((ex, i) => {
      const opt = el('option', '', ex.name || `Example ${i + 1}`);
      opt.value = String(i);
      els.exampleSelect.appendChild(opt);
    });
  }

  function onKey(e) {
    const t = e.target;
    const tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (t && t.isContentEditable) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (!result) return;

    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        e.preventDefault(); next(); break;
      case 'ArrowLeft':
      case 'ArrowUp':
        e.preventDefault(); prev(); break;
      case ' ':
      case 'Spacebar':
        // On a focused button, Space keeps its native click
        if (tag === 'BUTTON') return;
        e.preventDefault(); togglePlay(); break;
      default:
        break;
    }
  }

  function wire() {
    els.themeToggle.addEventListener('click', toggleTheme);
    els.copyPrompt.addEventListener('click', () => {
      copyWithFeedback(els.copyPrompt, EG.PROMPT || '');
    });

    els.loadBtn.addEventListener('click', () => {
      loadText(els.input.value);
    });

    els.exampleSelect.addEventListener('change', () => {
      const idx = els.exampleSelect.value;
      if (idx === '') return;
      const ex = EG.EXAMPLES[Number(idx)];
      if (!ex) return;
      els.input.value = JSON.stringify(ex.data, null, 1);
      loadText(els.input.value);
    });

    els.copyErrors.addEventListener('click', () => {
      copyWithFeedback(els.copyErrors, fixMessage());
    });

    els.firstBtn.addEventListener('click', first);
    els.prevBtn.addEventListener('click', prev);
    els.nextBtn.addEventListener('click', next);
    els.playBtn.addEventListener('click', togglePlay);
    els.allBtn.addEventListener('click', () => { stopPlay(); showAll(); });

    els.speed.addEventListener('change', () => {
      if (playing) { clearTimeout(timer); tick(); }
    });

    els.stepList.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-step]');
      if (!btn || !result) return;
      stopPlay();
      goTo(parseInt(btn.dataset.step, 10));
    });

    // A plain click on the sheet goes to the next step; a drag (pan) does not
    let press = null;
    els.sheet.addEventListener('pointerdown', (e) => {
      press = e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
    });
    els.sheet.addEventListener('pointerup', (e) => {
      if (!press || e.pointerId !== press.id) return;
      const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
      press = null;
      if (moved <= 5 && result) next();
    });
    els.sheet.addEventListener('pointercancel', () => { press = null; });

    els.zoomIn.addEventListener('click', () => r.zoom(1.25));
    els.zoomOut.addEventListener('click', () => r.zoom(0.8));
    els.zoomFit.addEventListener('click', () => r.fit());

    els.toggleConstruction.addEventListener('change', () => r.setConstruction(els.toggleConstruction.checked));
    els.toggleLabels.addEventListener('change', () => r.setLabels(els.toggleLabels.checked));

    els.printBtn.addEventListener('click', print);
    window.addEventListener('afterprint', afterPrint);

    document.addEventListener('keydown', onKey);
  }

  function restore() {
    let saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) { saved = null; }
    if (!saved) return;
    els.input.value = saved;
    loadText(saved);
  }

  function init() {
    populateExamples();
    setTheme(document.documentElement.dataset.theme);
    wire();
    setPlayButton();
    restore();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
