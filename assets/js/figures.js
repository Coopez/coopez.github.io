/* Figures. Needs assets/js/paper.js.
   Paper marks: <svg data-mark="name">, name = key of MARKS. Other figures: _includes/figures/. */
{
const { clamp, reduced } = paper;
const f1 = v => v.toFixed(1);
const path = pts => pts.map((p, i) => (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1])).join('');
function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
/* Runs draw(p) for p from 0 to 1. Ends on the same frame that reduced motion shows directly. */
function tween(ms, draw, ease = t => t) {
  if (reduced.matches) { draw(1); return () => {}; }
  let id, t0;
  const step = t => { t0 ??= t; const p = Math.min(1, (t - t0) / ms); draw(ease(p)); if (p < 1) id = requestAnimationFrame(step); };
  draw(0); id = requestAnimationFrame(step);
  return () => cancelAnimationFrame(id);
}
const easeInOut = t => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);

/* ---------- 1. Paper marks: one schematic per paper, viewBox 0 0 120 72 ---------- */
const AX = 'stroke="var(--fig-axis)" stroke-width="1" fill="none"';
const LN = 'stroke="var(--fig-main)" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"';
const span = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
const upto = (pts, p) => pts.slice(0, Math.max(2, Math.ceil(p * pts.length)));

const soh = c => 14 + 14 * c + 26 * c ** 5;                       // y of a non-increasing capacity curve
const sohDots = (r => span(17, c => [12 + 100 * c, soh(c) + 3.2 * gauss(r)]))(rng(5));

const auvPath = (() => {                                          // lawnmower search, then spiral into the plume
  const k = [[10, 62], [10, 12], [24, 12], [24, 62], [38, 62], [38, 12], [52, 12], [52, 34], [64, 34]], out = [];
  for (let i = 1; i < k.length; i++) for (let j = 0; j < 8; j++) out.push([k[i - 1][0] + (k[i][0] - k[i - 1][0]) * j / 8, k[i - 1][1] + (k[i][1] - k[i - 1][1]) * j / 8]);
  for (let j = 0; j <= 44; j++) { const a = Math.PI + j * .3, q = 24 * (1 - j / 50); out.push([88 + q * Math.cos(a), 34 + q * .85 * Math.sin(a)]); }
  return out;
})();

const esn = (() => {
  const r = rng(11), nodes = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, q = 5.6 * Math.sqrt(i + .4); return [60 + q * Math.cos(a) * 1.05, 36 + q * Math.sin(a) * 1.25, r() * 6.3]; });
  const edges = []; nodes.forEach((a, i) => nodes.forEach((b, j) => { if (j > i && r() < .34) edges.push([a, b]); }));
  return { nodes, edges };
})();

