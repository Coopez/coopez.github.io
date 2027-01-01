/* Squared paper and page turn. Loaded in <head> without defer, because the page must be labelled before it is first drawn. */
window.paper = (() => {
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const TURN = 900;                                                  // ms; also --d in paper.css

/* ---------- theme: set before the first drawing, so that the next page does not appear in the wrong colours ---------- */
let saved = null; try { saved = localStorage.getItem('theme'); } catch {}
if (saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)) root.dataset.theme = 'dark';

/* ---------- squared paper: side of a square (u) and height of the writing line within a row (b), in px ---------- */
const sheet = () => ({ u: 1.5 * parseFloat(getComputedStyle(document.documentElement).fontSize), b: parseFloat(document.documentElement.style.getPropertyValue('--base')) || 20 });
function measureSheet() {                                          // reads the baseline of the font that is really in use
  const d = document.createElement('div'), { u } = sheet(), fs = u / 1.5;
  d.style.cssText = `position:absolute;visibility:hidden;font-size:${fs}px;line-height:${u}px`; d.innerHTML = 'x<span style="display:inline-block"></span>'; document.body.append(d);
  const y = d.lastChild.getBoundingClientRect().bottom - d.getBoundingClientRect().top; d.remove();
  document.documentElement.style.setProperty('--k', ((y - u / 2) / fs).toFixed(4)); document.documentElement.style.setProperty('--base', Math.round(y) + 2 + 'px');
}

/* ---------- page turn ----------
   The sheet rolls over a cylinder of radius r that lies along the fold line. A point at distance d beyond the fold
   lands at r sin(d/r) while it is on the cylinder (d < pi r), and at -(d - pi r) once it lies flat on its back.
   The browser supplies pictures of both pages; the top one is cut at the fold, and this canvas draws the turned part. */
function foldAt(p, box) {
  const { W, T, B } = box, H = B - T, e = p < .5 ? 2 * p * p * (1.5 - p) : 1 - 2 * (1 - p) * (1 - p) * (.5 + p), lift = Math.sin(Math.PI * e);
  const C = [W, B];                                                // the corner that is picked up, and where it is now
  const P = [W - 2 * W * e, B - Math.min(.5 * W, .55 * H) * lift];
  let nx = C[0] - P[0], ny = C[1] - P[1]; const len = Math.hypot(nx, ny);
  if (len < .01) { nx = ny = Math.SQRT1_2; } else { nx /= len; ny /= len; }
  const ramp = (v, w) => { const q = clamp(v / w, 0, 1); return q * q * (3 - 2 * q); };
  return { x: (C[0] + P[0]) / 2, y: (C[1] + P[1]) / 2, nx, ny, r: .5 + clamp(.06 * Math.min(W, 1.4 * H), 20, 62) * ramp(p, .25) * ramp(1 - p, .3) };
}
/* half-plane on the flat side of the fold, always four corners, so that the browser can interpolate it */
const cutAt = (f, K = 6000) => 'polygon(' + [[-K, 0], [K, 0], [K, -K], [-K, -K]].map(([s, d]) => (f.x - f.ny * s + f.nx * d).toFixed(1) + 'px ' + (f.y + f.nx * s + f.ny * d).toFixed(1) + 'px').join(',') + ')';

function drawTurn(cv, f, box, tone) {
  const { W, T, B } = box, g = cv.getContext('2d'), k = cv.width / cv.clientWidth || 1, { nx, ny, r } = f;
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, B + 9); g.save(); g.beginPath(); g.rect(0, T, W, B - T); g.clip();
  const dist = (x, y) => (x - f.x) * nx + (y - f.y) * ny;
  const land = (x, y) => { const d = dist(x, y), u = d < Math.PI * r ? r * Math.sin(d / r) : Math.PI * r - d; return [x + nx * (u - d), y + ny * (u - d)]; };
  const clip = (poly, lim, sign) => { const o = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], da = sign * (dist(...a) - lim), db = sign * (dist(...b) - lim); if (da >= 0) o.push(a); if (da * db < 0) { const q = da / (da - db); o.push([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]); } }); return o; };
  const trace = (pts, close) => { const n = close ? pts.length : pts.length - 1; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 14)); for (let j = i ? 1 : 0; j <= m; j++) { const q = land(a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m); i || j ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } } };
  const along = (u0, u1, stops) => { const G = g.createLinearGradient(f.x + nx * u0, f.y + ny * u0, f.x + nx * u1, f.y + ny * u1); stops.forEach(([q, c]) => G.addColorStop(q, c)); return G; };
  const page = [[0, T], [W, T], [W, B], [0, B]], turned = clip(page, 0, 1); if (turned.length < 3) { g.restore(); return; }
  // shadow on the page that is uncovered
  const reach = r * 2.6 + 8; g.fillStyle = along(0, r + reach, [[0, tone.shade(.3)], [r / (r + reach), tone.shade(.24)], [1, tone.shade(0)]]);
  g.beginPath(); turned.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.fill();
  // front of the sheet, rising onto the cylinder
  const half = Math.PI * r / 2, front = clip(turned, half, -1);
  if (front.length > 2) { g.beginPath(); trace(front, true); g.fillStyle = tone.paper; g.fill(); g.fillStyle = along(0, r, [[0, tone.shade(0)], [1, tone.shade(.2)]]); g.fill(); }
  // back of the sheet
  const back = clip(turned, half, 1);
  if (back.length > 2) {
    g.beginPath(); trace(back, true); g.save(); g.shadowColor = tone.shade(.34); g.shadowBlur = 26 * k; g.shadowOffsetX = -5 * k * nx; g.shadowOffsetY = 4 * k; g.fillStyle = tone.back; g.fill(); g.restore();
    g.save(); g.clip(); g.strokeStyle = tone.line; g.lineWidth = 1; g.beginPath();
    const line = (a, b) => { let da = dist(...a) - half, db = dist(...b) - half; if (da < 0 && db < 0) return; const at = q => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q], q = da / (da - db); trace(da < 0 ? [at(q), b] : db < 0 ? [a, at(q)] : [a, b]); };
    for (let x = .5; x < W; x += box.u) line([x, T], [x, B]);
    for (let y = box.b + .5 - box.scroll % box.u; y < B; y += box.u) if (y > T) line([0, y], [W, y]);
    g.stroke();
    g.fillStyle = along(r, -2.4 * r, [[0, tone.shade(.3)], [.1, tone.shade(.13)], [.24, tone.light(.55)], [.36, tone.light(.2)], [.6, tone.shade(.07)], [1, tone.shade(0)]]);
    g.fillRect(0, T, W, B - T); g.restore();
  }
  g.restore();
}
/* Call when a view transition is ready. dir 'fwd': the old page turns away. 'back': the page before it is laid down again. */
function turnPage(cv, { dir, ms, top, scroll, u, b }) {
  const el = document.documentElement, css = getComputedStyle(el), v = n => css.getPropertyValue(n).trim(), dark = el.dataset.theme === 'dark';
  const box = { W: el.clientWidth, T: top, B: innerHeight, scroll, u, b }, k = Math.min(devicePixelRatio || 1, 1.5);
  cv.width = Math.round(cv.clientWidth * k); cv.height = Math.round(cv.clientHeight * k);
  const tone = { paper: v('--global-bg-color'), back: v('--sheet-back'), line: v('--sheet-line'), shade: a => `rgba(${dark ? '0,0,0' : '28,40,46'},${dark ? Math.min(1, a * 1.5) : a})`, light: a => `rgba(255,255,255,${dark ? a * .14 : a})` };
  const at = q => foldAt(dir === 'fwd' ? q : 1 - q, box), n = 60;
  const cut = el.animate(Array.from({ length: n + 1 }, (_, i) => ({ clipPath: cutAt(at(i / n)) })), { duration: ms, fill: 'both', pseudoElement: `::view-transition-${dir === 'fwd' ? 'old' : 'new'}(root)` });
  const frame = () => { const q = cut.effect.getComputedTiming().progress; if (q == null || cut.playState === 'idle') return; drawTurn(cv, at(q), box, tone); if (q < 1) requestAnimationFrame(frame); };
  frame(); return cut;
}

