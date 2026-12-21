/* agent-swarm-build engine, Copyright 2026 Advanced Design Technologies Ltd. (uberdesigner). Apache License 2.0: see third-party/agent-swarm-build/LICENSE and NOTICE. */
// agent-build.js: a swarm of agents builds a live web page, element by element, from one pure function render(t).
//
// Inject it into the page (same origin), then
//   const b = await AgentBuild.prepare({ target: 18 });   // marks, measures, plans
//   b.render(t);                                          // draws any moment, 0 ≤ t ≤ b.END
//   AgentBuild.play(b);                                   // or let it play itself (Space / R restart)
//
// What happens to the page:
// - It settles first: lazy images load, the page is scrolled through once so reveal-on-scroll content shows, fonts load,
//   then transitions are switched off and CSS animations paused, so every frame is a function of t alone.
// - Every element that paints is marked (auto) or you mark them yourself (opts.mark):
//     rect  a box drags out, then a scan line wipes the element in (containers, media, buttons, inputs)
//     text  an I-beam types it in, line by line (any block whose children are all inline)
//     pop   it pops in with a click (icons, avatars, badges, small painted bits)
//     path  a pencil traces the longest stroked line of an SVG chart, then its fills fade in
//   A child starts once its parent's scan line has passed it.
// - The page is built screen by screen: screens are packed from the page itself, and between them the page really
//   scrolls, so sticky and fixed headers behave as they do for a visitor (they are built first, at the top).
// - The pace is solved so the whole build lasts about opts.target seconds (never faster than the natural pace);
//   the agent count scales with the page (10 for a small page, up to 48 as a swarm with smaller cursors).
(function () {
'use strict';
if (window.AgentBuild) return;
const d = document, root = d.documentElement;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const out = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const io = t => { t = clamp(t); return t < .5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2; };
const seg = (t, a, b, f = ease) => f(clamp((t - a) / (b - a)));
const lerp = (a, b, k) => a + (b - a) * k;
const px = v => v + 'px';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const H = (cls, p, html) => { const e = d.createElement('div'); e.dataset.x = '1'; if (cls) e.className = cls; if (html != null) e.innerHTML = html; p.appendChild(e); return e; };

const DEFAULTS = {
  mark: 'auto',            // 'auto', or a function (api) => void that marks elements with api.A(el, type, label) and api.wrap(el)
  root: null,              // the element to build (default: body)
  target: 18,              // seconds the whole build should take; null keeps the natural pace
  minPace: .3,             // never faster than this (0.3 = 3.3× natural): a long page then runs over target
  pace: 1,                 // used when target is null: 1 = natural, lower = faster
  agents: 'auto',          // a number, or 'auto' (10 to 48, from the number of elements)
  names: i => 'agent-' + String(i + 1).padStart(2, '0'),
  tagEvery: null,          // name tags on every Nth agent (default: all for ≤16 agents, every 3rd for a swarm)
  cursorScale: null,       // default 1, or .8 for a swarm
  accent: '#4B89FF',       // boxes, scan lines, labels
  ending: 'top',           // 'top': once built, sweep back up to the top; 'hold': stay where the build ends
  maxItems: 420,           // more marked elements than this are folded into group boxes
  settle: 700,             // ms to let the page settle after the scroll-through
};

/* ---------- page preparation ---------- */
async function settle(o) {
  d.querySelectorAll('img[loading="lazy"]').forEach(i => { i.loading = 'eager'; });
  const VH = innerHeight, docH = () => Math.max(root.scrollHeight, d.body ? d.body.scrollHeight : 0);
  const prev = root.style.scrollBehavior; root.style.scrollBehavior = 'auto';
  for (let y = 0; y < docH(); y += VH * .8) { scrollTo(0, y); await sleep(70); }
  scrollTo(0, docH()); await sleep(120); scrollTo(0, 0);
  root.style.scrollBehavior = prev;
  await Promise.race([d.fonts ? d.fonts.ready : Promise.resolve(), sleep(3000)]);
  await Promise.race([Promise.all([...d.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))), sleep(4000)]);
  await sleep(o.settle);
  scrollTo(0, 0);
}

function injectCSS(o) {
  const s = d.createElement('style'); s.dataset.x = '1';
  s.textContent = `
html.x-building,html.x-building body{scroll-behavior:auto!important}
html.x-building *:not([data-x]),html.x-building *:not([data-x])::before,html.x-building *:not([data-x])::after{transition:none!important;animation-play-state:paused!important;caret-color:transparent!important}
x-t{display:inline-block}
.x-ov{position:absolute;left:0;top:0;width:0;height:0;z-index:2147483646;pointer-events:none}
.x-agl{position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none}
.x-bx{position:absolute;border:2px solid ${o.accent};border-radius:6px;box-sizing:border-box}
.x-bx i{position:absolute;width:12px;height:12px;margin:-7px 0 0 -7px;background:#0b0b0d;border:2px solid ${o.accent};border-radius:3px;box-sizing:border-box}
.x-bx b{position:absolute;left:-2px;top:-34px;height:28px;padding:0 10px;border-radius:8px;background:${o.accent};color:#fff;font:600 13px/28px Inter,system-ui,sans-serif;white-space:nowrap;display:flex;gap:8px;letter-spacing:0}
.x-bx b.in{left:10px;top:10px}
.x-bx b em{font:500 12px/28px Inter,system-ui,sans-serif;font-style:normal;color:rgba(255,255,255,.72)}
.x-tbx{position:absolute;border:1.5px dashed ${o.accent};opacity:.8;border-radius:4px;box-sizing:border-box}
.x-scn{position:absolute;height:2px;background:linear-gradient(90deg,transparent,${o.accent} 10%,${o.accent} 90%,transparent);box-shadow:0 0 12px ${o.accent}99}
.x-ag{position:absolute;left:0;top:0;will-change:transform}
.x-nm{position:absolute;left:24px;top:28px;height:28px;padding:0 12px;border-radius:14px;font:500 13px/28px "JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap;box-shadow:0 4px 10px -4px rgba(0,0,0,.6)}`;
  d.head.appendChild(s);
}

/* ---------- marking ---------- */
const A = (el, t, l) => { if (!el || el.dataset.x) return el; el.dataset.t = t; if (l) el.dataset.l = l; return el; };
const wrap = el => { if (!el) return; [...el.childNodes].forEach(n => { if (n.nodeType === 3 && n.data.trim()) { const sp = d.createElement('x-t'); sp.dataset.t = 'text'; sp.textContent = n.data; n.replaceWith(sp); } }); };
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'LINK', 'META', 'HEAD', 'BR', 'WBR', 'TITLE']);
const MEDIA = { IMG: 'Image', PICTURE: 'Image', VIDEO: 'Video', CANVAS: 'Scene', IFRAME: 'Embed', OBJECT: 'Embed', EMBED: 'Embed' };
const alpha = c => { const m = c && c.match(/rgba?\(([^)]+)\)/); if (!m) return c && c !== 'transparent' ? 1 : 0; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
function paints(cs) {
  if (alpha(cs.backgroundColor) > .03 || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none') return true;
  for (const s of ['Top', 'Right', 'Bottom', 'Left']) if (parseFloat(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none' && alpha(cs['border' + s + 'Color']) > .05) return true;
  return false;
}
function paintsPseudo(el) {
  for (const p of ['::before', '::after']) { const cs = getComputedStyle(el, p); if (cs.content && cs.content !== 'none' && cs.display !== 'none' && paints(cs)) return true; }
  return false;
}
const visible = el => el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : getComputedStyle(el).visibility !== 'hidden';
const isInline = el => { const ds = getComputedStyle(el).display; return ds.startsWith('inline') || ds === 'contents' || ds === 'ruby'; };
const hasText = el => /\S/.test(el.textContent || '');
const ownText = el => [...el.childNodes].some(n => n.nodeType === 3 && /\S/.test(n.data));
function label(el, cs, r, VW, VH) {
  const t = el.tagName, c = ((typeof el.className === 'string' ? el.className : '') + ' ' + (el.id || '') + ' ' + (el.getAttribute('role') || '')).toLowerCase();
  if (MEDIA[t]) return MEDIA[t];
  if (t === 'NAV' || t === 'HEADER' || /\b(nav|navbar|header|topbar|menubar)\b/.test(c)) return 'Nav';
  if (t === 'FOOTER' || /\bfooter\b/.test(c)) return 'Footer';
  if (t === 'BUTTON' || /\b(btn|button|cta)\b/.test(c) || (t === 'A' && r.height <= 64 && r.width <= 360)) return 'Button';
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t) || /\b(input|field|search)\b/.test(c)) return 'Input';
  if (t === 'TABLE') return 'Table';
  if (t === 'FORM') return 'Form';
  if (t === 'svg') return 'Graphic';
  if (/\b(modal|dialog|sheet|popover)\b/.test(c)) return 'Dialog';
  if (/\bhero\b/.test(c)) return 'Hero';
  if (/\b(sidebar|side)\b/.test(c) || t === 'ASIDE') return 'Sidebar';
  if (/\b(card|tile|panel)\b/.test(c)) return 'Card';
  if (/\b(badge|tag|chip|pill)\b/.test(c)) return 'Badge';
  if (t === 'SECTION' || t === 'MAIN' || r.width >= VW * .9) return 'Section';
  if (parseFloat(cs.borderTopLeftRadius) > 0) return 'Card';
  return 'Frame';
}
function chartLine(svg) {
  let best = null, len = 0;
  for (const p of svg.querySelectorAll('path,polyline,line')) {
    const cs = getComputedStyle(p); if (cs.stroke === 'none' || !(parseFloat(cs.strokeWidth) > 0) || alpha(cs.stroke) < .2) continue;
    try { const L = p.getTotalLength(); if (L > len) { len = L; best = p; } } catch (e) {}
  }
  return len > 150 ? best : null;
}
function autoMark(rootEl, VW, VH) {
  const visit = el => {
    if (SKIP.has(el.tagName) || el.dataset?.x) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) { for (const c of el.children) visit(c); return; }
    if (!visible(el)) return;
    const cs = getComputedStyle(el), t = el.tagName;
    if (MEDIA[t]) { A(el, 'rect', MEDIA[t]); return; }
    if (t === 'svg') { if (r.width <= 64 && r.height <= 64) A(el, 'pop'); else { const o = chartLine(el); if (o) { o.dataset.xo = '1'; A(el, 'path', 'Chart'); } else A(el, 'rect', 'Graphic'); } return; }
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t)) { A(el, 'rect', 'Input'); return; }
    const p = paints(cs) || paintsPseudo(el);
    if (p && r.width * r.height < 3600) { A(el, 'pop'); return; }          // badges, chips, dots, avatars
    const leaf = hasText(el) && [...el.children].every(c => isInline(c) || SKIP.has(c.tagName));
    if (leaf) { if (p) A(el, 'rect', label(el, cs, r, VW, VH)); else A(el, 'text'); return; }
    if (p) A(el, 'rect', label(el, cs, r, VW, VH));
    if (ownText(el)) wrap(el);
    for (const c of el.children) visit(c);
  };
  for (const c of rootEl.children) visit(c);
}
// too many marks: fold the busiest subtrees into one group box each, until the page fits
function fold(rootEl, max) {
  let marks = [...rootEl.querySelectorAll('[data-t]')];
  for (let guard = 0; marks.length > max && guard < 200; guard++) {
    const counts = new Map();
    for (const m of marks) for (let a = m.parentElement; a && a !== rootEl; a = a.parentElement) counts.set(a, (counts.get(a) || 0) + 1);
    let best = null, n = 0;
    for (const [a, k] of counts) { const r = a.getBoundingClientRect(); if (k > n && r.width * r.height < innerWidth * innerHeight * 1.2) { best = a; n = k; } }
    if (!best || n < 3) break;
    best.querySelectorAll('[data-t]').forEach(e => { delete e.dataset.t; delete e.dataset.l; });
    if (!best.dataset.t) A(best, 'rect', best.dataset.l || 'Group');
    marks = [...rootEl.querySelectorAll('[data-t]')];
  }
}

