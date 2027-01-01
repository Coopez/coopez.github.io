/* Squared paper and page turn. Loaded in <head> without defer, because the page must be labelled before it is first drawn. */
window.paper = (() => {
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const TURN = 900;                                                  // ms; also --d in paper.css

/* ---------- theme: set before the first drawing, so that the next page does not appear in the wrong colours ---------- */
function applyTheme() {
  let saved = null; try { saved = localStorage.getItem('theme'); } catch {}
  const dark = saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) root.dataset.theme = 'dark'; else delete root.dataset.theme;
  document.getElementById('theme-icon')?.classList.toggle('fa-moon', dark); document.getElementById('theme-icon')?.classList.toggle('fa-sun', !dark);
}
applyTheme();
document.addEventListener('prerenderingchange', applyTheme);       // the theme may have changed since the page was prepared
addEventListener('pageshow', e => { if (e.persisted) applyTheme(); });

/* ---------- squared paper ----------
   u: side of a square, b: height of the writing line within a row, in px. Both are rounded to whole screen pixels,
   otherwise the lines blur or vanish at some zoom levels. k describes the font; it is remembered to avoid a shift on load. */
let size = { u: 27, b: 22 }, k = .38;
try { k = +localStorage.getItem('paper-k') || k; } catch {}
function measureSheet() {
  const dpr = devicePixelRatio || 1, fs = parseFloat(getComputedStyle(root).fontSize), snapPx = v => Math.round(v * dpr) / dpr, u = snapPx(1.5 * fs);
  if (document.body) {
    const d = document.createElement('div');
    d.style.cssText = `position:absolute;visibility:hidden;font-size:${fs}px;line-height:${u}px`; d.innerHTML = 'x<span style="display:inline-block"></span>'; document.body.append(d);
    k = (d.lastChild.getBoundingClientRect().bottom - d.getBoundingClientRect().top - u / 2) / fs; d.remove();
    try { localStorage.setItem('paper-k', k.toFixed(4)); } catch {}
  }
  size = { u, b: snapPx(u / 2 + k * fs + 2) };
  const set = (n, v) => root.style.setProperty(n, v);
  set('--u', u + 'px'); set('--k', k.toFixed(4)); set('--base', size.b + 'px'); set('--px', Math.max(1, Math.floor(dpr)) / dpr + 'px');
}
measureSheet();

/* ---------- page turn ----------
   The sheet is picked up at its lower right corner C, which travels to P. The fold is the line halfway between them, with
   normal (cos a, sin a); r is the radius of the roll. Everything is moved by transforms only, so the browser can run the turn
   on the graphics thread while the next page is still loading. A container with overflow:hidden is laid along the fold and
   its content is moved by the inverse transform; both are interpolated in the same parameters, so the content stays still. */
const ROLL = 60;                                                   // width unit of the shading in paper.css, px
function foldAt(p, W, T, B) {
  const H = B - T, e = p < .5 ? 2 * p * p * (1.5 - p) : 1 - 2 * (1 - p) * (1 - p) * (.5 + p), lift = Math.sin(Math.PI * e);
  const px = W - 2 * W * e, py = B - Math.min(.5 * W, .55 * H) * lift, dx = W - px, dy = B - py, len = Math.hypot(dx, dy);
  const ramp = (v, w) => { const q = clamp(v / w, 0, 1); return q * q * (3 - 2 * q); };
  return { x: (W + px) / 2, y: (B + py) / 2, a: len < .01 ? Math.PI / 4 : Math.atan2(dy, dx), r: Math.max(.01, Math.min(len / 8, clamp(.055 * Math.min(W, 1.4 * H), 20, 56) * ramp(1 - p, .3))) };
}
function turnPage(flap, { dir, ms, top }) {
  const sheet = dir === 'fwd' ? 'old-page' : 'new-page', box = getComputedStyle(root, `::view-transition-group(${sheet})`);
  const W = parseFloat(box.width) || root.clientWidth, full = parseFloat(box.height) || innerHeight, K = 2 * Math.ceil(Math.hypot(W, full)) + 400, n = 48;
  root.style.setProperty('--K', K + 'px'); root.style.setProperty('--W', W + 'px'); root.style.setProperty('--T', top + 'px');
  const f = Array.from({ length: n + 1 }, (_, i) => foldAt(dir === 'fwd' ? i / n : 1 - i / n, W, top, full)), px = v => v.toFixed(3) + 'px', rad = v => v.toFixed(5) + 'rad';
  const to = q => `translate(${px(q.x)},${px(q.y)}) rotate(${rad(q.a)})`, from = q => `rotate(${rad(-q.a)}) translate(${px(-q.x)},${px(-q.y)})`, opt = { duration: ms, fill: 'both' };
  const run = (el, fn, extra) => (el || root).animate(f.map(q => ({ transform: fn(q) })), { ...opt, ...extra }), [cast, rise, turn] = flap.children, back = turn.firstElementChild, shade = back.querySelector('i');
  const all = [
    run(null, q => `${to(q)} translate(${px(-K)},${px(-K / 2)})`, { pseudoElement: `::view-transition-group(${sheet})` }),
    run(null, q => `translate(${px(K)},${px(K / 2)}) ${from(q)}`, { pseudoElement: `::view-transition-image-pair(${sheet})` }),
    run(cast, q => `${to(q)} translate(0px,${px(-K / 2)}) scaleX(${(q.r / ROLL).toFixed(4)})`),
    run(rise, q => `${to(q)} translate(0px,${px(-K / 2)}) scaleX(${(q.r / ROLL).toFixed(4)})`),
    run(turn, q => `${to(q)} translate(${px(q.r - K)},${px(-K / 2)})`),
    run(back, q => `translate(${px(K + (Math.PI - 1) * q.r)},${px(K / 2)}) scaleX(-1) ${from(q)}`),
    run(shade, q => `translate(0px,${px(-top)}) ${to(q)} translate(${px((Math.PI - 1) * q.r)},${px(-K / 2)}) scaleX(${(q.r / ROLL).toFixed(4)})`)
  ];
  return () => all.forEach(x => x.cancel());
}

/* ---------- between pages ----------
   Within a section (list, entries, previous and next entry) the page turns. Between sections the content fades. */
const SECTIONS = ['/publication', '/talks/', '/teaching/', '/blog/', '/cv/'];
const path = url => new URL(url, location).pathname;
const section = p => SECTIONS.findIndex(s => p.startsWith(s));
const isEntry = p => p.split('/').filter(Boolean).length > 1;
function kind(from, to) {
  if (!from || !to) return 'fade';
  const a = path(from), b = path(to);
  return a !== b && section(a) >= 0 && section(a) === section(b) ? 'turn' : 'fade';
}
/* A list comes before its entries. Between two entries: back, if the page before is the "Next" one of this page. */
function direction(from) {
  const a = path(from), b = location.pathname;
  if (isEntry(a) !== isEntry(b)) return isEntry(b) ? 'fwd' : 'back';
  const next = document.querySelectorAll('.pagination--pager')[1];
  return next && !next.classList.contains('disabled') && path(next.href) === a ? 'back' : 'fwd';
}
/* data-vt: 'fade' on both pages, or 'leave' on the page that is left and 'turn' on the next one. The turning sheet must
   not be shown on the page that is left: it would cover it until the next page is ready. */
const label = (name, state) => { root.style.viewTransitionName = name; if (state) root.dataset.vt = state; else if (root.dataset.vt !== 'theme') delete root.dataset.vt; };
let arrived; const turned = new Promise(done => { arrived = done; });
addEventListener('pageswap', e => {
  if (!e.viewTransition) return;
  if (kind(location.href, e.activation?.entry?.url) === 'turn') label('old-page', 'leave'); else label('', 'fade');
  const end = () => label(''); e.viewTransition.finished.then(end, end);
});
addEventListener('pagereveal', e => {
  if (!e.viewTransition) return arrived();
  const from = self.navigation?.activation?.from?.url; let stop;
  if (kind(from, location.href) === 'turn') {
    const dir = direction(from); label('new-page', 'turn'); root.dataset.dir = dir;
    e.viewTransition.ready.then(() => { stop = turnPage(document.querySelector('.flap'), { dir, ms: TURN, top: document.querySelector('.masthead').getBoundingClientRect().bottom }); }).catch(() => {});
  } else label('', 'fade');
  const end = () => { stop?.(); label(''); arrived(); };
  e.viewTransition.finished.then(end, end);
});
if (!('onpagereveal' in self)) addEventListener('DOMContentLoaded', () => arrived());

/* ---------- blocks of any height (formulas, code, notebooks, buttons) ----------
   The space below such a block is widened until the next block starts on a full row. Works on positions in the page, so it does
   not matter what the block is or when it was inserted. GitHub Pages and the local build insert formulas differently. */
function align(box) {
  const { u } = size, top = el => el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).top) || 0);
  const list = [...box.children].filter(el => el.offsetHeight && !/^(SCRIPT|STYLE)$/.test(el.tagName));
  for (let i = 1; i < list.length; i++) {
    const el = list[i - 1], rest = ((top(list[i]) % u) + u) % u;
    if (rest < .1 || u - rest < .1) continue;
    const gap = list[i].getBoundingClientRect().top - el.getBoundingClientRect().bottom + (parseFloat(getComputedStyle(el).top) || 0) - (parseFloat(getComputedStyle(list[i]).top) || 0);
    el.style.marginBottom = gap + (rest < 1 ? -rest : u - rest) + 'px';
  }
}
function watchBlocks() {
  document.querySelectorAll('.page__content, .archive').forEach(box => {
    let due = 0; const plan = () => { due ||= requestAnimationFrame(() => { due = 0; for (const el of box.children) el.style.marginBottom = ''; align(box); }); };
    const sizes = new ResizeObserver(plan), watch = () => { for (const el of box.children) sizes.observe(el); plan(); };
    new MutationObserver(watch).observe(box, { childList: true }); watch();
  });
}