const MARKS = {
  soh(p) {
    const n = Math.floor(p * 1.6 * sohDots.length);
    return `<path d="M8 6V64H116" ${AX}/>` + sohDots.slice(0, n).map(d => `<circle cx="${f1(d[0])}" cy="${f1(d[1])}" r="1.7" fill="var(--fig-accent)" opacity=".75"/>`).join('')
      + (p > .3 ? `<path d="${path(upto(span(50, c => [12 + 100 * c, soh(c)]), (p - .3) / .7))}" ${LN}/>` : '');
  },
  sky(p, id) {
    const cx = q => -4 + 62 * q, cover = q => Math.exp(-(((cx(q) - 34) / 9) ** 2)), x = cx(p);
    return `<clipPath id="${id}"><circle cx="31" cy="36" r="25"/></clipPath><circle cx="31" cy="36" r="25" fill="var(--fig-main)" opacity=".14"/>
      <g clip-path="url(#${id})"><circle cx="34" cy="31" r="5" fill="var(--fig-accent)"/><g fill="var(--fig-cloud)"><circle cx="${f1(x - 7)}" cy="35" r="7"/><circle cx="${f1(x + 2)}" cy="31" r="9"/><circle cx="${f1(x + 11)}" cy="36" r="6"/></g></g>
      <circle cx="31" cy="36" r="25" ${AX}/><path d="M64 12V60H116" ${AX}/><path d="${path(upto(span(60, q => [66 + 48 * q, 20 + 30 * cover(q)]), p))}" ${LN}/>`;
  },
  cdf(p) {
    let s = `<path d="M8 6V64H116" ${AX}/>`;
    for (let h = 5; h >= 0; h--) {                                  // six horizons, wider and more bimodal with h
      const q = clamp((p * 1.9 - h * .18), 0, 1); if (!q) continue;
      const w = 2 + 1.7 * h, a = .12 * h, m = 78;
      const F = x => a / (1 + Math.exp(-(x - m + 34) / (w * .55))) + (1 - a) / (1 + Math.exp(-(x - m) / (w * .6)));
      s += `<path d="${path(upto(span(60, u => [10 + 104 * u, 62 - 52 * F(10 + 104 * u)]), q))}" ${LN} style="opacity:${1 - h * .15};stroke-width:${h ? 1.5 : 2.2}"/>`;
    }
    return s;
  },
  auv(p) {
    const pts = upto(auvPath, p), e = pts[pts.length - 1];
    return [22, 15, 8].map(r => `<ellipse cx="88" cy="34" rx="${r}" ry="${r * .85}" fill="var(--fig-accent)" opacity=".16"/>`).join('')
      + `<path d="${path(pts)}" ${LN} style="stroke-width:1.5"/><circle cx="${f1(e[0])}" cy="${f1(e[1])}" r="3.4" fill="var(--fig-main)"/>`;
  },
  arctic(p) {                                                      // solstice sun at the Arctic Circle: grazes the horizon, does not set
    const y = q => 53 - 21 * (1 - Math.cos(2 * Math.PI * q)), w = q => 1 + 6 * q, q = span(60, u => u), k = upto(q, p), e = k[k.length - 1];
    const X = u => 6 + 108 * u;
    return `<path d="M4 57H116" ${AX}/><path d="${path([...k.map(u => [X(u), y(u) - w(u)]), ...[...k].reverse().map(u => [X(u), Math.min(57, y(u) + w(u))])])}Z" fill="var(--fig-main)" opacity=".2"/>
      <path d="${path(k.map(u => [X(u), y(u)]))}" ${LN}/><circle cx="${f1(X(e))}" cy="${f1(y(e))}" r="5" fill="var(--fig-accent)"/>`;
  },
  esn(p) {
    const inp = span(40, u => [4 + 30 * u, 36 + (u * 4 % 1 < .5 ? -10 : 10)]), out = span(50, u => [86 + 30 * u, 36 - 13 * Math.sin(u * 9) * Math.exp(-u * .9)]);
    return `<path d="${path(upto(inp, clamp(p * 3, 0, 1)))}" ${LN} style="stroke:var(--fig-axis-strong);stroke-width:1.5"/>`
      + esn.edges.map(([a, b]) => `<path d="M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}" ${AX}/>`).join('')
      + esn.nodes.map(n => `<circle cx="${f1(n[0])}" cy="${f1(n[1])}" r="3" fill="var(--fig-main)" opacity="${f1(p < 1 ? .55 + .45 * Math.sin(p * 16 + n[2]) : .9)}"/>`).join('')
      + (p > .3 ? `<path d="${path(upto(out, (p - .3) / .7))}" ${LN}/>` : '');
  }
};
let markId = 0;
function playMark(svg, delay = 0) {
  const fn = MARKS[svg.dataset.mark], id = svg.dataset.clip ??= 'clip' + (++markId);
  clearTimeout(svg._t); svg._stop?.();
  if (reduced.matches) { svg.innerHTML = fn(1, id); return; }
  if (delay) svg.innerHTML = '';
  svg._t = setTimeout(() => { svg._stop = tween(1300, p => { svg.innerHTML = fn(p, id); }, easeInOut); }, delay);
}

