/*
 * Genera datos/semillas.json: modelos de edad cero de varias masas (Z = 0.018, X = 0.70).
 * El primero (1 masa solar) sale de cero, por el metodo de disparo: se integra desde el
 * centro y desde la superficie y se ajustan Tc, Pc, L y R hasta que ambas mitades casan.
 * Los demas se obtienen cambiando la masa poco a poco. Uso: node herramientas/generar_semillas.js
 */
const fs = require('fs'), path = require('path');
const D = path.join(__dirname, '..', 'datos'), M = require('../motor.js');
const { G, MSOL, RSOL, LSOL, ARAD, SIGMA } = M.cte;
const lee = (f) => JSON.parse(fs.readFileSync(path.join(D, f)));
M.cargarNuclear(lee('nuclear.json')); M.cargarOpacidad(lee('opacidad_z018.json'));

const e = new M.Estrella({ masa: 1, X: 0.7 }), qs = [], ss = [];
for (let l = Math.log(1e-6); l < Math.log(0.5); l += 0.12) qs.push(Math.exp(l));
for (let l = Math.log(0.5); l > Math.log(4e-12); l -= 0.12) ss.push(Math.exp(l));
ss.push(0);
const n = e.n = qs.length + ss.length;
e.m = Float64Array.from({ length: n }, (_, k) => e.M * (k < qs.length ? qs[k] : 1 - ss[k - qs.length]));
e.dm = Float64Array.from({ length: n }, (_, k) => (k === n - 1 ? 0 : k >= qs.length ? e.M * (ss[k - qs.length] - ss[k - qs.length + 1]) : e.m[k + 1] - e.m[k]));
e.composicionInicial(); e.x = new Float64Array(4 * n); e.Lesc = LSOL;
const Q = new Float64Array(5), o = {}; let kf = 0, lf = 0; while (e.m[kf] < 0.3 * e.M) kf++;
function der(k, m, y) {
  lf = e.lnfNewton(y[0], y[1], k, lf); const g = e.m[k]; e.m[k] = m; e.punto(k, lf, y[1], y[2], y[3], Q, o); e.m[k] = g;
  const F = -G * m / (4 * Math.PI) * Math.exp(-4 * y[2] - y[0]);
  return [F, F * Q[2], Q[1] / (4 * Math.PI) * Math.exp(-3 * y[2]), Q[3] / LSOL];
}
function rk4(k, m, h, y) {
  const s = (d, w) => y.map((v, i) => v + w * d[i]);
  const a = der(k, m, y), b = der(k, m + h / 2, s(a, h / 2)), c = der(k, m + h / 2, s(b, h / 2)), d = der(k, m + h, s(c, h));
  return y.map((v, i) => v + h / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i]));
}
function disparo(p) { // p = ln de Tc, Pc, L, R
  const dentro = [], fuera = []; lf = e.lnfDeP(p[1], p[0], 0); e.punto(0, lf, p[0], Math.log(1e9), 1e-3, Q, o);
  let y = [p[1], p[0], Math.log(3 * e.m[0] * Q[1] / (4 * Math.PI)) / 3, Q[3] * e.m[0] / LSOL]; dentro.push(y);
  for (let k = 0; k < kf; k++) { y = rk4(k, e.m[k], e.dm[k], y); dentro.push(y); }
  const L = Math.exp(p[2]), R = Math.exp(p[3]) * RSOL, T = Math.pow(L * LSOL / (4 * Math.PI * SIGMA * R * R), 0.25), lT = Math.log(T);
  let lo = Math.log(1e2), hi = Math.log(1e7);
  for (let i = 0; i < 50; i++) {
    const c = (lo + hi) / 2; M.eosBase(e.lnfDeP(c, lT, n - 1), lT, e.X, n - 1, o);
    if (Math.exp(c) > 2 / 3 * G * e.M / (R * R) / M.opacidad(o.rho, T, e.X, n - 1) + ARAD * T ** 4 / 6) hi = c; else lo = c;
  }
  y = [lo, lT, Math.log(R), L]; lf = e.lnfDeP(lo, lT, n - 1); fuera.push(y);
  for (let k = n - 1; k > kf; k--) { y = rk4(k, e.m[k], -e.dm[k - 1], y); fuera.push(y); }
  const a = dentro[kf];
  return { f: [a[0] - y[0], a[1] - y[1], a[2] - y[2], (a[3] - y[3]) / L], y: dentro.slice(0, kf).concat(fuera.reverse()) };
}
let p = [1.38e7, 1.5e17, 0.72, 0.9].map(Math.log);
for (let it = 0; it < 40; it++) {
  const f = disparo(p).f; if (Math.max(...f.map(Math.abs)) < 1e-6) break;
  const J = f.map((v) => [0, 0, 0, 0, -v]);
  for (let j = 0; j < 4; j++) { const q = p.slice(); q[j] += 1e-5; disparo(q).f.forEach((v, i) => { J[i][j] = (v - f[i]) / 1e-5; }); }
  for (let i = 0; i < 4; i++) {
    let q = i; for (let r = i; r < 4; r++) if (Math.abs(J[r][i]) > Math.abs(J[q][i])) q = r;
    [J[i], J[q]] = [J[q], J[i]];
    for (let r = 0; r < 4; r++) if (r !== i) { const w = J[r][i] / J[i][i]; for (let c = i; c < 5; c++) J[r][c] -= w * J[i][c]; }
  }
  const d = J.map((r, i) => r[4] / r[i]), s = Math.min(1, 0.1 / Math.max(...d.map(Math.abs))); p = p.map((v, i) => v + s * d[i]);
}
disparo(p).y.forEach((y, k) => { e.x[4 * k] = e.lnfDeP(y[0], y[1], k); for (let j = 1; j < 4; j++) e.x[4 * k + j] = y[j]; });
if (!e.edadCero()) throw new Error('la semilla solar no converge');
const base = e.aSemilla(), sal = [base];
for (const f of [1.12, 1 / 1.08]) {
  let s = base, i = 0;
  while (f > 1 ? s.masa < 40 : s.masa > 0.45) {
    const b = new M.Estrella({ masa: s.masa * f, X: 0.7, semillas: [s] });
    if (!b.edadCero()) { console.log('no converge', s.masa * f); break; }
    s = b.aSemilla(); if (++i % 3 === 0) sal.push(s);
    const r = b.resumen(); console.log(s.masa, r.n, r.L.toPrecision(4), r.R.toPrecision(4), r.Teff.toFixed(0));
  }
}
sal.sort((a, b) => a.masa - b.masa);
fs.writeFileSync(path.join(D, 'semillas.json'), JSON.stringify(sal)); console.log(sal.map((s) => s.masa).join(' '));