/* ---------- between pages: direction follows the order of the menu; a list comes before its entries ---------- */
const SECTIONS = ['/publication', '/talks/', '/teaching/', '/blog/', '/cv/'];
function place(url) {
  const p = new URL(url, location).pathname; if (p === '/') return 0;
  const i = SECTIONS.findIndex(s => p.startsWith(s)); if (i < 0) return 9;
  return i + 1 + (p.split('/').filter(Boolean).length > 1 ? .5 : 0);
}
addEventListener('pageswap', () => { try { sessionStorage.setItem('paper-scroll', scrollY); } catch {} });
addEventListener('pagereveal', e => {
  if (!e.viewTransition) return;
  const from = self.navigation?.activation?.from?.url || document.referrer, dir = place(location.href) >= place(from || '/') ? 'fwd' : 'back';
  let cut, old = 0; try { old = +sessionStorage.getItem('paper-scroll') || 0; } catch {}
  root.dataset.vt = 'turn'; root.dataset.dir = dir; api.turning = true;
  e.viewTransition.ready.then(() => {
    measureSheet();
    cut = turnPage(document.querySelector('.flap'), { dir, ms: TURN, top: document.querySelector('.masthead').getBoundingClientRect().bottom, scroll: dir === 'fwd' ? old : scrollY, ...sheet() });
  }).catch(() => {});
  const end = () => { cut?.cancel(); if (root.dataset.vt === 'turn') delete root.dataset.vt; };
  e.viewTransition.finished.then(end, end);
});

/* ---------- blocks of any height (formulas, code, notebooks, buttons) are filled up to a whole square ---------- */
function snap() {
  const fill = new ResizeObserver(list => list.forEach(({ target: el }) => {
    const { u } = sheet(), rest = el.getBoundingClientRect().height % u, gap = rest < .6 || u - rest < .6 ? 0 : u - rest;
    el.style.marginBottom = gap ? u + gap + 'px' : '';
  }));
  document.querySelectorAll(':is(.page__content, .archive) > :not(h1,h2,h3,h4,h5,h6,script,style,.fig,.card-grid,.pub,.list__item)').forEach(el => fill.observe(el));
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

document.addEventListener('DOMContentLoaded', () => {
  measureSheet(); snap();
  document.getElementById('theme-toggle')?.addEventListener('click', toggleInTransition, true);
});
addEventListener('resize', measureSheet);
const api = { sheet, clamp, reduced, turning: false, TURN };
return api;
})();