/* ---------- 2. Home figure: predictive CDFs of irradiance ---------- */
const Phi = z => { const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2) * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - d : d; };
const lgs = z => 1 / (1 + Math.exp(-z));
const T0 = 4, T1 = 22, GMAX = 850;
const clear = t => 800 * Math.max(0, Math.sin(Math.PI * (t - T0) / (T1 - T0))) ** 1.2;
const obs = (() => {                                               // one synthetic day of clear-sky index, 5-minute steps
  const r = rng(3), out = []; let e = 0;
  for (let i = 0; i <= (T1 - T0) * 12; i++) {
    const t = T0 + i / 12, cloudy = lgs((t - 8.2) * 7) - lgs((t - 9.7) * 7) + lgs((t - 13.6) * 6) - lgs((t - 15) * 6);
    e = .82 * e + .57 * gauss(r);
    out.push([t, clamp(.93 - .52 * cloudy + e * (.018 + .075 * cloudy), .08, 1.08)]);
  }
  return out;
})();
const kAt = t => { const i = clamp((t - T0) * 12, 0, obs.length - 1), a = Math.floor(i), b = Math.min(a + 1, obs.length - 1); return obs[a][1] + (obs[b][1] - obs[a][1]) * (i - a); };
/* Two-regime (clear / cloudy) mixture. Regime probability and component means relax to climatology with horizon h. */
function predictive(now, h) {
  const k = kAt(now), pi = .64, w = pi + (lgs((k - .66) / .07) - pi) * Math.exp(-h / 2.2);
  const s = q => Math.sqrt(1 - Math.exp(-2 * h / q)), m = q => q + (k - q) * Math.exp(-h / .5);
  const a = [m(.93), .055 * s(.7) + .006], b = [m(.4), .12 * s(.7) + .006];
  return x => w * Phi((x - a[0]) / a[1]) + (1 - w) * Phi((x - b[0]) / b[1]);
}
function quantile(F, q) { let lo = 0, hi = 1.25; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; F(m) < q ? lo = m : hi = m; } return (lo + hi) / 2; }
const LEVELS = [.05, .15, .25, .35, .5, .65, .75, .85, .95];
const clock = t => { const m = Math.round(t * 12) * 5; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

function forecastFigure(root) {
  const svg = root.querySelector('svg'), now = root.querySelector('#issued'), at = root.querySelector('#valid');
  const S = { now: +now.value, at: +at.value }; let stop = () => {}, geo;
  function draw() {
    const W = svg.clientWidth; if (!W) return;
    // one square = 100 W/m2, 0.2 of probability, and 1, 1.5 or 2 hours, so the printed grid is the chart grid
    const { u, b } = paper.sheet(), cols = Math.floor(W / u + .01), hours = cols >= 27 ? 18 : cols >= 20 ? 12 : 9, prob = cols >= 27 ? 5 : cols >= 20 ? 4 : 2;
    const L = 2 * u, Tt = b + .5 * u, B = b + 9 * u, H = 11 * u, R = L + hours * u, c0 = R + (cols >= 27 ? 2 : 1) * u;
    const x = t => L + (t - T0) / (T1 - T0) * (R - L), y = g => B - g / 100 * u, cx = q => c0 + q * prob * u;
    geo = { L, R, W }; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
    const steps = 64, ts = Array.from({ length: steps + 1 }, (_, i) => S.now + (T1 - S.now) * i / steps);
    const Q = ts.map(t => { const F = predictive(S.now, t - S.now), c = clear(t); return LEVELS.map(q => Math.max(0, quantile(F, q) * c)); });
    let s = '';
    for (const g of [0, 200, 400, 600, 800]) s += `<text x="${L - 6}" y="${f1(y(g) + 4)}" text-anchor="end">${g}</text>`;
    s += `<path d="M${L} ${B}H${R}" ${AX}/>`;
    for (const t of (cols < 20 ? [6, 12, 18] : [6, 9, 12, 15, 18, 21])) s += `<text x="${f1(x(t))}" y="${B + u - 3}" text-anchor="middle">${clock(t)}</text>`;
    for (let i = 0; i < 4; i++) s += `<path d="${path([...ts.map((t, j) => [x(t), y(Q[j][i])]), ...ts.map((t, j) => [x(t), y(Q[j][8 - i])]).reverse()])}Z" fill="var(--fig-main)" opacity=".17"/>`;
    s += `<path d="${path(ts.map((t, j) => [x(t), y(Q[j][4])]))}" ${LN} style="stroke-width:1.6"/>`;
    const seen = obs.filter(o => o[0] < S.now).map(o => [x(o[0]), y(o[1] * clear(o[0]))]); seen.push([x(S.now), y(kAt(S.now) * clear(S.now))]);
    s += `<path d="${path(seen)}" fill="none" stroke="var(--fig-ink)" stroke-width="1.6" stroke-linejoin="round"/><circle cx="${f1(x(S.now))}" cy="${f1(seen.at(-1)[1])}" r="3.5" fill="var(--fig-ink)"/>`;
    const F = predictive(S.now, S.at - S.now), c = clear(S.at), xs = x(S.at);
    s += `<path d="M${f1(xs)} ${Tt}V${B}" stroke="var(--fig-accent)" stroke-width="1.4"/>`;
    const G = Array.from({ length: 121 }, (_, i) => GMAX * i / 120), top = c > 1 ? G : [];
    LEVELS.forEach((q, i) => { const g = Math.max(0, quantile(F, q) * c); s += `<path d="M${f1(xs)} ${f1(y(g))}H${f1(cx(q))}" stroke="var(--fig-accent)" stroke-width=".7" opacity=".4"/><circle cx="${f1(xs)}" cy="${f1(y(g))}" r="2.2" fill="var(--fig-accent)"/><circle cx="${f1(cx(q))}" cy="${f1(y(g))}" r="2.2" fill="var(--fig-accent)"/>`; });
    if (top.length) s += `<path d="${path(top.map(g => [cx(F(g / c)), y(g)]))}" fill="none" stroke="var(--fig-accent)" stroke-width="2"/>`;
    s += `<path d="M${f1(cx(0))} ${Tt}V${B}H${f1(cx(1))}" ${AX}/><text x="${f1(cx(0))}" y="${B + u - 3}" text-anchor="middle">0</text><text x="${f1(cx(1))}" y="${B + u - 3}" text-anchor="${cols < 20 ? 'end' : 'middle'}">1</text>`;
    s += `<text x="0" y="${b - 3}">Irradiance (W/m²)</text><text x="${f1(cols < 20 ? W : cx(1))}" y="${b - 3}" text-anchor="end">CDF at ${clock(S.at)}</text>`;
    svg.innerHTML = s;
    root.querySelector('#issuedOut').textContent = clock(S.now); root.querySelector('#validOut').textContent = clock(S.at);
  }
  function set(n, v) { S.now = n; S.at = clamp(v, n + 1 / 12, 21.5); now.value = S.now; at.value = S.at; draw(); }
  now.oninput = () => { stop(); set(+now.value, S.at); };
  at.oninput = () => { stop(); set(S.now, +at.value); };
  const point = e => { if (!geo) return; const b = svg.getBoundingClientRect(), t = T0 + ((e.clientX - b.left) - geo.L) / (geo.R - geo.L) * (T1 - T0); if (t > S.now && t < T1) { stop(); set(S.now, t); } };
  svg.onpointermove = e => { if (e.pointerType === 'mouse') point(e); }; svg.onpointerdown = point;
  new ResizeObserver(draw).observe(svg);
  return { play() { stop(); stop = tween(4200, p => set(6 + 6 * p, 14), easeInOut); }, stop() { stop(); }, rewind() { stop(); set(6, 14); }, draw };
}

/* ---------- 3. Blog figure: two networks trained in the page ---------- */
const sp = v => v > 30 ? v : Math.log1p(Math.exp(v)), spInv = v => Math.log(Math.expm1(Math.max(v, 1e-4)));
/* f(x) = c + sum_i A_i tanh(W_i x + b_i). Free: A = a, W = w. Constrained: A = softplus(a), W = softplus(w). */
class Net {
  constructor(mono, seed, H = 40) {
    const r = rng(seed); this.mono = mono; this.H = H; this.n = 3 * H + 1; this.t = 0;
    this.p = new Float64Array(this.n); this.m = new Float64Array(this.n); this.v = new Float64Array(this.n); this.g = new Float64Array(this.n);
    for (let i = 0; i < H; i++) {
      const w = 3 + 9 * r(), sign = r() < .5 ? -1 : 1, a = .03 + .03 * r(), c = 2 * r() - 1;
      this.p[i] = mono ? spInv(a) : a * (r() < .5 ? -1 : 1);
      this.p[H + i] = mono ? spInv(w) : w * sign;
      this.p[2 * H + i] = -c * (mono ? w : w * sign);
    }
    this.p[3 * H] = .5;
  }
  f(x) { const { p, H, mono } = this; let s = p[3 * H]; for (let i = 0; i < H; i++) s += (mono ? sp(p[i]) : p[i]) * Math.tanh((mono ? sp(p[H + i]) : p[H + i]) * x + p[2 * H + i]); return s; }
  step(X, Y, lr) {
    const { p, g, H, mono } = this, A = [], W = [], dA = [], dW = []; g.fill(0);
    for (let i = 0; i < H; i++) { const a = p[i], w = p[H + i]; A[i] = mono ? sp(a) : a; W[i] = mono ? sp(w) : w; dA[i] = mono ? lgs(a) : 1; dW[i] = mono ? lgs(w) : 1; }
    const h = new Float64Array(H);
    for (let k = 0; k < X.length; k++) {
      const x = X[k]; let y = p[3 * H];
      for (let i = 0; i < H; i++) { h[i] = Math.tanh(W[i] * x + p[2 * H + i]); y += A[i] * h[i]; }
      const e = 2 * (y - Y[k]) / X.length;
      for (let i = 0; i < H; i++) { const d = A[i] * (1 - h[i] * h[i]); g[i] += e * h[i] * dA[i]; g[H + i] += e * d * x * dW[i]; g[2 * H + i] += e * d; }
      g[3 * H] += e;
    }
    this.t++; const c1 = 1 - .9 ** this.t, c2 = 1 - .999 ** this.t;
    for (let i = 0; i < this.n; i++) { this.m[i] = .9 * this.m[i] + .1 * g[i]; this.v[i] = .999 * this.v[i] + .001 * g[i] * g[i]; p[i] -= lr * (this.m[i] / c1) / (Math.sqrt(this.v[i] / c2) + 1e-8); }
  }
}
const truth = x => .12 + .5 * lgs((x + .45) * 9) + .3 * lgs((x - .6) * 12);   // increasing on [-1, 1]
const STEPS = 3000;
function monotoneFigure(root) {
  const panels = [...root.querySelectorAll('[data-net]')], btn = root.querySelector('#train'), again = root.querySelector('#resample'), stepOut = root.querySelector('#step');
  let seed = 1, X, Y, nets, raf, running = false; const grid = span(240, u => -1 + 2 * u);
  function reset() {
    const r = rng(100 + seed); X = []; Y = [];
    for (let i = 0; i < 26; i++) { const x = -1 + 2 * (i + r()) / 26; X.push(x); Y.push(truth(x) + .075 * gauss(r)); }
    nets = [new Net(false, seed), new Net(true, seed)];
  }
  function stats(net) {
    const y = grid.map(x => net.f(x)); let down = 0, e = 0, t = 0;
    for (let i = 1; i < y.length; i++) if (y[i] < y[i - 1]) down++;
    X.forEach((x, i) => e += (net.f(x) - Y[i]) ** 2); y.forEach((v, i) => t += (v - truth(grid[i])) ** 2);
    return { y, down: down / (y.length - 1), train: Math.sqrt(e / X.length), true: Math.sqrt(t / y.length) };
  }
  function draw() {
    panels.forEach((el, k) => {
      const svg = el.querySelector('svg'), W = svg.clientWidth; if (!W) return;
      const { u, b } = paper.sheet(), H = 8 * u, ax = b + 7 * u - .5, x = v => 8 + (v + 1) / 2 * (W - 16), y = v => ax - .5 * u - (v + .02) / 1.1 * (6.6 * u), s = stats(nets[k]);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
      let o = `<path d="M8 ${ax}H${W - 8}" ${AX}/><path d="${path(grid.map(v => [x(v), y(truth(v))]))}" fill="none" stroke="var(--fig-axis-strong)" stroke-width="1.4" stroke-dasharray="4 4"/>`;
      o += X.map((v, i) => `<circle cx="${f1(x(v))}" cy="${f1(y(Y[i]))}" r="2.6" fill="var(--fig-ink)" opacity=".55"/>`).join('');
      o += `<path d="${path(s.y.map((v, i) => [x(grid[i]), y(v)]))}" ${LN}/>`;
      let seg = [], bad = ''; for (let i = 1; i < s.y.length; i++) { if (s.y[i] < s.y[i - 1]) { if (!seg.length) seg.push(i - 1); seg.push(i); } if ((s.y[i] >= s.y[i - 1] || i === s.y.length - 1) && seg.length) { bad += path(seg.map(j => [x(grid[j]), y(s.y[j])])); o += `<path d="M${f1(x(grid[seg[0]]))} ${ax}H${f1(x(grid[seg.at(-1)]))}" stroke="var(--fig-accent)" stroke-width="5"/>`; seg = []; } }
      svg.innerHTML = o + `<path d="${bad}" fill="none" stroke="var(--fig-accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
      el.querySelector('[data-out=down]').textContent = Math.round(100 * s.down) + ' %';
      el.querySelector('[data-out=train]').textContent = s.train.toFixed(3);
      el.querySelector('[data-out=true]').textContent = s.true.toFixed(3);
    });
    stepOut.textContent = nets[0].t;
  }
  const lr = t => .012 * (1 - .8 * t / STEPS);
  const some = n => { for (let i = 0; i < n && nets[0].t < STEPS; i++) nets.forEach(net => net.step(X, Y, lr(net.t))); };
  const label = () => { btn.textContent = running ? 'Pause' : nets[0].t >= STEPS ? 'Train again' : nets[0].t ? 'Continue' : 'Train'; };
  function loop() { some(Math.min(12, 2 + nets[0].t / 40)); draw(); if (nets[0].t >= STEPS) running = false; else if (running) raf = requestAnimationFrame(loop); label(); }
  function start() { if (nets[0].t >= STEPS) reset(); if (reduced.matches) { some(STEPS); draw(); label(); return; } running = true; label(); raf = requestAnimationFrame(loop); }
  function halt() { running = false; cancelAnimationFrame(raf); label(); }
  btn.onclick = () => running ? halt() : start();
  again.onclick = () => { halt(); seed++; reset(); start(); };
  reset(); label(); new ResizeObserver(draw).observe(panels[0]);
  return { play() { halt(); reset(); start(); }, stop: halt, stats: () => nets.map(stats) };
}

/* ---------- 4. Blog figure: random monotone functions ----------
   Smoothed normal noise, softplus (positive increments), cumulative sum, scaled to [0, 1]. Same recipe as notebooks/monotonicity.py. */
const INKS = ['var(--fig-main)', 'var(--fig-accent)', '#8a64b0', '#5b9a58', '#c29a2b'];
function functionsFigure(root) {
  const svg = root.querySelector('svg'), rough = root.querySelector('#roughness'), N = 240, WINDOW = 20;
  const sample = seed => { const r = rng(900 + seed); return INKS.map(() => { const z = Array.from({ length: N }, () => gauss(r)); return z.map((_, i) => { let s = 0; for (let j = i - WINDOW / 2; j < i + WINDOW / 2; j++) s += z[j] || 0; return s / WINDOW; }); }); };
  const curve = (noise, q) => { const y = [0]; for (let i = 1; i < N; i++) y.push(y[i - 1] + sp(noise[i] * q)); return y.map(v => v / y[N - 1]); };
  let seed = 1, a = sample(seed), b = a, mix = 1, shown = 1, stop = () => {};
  function draw() {
    const W = svg.clientWidth; if (!W) return;
    const { u, b: line } = paper.sheet(), cols = Math.floor(W / u + .01), nx = cols >= 23 ? 20 : 10, L = 2 * u, B = line + 10 * u, q = +rough.value;   // 20 or 10 squares wide, 10 high
    const x = v => L + v * nx * u, y = v => B - v * 10 * u;
    svg.setAttribute('viewBox', `0 0 ${W} ${12 * u}`); svg.style.height = 12 * u + 'px';
    let s = `<path d="M${L} ${y(1)}V${B}H${x(1)}" ${AX}/><text x="${L - 6}" y="${y(1) + 4}" text-anchor="end">1</text><text x="${L - 6}" y="${y(.5) + 4}" text-anchor="end">0.5</text><text x="${L - 6}" y="${B + 4}" text-anchor="end">0</text>`;
    for (const t of [0, .5, 1]) s += `<text x="${x(t)}" y="${B + u - 3}" text-anchor="middle">${t}</text>`;
    s += `<text x="0" y="${y(1) - 8 + 4 - u / 3}">f(x)</text><text x="${x(1) + 10}" y="${B + 4}">x</text>`;
    INKS.forEach((ink, i) => {                                       // a weighted mean of two increasing functions is increasing
      const f = curve(a[i], q), g = mix < 1 ? curve(b[i], q) : f, pts = f.map((v, j) => [x(j / (N - 1)), y(mix < 1 ? v + (g[j] - v) * mix : v)]);
      s += `<path d="${path(upto(pts, shown))}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
    });
    svg.innerHTML = s;
  }
  rough.oninput = draw;
  root.querySelector('#resample-functions').onclick = () => { stop(); if (mix < 1) a = b; shown = 1; b = sample(++seed); stop = tween(700, p => { mix = p; if (p === 1) a = b; draw(); }, easeInOut); };
  new ResizeObserver(draw).observe(svg);
  return { play() { stop(); stop = tween(1400, p => { shown = p; draw(); }, easeInOut); } };
}

/* ---------- start ---------- */
const key = 'seen ' + location.pathname; let seen = false;         // drawings play on the first visit in a session
try { seen = !!sessionStorage.getItem(key); sessionStorage.setItem(key, 1); } catch {}
const still = svg => { svg.innerHTML = MARKS[svg.dataset.mark](1, svg.dataset.clip ??= 'clip' + (++markId)); };
document.querySelectorAll('.mark').forEach((svg, i) => {
  if (!MARKS[svg.dataset.mark]) return;
  const big = svg.classList.contains('big'), row = big ? svg : svg.closest('.pub');
  if (seen || big) still(svg); else paper.turned.then(() => playMark(svg, 90 * i));
  row.addEventListener(big ? 'click' : 'mouseenter', () => playMark(svg));
  if (!big) row.addEventListener('focusin', () => playMark(svg));
});
const whenVisible = (el, fn) => new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); paper.turned.then(fn); } }, { threshold: .4 }).observe(el);
const start = (id, make) => { const el = document.getElementById(id); return el && make(el); };
const forecast = start('forecast', forecastFigure);
if (forecast && !seen && !reduced.matches) { forecast.rewind(); paper.turned.then(forecast.play); }
for (const [id, make] of [['monotone-networks', monotoneFigure], ['monotone-functions', functionsFigure]]) { const fig = start(id, make); if (fig) whenVisible(document.getElementById(id), fig.play); }
}
