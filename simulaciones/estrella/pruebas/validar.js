/*
 * Compara el motor con observaciones y con modelos publicados.
 *   node pruebas/validar.js sol            -> el Sol a 4570 Ma
 *   node pruebas/validar.js masas 1,5,15   -> duracion de las fases de H y He
 */
const fs = require('fs'), path = require('path');
const D = path.join(__dirname, '..', 'datos'), M = require('../motor.js');
const lee = (f) => JSON.parse(fs.readFileSync(path.join(D, f)));
M.cargarNuclear(lee('nuclear.json')); M.cargarOpacidad(lee('opacidad_z018.json'));
const semillas = lee('semillas.json'), { ANIO, LSOL } = M.cte;

function flujos(e) { // neutrinos solares en la Tierra (cm^-2 s^-1)
  const c = new Float64Array(M.REAC.length), F = e.F, S = { pp: 0, be7: 0, b8: 0, n13: 0, o15: 0 };
  const cte = 6.02214076e23 / (4 * Math.PI * 1.495978707e13 ** 2);
  for (let k = 0; k < e.n; k++) {
    if (F.T[k] < 1e6) continue;
    const w = 0.5 * ((k ? e.dm[k - 1] : 2 * e.m[0]) + (k < e.n - 1 ? e.dm[k] : 0)) * cte, y = (s) => e.X[s][k] / M.A[s];
    M.coefTasas(F.rho[k], F.T[k], e.X, k, c); const p3 = M.RAMAS.pp3, be = c[2] * y(1) * y(2);
    S.pp += w * c[0] * y(0) ** 2; S.be7 += w * be * (1 - p3); S.b8 += w * be * p3;
    S.n13 += w * c[3] * y(3) * y(0); S.o15 += w * (c[5] + c[6]) * y(5) * y(0);
  }
  return S;
}
if (process.argv[2] === 'sol') {
  const e = new M.Estrella({ masa: 1, X: 0.704, semillas }), fin = 4.57e9 * ANIO; e.edadCero();
  while (e.edad < fin * (1 - 1e-9)) { e.dt = Math.min(e.dt, fin - e.edad); if (!e.avanzar()) throw new Error('no converge'); }
  const r = e.resumen(), F = e.F; let k = e.n - 40; while (F.conv[k]) k--;
  console.log({ L: r.L, R: r.R, Teff: r.Teff, Tc_MK: r.Tc / 1e6, rhoc: r.rhoc, Xc: r.Xc, baseConvectiva: F.r[k] / F.r[e.n - 1], fraccionCNO: r.Lcno / r.L, balance: (r.Lpp + r.Lcno + r.Lg) / r.L, neutrinos: flujos(e) });
} else {
  // Ekstrom/Yusof et al. 2022 (Ginebra), sin rotacion, Z = 0.020: vida en H y en He (Ma)
  const REF = { 0.8: [24110], 1: [9677], 1.5: [2544], 2: [1119], 3: [354.8, 135.9], 5: [93.98, 18.72], 9: [26.11, 3.486], 12: [15.15, 1.994], 15: [10.84, 1.369], 20: [7.595, 0.864], 25: [6.228, 0.702], 40: [4.377, 0.466] };
  for (const m of process.argv[3].split(',')) {
    const e = new M.Estrella({ masa: +m, X: 0.704, semillas }), t0 = Date.now(); let tH = 0, tHe = 0, fin = '', r; e.edadCero();
    while (!fin && e.paso < 900) { if (!e.avanzar()) { fin = 'no converge'; break; } r = e.resumen(); if (!tH && r.Xc < 1e-3) tH = r.edad / 1e6; if (!tHe && r.Yc < 1e-3) tHe = r.edad / 1e6 - tH; fin = tHe ? 'helio agotado' : +m < 2.3 && tH ? 'hidrogeno agotado' : e.fin(r); }
    const q = REF[m] || [];
    console.log(`M=${m}  t_H=${tH.toPrecision(4)} (ref ${q[0] || '-'})  t_He=${tHe ? tHe.toPrecision(4) : '-'} (ref ${q[1] || '-'})  fin=${fin}  pasos=${e.paso}  ${((Date.now() - t0) / 1000).toFixed(0)} s  L=${r.L.toPrecision(3)} Teff=${r.Teff.toFixed(0)} Tc=${(r.Tc / 1e6).toFixed(0)}MK`);
  }
}
