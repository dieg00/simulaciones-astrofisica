/*
 * motor.js - Evolucion estelar en una dimension.
 *
 * Resuelve por el metodo de Henyey (Newton sobre toda la estrella a la vez)
 * las cuatro ecuaciones de estructura con la masa m como coordenada:
 *
 *   dP/dm = -G m / (4 pi r^4)                    equilibrio hidrostatico
 *   dr/dm = 1 / (4 pi r^2 rho)                   conservacion de la masa
 *   dL/dm = e_nuc - e_neutrinos + e_grav         energia
 *   dT/dm = (T/P) nabla dP/dm                    transporte (radiacion o conveccion)
 *
 * y hace avanzar la composicion con una red nuclear implicita (tasas REACLIB).
 * Unidades CGS. Funciona igual en el navegador (Web Worker) y en Node.
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Motor = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- constantes (CGS) ----------
  const G = 6.6743e-8, C = 2.99792458e10, KB = 1.380649e-16, NA = 6.02214076e23;
  const ARAD = 7.565733e-15, SIGMA = 5.670374e-5, H = 6.62607015e-27, ME = 9.1093837e-28;
  const EV = 1.602176634e-12, MEV = 1e6 * EV;
  const MSOL = 1.98841e33, RSOL = 6.957e10, LSOL = 3.828e33, ANIO = 3.15576e7;
  const LAMC3 = Math.pow(H / (ME * C), 3), MEC2 = ME * C * C;
  const LN10 = Math.LN10, PI4 = 4 * Math.PI;

  // ---------- especies ----------
  const E2 = 2.3070776e-19; // e^2 en erg cm
  const ESP = ['H1', 'He3', 'He4', 'C12', 'C13', 'N14', 'O16', 'Ne20', 'Ne22', 'Mg24', 'resto'];
  const A = [1, 3, 4, 12, 13, 14, 16, 20, 22, 24, 40];
  const ZN = [1, 2, 2, 6, 6, 7, 8, 10, 10, 12, 19];
  const Z53 = ZN.map((z) => Math.pow(z, 5 / 3));
  const MAT = [1.00782503, 3.01602932, 4.00260325, 12, 13.00335484, 14.003074, 15.99491462,
    19.99244018, 21.99138511, 23.9850417, 0];
  const NS = ESP.length, NR = 10; // el "resto" no reacciona
  const iH = 0, iHe3 = 1, iHe = 2, iC = 3, iC13 = 4, iN = 5, iO = 6, iNe = 7, iNe22 = 8, iMg = 9;

  // ---------- reacciones efectivas ----------
  // ent: reactivos que fijan el ritmo; d: cambio neto por reaccion; nu: MeV que se llevan los neutrinos.
  // Los nucleos de vida corta (D, Be7, N13, N15, O15, F17, O17, F18, O18) se dan por consumidos al instante.
  const REAC = [
    { id: 'pp', g: 'pp', ent: [iH, iH], d: { 0: -3, 1: 1 }, nu: 0.265, z: [1, 1] },
    { id: 'he3he3', g: 'pp', ent: [iHe3, iHe3], d: { 1: -2, 2: 1, 0: 2 }, nu: 0, z: [2, 2] },
    { id: 'he3he4', g: 'pp', ent: [iHe3, iHe], d: { 1: -1, 0: -1, 2: 1 }, nu: 0.814, z: [2, 2] },
    { id: 'c12p', g: 'cno', ent: [iC, iH], d: { 3: -1, 0: -1, 4: 1 }, nu: 0.706, z: [6, 1] },
    { id: 'c13p', g: 'cno', ent: [iC13, iH], d: { 4: -1, 0: -1, 5: 1 }, nu: 0, z: [6, 1] },
    { id: 'n14p_a', g: 'cno', ent: [iN, iH], d: { 5: -1, 0: -2, 3: 1, 2: 1 }, nu: 0.996, z: [7, 1] },
    { id: 'n14p_g', g: 'cno', ent: [iN, iH], d: { 5: -1, 0: -2, 6: 1 }, nu: 0.996, z: [7, 1] },
    { id: 'o16p', g: 'cno', ent: [iO, iH], d: { 6: -1, 0: -2, 5: 1, 2: 1 }, nu: 0.998, z: [8, 1] },
    { id: 'aaa', g: 'he', ent: [iHe, iHe, iHe], d: { 2: -3, 3: 1 }, nu: 0, z: [2, 2] },
    { id: 'c12a', g: 'he', ent: [iC, iHe], d: { 3: -1, 2: -1, 6: 1 }, nu: 0, z: [6, 2] },
    { id: 'n14a', g: 'he', ent: [iN, iHe], d: { 5: -1, 2: -2, 8: 1 }, nu: 0.4, z: [7, 2] },
    { id: 'o16a', g: 'he', ent: [iO, iHe], d: { 6: -1, 2: -1, 7: 1 }, nu: 0, z: [8, 2] },
    { id: 'ne20a', g: 'he', ent: [iNe, iHe], d: { 7: -1, 2: -1, 9: 1 }, nu: 0, z: [10, 2] },
    { id: 'cc', g: 'c', ent: [iC, iC], d: { 3: -2, 7: 1, 2: 1 }, nu: 0, z: [6, 6] },
  ];
  for (const r of REAC) {
    let dm = 0; r.dl = [];
    for (const k in r.d) { dm -= r.d[k] * MAT[k]; r.dl.push([+k, r.d[k]]); }
    r.Q = (dm * 931.494 - r.nu) * MEV * NA; // erg por mol de reacciones
  }
  const NRE = REAC.length;

  // ---------- tasas REACLIB, tabuladas en log T ----------
  const T0 = 6.0, DT = 0.005, NT = 721;
  let TAB = null, NUT = null;
  function cargarNuclear(d) {
    TAB = {};
    for (const k in d.reaclib) {
      const t = new Float64Array(NT);
      for (let i = 0; i < NT; i++) {
        const T9 = Math.pow(10, T0 + i * DT - 9), T13 = Math.cbrt(T9);
        let s = 0;
        for (const a of d.reaclib[k].a) {
          s += Math.exp(a[0] + a[1] / T9 + a[2] / T13 + a[3] * T13 + a[4] * T9 + a[5] * T9 * T13 * T13 + a[6] * Math.log(T9));
        }
        t[i] = Math.log(Math.max(s, 1e-300));
      }
      TAB[k] = t;
    }
    // pp: separar captura electronica (pep), que depende de la densidad de electrones
    const sep = (sel) => {
      const t = new Float64Array(NT), p = d.reaclib.pp;
      for (let i = 0; i < NT; i++) {
        const T9 = Math.pow(10, T0 + i * DT - 9), T13 = Math.cbrt(T9); let s = 0;
        p.a.forEach((a, j) => { if ((p.etiquetas[j] === 'ecw') === sel) s += Math.exp(a[0] + a[1] / T9 + a[2] / T13 + a[3] * T13 + a[4] * T9 + a[5] * T9 * T13 * T13 + a[6] * Math.log(T9)); });
        t[i] = Math.log(Math.max(s, 1e-300));
      }
      return t;
    };
    TAB.pp = sep(false); TAB.pep = sep(true);
    NUT = d.neutrinos;
  }
  let idxT = 0, fraT = 0;
  function situar(lT) { let u = (lT - T0) / DT; if (u < 0) u = 0; if (u > NT - 1.001) u = NT - 1.001; idxT = u | 0; fraT = u - idxT; }
  const tasa = (k) => { const t = TAB[k]; return Math.exp(t[idxT] * (1 - fraT) + t[idxT + 1] * fraT); };

  // Coeficientes c[j] tales que ritmo_j = c[j] * producto(Y de los reactivos), en mol/g/s
  const RAMAS = { pp2: 0, pp3: 0 };
  let FHE = 1; // 0 cuando se omiten los pulsos termicos de la AGB
  function coefTasas(rho, T, X, k, c) {
    const lT = Math.log10(T);
    if (lT < 6.0) { c.fill(0); return; }
    situar(lT);
    let ye = 0, zeta = 0;
    for (let s = 0; s < NS; s++) { const y = X[s][k] / A[s]; ye += y * ZN[s]; zeta += y * ZN[s] * (ZN[s] + 1); }
    // Apantallamiento: debil de Salpeter, acotado por el fuerte (esfera de iones)
    const T6 = T / 1e6, deb = 0.188 * Math.sqrt(zeta * rho / (T6 * T6 * T6));
    const fue = 0.205 * Math.cbrt(rho * ye) / T6;
    const f = (a, b) => {
      const w = deb * a * b, p = 5 / 3, s = fue * (Math.pow(a + b, p) - Math.pow(a, p) - Math.pow(b, p));
      return Math.exp(w * s / Math.sqrt(w * w + s * s + 1e-300));
    };
    const yH = X[0][k];
    const f11 = f(1, 1), f22 = f(2, 2), f61 = f(6, 1), f71 = f(7, 1);
    c[0] = 0.5 * rho * f11 * (tasa('pp') + rho * ye * tasa('pep'));
    c[1] = 0.5 * rho * f22 * tasa('he3he3');
    c[2] = rho * f22 * tasa('he3he4');
    c[3] = rho * f61 * tasa('c12p');
    c[4] = rho * f61 * tasa('c13p');
    const n14 = rho * f71 * tasa('n14p'), pa = tasa('n15pa'), pg = tasa('n15pg'), gam = pg / (pa + pg);
    c[5] = n14 * (1 - gam); c[6] = n14 * gam;
    c[7] = rho * f(8, 1) * tasa('o16p');
    const ec = rho * ye * tasa('be7e'), pb = rho * yH * f(4, 1) * tasa('be7p');
    RAMAS.pp3 = pb / (ec + pb + 1e-300);
    if (lT > 7.6) {
      c[8] = rho * rho / 6 * f22 * f(4, 2) * tasa('aaa');
      c[9] = rho * f(6, 2) * tasa('c12a');
      c[10] = rho * f(7, 2) * tasa('n14a');
      c[11] = rho * f(8, 2) * tasa('o16a');
      c[12] = rho * f(10, 2) * tasa('ne20a');
      c[13] = 0.5 * rho * f(6, 6) * (tasa('cc_a') + tasa('cc_p'));
    } else for (let j = 8; j < NRE; j++) c[j] = 0;
    if (FHE !== 1) for (let j = 8; j < 13; j++) c[j] *= FHE;
  }
  function ritmo(j, c, Y) {
    const e = REAC[j].ent;
    return e.length === 2 ? c[j] * Y[e[0]] * Y[e[1]] : c[j] * Y[2] * Y[2] * Y[2];
  }
  const cT = new Float64Array(NRE), yT = new Float64Array(NS);
  // Energia nuclear por canal (erg/g/s): [total, pp, cno, he, c]
  const EN = new Float64Array(5);
  function energiaNuclear(rho, T, X, k) {
    EN.fill(0);
    if (T < 1e6) return 0;
    coefTasas(rho, T, X, k, cT);
    for (let s = 0; s < NS; s++) yT[s] = X[s][k] / A[s];
    for (let j = 0; j < NRE; j++) {
      let q = ritmo(j, cT, yT);
      if (!q) continue;
      let Q = REAC[j].Q;
      if (j === 2) Q -= (6.735 - 0.814) * RAMAS.pp3 * MEV * NA; // los neutrinos del B8 se llevan mas energia
      q *= Q; EN[0] += q;
      const g = REAC[j].g; EN[g === 'pp' ? 1 : g === 'cno' ? 2 : g === 'he' ? 3 : 4] += q;
    }
    reparteAlfas(T, X[2][k]);
    return EN[0];
  }
  // Las alfas que se capturan durante la quema de carbono salen de ella: se cuentan como C
  function reparteAlfas(T, he) { if (T > 5e8 && he < 1e-3) { EN[4] += EN[3]; EN[3] = 0; } }
  function neutrinos(rho, T, ye) {
    const lT = Math.log10(T);
    if (lT < 7.5) return 0;
    const n = NUT, x = Math.min((lT - n.logT0) / n.dlogT, n.nT - 1.001);
    const y = Math.min(Math.max((Math.log10(rho * ye * 2) - n.logRho0) / n.dlogRho, 0), n.nRho - 1.001);
    const i = x | 0, j = y | 0, a = x - i, b = y - j, v = n.v, w = n.nRho;
    const l = (1 - a) * ((1 - b) * v[i * w + j] + b * v[i * w + j + 1]) + a * ((1 - b) * v[(i + 1) * w + j] + b * v[(i + 1) * w + j + 1]);
    return Math.pow(10, l / 1000);
  }

  // ---------- ecuacion de estado ----------
  // Gas de electrones: ajuste de Eggleton, Faulkner & Flannery (1973), valido para
  // cualquier degeneracion y regimen relativista. H y He se ionizan segun Saha.
  const ERO = [[2.315472, 7.128660, 7.504998, 2.665350], [7.837752, 23.507934, 23.311317, 7.987465],
    [9.215560, 26.834068, 25.082745, 8.020509], [3.693280, 10.333176, 9.168960, 2.668248]];
  const EPR = [[2.315472, 6.748104, 6.564912, 2.132280], [7.837752, 21.439740, 19.080088, 5.478100],
    [9.215560, 23.551504, 19.015888, 4.679944], [3.693280, 8.859868, 6.500712, 1.334124]];
  const EUE = [[3.473208, 10.122156, 9.847368, 3.198420], [16.121172, 43.477194, 37.852852, 10.496830],
    [23.971040, 60.392810, 47.782844, 11.361074], [11.079840, 26.579604, 19.502136, 4.002372]];
  function poli(c, f, g) { // filas: potencias de g; columnas: potencias de f
    let s = 0;
    for (let m = 3; m >= 0; m--) { const q = c[m]; s = s * g + (((q[3] * f + q[2]) * f + q[1]) * f + q[0]); }
    return s;
  }
  function eosBase(lnf, lnT, X, k, o) {
    const f = Math.exp(lnf), T = Math.exp(lnT), sf = Math.sqrt(1 + f), kT = KB * T;
    const psi = 2 * sf + Math.log(f / ((sf + 1) * (sf + 1))), bet = kT / MEC2, g = bet * sf;
    const f3 = Math.pow(1 + f, 4), g3 = Math.pow(1 + g, 3), gg = g * Math.sqrt(g), c0 = f / f3 / g3 * gg * Math.pow(1 + g, 1.5);
    const cte = 8 * Math.PI / LAMC3;
    const ne = cte * c0 * poli(ERO, f, g), Pe = cte * MEC2 * c0 * g * poli(EPR, f, g), Ue = cte * MEC2 * c0 * g * poli(EUE, f, g);
    // Saha con reduccion del potencial por presion
    const dE = 1.5 * 1.44e-7 * EV * Math.cbrt(4.18879 * ne);
    // s -> 1 en gas diluido (Saha pura); s -> 0 si los atomos se solapan (ionizacion por presion)
    const saha = (chi, g) => {
      const s = Math.exp(-dE / (chi * EV)), q = 1 - s;
      return g * Math.exp(Math.min(s * (-chi * EV / kT - psi) + 20 * q * q, 300));
    };
    const rH = saha(13.598, 0.5), r1 = saha(24.587, 2), r2 = saha(54.418, 0.5);
    const iH1 = rH / (1 + rH), den = 1 + r1 + r1 * r2, a1 = r1 / den, a2 = isFinite(den) ? r1 * r2 / den : 1;
    const nH = X[0][k], nHe = X[1][k] / 3 + X[2][k] / 4;
    let ni = nH + nHe, zm = 0, z2 = 0, z53 = 0;
    for (let s = 3; s < NS; s++) { const y = X[s][k] / A[s]; ni += y; zm += y * ZN[s]; z2 += y * ZN[s] * ZN[s]; z53 += y * Z53[s]; }
    const im = T * T / (T * T + 1e10); zm *= im; z2 *= im; z53 *= im; // metales: ionizacion suavizada alrededor de 1e5 K
    const mue = nH * iH1 + nHe * (a1 + 2 * a2) + zm; // electrones libres por nucleon
    const rho = ne / (NA * mue), Prad = ARAD * T * T * T * T / 3;
    // Correccion de Coulomb: Debye-Hueckel en gas debil, esfera de iones en gas fuertemente acoplado
    z2 += nH * iH1 + nHe * (a1 + 4 * a2); z53 += nH * iH1 + nHe * (a1 + 3.1748 * a2);
    const kd2 = PI4 * E2 / kT * rho * NA * (z2 + mue / Math.sqrt(1 + 0.6 * Math.exp(Math.min(psi, 300)))), pd = kT * kd2 * Math.sqrt(kd2) / (24 * Math.PI);
    const pis = 0.3 * rho * NA * z53 * E2 * Math.cbrt(4.18879 * ne), Pc = pd > 0 ? -pd * pis / Math.sqrt(pd * pd + pis * pis) : 0;
    o.rho = rho; o.P = Pe + rho * NA * ni * kT + Prad + Pc;
    o.U = 3 * Pc / rho + Ue / rho + 1.5 * NA * ni * kT + 3 * Prad / rho + NA * (nH * iH1 * 13.598 + nHe * (a1 * 24.587 + a2 * 79.005)) * EV;
    o.ye = mue; o.xH = iH1; o.psi = psi; o.Prad = Prad;
  }
  const eA = {}, eB = {}, h = 1e-3;
  // Devuelve ademas nabla_ad, Cp y delta = -(dln rho/dln T)_P por diferencias centradas
  function eos(lnf, lnT, X, k, o) {
    eosBase(lnf + h, lnT, X, k, eA); eosBase(lnf - h, lnT, X, k, eB);
    const pf = Math.log(eA.P / eB.P) / (2 * h), df = Math.log(eA.rho / eB.rho) / (2 * h), uf = (eA.U - eB.U) / (2 * h);
    eosBase(lnf, lnT + h, X, k, eA); eosBase(lnf, lnT - h, X, k, eB);
    const pt = Math.log(eA.P / eB.P) / (2 * h), dt = Math.log(eA.rho / eB.rho) / (2 * h), ut = (eA.U - eB.U) / (2 * h);
    eosBase(lnf, lnT, X, k, o);
    const w = o.P / o.rho, sf = uf - w * df, st = ut - w * dt; // T dS a lo largo de ln f y de ln T
    o.nad = sf / (sf * pt - st * pf);
    o.cp = (st - sf * pt / pf) / Math.exp(lnT);
    o.del = -(dt - df * pt / pf);
    return o;
  }

  // ---------- opacidad (tablas OPAL + Ferguson) ----------
  let KAP = null;
  function cargarOpacidad(d) { KAP = d; }
  const wT = new Float64Array(4), wR = new Float64Array(4);
  function cub(t, w) { // Catmull-Rom
    const t2 = t * t, t3 = t2 * t;
    w[0] = 0.5 * (-t + 2 * t2 - t3); w[1] = 0.5 * (2 - 5 * t2 + 3 * t3); w[2] = 0.5 * (t + 4 * t2 - 3 * t3); w[3] = 0.5 * (t3 - t2);
  }
  function mira(tab, i, j) {
    let s = 0; const nR = KAP.nR, nT = KAP.nT;
    for (let a = 0; a < 4; a++) {
      const ii = Math.min(Math.max(i + a - 1, 0), nT - 1) * nR; let q = 0;
      for (let b = 0; b < 4; b++) q += wR[b] * tab[ii + Math.min(Math.max(j + b - 1, 0), nR - 1)];
      s += wT[a] * q;
    }
    return s / 1000;
  }
  function opacidad(rho, T, X, k) {
    const lT = Math.log10(T), lR = Math.log10(rho) - 3 * (lT - 6), K = KAP;
    const u = Math.min(Math.max((lT - K.logT0) / K.dlogT, 0), K.nT - 1.0001);
    const v = Math.min(Math.max((lR - K.logR0) / K.dlogR, 0), K.nR - 1.0001);
    const i = u | 0, j = v | 0; cub(u - i, wT); cub(v - j, wR);
    const xh = X[0][k], xs = K.X; let a = 0;
    while (a < xs.length - 2 && xh > xs[a + 1]) a++;
    const t = (xh - xs[a]) / (xs[a + 1] - xs[a]);
    let kap = Math.pow(10, (1 - t) * mira(K.kappa[a], i, j) + t * mira(K.kappa[a + 1], i, j));
    // exceso de carbono y oxigeno tras quemar helio: tablas OPAL tipo 2
    let dc = X[3][k] - 0.2 * K.Z, dox = X[6][k] + X[7][k] + X[9][k] - 0.6 * K.Z;
    if (xh < 0.05 && dc + dox > 0.01) {
      dc = Math.max(dc, 0); dox = Math.max(dox, 0);
      const h0 = Math.pow(10, mira(K.kappa[0], i, j)), n = 1 - K.Z;
      kap += (dc * (Math.pow(10, mira(K.C, i, j)) - h0) + dox * (Math.pow(10, mira(K.O, i, j)) - h0)) / n;
    }
    // conduccion electronica en gas degenerado: tiempo de relajacion de Yakovlev y Urpin (1980), con choques e-i y e-e
    if (rho > 10) {
      let z2 = 0, z53 = 0, ye = 0, yi = 0; for (let s = 0; s < NS; s++) { const y = X[s][k] / A[s], z = ZN[s]; z2 += y * z * z; z53 += y * Math.pow(z, 5 / 3); ye += y * z; yi += y; }
      const x = 1.00884e-2 * Math.cbrt(rho * ye), g = Math.sqrt(1 + x * x), be2 = x * x / (g * g), u = 8.18711e-7 * g / 1.054572e-27; // m* c2 / hbar
      const gam = 2.2747e5 / T * Math.cbrt(rho * ye) * z53 / ye; // acoplo de Coulomb medio
      const lam = Math.max(Math.log(Math.cbrt(2 * Math.PI / 3 * z2 / ye) * Math.sqrt(1.5 + 3 / gam)) - be2 / 2, 0.3);
      const nei = 4 / (3 * Math.PI) * u * 5.32514e-5 * z2 / ye * lam;
      const t = 1.380649e-16 * T / (8.18711e-7 * g), y = Math.sqrt(3) * 3.3437e5 * Math.sqrt(rho * ye / g) / T;
      const J = (1 + 1.2 / (x * x) + 0.4 / (x * x * x * x)) * (y * y * y / (3 * Math.pow(1 + 0.07414 * y, 3)) * Math.log((2.81 - 0.81 * be2 + y) / y) + Math.pow(Math.PI, 5) / 6 * Math.pow(y / (13.91 + y), 4));
      const nee = 1.5 / Math.pow(Math.PI, 3) * 5.32514e-5 * t * t * u * Math.pow(Math.PI * x / (g * 7.29735e-3), 1.5) * J;
      const kc = 16 * 5.670374e-5 * T * T / rho * 9.10938e-28 * g * (nei + nee) / (Math.PI * Math.PI * 1.380649e-16 * 1.380649e-16 * rho * ye * 6.02214e23);
      kap = 1 / (1 / kap + 1 / kc);
    }
    return kap;
  }

  // ---------- transporte ----------
  // REF: refuerzo de la conveccion por encima de unos 50 000 K, como el MLT++ de MESA (Paxton y otros 2013). Solo se usa en la
  // segunda gigante roja de las estrellas de mas de 2,3 masas solares, cuya envoltura queda sostenida casi solo por radiacion
  // y se vuelve inestable (Lau y otros 2012)
  let AMLT = 1.9, REF = 0;
  function gradiente(L, m, r, T, P, rho, cp, del, kap, nad, o) {
    const nr = 3 * kap * L * P / (16 * Math.PI * ARAD * C * G * m * T * T * T * T);
    o.nrad = nr; if (o.radia) { o.nrad = Math.min(nr, nad); o.nab = nr; return nr; }
    if (nr <= nad) { o.nab = nr; return nr; }
    // Teoria de la longitud de mezcla: cubica de Kippenhahn & Weigert
    const g = G * m / (r * r), Hp = P / (rho * g), l = AMLT * Hp;
    const U = 3 * ARAD * C * T * T * T / (cp * rho * rho * kap * l * l) * Math.sqrt(8 * Hp / (g * del));
    const W = nr - nad; let x = Math.sqrt(W + U * U);
    for (let i = 0; i < 40; i++) {
      const y = x - U, f = y * y * y + 8 * U / 9 * (x * x - U * U - W), d = 3 * y * y + 16 * U / 9 * x, s = f / d;
      x -= s; if (Math.abs(s) < 1e-13 * x) break;
    }
    // nab = nad + x^2 - U^2, escrito sin cancelacion
    let e = (x - U) * (x + U);
    if (REF > 0) e *= 1 - REF / (1 + Math.exp(-(Math.log(T) - 10.7) / 0.12));
    o.nab = nad + e;
    return o.nab;
  }

  // ---------- sistema lineal en banda (kl = ku = 5) con pivote parcial ----------
  const KL = 5, KU = 5, ANC = 2 * KL + KU + 1;
  function resolverBanda(M, b, n) { // M[fila*ANC + (col - fila + KL)]
    for (let i = 0; i < n; i++) {
      let p = i, mx = Math.abs(M[i * ANC + KL]);
      const fin = Math.min(n - 1, i + KL);
      for (let r = i + 1; r <= fin; r++) { const v = Math.abs(M[r * ANC + i - r + KL]); if (v > mx) { mx = v; p = r; } }
      if (!(mx > 0)) return false;
      const cf = Math.min(n - 1, i + KL + KU);
      if (p !== i) {
        for (let c = i; c <= cf; c++) { const a = i * ANC + c - i + KL, q = p * ANC + c - p + KL, t = M[a]; M[a] = M[q]; M[q] = t; }
        const t = b[i]; b[i] = b[p]; b[p] = t;
      }
      const piv = M[i * ANC + KL];
      for (let r = i + 1; r <= fin; r++) {
        const ir = r * ANC + i - r + KL, f = M[ir] / piv;
        if (f === 0) continue;
        M[ir] = 0;
        for (let c = i + 1; c <= cf; c++) M[r * ANC + c - r + KL] -= f * M[i * ANC + c - i + KL];
        b[r] -= f * b[i];
      }
    }
    for (let i = n - 1; i >= 0; i--) {
      let s = b[i]; const cf = Math.min(n - 1, i + KL + KU);
      for (let c = i + 1; c <= cf; c++) s -= M[i * ANC + c - i + KL] * b[c];
      b[i] = s / M[i * ANC + KL];
    }
    return true;
  }

  // ---------- la estrella ----------
  // x = [ln f, ln T, ln r, L/Lesc] en cada punto k = 0..n-1 (centro -> fotosfera)
  class Estrella {
    constructor(op) {
      this.M = this.M0 = op.masa * MSOL; this.eta = op.eta; this.Z = KAP.Z; this.X0 = op.X; this.alfa = op.alfa || 2.065; // calibrado con el Sol
      this.over = op.over === undefined ? (op.masa >= 1.6 ? 0.1 : op.masa <= 1.1 ? 0 : 0.2 * (op.masa - 1.1)) : op.over;
      this.edad = 0; this.dt = 0; this.paso = 0; this.previo = null;
      if (op.semillas) this.desdeSemilla(op.semillas.reduce((a, b) => (Math.abs(Math.log(b.masa / op.masa)) < Math.abs(Math.log(a.masa / op.masa)) ? b : a)));
    }
    composicionInicial() {
      const n = this.n, Z = this.Z, X = this.X0;
      // reparto de metales de Grevesse & Noels (1993), en fraccion de Z
      const f = [X, 3e-5, 1 - X - Z - 3e-5, 0.1733 * Z, 0.0021 * Z, 0.0531 * Z, 0.4823 * Z, 0.0986 * Z, 0.007 * Z, 0.0376 * Z, 0];
      f[10] = 1 - f.slice(0, 10).reduce((a, b) => a + b, 0);
      this.X = f.map((v) => new Float64Array(n).fill(v)); this.f0 = f;
    }
    // Punto de partida: el modelo ya resuelto de masa mas cercana, reescalado por homologia.
    // edadCero() lo relaja despues hasta cumplir las ecuaciones con la masa y composicion pedidas.
    desdeSemilla(s) {
      const n = s.m.length; this.n = n; const f = this.M / MSOL / s.masa, l = Math.log(f);
      this.m = Float64Array.from(s.m, (v) => v * this.M); this.dm = Float64Array.from(s.dm, (v) => v * this.M);
      this.composicionInicial(); this.x = new Float64Array(4 * n); this.Lesc = s.Lesc * Math.pow(f, 3.5);
      for (let k = 0; k < n; k++) {
        const T = s.lnT[k] + 0.3 * l;
        this.x[4 * k + 1] = T; this.x[4 * k + 2] = s.lnr[k] + 0.7 * l; this.x[4 * k + 3] = s.l[k];
        this.x[4 * k] = this.lnfDeP(s.lnP[k] - 0.8 * l, T, k);
      }
    }
    aSemilla() {
      const v = (a, d) => Array.from(a, (z) => +z.toPrecision(d)), n = this.n, c = (j) => Array.from({ length: n }, (_, k) => this.x[4 * k + j]);
      return { masa: +(this.M / MSOL).toFixed(4), Lesc: +this.Lesc.toPrecision(8), m: v(this.m.map((z) => z / this.M), 12), dm: v(this.dm.map((z) => z / this.M), 7),
        lnT: v(c(1), 7), lnr: v(c(2), 8), l: v(c(3), 6), lnP: v(this.F.P.map(Math.log), 7) };
    }
    lnfDeP(lnP, lnT, k) {
      let lo = -60, hi = 12; const o = {};
      if (lnP < Math.log(ARAD / 3) + 4 * lnT + 0.01) lnP = Math.log(ARAD / 3) + 4 * lnT + 0.01;
      for (let i = 0; i < 50; i++) { const c = 0.5 * (lo + hi); eosBase(c, lnT, this.X, k, o); if (Math.log(o.P) > lnP) hi = c; else lo = c; }
      return 0.5 * (lo + hi);
    }
    lnfNewton(lnP, lnT, k, f0) {
      const o = {}; let f = f0;
      for (let i = 0; i < 12; i++) {
        eosBase(f + 1e-4, lnT, this.X, k, o); const p2 = Math.log(o.P);
        eosBase(f, lnT, this.X, k, o); const p = Math.log(o.P), d = (p2 - p) / 1e-4, s = (lnP - p) / d;
        if (!(Math.abs(s) < 2)) break;
        f += s; if (Math.abs(s) < 1e-10) return f;
      }
      return this.lnfDeP(lnP, lnT, k);
    }
    // Fisica en un punto: Q = [lnP, 1/rho, nabla, eps, kappa]
    punto(k, a, b, r, l, Q, o) {
      const X = this.X; eos(a, b, X, k, o); o.radia = k < this.kd || (this.ceDe && !this.ceDe[k]);
      const T = Math.exp(b), kap = opacidad(o.rho, T, X, k); o.kap = kap; o.T = T;
      let e = this.viejo && this.viejo.activo[k] ? this.quemaLocal(k, o.rho, T, false) : energiaNuclear(o.rho, T, X, k); o.en = e; o.enu = neutrinos(o.rho, T, o.ye); e -= o.enu;
      const lnP = Math.log(o.P);
      o.eg = this.viejo ? -o.cp * T * ((b - this.viejo.lnT[k]) - o.nad * (lnP - this.viejo.lnP[k])) / this.dt : 0;
      Q[0] = lnP; Q[1] = 1 / o.rho; Q[3] = e + o.eg; Q[4] = kap;
      Q[2] = gradiente(l * this.Lesc, this.m[k], Math.exp(r), T, o.P, o.rho, o.cp, o.del, kap, o.nad, o);
    }
    // Un modelo converge cuando las correcciones de Newton son despreciables
    resolver(maxIt, suave) {
      const n = this.n, N = 4 * n, x = this.x, M = new Float64Array(N * ANC), b = new Float64Array(N);
      const q = new Float64Array(5 * n), D = new Float64Array(20 * n), Q = new Float64Array(5), o = {};
      AMLT = this.alfa;
      REF = this.refuerzo || 0;
      const inc = [1e-5, 1e-6, 1e-6, 0];
      let ant = Infinity;
      for (let it = 1; it <= maxIt; it++) {
        for (let k = 0; k < n; k++) {
          const i = 4 * k, a = x[i], t = x[i + 1], r = x[i + 2], l = x[i + 3];
          this.punto(k, a, t, r, l, Q, o); for (let j = 0; j < 5; j++) q[5 * k + j] = Q[j];
          const nr0 = o.nrad, cp = o.cp, del = o.del, nad = o.nad, P = o.P, rho = o.rho, T = o.T, kap = o.kap;
          for (let v = 0; v < 2; v++) {
            this.punto(k, v === 0 ? a + inc[0] : a, v === 1 ? t + inc[1] : t, r, l, Q, o);
            for (let j = 0; j < 5; j++) D[20 * k + 5 * v + j] = (Q[j] - q[5 * k + j]) / inc[v];
          }
          inc[3] = 1e-6 * Math.max(Math.abs(l), 1e-7);
          for (let v = 2; v < 4; v++) {
            const g = gradiente((v === 3 ? l + inc[3] : l) * this.Lesc, this.m[k], Math.exp(v === 2 ? r + inc[2] : r), T, P, rho, cp, del, kap, nad, o);
            for (let j = 0; j < 5; j++) D[20 * k + 5 * v + j] = 0;
            D[20 * k + 5 * v + 2] = (g - q[5 * k + 2]) / inc[v];
          }
        }
        M.fill(0);
        const pon = (f, c, v) => { M[f * ANC + c - f + KL] += v; };
        // centro
        { const m = this.m[0], ro = 1 / q[1];
          b[0] = -(x[2] - Math.log(3 * m / (PI4 * ro)) / 3); pon(0, 2, 1); for (let v = 0; v < 2; v++) pon(0, v, -D[5 * v + 1] * ro / 3);
          const s = m / this.Lesc; b[1] = -(x[3] - q[3] * s); pon(1, 3, 1); for (let v = 0; v < 2; v++) pon(1, v, -D[5 * v + 3] * s); }
        for (let k = 0; k < n - 1; k++) {
          const i = 4 * k, f = i + 2, p = 5 * k, z = 5 * (k + 1), dm = this.dm[k];
          const F1 = G * this.m[k] / PI4 * Math.exp(-4 * x[i + 2] - q[p]), F2 = G * this.m[k + 1] / PI4 * Math.exp(-4 * x[i + 6] - q[z]);
          const dP = q[z] - q[p], nb = 0.5 * (q[p + 2] + q[z + 2]);
          b[f] = -(dP + dm * 0.5 * (F1 + F2));
          b[f + 1] = -(x[i + 5] - x[i + 1] - nb * dP);
          const s3 = 3 * dm / PI4 * 0.5 * Math.exp(-3 * x[i + 6]), cer = dm < 1e-2 * this.m[k];
          const D1 = q[p + 1] / PI4 * Math.exp(-3 * x[i + 2]), D2 = q[z + 1] / PI4 * Math.exp(-3 * x[i + 6]);
          const e3 = Math.exp(3 * (x[i + 2] - x[i + 6]));
          b[f + 2] = cer ? -(x[i + 6] - x[i + 2] - dm * 0.5 * (D1 + D2)) : -(1 - e3 - s3 * (q[p + 1] + q[z + 1]));
          const sl = 0.5 * dm / this.Lesc; b[f + 3] = -(x[i + 7] - x[i + 3] - sl * (q[p + 3] + q[z + 3]));
          for (let v = 0; v < 4; v++) {
            const d1 = 20 * k + 5 * v, d2 = d1 + 20, c1 = i + v, c2 = i + 4 + v;
            const lp1 = D[d1], lp2 = D[d2];
            pon(f, c1, -lp1 + dm * 0.5 * F1 * (-lp1 - (v === 2 ? 4 : 0))); pon(f, c2, lp2 + dm * 0.5 * F2 * (-lp2 - (v === 2 ? 4 : 0)));
            pon(f + 1, c1, (v === 1 ? -1 : 0) + nb * lp1 - 0.5 * dP * D[d1 + 2]); pon(f + 1, c2, (v === 1 ? 1 : 0) - nb * lp2 - 0.5 * dP * D[d2 + 2]);
            if (cer) {
              pon(f + 2, c1, (v === 2 ? -1 + 1.5 * dm * D1 : 0) - dm * 0.5 * D1 * D[d1 + 1] / q[p + 1]);
              pon(f + 2, c2, (v === 2 ? 1 + 1.5 * dm * D2 : 0) - dm * 0.5 * D2 * D[d2 + 1] / q[z + 1]);
            } else {
              pon(f + 2, c1, (v === 2 ? -3 * e3 : 0) - s3 * D[d1 + 1]);
              pon(f + 2, c2, (v === 2 ? 3 * e3 + 3 * s3 * (q[p + 1] + q[z + 1]) : 0) - s3 * D[d2 + 1]);
            }
            pon(f + 3, c1, (v === 3 ? -1 : 0) - sl * D[d1 + 3]); pon(f + 3, c2, (v === 3 ? 1 : 0) - sl * D[d2 + 3]);
          }
        }
        // superficie: fotosfera gris de Eddington en tau = 2/3
        { const k = n - 1, i = 4 * k, f = N - 2, p = 5 * k, r = x[i + 2], T = x[i + 1];
          const Ls = PI4 * SIGMA * Math.exp(2 * r + 4 * T) / this.Lesc;
          if (x[i + 3] > 0.05 * Ls) { // forma logaritmica: mucho mas lineal
            b[f] = -Math.log(x[i + 3] / Ls); pon(f, i + 3, 1 / x[i + 3]); pon(f, i + 2, -2); pon(f, i + 1, -4);
          } else { b[f] = -(x[i + 3] / Ls - 1); pon(f, i + 3, 1 / Ls); pon(f, i + 2, -2 * x[i + 3] / Ls); pon(f, i + 1, -4 * x[i + 3] / Ls); }
          const pg = 2 / 3 * G * this.M / q[p + 4] * Math.exp(-2 * r), pr = ARAD / 6 * Math.exp(4 * T), pt = pg + pr;
          b[f + 1] = -(q[p] - Math.log(pt));
          for (let v = 0; v < 2; v++) pon(f + 1, i + v, D[20 * k + 5 * v] + (pg * D[20 * k + 5 * v + 4] / q[p + 4] - (v === 1 ? 4 * pr : 0)) / pt);
          pon(f + 1, i + 2, 2 * pg / pt); }
        if (this.ensayo) return { M, b, N };
        if (!resolverBanda(M, b, N)) return 0;
        // Las correcciones se aplican en (ln P, ln T): el sistema es mucho mas lineal que en ln f
        for (let k = 0; k < n; k++) b[4 * k] = D[20 * k] * b[4 * k] + D[20 * k + 5] * b[4 * k + 1];
        let mx = 0, med = 0, kk = 0;
        for (let i = 0; i < N; i++) { const j = i & 3, v = Math.abs(b[i]) * (j === 0 ? 0.5 : 1); if (!(v < 1e30)) return 0; med += v; if (v > mx) { mx = v; kk = i; } }
        med /= N;
        const tope = suave || 0.5, fac = mx > tope ? tope / mx : 1;
        if (this.traza) console.log(it, mx.toExponential(2), med.toExponential(2), 'k', kk >> 2, 'v', kk & 3, 'fac', fac.toFixed(3));
        for (let k = 0; k < n; k++) {
          const i = 4 * k; for (let j = 1; j < 4; j++) x[i + j] += fac * b[i + j];
          if (this.viejo && this.viejo.activo[k]) this.quemaLocal(k, 1 / q[5 * k + 1], Math.exp(x[i + 1]), true);
          x[i] = this.lnfNewton(q[5 * k] + fac * b[i], x[i + 1], k, x[i]);
        }
        this.its = it;
        if (mx < 1e-4 || (it > 6 && med < 1e-6 && mx < 3e-3)) return it;
        if (it > 12 && !suave && med > ant * 3) return 0;
        ant = Math.min(ant, med);
      }
      return 0;
    }
    // Guarda los perfiles derivados del modelo convergido
    perfil() {
      const n = this.n, x = this.x, Q = new Float64Array(5), o = {}, F = {};
      const nom = ['r', 'T', 'P', 'rho', 'L', 'kap', 'nad', 'nrad', 'nab', 'pp', 'cno', 'he', 'c', 'enu', 'eg', 'psi', 'beta', 'xH', 'pp3', 'cp'];
      for (const s of nom) F[s] = new Float64Array(n);
      for (let k = 0; k < n; k++) {
        const i = 4 * k; this.punto(k, x[i], x[i + 1], x[i + 2], x[i + 3], Q, o);
        F.r[k] = Math.exp(x[i + 2]); F.T[k] = o.T; F.P[k] = o.P; F.rho[k] = o.rho; F.L[k] = x[i + 3] * this.Lesc; F.kap[k] = o.kap;
        F.nad[k] = o.nad; F.nrad[k] = o.nrad; F.nab[k] = o.nab; F.pp[k] = EN[1]; F.cno[k] = EN[2]; F.he[k] = EN[3]; F.c[k] = EN[4];
        F.enu[k] = o.enu; F.eg[k] = o.eg; F.psi[k] = o.psi; F.beta[k] = 1 - o.Prad / o.P; F.xH[k] = o.xH; F.pp3[k] = RAMAS.pp3; F.cp[k] = o.cp;
      }
      F.conv = this.zonasConvectivas(F); this.F = F; return F;
    }
    zonasConvectivas(F) {
      const n = this.n, c = new Uint8Array(n);
      for (let k = 0; k < n; k++) c[k] = F.nrad[k] > F.nad[k] ? 1 : 0;
      if (c[1]) c[0] = 1;
      // penetracion convectiva sobre el nucleo: una fraccion de la escala de presion
      if (c[0] && this.over > 0) {
        let k = 0; while (k < n && c[k]) k++;
        if (k > 2 && k < n - 1 && this.m[k] < 0.9 * this.M) {
          const b = k - 1, r0 = F.r[b], Hp = F.P[b] * r0 * r0 / (F.rho[b] * G * this.m[b]), r1 = r0 + this.over * Math.min(Hp, r0);
          while (k < n && F.r[k] < r1) c[k++] = 2;
        }
      }
      return c;
    }
    // Quema y mezcla durante dt con la estructura actual
    quemar(dt) {
      const n = this.n, F = this.F, X = this.X, Y = new Float64Array(NR), c = new Float64Array(NRE), s = new Float64Array(NRE);
      let k = 0;
      while (k < n) {
        if (!F.conv[k]) {
          if (F.T[k] > 1e6) { coefTasas(F.rho[k], F.T[k], X, k, c); for (let j = 0; j < NR; j++) Y[j] = X[j][k] / A[j]; if (!this.red(Y, c, dt)) return false; this.guarda(Y, k, k); }
          k++; continue;
        }
        let f = k; while (f + 1 < n && F.conv[f + 1]) f++;
        let mt = 0; s.fill(0); Y.fill(0); let xr = 0;
        for (let i = k; i <= f; i++) {
          const w = 0.5 * ((i > 0 ? this.dm[i - 1] : 2 * this.m[0]) + (i < n - 1 ? this.dm[i] : 0)); mt += w;
          for (let j = 0; j < NR; j++) Y[j] += w * X[j][i] / A[j]; xr += w * X[10][i];
          if (F.T[i] > 1e6) { coefTasas(F.rho[i], F.T[i], X, i, c); for (let j = 0; j < NRE; j++) s[j] += w * c[j]; }
        }
        for (let j = 0; j < NR; j++) Y[j] /= mt; for (let j = 0; j < NRE; j++) s[j] /= mt;
        if (!this.red(Y, s, dt)) return false;
        for (let i = k; i <= f; i++) X[10][i] = xr / mt;
        this.guarda(Y, k, f); k = f + 1;
      }
      // la atmosfera radiativa, de masa minima, comparte la composicion de la envoltura convectiva
      let e = n - 1; while (e > 0 && !F.conv[e]) e--;
      if (e > 0 && e < n - 1 && this.M - this.m[e] < 0.05 * this.M) for (let i = e + 1; i < n; i++) for (let j = 0; j < 11; j++) X[j][i] = X[j][e];
      return true;
    }
    // En las capas de quema delgadas el combustible se agota dentro de un mismo paso: hay que
    // resolver T y composicion a la vez. Parte de la composicion previa y devuelve la energia.
    quemaLocal(k, rho, T, fija) {
      const V = this.viejo.X, Y = this._y || (this._y = new Float64Array(NR)), c = this._c || (this._c = new Float64Array(NRE));
      coefTasas(rho, T, this.X, k, c); for (let j = 0; j < NR; j++) Y[j] = V[j][k] / A[j];
      this.red(Y, c, this.dt);
      EN.fill(0);
      for (let j = 0; j < NRE; j++) {
        let q = ritmo(j, c, Y); if (!q) continue;
        q *= REAC[j].Q - (j === 2 ? (6.735 - 0.814) * RAMAS.pp3 * MEV * NA : 0); EN[0] += q;
        const g = REAC[j].g; EN[g === 'pp' ? 1 : g === 'cno' ? 2 : g === 'he' ? 3 : 4] += q;
      }
      reparteAlfas(T, Y[2] * A[2]);
      if (fija) this.guarda(Y, k, k);
      return EN[0];
    }
    // Puntos radiativos donde el combustible cambia de forma apreciable en este paso
    marcarActivos() {
      const n = this.n, a = new Uint8Array(n), c = new Float64Array(NRE), F = this.F;
      for (let k = 0; k < n; k++) {
        if (F.conv[k] || F.T[k] < 4e6) continue;
        coefTasas(F.rho[k], F.T[k] * 1.05, this.X, k, c); const yh = this.X[0][k], ya = this.X[2][k] / 4, dt = this.dt;
        // fraccion de H (via N14 o p+p), He o C consumida
        const h = (3 * c[0] * yh + 2 * (c[5] + c[6]) * this.X[5][k] / 14) * dt, he = (3 * c[8] * ya * ya + c[9] * this.X[3][k] / 12) * dt, cc = 2 * c[13] * this.X[3][k] / 12 * dt;
        if ((yh > 1e-12 && h > 0.01) || (ya > 1e-12 && he > 0.01) || cc > 0.01) a[k] = 1;
        // He3 en equilibrio rapido: su abundancia sigue a la temperatura dentro del paso
        else if (yh > 1e-12 && c[2] * ya * dt > 1 && F.pp[k] > 1e-3 * F.L[n - 1] / this.M) a[k] = 1;
      }
      return a;
    }
    guarda(Y, a, b) {
      let t = 0; for (let j = 0; j < NR; j++) { if (Y[j] < 0) Y[j] = 0; t += Y[j] * A[j]; }
      const q = (1 - this.X[10][a]) / t; for (let i = a; i <= b; i++) for (let j = 0; j < NR; j++) this.X[j][i] = Y[j] * A[j] * q;
    }
    // Euler implicito para la red nuclear, resuelto con Newton
    red(Y, c, dt) {
      const Y0 = Y.slice(), J = new Float64Array(NR * NR), b = new Float64Array(NR);
      let act = false; for (let j = 0; j < NRE; j++) if (c[j] * dt > 1e-14) act = true;
      if (!act) return true;
      for (let it = 0; it < 30; it++) {
        J.fill(0); for (let i = 0; i < NR; i++) { b[i] = Y0[i] - Y[i]; J[i * NR + i] = 1; }
        for (let j = 0; j < NRE; j++) {
          if (!c[j]) continue; const e = REAC[j].ent, cd = c[j] * dt, dl = REAC[j].dl;
          let R, der;
          if (e.length === 3) { R = cd * Y[2] ** 3; der = [[2, 3 * cd * Y[2] * Y[2]]]; }
          else { R = cd * Y[e[0]] * Y[e[1]]; der = [[e[0], cd * Y[e[1]]], [e[1], cd * Y[e[0]]]]; }
          for (const [i, v] of dl) { b[i] += v * R; for (const [q, d] of der) J[i * NR + q] -= v * d; }
        }
        for (let i = 0; i < NR; i++) { // eliminacion gaussiana densa
          let p = i; for (let r = i + 1; r < NR; r++) if (Math.abs(J[r * NR + i]) > Math.abs(J[p * NR + i])) p = r;
          if (p !== i) { for (let q = 0; q < NR; q++) { const t = J[i * NR + q]; J[i * NR + q] = J[p * NR + q]; J[p * NR + q] = t; } const t = b[i]; b[i] = b[p]; b[p] = t; }
          for (let r = i + 1; r < NR; r++) { const f = J[r * NR + i] / J[i * NR + i]; if (!f) continue; for (let q = i; q < NR; q++) J[r * NR + q] -= f * J[i * NR + q]; b[r] -= f * b[i]; }
        }
        let mx = 0;
        for (let i = NR - 1; i >= 0; i--) { let s = b[i]; for (let q = i + 1; q < NR; q++) s -= J[i * NR + q] * b[q]; b[i] = s / J[i * NR + i]; mx = Math.max(mx, Math.abs(b[i]) * A[i]); }
        if (!(mx < 1e6)) return false;
        for (let i = 0; i < NR; i++) Y[i] = Math.max(Y[i] + b[i], 0);
        if (mx < 1e-10) return true;
      }
      return false;
    }
    // Refina donde algo cambia deprisa y quita puntos donde sobra resolucion
    remallar() {
      const n = this.n, F = this.F, x = this.x, dm = this.dm, m = this.m, X = this.X, k0 = [];
      let Lm = 0; for (let k = 0; k < n; k++) Lm = Math.max(Lm, Math.abs(F.L[k]));
      const peso = (a, b) => {
        const s = m[b] - m[a], q = Math.max(Math.log(m[b] / m[a]) / 0.25, Math.min(1, m[b] / this.M * 20) * (s / this.M) / 0.02);
        let w = Math.max(q, Math.abs(Math.log(F.P[b] / F.P[a])) / 0.13, Math.abs(x[4 * b + 1] - x[4 * a + 1]) / 0.05, Math.abs(F.L[b] - F.L[a]) / Lm / 0.04, Math.abs(x[4 * b + 2] - x[4 * a + 2]) / 0.12);
        w = Math.max(w, Math.abs(X[0][b] - X[0][a]) / 0.03, Math.abs(X[2][b] - X[2][a]) / 0.03, Math.abs(X[3][b] - X[3][a]) / 0.05);
        return w;
      };
      const nuevo = []; // [indice, 0] punto existente; [indice, 1] punto medio tras el indice
      let k = 0; nuevo.push([0, 0]); let ult = 0, cambios = 0;
      const compacta = F.r[n - 1] < 3 * RSOL && this.x[4 * n - 3] > Math.log(1.5e4) || F.r[n - 1] < 0.1 * RSOL; // sin envoltura, la fotosfera queda a una masa minuscula de la superficie
      const limite = (compacta ? 1e-22 : 1e-9) * this.M, minimo = (compacta ? 1e-22 : 1e-13) * this.M;
      while (k < n - 1) {
        if (k + 2 < n && ult === k && peso(k, k + 2) < 0.75 && F.conv[k] === F.conv[k + 2] && F.conv[k + 1] === F.conv[k]) { nuevo.push([k + 2, 0]); k += 2; ult = k; cambios++; continue; }
        if (peso(k, k + 1) > 1 && dm[k] > minimo && (dm[k] > limite || k > n - 60)) { nuevo.push([k, 1]); cambios++; }
        k++; nuevo.push([k, 0]); ult = k;
      }
      if (!cambios) return;
      const N = nuevo.length, x2 = new Float64Array(4 * N), m2 = new Float64Array(N), d2 = new Float64Array(N), X2 = X.map(() => new Float64Array(N)), lT = new Float64Array(N), lP = new Float64Array(N);
      for (let i = 0; i < N; i++) {
        const [a, t] = nuevo[i];
        if (!t) { for (let j = 0; j < 4; j++) x2[4 * i + j] = x[4 * a + j]; m2[i] = m[a]; for (let s = 0; s < NS; s++) X2[s][i] = X[s][a]; lT[i] = x[4 * a + 1]; lP[i] = Math.log(F.P[a]); }
        else {
          for (let j = 0; j < 4; j++) x2[4 * i + j] = 0.5 * (x[4 * a + j] + x[4 * a + 4 + j]);
          m2[i] = m[a] + 0.5 * dm[a]; for (let s = 0; s < NS; s++) X2[s][i] = 0.5 * (X[s][a] + X[s][a + 1]);
          lT[i] = x2[4 * i + 1]; lP[i] = 0.5 * Math.log(F.P[a] * F.P[a + 1]);
          x2[4 * i + 2] = Math.log(0.5 * (F.r[a] ** 3 + F.r[a + 1] ** 3)) / 3;
        }
      }
      for (let i = 0; i < N - 1; i++) {
        const [a, t] = nuevo[i], [c, u] = nuevo[i + 1];
        d2[i] = t || u ? 0.5 * dm[a] : c === a + 1 ? dm[a] : dm[a] + dm[a + 1];
      }
      this.n = N; this.x = x2; this.m = m2; this.dm = d2; this.X = X2; this._lT = lT; this._lP = lP;
      for (let i = 0; i < N; i++) if (nuevo[i][1]) x2[4 * i] = this.lnfDeP(lP[i], lT[i], i);
    }
    // Modelo de edad cero en equilibrio termico
    edadCero() {
      this.viejo = null;
      let r = this.resolver(120, 0.15); if (!r) return false;
      for (let i = 0; i < 8; i++) { this.reescalar(); this.perfil(); this.remallar(); r = this.resolver(60, 0.3); if (!r) return false; }
      this.perfil();
      this.dt = 1e-3 * 1e10 * ANIO * this.M / MSOL / Math.max(1e-6, this.F.L[this.n - 1] / LSOL);
      return true;
    }
    reescalar() { let Lm = 0; for (let k = 0; k < this.n; k++) Lm = Math.max(Lm, Math.abs(this.x[4 * k + 3])); const q = Lm; for (let k = 0; k < this.n; k++) this.x[4 * k + 3] /= q; this.Lesc *= q; }
    copia() { return { n: this.n, x: this.x.slice(), m: this.m.slice(), dm: this.dm.slice(), X: this.X.map((a) => a.slice()), F: this.F, edad: this.edad, Lesc: this.Lesc, M: this.M }; }
    recupera(c) { this.n = c.n; this.x = c.x.slice(); this.m = c.m.slice(); this.dm = c.dm.slice(); this.X = c.X.map((a) => a.slice()); this.F = c.F; this.edad = c.edad; this.Lesc = c.Lesc; this.M = c.M; }
    // Viento (masas solares por anio): Reimers (1975) y, en la AGB, Bloecker (1995)
    viento(r) {
      this.agb = r.Yc < 1e-6; // nucleo sin helio
      if (this.eta === 0) return 0;
      const M = this.M / MSOL; if (r.Teff > 8000) return 0;
      let w = 4e-13 * (this.eta === undefined ? 0.45 : this.eta) * r.L * r.R / M;
      if (r.Yc < 1e-3 && r.Xc < 1e-6) w = Math.min(Math.max(w, 4.83e-9 * 4e-13 * (this.M0 < 4 * MSOL ? 0.05 : 0.1) * r.L * r.R / M * Math.pow(this.M0 / MSOL, -2.1) * Math.pow(r.L, 2.7)), 1e-4);
      // Superviento final: cuando a la envoltura le quedan menos de 1,5 masas solares (1,05 de hidrogeno) se toma el ritmo mas alto que se observa
      if (this.agb && this.M0 > 2.3 * MSOL && r.L > 5e3 && r.M * r.MH < 1.05) w = 1e-4;
      return w;
    }
    // Quita masa de la envoltura comprimiendo su coordenada; el nucleo no se toca
    perderMasa(dt) {
      const w = this.viento(this.resumen()) * MSOL / ANIO * dt; this.mdot = w / MSOL / dt * ANIO; if (!(w > 0)) return;
      const n = this.n, X = this.X[0], xs = X[n - 1]; let bx = n - 1, b, mb, f = 0; while (bx > 0 && X[bx] > 0.9 * xs) bx--;
      // se comprime solo la parte mas externa que contenga masa de sobra, para no desplazar las capas finas de debajo
      for (let lT = Math.log(1e5); f < 0.95; lT += 0.7) { b = n - 1; while (b > bx && this.x[4 * b + 1] < lT) b--; mb = this.m[b]; f = 1 - w / (this.M - mb); if (b === bx) break; }
      if (!(f > 0.5)) { this.sinEnvoltura = true; return; }
      for (let k = b; k < n - 1; k++) this.dm[k] *= f; for (let k = b + 1; k < n; k++) this.m[k] = mb + (this.m[k] - mb) * f; this.M = mb + (this.M - mb) * f;
    }
    // En la AGB el manto radiativo que separa la capa de quema de la envoltura contiene muy poca masa: la capa
    // lo atraviesa entero en pocos anios. La malla avanza con la capa, de modo que ese manto no se rehace en cada paso.
    seguirCapa(dt, r) {
      if (!(r.Yc < 1e-6 && this.M0 < 8 * MSOL && r.Lcno > 0.5 * r.L && r.L > 300)) return;
      const n = this.n, X = this.X[0], xs = X[n - 1], T = (k) => this.x[4 * k + 1]; let d = r.Lcno * LSOL * dt / (6.1e18 * xs), a = n - 1, c, b;
      while (a > 0 && X[a] > 0.95 * xs) a--; a++; while (a < n && T(a) > Math.log(this.M0 > 4 * MSOL ? 6e7 : 3e7)) a++; c = a; while (c < n - 1 && T(c) > Math.log(8e6) && (this.M0 > 2.3 * MSOL || !this.F.conv[c])) c++;
      b = n - 1; while (b > c && T(b) < Math.log(1.2e5)) b--;
      const u = this.m[c] - this.m[a], v = this.M - this.m[b]; if (!(u > 0) || b <= c || v <= 0) return; d = Math.min(d, 0.1 * u, 0.1 * v);
      for (let k = a; k < c; k++) this.dm[k] *= 1 + d / u; for (let k = b; k < n - 1; k++) this.dm[k] *= 1 - d / v;
      const ma = this.m[a], mb = this.m[b]; for (let k = a + 1; k < n; k++) this.m[k] = k <= c ? ma + (this.m[k] - ma) * (1 + d / u) : k <= b ? this.m[k] + d : mb + d + (this.m[k] - mb) * (1 - d / v);
    }
    // Un paso de evolucion. Devuelve false si no logra avanzar.
    avanzar() {
      FHE = this.sinPulsos ? 0 : 1; const c = this.copia(), a = this.resumen(); this.destello = a.Lhe > 10 * a.L;
      if (!this.sinPulsos && this.M0 < 8 * MSOL && a.Yc < 1e-6 && a.Lhe < 0.02 * a.L && a.L > 300 && a.Lcno > 0.8 * a.L) { this.sinPulsos = true; FHE = 0; }
      for (let intento = 0; intento < 14; intento++) {
        this.recupera(c); this._lT = null;
        this.reescalar(); this.remallar();
        const n = this.n, lT = this._lT || new Float64Array(n), lP = this._lP || new Float64Array(n);
        if (!this._lT) for (let k = 0; k < n; k++) { lT[k] = this.x[4 * k + 1]; lP[k] = Math.log(this.F.P[k]); }
        // bajo una capa de helio en ignicion la temperatura crece hacia fuera: ahi no puede haber conveccion
        this.kd = 0; if (a.Yc > 0.05 && a.Tm > 1.02 * a.Tc) { let km = 0; for (let k = 1; k < n; k++) if (this.x[4 * k + 1] > this.x[4 * km + 1]) km = k; this.kd = km - 1; }
        this.ceDe = null; this.viejo = null; this.perfil();
        if (this.destello) { // en pasos de segundos solo se admite conveccion junto a la zona ya convectiva
          const v = this.F.conv, q = new Uint8Array(n); let a0 = -1;
          for (let k = this.kd; k < n; k++) if (v[k] && (this.F.L[k] > 100 * LSOL)) for (let j = Math.max(this.kd, k - 4); j <= Math.min(n - 1, k + 5); j++) q[j] = 1;
          for (let k = 0; k < n; k++) if (this.X[0][k] > 0.05) q[k] = 1;
          this.ceDe = q; this.perfil(); }
        const viejo = { lnT: lT, lnP: lP, X: this.X.map((a) => a.slice()), activo: this.marcarActivos() };
        const lnPm = lP.slice();
        this.perderMasa(this.dt); this.seguirCapa(this.dt, a);
        let ok = this.quemar(this.dt);
        this.viejo = viejo;
        if (ok) { // la composicion ha cambiado: rehacer ln f para conservar la presion
          for (let k = 0; k < n; k++) this.x[4 * k] = this.lnfDeP(lnPm[k], this.x[4 * k + 1], k);
          ok = this.resolver(25) > 0;
        }
        if (ok) {
          this.edad = c.edad + this.dt; this.perfil();
          const b = this.resumen(), dc = this.cambio(a, b);
          if (dc < 2.5 && isFinite(dc)) {
            if (this.agb && this.M0 > 2.3 * MSOL) this.refuerzo = Math.min(1, (this.refuerzo || 0) + Math.min(0.02, this.dt / ANIO / 50));
            this.paso++; this.dtHecho = this.dt;
            this.dt *= Math.min(1.4, Math.max(0.5, 1 / Math.max(dc, 0.05))) * (this.its > 18 ? 0.7 : 1);
            return true;
          }
        }
        this.dt *= 0.4;
      }
      this.recupera(c); this.viejo = null; return false;
    }
    // Donde se detiene el calculo, y por que
    fin(r) {
      const inter = this.M0 < 8 * MSOL;
      if (inter && r.Yc < 1e-6 && r.R < 0.03 && r.L < 2e-4) return 'enana-blanca';
      // La envoltura se vuelve inestable y deja de haber un modelo en equilibrio (Lau y otros 2012)
      if (inter && this.M0 > 3.4 * MSOL && this.agb && r.Teff < 4500 && r.M * r.MH < 0.04 && this.dt < 0.15 * ANIO) return 'envoltura-inestable';
      if (inter && r.Yc > 0.5 && r.Xc < 1e-6 && r.R < 0.05 && r.L < 1e-2) return 'enana-helio';
      if (!inter && r.Yc < 1e-6 && r.psi > 12 && r.Tc < 6e8) return 'carbono-degenerado';
      if (r.Yc < 1e-6 && r.psi > 2.5 && r.Cc > 0.05 && r.Lc > 0.05 * r.L) return 'carbono-descentrado';
      if (!inter && r.Yc < 1e-6 && r.Cc < 2e-3) return 'carbono-agotado';
      if (r.Tc > 1.05e9) return 'neon';
      return '';
    }
    // Estado completo, para interrumpir un calculo y seguirlo despues
    estado() { return { ...this.copia(), F: null, dt: this.dt, paso: this.paso, M0: this.M0, sinPulsos: this.sinPulsos, refuerzo: this.refuerzo }; }
    retoma(d) { this.M0 = d.M0; this.sinPulsos = d.sinPulsos; this.refuerzo = d.refuerzo || 0; FHE = d.sinPulsos ? 0 : 1; this.recupera(d); this.viejo = null; this.perfil(); this.dt = d.dt; this.paso = d.paso; }
    fase(r) {
      if (r.Xc > 1e-3) return 'secuencia';
      if (r.Yc > 0.98 * (1 - this.Z) - 0.02 || (r.Lhe < 0.02 * r.L && r.Yc > 0.5)) return 'capa-h';
      if (r.Yc > 1e-3) return 'helio';
      if (r.Lc > 0.05 * Math.max(r.L, r.Lnu) || (r.Tc > 6e8 && r.Cc > 1e-3)) return 'carbono';
      return r.Cc < 0.01 ? 'neon' : 'capa-he';
    }
    // Instantanea ligera del modelo (como mucho maxP puntos) para dibujarla o guardarla
    foto(maxP) {
      const n = this.n, F = this.F, r = this.resumen(), N = Math.min(n, maxP || 240), ix = [];
      for (let i = 0; i < N; i++) ix.push(Math.round(i * (n - 1) / (N - 1)));
      const c = (f) => Float32Array.from(ix, f), lg = (a) => c((k) => Math.log10(Math.max(a[k], 1e-30))), R = F.r[n - 1];
      return { r, fase: this.fase(r), q: Float64Array.from(ix, (k) => this.m[k] / this.M), x: c((k) => F.r[k] / R), lT: lg(F.T), lrho: lg(F.rho), lP: lg(F.P), lkap: lg(F.kap),
        L: c((k) => F.L[k] / LSOL), pp: c((k) => F.pp[k]), cno: c((k) => F.cno[k]), he: c((k) => F.he[k]), c: c((k) => F.c[k]), enu: c((k) => F.enu[k]),
        conv: Uint8Array.from(ix, (k) => F.conv[k]), X: this.X.slice(0, NR).map((a) => c((k) => a[k])) };
    }
    cambio(a, b) {
      const l = (u, v, t) => Math.abs(Math.log(u / v)) / t;
      let c = Math.max(l(a.Tc, b.Tc, 0.03), l(a.rhoc, b.rhoc, 0.1), l(a.L, b.L, FHE ? 0.06 : 0.3), l(a.Teff, b.Teff, FHE ? 0.03 : 0.1), Math.abs(a.Xc - b.Xc) / 0.02, Math.abs(a.Yc - b.Yc) / 0.025, Math.abs(a.Cc - b.Cc) / 0.025);
      if (b.Xc > 1e-5) c = Math.max(c, l(a.Xc, b.Xc, 0.35));
      if (b.Xc < 1e-3 && b.Yc > 1e-3) c = Math.max(c, l(a.Yc, b.Yc, 0.3));
      if (b.Yc < 1e-3 && b.Cc > 1e-3) c = Math.max(c, l(a.Cc, b.Cc, 0.3));
      if (b.Lhe > 0.02 * b.L && a.Lhe > 0) c = Math.max(c, l(a.Lhe, b.Lhe, 0.35));
      if (b.Xc < 1e-6 && this.M0 < 2.3 * MSOL && b.L > 30) c = Math.max(c, Math.abs(a.MHe - b.MHe) / 0.0005);
      c = Math.max(c, l(a.Tm, b.Tm, 0.03), l(a.M, b.M, 0.01));
      return Math.max(c, Math.abs(a.MH - b.MH) / 0.006, Math.abs(a.MHe - b.MHe) / 0.012);
    }
    resumen() {
      const n = this.n, F = this.F, X = this.X, s = n - 1; let MH = 0, MHe = 0, pp = 0, cno = 0, he = 0, cc = 0, nu = 0, gr = 0;
      for (let k = 0; k < n; k++) {
        const w = 0.5 * ((k > 0 ? this.dm[k - 1] : 2 * this.m[0]) + (k < s ? this.dm[k] : 0));
        MH += w * X[0][k]; MHe += w * X[2][k]; pp += w * F.pp[k]; cno += w * F.cno[k]; he += w * F.he[k]; cc += w * F.c[k]; nu += w * F.enu[k]; gr += w * F.eg[k];
      }
      let Tm = 0, km = 0; for (let k = 0; k < n; k++) if (F.T[k] > Tm) { Tm = F.T[k]; km = k; }
      return { edad: this.edad / ANIO, n, M: this.M / MSOL, Tm, qm: this.m[km] / this.M, mdot: this.mdot || 0, Tc: F.T[0], rhoc: F.rho[0], Pc: F.P[0], psi: F.psi[0], L: F.L[s] / LSOL, R: F.r[s] / RSOL, Teff: F.T[s],
        Xc: X[0][0], Yc: X[2][0], Cc: X[3][0], Oc: X[6][0], MH: MH / this.M, MHe: MHe / this.M, Lpp: pp / LSOL, Lcno: cno / LSOL, Lhe: he / LSOL, Lc: cc / LSOL, Lnu: nu / LSOL, Lg: gr / LSOL };
    }
  }

  // Cuanto ha cambiado la estrella entre dos resumenes: con 1 o mas merece la pena guardar otra instantanea
  function salto(a, b) {
    const l = (k, t) => Math.abs(Math.log(b[k] / a[k])) / t, d = (k, t) => Math.abs(b[k] - a[k]) / t;
    return l('R', 0.07) + l('L', 0.12) + l('Teff', 0.05) + l('Tc', 0.06) + l('rhoc', 0.25) + l('M', 0.03) + d('Xc', 0.05) + d('Yc', 0.05) + d('Cc', 0.1) + d('MH', 0.02) + d('MHe', 0.02) + (Math.max(a.Lhe, b.Lhe) > 3 * b.L ? Math.min(Math.abs(Math.log((b.Lhe + 1) / (a.Lhe + 1))) / 1.5, 3) : 0);
  }

  return { Estrella, salto, cargarNuclear, cargarOpacidad, eosBase, eos, opacidad, energiaNuclear, coefTasas, neutrinos, ESP, A, ZN, REAC, NS, EN, RAMAS,
    cte: { G, C, KB, NA, ARAD, SIGMA, MSOL, RSOL, LSOL, ANIO, MEV, LAMC3, MEC2, ME, H } };
});