/* ---------- theme toggle: the site's own handler runs inside a transition ---------- */
function toggleInTransition(e) {
  if (e.detail === 'pass' || reduced.matches || !document.startViewTransition) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const el = document.getElementById('theme-toggle'), r = el.querySelector('i').getBoundingClientRect();
  root.style.setProperty('--sx', r.x + r.width / 2 + 'px'); root.style.setProperty('--sy', r.y + r.height / 2 + 'px');
  root.dataset.vt = 'theme';
  const t = document.startViewTransition(() => el.dispatchEvent(new CustomEvent('click', { detail: 'pass' })));
  const end = () => { if (root.dataset.vt === 'theme') delete root.dataset.vt; }; t.ready.catch(() => {}); t.finished.then(end, end);
}

/* ---------- MathJax (1 MB) is loaded only on pages with formulas, and after the turn. A page prepared in the background loads it at once. ---------- */
function loadMath() {
  const el = document.getElementById('main'), src = document.querySelector('meta[name="mathjax-src"]')?.content;
  if (src && el && /\$[^$]+\$|\\\(|\\\[/.test(el.textContent)) (document.prerendering ? Promise.resolve() : turned).then(() => { const x = document.createElement('script'); x.src = src; x.async = true; document.head.append(x); });
}

document.addEventListener('DOMContentLoaded', () => {
  measureSheet(); watchBlocks(); loadMath();
  document.getElementById('theme-toggle')?.addEventListener('click', toggleInTransition, true);
});
addEventListener('resize', measureSheet);
return { sheet: () => size, clamp, reduced, turned };
})();