/* ---------- the plan ---------- */
async function prepare(opts = {}) {
  const o = Object.assign({}, DEFAULTS, opts);
  const VW = innerWidth, VH = innerHeight;
  const rootEl = o.root || d.body;
  await settle(o);
  injectCSS(o);
  if (typeof o.mark === 'function') o.mark({ A, wrap, $: s => d.querySelector(s), $$: s => [...d.querySelectorAll(s)], autoMark: () => autoMark(rootEl, VW, VH) });
  else autoMark(rootEl, VW, VH);
  fold(rootEl, o.maxItems);
  root.classList.add('x-building');
  // inline text has to be its own box to be clipped; only single-line runs are made inline-block
  d.querySelectorAll('[data-t="text"]').forEach(el => { if (getComputedStyle(el).display === 'inline' && el.getClientRects().length <= 1) el.style.display = 'inline-block'; });
  scrollTo(0, 0);

  /* collect, in page coordinates */
  const pinOf = el => { for (let a = el; a && a !== root; a = a.parentElement) { const p = getComputedStyle(a).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };
  const sx = scrollX, sy = scrollY;
  const rel = r => ({ x: r.left + sx, y: r.top + sy, w: r.width, h: r.height });
  let items = [...d.querySelectorAll('[data-t]')].map(el => {
    const it = { el, type: el.dataset.t, label: el.dataset.l || '', ...rel(el.getBoundingClientRect()) };
    it.pin = pinOf(el);
    it.snap = { opacity: el.style.opacity, clipPath: el.style.clipPath, scale: el.style.scale };
    it.baseO = parseFloat(getComputedStyle(el).opacity) || 1;
    if (it.type === 'text') {
      const er = el.getBoundingClientRect(), range = d.createRange(), walk = d.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      it.chars = []; it.lines = [];
      while (walk.nextNode()) { const nd = walk.currentNode; for (let i = 0; i < nd.length; i++) { if (/\s/.test(nd.data[i])) continue;
        range.setStart(nd, i); range.setEnd(nd, i + 1); const rr = range.getClientRects(); if (!rr.length) continue; const r = rr[rr.length - 1]; if (!r.width) continue;
        const top = r.top - er.top, bot = r.bottom - er.top;
        let L = it.lines.findIndex(l => Math.abs(l.top - top) < (bot - top) * .5);
        if (L < 0) { it.lines.push({ top, bot }); L = it.lines.length - 1; } else { it.lines[L].top = Math.min(it.lines[L].top, top); it.lines[L].bot = Math.max(it.lines[L].bot, bot); }
        it.chars.push({ L, x: r.right - er.left, l: r.left - er.left }); } }
      it.n = it.chars.length;
      if (!it.n) it.type = 'pop';
      else { it.mid = it.lines.map(l => (l.top + l.bot) / 2); it.B = it.lines.map((l, k) => k < it.lines.length - 1 ? (l.bot + it.lines[k + 1].top) / 2 : it.h + 8); }
    }
    if (it.type === 'path') {
      it.o = el.querySelector('[data-xo]'); it.f = [...el.children].filter(c => !c.contains(it.o) && c.tagName !== 'defs');
      const L = it.o.getTotalLength(), M = it.o.getScreenCTM(); it.pts = [];
      for (let i = 0; i <= 64; i++) { const p = it.o.getPointAtLength(L * i / 64), q = new DOMPoint(p.x, p.y).matrixTransform(M); it.pts.push([q.x + sx, q.y + sy]); }
      let sl = 0; for (let i = 1; i < it.pts.length; i++) sl += Math.hypot(it.pts[i][0] - it.pts[i - 1][0], it.pts[i][1] - it.pts[i - 1][1]);
      it.dash = getComputedStyle(it.o).vectorEffect === 'non-scaling-stroke' ? sl : L; it.len = sl;
    }
    return it;
  }).filter(it => it.w * it.h > 0);
  items.forEach(it => { const p = it.el.parentElement && it.el.parentElement.closest('[data-t]'); it.parent = p ? items.find(q => q.el === p) : null; });
  items.forEach(it => {
    if (it.type === 'rect') { const big = Math.sqrt(it.w * it.h) / 600; it.d = 1.3 + .7 * clamp(big, 0, 1.6); it.busy = 1.1; }
    else if (it.type === 'path') { it.trace = it.len > 300 ? 1.5 : .8; it.d = it.trace + .6; it.busy = it.trace + .1; }
    else if (it.type === 'pop') { it.d = .6; it.busy = .4; }
    else { it.typeDur = clamp(.16 + it.n * .042, .34, 1.5); it.d = it.typeDur + .45; it.busy = it.typeDur + .22; }
  });

  /* screens: packed from the page; pinned headers are built first, at the top */
  const pinH = Math.max(0, ...items.filter(it => it.pin && it.y < 40).map(it => it.y + it.h));
  const docH = Math.max(root.scrollHeight, d.body.scrollHeight), maxS = Math.max(0, docH - VH), room = VH - pinH;
  const S = [0];
  [...items].filter(it => !it.pin).sort((a, b) => a.y - b.y || b.h - a.h).forEach(it => {
    let g = S.length - 1, s = S[g];
    const fits = s0 => it.y >= s0 + (s0 ? pinH : 0) - 1 && it.y + Math.min(it.h, room - 8) <= s0 + VH + 1;
    if (!fits(s) && s < maxS) { const ns = Math.round(clamp(it.y - pinH - 24, s + 1, maxS)); S.push(ns); g++; s = ns; }
    it.g = g;
  });
  items.forEach(it => { if (it.pin) it.g = 0; });
  items.forEach(it => { if (it.parent && it.g < it.parent.g) it.g = it.parent.g; }); // DOM order: parents come first
  items.forEach(it => { it.S = S[it.g]; if (it.type === 'rect') it.vh = Math.max(40, Math.min(it.h, it.S + VH - it.y)); });
  const NG = S.length;

  /* agents */
  const N = o.agents === 'auto' ? Math.round(clamp(items.length / 7, 10, 48)) : o.agents;
  const swarm = N > 16, CK = o.cursorScale || (swarm ? .8 : 1), TAG = o.tagEvery || (swarm ? 3 : 1);
  const ICON = {
    rect: (f, s) => `<svg width="26" height="26" viewBox="0 0 22 22" style="position:absolute;left:-3px;top:-2px"><path d="M3 2l14 8.2-6.2 1.4L7.4 18z" fill="${f}" stroke="${s}" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    path: (f, s) => `<svg width="30" height="30" viewBox="0 0 24 24" style="position:absolute;left:-2px;top:-28px"><path d="M2 22l1.6-5.6L16.2 3.8a2.6 2.6 0 0 1 3.7 0l.3.3a2.6 2.6 0 0 1 0 3.7L7.6 20.4Z" fill="${f}" stroke="${s}" stroke-width="1.4" stroke-linejoin="round"/><path d="M2 22l1.6-5.6 4 4Z" fill="${s}"/></svg>`,
    text: (f, s) => `<svg width="20" height="32" viewBox="0 0 20 32" style="position:absolute;left:-10px;top:-16px"><path d="M4 3h4.5a1.5 1.5 0 0 1 1.5 1.5v23a1.5 1.5 0 0 1-1.5 1.5H4M16 3h-4.5A1.5 1.5 0 0 0 10 4.5M16 29h-4.5a1.5 1.5 0 0 1-1.5-1.5" fill="none" stroke="${s}" stroke-width="4" stroke-linecap="round"/><path d="M4 3h4.5a1.5 1.5 0 0 1 1.5 1.5v23a1.5 1.5 0 0 1-1.5 1.5H4M16 3h-4.5A1.5 1.5 0 0 0 10 4.5M16 29h-4.5a1.5 1.5 0 0 1-1.5-1.5" fill="none" stroke="${f}" stroke-width="2" stroke-linecap="round"/></svg>`
  };
  const ovL = H('x-ov', root), agL = H('x-agl', root);
  let rs = 9; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  const agents = [...Array(N)].map((_, i) => {
    const kind = i % 3, f = kind === 0 ? '#ffffff' : kind === 1 ? '#2b2b2f' : o.accent, s = kind === 0 ? '#0a0a0c' : '#ffffff';
    const e = H('x-ag', agL), icx = {};
    ['rect', 'path', 'text'].forEach(k => { const w = H('', e, ICON[k](f, s)); w.style.position = 'absolute'; icx[k] = w; });
    if (i % TAG === 0) { const t = H('x-nm', e, o.names(i)); Object.assign(t.style, kind === 0 ? { background: '#ededef', color: '#0a0a0c' } : kind === 1 ? { background: '#2b2b2f', color: '#ededef', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.18),0 4px 10px -4px rgba(0,0,0,.6)' } : { background: o.accent, color: '#fff' }); }
    e.style.opacity = 0; return { e, ic: icx, i, side: i % 2 ? 1 : -1, ph: rnd() * 6.28 };
  });

  /* schedule at a pace: build a screen, scroll on, build the next */
  const T0 = 1.0;
  let ENTER = 1.1, EXIT = 1.0, GAP = 2.6;
  let SP = 1, SEG = [], STOPS = [], END = 0;
  const hand = (J, t) => { const it = J.it, u = (t - J.s) / SP;
    if (it.type === 'rect') { if (u < .3) return [it.x, it.y]; const k = out((u - .3) / .75); return [it.x + it.w * k, it.y + it.vh * k]; }
    if (it.type === 'pop') return [it.x + it.w * .5, it.y + it.h * .55];
    if (it.type === 'path') { const f = ease(clamp((u - .1) / it.trace)) * 64, i = Math.floor(f), j = Math.min(64, i + 1), r = f - i; return [lerp(it.pts[i][0], it.pts[j][0], r), lerp(it.pts[i][1], it.pts[j][1], r)]; }
    const k = clamp((u - .15) / it.typeDur), n = Math.floor(k * it.n + .0001);
    if (!n) return [it.x + it.chars[0].l, it.y + it.mid[0]];
    const c = it.chars[n - 1]; return [it.x + c.x + 2, it.y + it.mid[c.L]]; };
  const startOf = it => it.type === 'path' ? it.pts[0] : it.type === 'text' ? [it.x + it.chars[0].l, it.y + it.mid[0]] : it.type === 'pop' ? [it.x + it.w * .5, it.y + it.h * .55] : [it.x, it.y];
  const readyAt = it => { const P = it.parent; if (P.type !== 'rect') return P.s + (P.d - .35) * SP;
    const a = .95, b = P.d - .2, f = (it.y - P.y + Math.min(it.h, 48)) / P.vh; let lo = 0, hi = 1;
    if (f > 0 && f < 1) for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (io(m) < f) lo = m; else hi = m; }
    return P.s + SP * Math.min(P.d - .35, (f <= 0 ? a : f >= 1 ? b : a + (b - a) * hi) + .1); };
  function schedule(sp) {
    SP = sp; SEG = []; STOPS = []; items.forEach(it => { it.s = null; });
    agents.forEach(a => { a.jobs = []; a.free = -1e9; a.at = null; });
    let arr = T0;
    for (let g = 0; g < NG; g++) {
      const all = items.filter(it => it.g === g), todo = all.slice(), Sg = S[g];
      while (todo.length) {
        const a = agents.reduce((p, q) => q.free < p.free ? q : p);
        let best = null, bs = 1e9;
        todo.slice(0, 40).forEach(it => { if (it.parent && it.parent.s == null) return;
          let s = arr; if (it.parent) s = Math.max(s, readyAt(it));
          const st = startOf(it), v = [st[0], st[1] - (it.pin ? 0 : Sg)];
          if (a.at) s = Math.max(s, a.free + .24 + Math.hypot(a.at[0] - v[0], a.at[1] - v[1]) / 2200); else s = Math.max(s, arr + a.i * (swarm ? .05 : .16));
          if (s < bs - .05 || (Math.abs(s - bs) <= .05 && best && it.y < best.y)) { bs = s; best = it; } });
        if (!best) { a.free += .1; continue; }
        best.s = bs; todo.splice(todo.indexOf(best), 1);
        const J = { it: best, s: bs, e: bs + best.busy * SP }; a.jobs.push(J); a.free = J.e; const hp = hand(J, J.e); a.at = [hp[0], hp[1] - (best.pin ? 0 : Sg)];
      }
      const built = all.length ? Math.max(...all.map(it => it.s + it.d * SP)) : arr;
      STOPS.push({ start: arr, built, scroll: Sg });
      // scrolls and holds tighten with the pace, so a fast build doesn't spend its time travelling
      const tight = .55 + .45 * SP;
      if (g < NG - 1) { const t0 = built + .3 * tight, dur = clamp(.75 + (S[g + 1] - Sg) / 1500, 1, 1.7) * tight; SEG.push({ t0, t1: t0 + dur, s0: Sg, s1: S[g + 1] }); arr = t0 + dur - .1; }
      else if (o.ending === 'top' && Sg > 0) { const t0 = built + .9 * tight, dur = clamp(1.6 + Sg / 3000, 2, 3.4) * (.6 + .4 * SP); SEG.push({ t0, t1: t0 + dur, s0: Sg, s1: 0, fly: 1 }); END = t0 + dur + 1.2 + .4 * SP; }
      else END = built + 1.2 + .4 * SP;
    }
    return END;
  }
  if (o.target) { if (schedule(1) > o.target) { if (schedule(o.minPace) <= o.target) { let lo = o.minPace, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (schedule(m) > o.target) hi = m; else lo = m; } schedule(lo); } } }
  else schedule(o.pace);
  // flying in and out, and the gap that sends an agent away between jobs, quicken with the pace
  ENTER = 1.1 * (.45 + .55 * SP); EXIT = 1.0 * (.45 + .55 * SP); GAP = 2.6 * (.5 + .5 * SP);
  agents.forEach(a => { a.shifts = []; a.jobs.forEach(J => { const Sh = a.shifts[a.shifts.length - 1]; if (Sh && J.s - Sh.jobs[Sh.jobs.length - 1].e <= GAP) Sh.jobs.push(J); else a.shifts.push({ jobs: [J] }); }); a.shifts.forEach(Sh => { Sh.s = Sh.jobs[0].s; Sh.e = Sh.jobs[Sh.jobs.length - 1].e; }); });

  const scrollAt = t => { let s = 0; for (const q of SEG) { if (t < q.t0) return q.s0; if (t < q.t1) { const k = (t - q.t0) / (q.t1 - q.t0); return lerp(q.s0, q.s1, q.fly ? io(k) : ease(k)); } s = q.s1; } return s; };
  const tool = ty => ty === 'pop' ? 'rect' : ty;
  const view = (p, t, pin) => [p[0], p[1] - (pin ? 0 : scrollAt(t))];
  function agentAt(a, t) { for (const Sh of a.shifts) { if (t < Sh.s - ENTER || t > Sh.e + EXIT) continue;
    if (t < Sh.s) { const J0 = Sh.jobs[0], tg = view(startOf(J0.it), J0.s, J0.it.pin), from = [tg[0] + a.side * 300, tg[1] - 480], k = (t - (Sh.s - ENTER)) / ENTER, e = io(k); return { p: [lerp(from[0], tg[0], e), lerp(from[1], tg[1], e)], o: seg(k, 0, .45), tool: tool(J0.it.type), pr: 0 }; }
    if (t > Sh.e) { const L = Sh.jobs[Sh.jobs.length - 1], p0 = view(hand(L, L.e), L.e, L.it.pin), to = [p0[0] + a.side * 360, p0[1] + 420], k = (t - Sh.e) / EXIT, e = ease(k); return { p: [lerp(p0[0], to[0], e), lerp(p0[1], to[1], e)], o: 1 - seg(k, .35, 1), tool: 'rect', pr: 0 }; }
    for (let i = 0; i < Sh.jobs.length; i++) { const J = Sh.jobs[i], Nx = Sh.jobs[i + 1], ty = J.it.type;
      if (t >= J.s && t < J.e) { const u = (t - J.s) / SP; const pr = ty === 'rect' ? (u > .25 && u < 1.05 ? 1 : 0) : ty === 'path' ? (u > .1 && u < J.it.trace + .1 ? 1 : 0) : ty === 'pop' ? (u > .05 && u < .2 ? 1 : 0) : 0; return { p: view(hand(J, t), t, J.it.pin), o: 1, tool: tool(ty), pr }; }
      if (Nx && t >= J.e && t < Nx.s) { const p0 = view(hand(J, J.e), J.e, J.it.pin), tg = view(startOf(Nx.it), Nx.s, Nx.it.pin), k = io((t - J.e) / (Nx.s - J.e)); return { p: [lerp(p0[0], tg[0], k), lerp(p0[1], tg[1], k)], o: 1, tool: tool(k < .5 ? ty : Nx.it.type), pr: 0 }; } } }
    return null; }

  /* overlays: boxes, scan lines and text boxes live on the page and scroll with it */
  items.forEach(it => {
    if (it.type === 'rect') { it.box = H('x-bx', ovL, '<i></i><i></i><i></i><i></i><b></b>'); it.box.style.left = px(it.x); it.box.style.top = px(it.y);
      const lb = it.box.querySelector('b'); lb.innerHTML = `${it.label || 'Frame'}<em>${Math.round(it.w / 2) * 2} × ${Math.round(it.h / 2) * 2}</em>`; if (it.y - (it.pin ? 0 : it.S) < (it.g && !it.pin ? pinH : 0) + 40) lb.classList.add('in');
      it.scan = H('x-scn', ovL); it.scan.style.left = px(it.x - 8); it.scan.style.width = px(it.w + 16); }
    if (it.type === 'text') { it.tb = H('x-tbx', ovL); Object.assign(it.tb.style, { left: px(it.x - 6), top: px(it.y - 4) }); }
  });
  const se = d.scrollingElement || root;

  function render(t) {
    t = clamp(t, 0, END);
    se.scrollTop = scrollAt(t);
    items.forEach(it => { const u = (t - it.s) / SP, el = it.el, ph = u < 0 ? 0 : u > it.d + .05 ? 2 : 1;
      if (ph !== 1 && it.ph === ph) return; it.ph = ph;
      if (it.type === 'rect') {
        const drag = seg(u, .3, 1.05, out), wipe = seg(u, .95, it.d - .2, io), bo = u > .25 ? 1 - seg(u, it.d - .35, it.d) : 0;
        const ww = Math.max(2, it.w * drag), hh = Math.max(2, it.vh * drag);
        it.box.style.opacity = bo.toFixed(3); it.box.style.width = px(ww); it.box.style.height = px(hh);
        const hs = it.box.children; [[0, 0], [ww, 0], [0, hh], [ww, hh]].forEach(([a, b], j) => { hs[j].style.left = px(a); hs[j].style.top = px(b); }); hs[4].style.opacity = seg(u, .4, .7).toFixed(3);
        it.scan.style.top = px(it.y + it.vh * wipe - 1); it.scan.style.opacity = (wipe > 0 && wipe < 1 ? Math.sin(Math.PI * wipe) : 0).toFixed(3);
        if (wipe >= 1) { el.style.clipPath = it.snap.clipPath; el.style.opacity = it.snap.opacity; }
        else { el.style.opacity = (it.baseO * clamp(wipe * 1.6)).toFixed(3); el.style.clipPath = `inset(0 0 ${(it.h - it.vh * wipe).toFixed(1)}px 0)`; } }
      else if (it.type === 'pop') { const k = seg(u, 0, .35, out); if (k >= 1) { el.style.scale = it.snap.scale; el.style.opacity = it.snap.opacity; } else { el.style.opacity = (it.baseO * k).toFixed(3); el.style.scale = (.6 + .4 * k).toFixed(3); } }
      else if (it.type === 'path') { const k = ease(clamp((u - .1) / it.trace)), fk = seg(u, it.trace, it.trace + .6, out);
        el.style.opacity = u > 0 ? it.snap.opacity : 0; it.o.style.strokeDasharray = `${it.dash} ${it.dash}`; it.o.style.strokeDashoffset = (it.dash * (1 - k)).toFixed(2);
        if (k >= 1) { it.o.style.strokeDasharray = ''; it.o.style.strokeDashoffset = ''; }
        it.f.forEach(f => { f.style.opacity = fk >= 1 ? '' : fk.toFixed(3); }); }
      else { const k = clamp((u - .15) / it.typeDur), n = u < .15 ? 0 : Math.floor(k * it.n + .0001);
        el.style.opacity = u <= 0 ? 0 : it.snap.opacity;
        if (n >= it.n) el.style.clipPath = it.snap.clipPath;
        else if (!n) el.style.clipPath = 'inset(0 100% 0 0)';
        else { const c = it.chars[n - 1], x = (c.x + 1).toFixed(1), W = (it.w + 8).toFixed(1), BL = it.B[c.L].toFixed(1), BP = (c.L ? it.B[c.L - 1] : -8).toFixed(1);
          el.style.clipPath = `polygon(-8px -8px,${W}px -8px,${W}px ${BP}px,${x}px ${BP}px,${x}px ${BL}px,-8px ${BL}px)`; }
        const tbo = u > 0 ? seg(u, 0, .15, v => v) * (1 - seg(u, it.typeDur + .2, it.typeDur + .5, v => v)) : 0; it.tb.style.opacity = (tbo * .8).toFixed(3);
        const L = n ? it.chars[n - 1].L : 0; it.tb.style.width = px((L ? it.w : Math.max(8, n ? it.chars[n - 1].x : 0)) + 12); it.tb.style.height = px((L < it.lines.length - 1 ? it.lines[L].bot : it.h) + 8); } });
    agents.forEach(a => { const st = agentAt(a, t); if (!st) { a.e.style.opacity = 0; return; }
      a.e.style.opacity = st.o.toFixed(3); ['rect', 'path', 'text'].forEach(k => a.ic[k].style.opacity = k === st.tool ? 1 : 0);
      const jx = st.tool === 'text' ? 0 : Math.sin(t * 1.3 + a.ph) * 1.5, jy = st.tool === 'text' ? 0 : Math.cos(t * 1.1 + a.ph) * 1.5;
      a.e.style.transform = `translate(${(st.p[0] + jx).toFixed(1)}px,${(st.p[1] + jy).toFixed(1)}px) scale(${((1 - .12 * st.pr) * CK).toFixed(3)})`; });
  }
  // when each element starts and ends, where it is, each scroll and each finished screen: for a soundtrack in sync
  const cues = () => ({ END, pace: SP, agents: N, screens: STOPS.map(s => ({ ...s })), scrolls: SEG.map(q => ({ ...q })),
    items: items.map(it => ({ t: +it.s.toFixed(3), end: +(it.s + it.d * SP).toFixed(3), type: it.type, label: it.label, x: Math.round(it.x + it.w / 2), y: Math.round(it.y + it.h / 2 - it.S), w: Math.round(it.w), h: Math.round(it.h), chars: it.n || 0 })) });
  render(0);
  return { render, END, cues, count: items.length, agents: N, screens: NG, pace: SP };
}

function play(b, host = window) {
  let t0 = null;
  host.addEventListener('keydown', e => { if (e.code === 'Space' || e.key === 'r' || e.key === 'R') { e.preventDefault(); t0 = null; } });
  const fr = now => { if (host.__MANUAL) { requestAnimationFrame(fr); return; } if (t0 === null) t0 = now; b.render((now - t0) / 1000); requestAnimationFrame(fr); };
  requestAnimationFrame(fr);
}
window.AgentBuild = { prepare, play, autoMark, defaults: DEFAULTS };
})();
