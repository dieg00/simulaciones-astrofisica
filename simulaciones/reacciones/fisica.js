/* Física de las reacciones nucleares. Sin dependencias; funciona en el navegador y en Node.
 *
 *   1. tunel():  resuelve la ecuación de Schrödinger radial (l = 0) para dos núcleos que chocan
 *                contra su barrera de Coulomb y devuelve |psi|² y la probabilidad de atravesarla.
 *   2. gamow():  pico de Gamow: energía a la que ocurren casi todas las reacciones no resonantes.
 *   3. tasa():   N_A<sigma v> publicada (JINA REACLIB).
 *   4. Red:      red de reacciones a T y rho constantes, integrada con un método implícito.
 *
 * Unidades: energías en MeV, distancias en fm, T en K, rho en g/cm³, tiempos en s.
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) { require('./datos.js'); module.exports = fabrica(globalThis.DATOS); }
  else raiz.Fisica = fabrica(raiz.DATOS);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';
  const HC = 197.3269804, E2 = 1.43996448, U = 931.49410242, KB = 8.617333262e-11; // MeV fm, MeV fm, MeV, MeV/K
  const ME = 0.51099895, NA = 6.02214076e23, MEV_ERG = 1.602176634e-6, POZO = 40, ANIO = 3.15576e7;
  const N = D.nucleos;

  const masa = n => n === 'e' ? ME : N[n].A * U + N[n].d - N[n].Z * ME; // masa nuclear, MeV
  const enlace = n => (N[n].Z * N.p.d + (N[n].A - N[n].Z) * N.n.d - N[n].d) / N[n].A; // MeV por nucleón
  // Energía liberada con masas atómicas: incluye ya la aniquilación de los positrones.
  const Q = (r, p) => r.reduce((s, n) => s + N[n].d, 0) - p.reduce((s, n) => s + N[n].d, 0);

  // ---------- barrera de Coulomb ----------
  function pareja(a, b) {
    const m1 = masa(a), m2 = masa(b), mu = m1 * m2 / (m1 + m2), zz = N[a].Z * N[b].Z;
    const R = 1.3 * (Math.cbrt(N[a].A) + Math.cbrt(N[b].A)); // distancia a la que se tocan
    return { mu, zz, R, alto: E2 * zz / R, EG: 2 * mu * (Math.PI * zz * E2 / HC) ** 2 };
  }
  const V = (c, r) => r < c.R ? -POZO : E2 * c.zz / r;
  const dospieta = (c, E) => Math.sqrt(c.EG / E);

  /* Se parte de dentro (r = R) con una onda que solo entra, exp(-iKr), y se integra hacia fuera.
   * Bajo la barrera la solución crece en ese sentido, así que el cálculo es estable. Lejos se separa
   * la onda incidente de la reflejada y se obtiene P = flujo que entra / flujo incidente. */
  function tunel(c, E) {
    const f = 2 * c.mu / HC ** 2, K = Math.sqrt(f * (E + POZO)), k0 = Math.sqrt(f * E), rc = E2 * c.zz / E;
    const fin = Math.max(6 * rc, 14 / k0, 3 * c.R);
    const g = r => f * (E2 * c.zz / r - E);
    let r = c.R, y = [1, 0, 0, -K]; // Re u, Im u, Re u', Im u'
    const rs = [r], us = [1], res = [1], ims = [0], d = (r, y) => { const q = g(r); return [y[2], y[3], q * y[0], q * y[1]]; };
    const mas = (y, k, h) => y.map((v, i) => v + h * k[i]);
    while (r < fin) {
      const h = Math.min(0.03 * r, 0.09 / Math.sqrt(Math.abs(g(r)) + 1e-12), 0.09 / k0);
      const a = d(r, y), b = d(r + h / 2, mas(y, a, h / 2)), e = d(r + h / 2, mas(y, b, h / 2)), w = d(r + h, mas(y, e, h));
      y = y.map((v, i) => v + h / 6 * (a[i] + 2 * b[i] + 2 * e[i] + w[i]));
      r += h; rs.push(r); us.push(y[0] ** 2 + y[1] ** 2); res.push(y[0]); ims.push(y[1]);
    }
    const k = Math.sqrt(-g(r)), dk = f * E2 * c.zz / r ** 2 / (2 * k), s = Math.sqrt(k), t = dk / (2 * k);
    const ar = 0.5 * (y[0] * s - (y[3] + t * y[1]) / s), ai = 0.5 * (y[1] * s + (y[2] + t * y[0]) / s);
    const A2 = ar * ar + ai * ai;
    const n = Math.sqrt(k0 / A2);
    return { P: K / A2, re: res.map(u => u * n), im: ims.map(u => u * n), r: rs, psi2: us.map(u => u * k0 / A2), rc, fin, dospieta: dospieta(c, E) };
  }

  function gamow(c, T) {
    const kT = KB * T;
    if (!c.zz) return { E0: 1.5 * kT, ancho: 2 * kT, kT };
    const E0 = (Math.sqrt(c.EG) * kT / 2) ** (2 / 3);
    return { E0, ancho: 4 * Math.sqrt(E0 * kT / 3), kT };
  }

  // ---------- tasas ----------
  function sumaSets(t, T, rhoYe) {
    const T9 = T / 1e9, c = Math.cbrt(T9), l = Math.log(T9); let s = 0;
    for (const { a, ec } of t.s) {
      const e = a[0] + a[1] / T9 + a[2] / c + a[3] * c + a[4] * T9 + a[5] * T9 * c * c + a[6] * l;
      s += Math.exp(Math.min(e, 300)) * (ec ? rhoYe : 1);
    }
    return s;
  }
  const tasa = (id, T, rhoYe = 1) => sumaSets(D.tasas[id], T, rhoYe);
  const fact = n => n < 2 ? 1 : n * fact(n - 1);
  const cuenta = a => a.reduce((o, n) => (o[n] = (o[n] || 0) + 1, o), {});

  // Energía media que se llevan los neutrinos, MeV por reacción
  const NU = { 'p p>d': 0.267, 'be7>li7': 0.814, 'b8>he4 he4': 6.7, 'n13>c13': 0.706, 'o15>n15': 0.996, 'f17>o17': 0.998, 'f18>o18': 0.38 };

  /* Vida media de un núcleo `n` frente a la reacción `id`; X son las fracciones de masa de sus compañeros. */
  function vida(id, n, T, rho, X, ye) {
    const t = D.tasas[id], c = cuenta(t.r); let v = tasa(id, T, rho * ye) * rho ** (t.r.length - 1);
    for (const j in c) v *= (j === n ? c[j] * (X[j] / N[j].A) ** (c[j] - 1) : (X[j] / N[j].A) ** c[j]) / fact(c[j]);
    return 1 / v;
  }

  // ---------- red de reacciones ----------
  const ESP = D.red, NE = ESP.length, ix = Object.fromEntries(ESP.map((n, i) => [n, i]));
  const REACS = Object.entries(D.tasas).filter(([, t]) => t.red).map(([id, t]) => {
    const cr = cuenta(t.r), cp = cuenta(t.p), d = new Map();
    for (const n in cr) d.set(ix[n], -cr[n]);
    for (const n in cp) d.set(ix[n], (d.get(ix[n]) || 0) + cp[n]);
    let sim = 1; for (const n in cr) sim *= fact(cr[n]);
    const gordo = l => l.reduce((a, b) => N[b].A > N[a].A ? b : a);
    return { id, t, ent: t.r.map(n => ix[n]), d: [...d].filter(e => e[1]), sim, de: ix[gordo(t.r)], a: ix[gordo(t.p)], nu: NU[id] || 0 };
  });

  function lu(A, n) {
    const p = new Int32Array(n);
    for (let c = 0; c < n; c++) {
      let m = c; for (let i = c + 1; i < n; i++) if (Math.abs(A[i * n + c]) > Math.abs(A[m * n + c])) m = i;
      p[c] = m;
      if (m !== c) for (let j = 0; j < n; j++) { const t = A[c * n + j]; A[c * n + j] = A[m * n + j]; A[m * n + j] = t; }
      for (let i = c + 1; i < n; i++) { const f = A[i * n + c] /= A[c * n + c]; if (f) for (let j = c + 1; j < n; j++) A[i * n + j] -= f * A[c * n + j]; }
    }
    return p;
  }
  function resuelve(A, p, b, n) {
    for (let i = 0; i < n; i++) { const t = b[i]; b[i] = b[p[i]]; b[p[i]] = t; }
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) b[i] -= A[i * n + j] * b[j];
    for (let i = n - 1; i >= 0; i--) { for (let j = i + 1; j < n; j++) b[i] -= A[i * n + j] * b[j]; b[i] /= A[i * n + i]; }
    return b;
  }

  class Red {
    constructor(T, rho, X) {
      this.T = T; this.rho = rho; this.Y = new Float64Array(NE);
      let s = 0; for (const n in X) s += X[n];
      for (const n in X) this.Y[ix[n]] = X[n] / s / N[n].A;
    }
    ye(Y) { let s = 0; for (let i = 0; i < NE; i++) s += Y[i] * N[ESP[i]].Z; return s; }
    prepara(Y) {
      const ry = this.rho * this.ye(Y);
      this.k = REACS.map(r => sumaSets(r.t, this.T, ry) * this.rho ** (r.ent.length - 1) / r.sim);
    }
    flujos(Y) { return REACS.map((r, i) => { let v = this.k[i]; for (const e of r.ent) v *= Y[e]; return v; }); }
    // un paso de Euler linealmente implícito: (1/h - J) dY = f
    paso(Y, h) {
      const J = new Float64Array(NE * NE), f = new Float64Array(NE);
      for (let i = 0; i < REACS.length; i++) {
        const r = REACS[i], e = r.ent, k = this.k[i]; let v = k; for (const j of e) v *= Y[j];
        for (const [a, c] of r.d) f[a] += c * v;
        for (let q = 0; q < e.length; q++) { let g = k; for (let j = 0; j < e.length; j++) if (j !== q) g *= Y[e[j]]; for (const [a, c] of r.d) J[a * NE + e[q]] -= c * g; }
      }
      for (let i = 0; i < NE; i++) J[i * NE + i] += 1 / h;
      const p = lu(J, NE), d = resuelve(J, p, f, NE);
      return Y.map((y, i) => y + d[i]);
    }
    foto(t, Y, E) {
      const fl = this.flujos(Y); let q = 0, nu = 0;
      REACS.forEach((r, i) => { nu += r.nu * fl[i]; for (const [a, c] of r.d) q -= c * fl[i] * N[ESP[a]].d; });
      return { t, Y: Float64Array.from(Y), fl: Float64Array.from(fl), eps: (q - nu) * NA * MEV_ERG, nu: nu * NA * MEV_ERG, E };
    }
    energia(Y0, Y) { let s = 0; for (let i = 0; i < NE; i++) s += (Y0[i] - Y[i]) * N[ESP[i]].d; return s * NA * MEV_ERG; } // erg/g
    evoluciona(tFin = 1e11 * ANIO, tol = 1e-3) {
      let Y = this.Y, t = 0, h = 1e-6; const Y0 = Y.slice(), fotos = [];
      this.prepara(Y); fotos.push(this.foto(0, Y, 0));
      for (let n = 0; n < 6000 && t < tFin; n++) {
        this.prepara(Y);
        h = Math.min(h, tFin - t);
        const a = this.paso(Y, h), m = this.paso(this.paso(Y, h / 2), h / 2); let err = 0;
        for (let i = 0; i < NE; i++) err = Math.max(err, Math.abs(m[i] - a[i]) / (Math.abs(Y[i]) + 1e-7));
        if (!(err < 4 * tol)) { h *= Math.max(0.15, 0.8 * Math.sqrt(tol / err) || 0.15); continue; }
        Y = m.map((v, i) => Math.max(0, 2 * v - a[i])); t += h;
        fotos.push(this.foto(t, Y, this.energia(Y0, Y)));
        h *= Math.min(2.5, 0.85 * Math.sqrt(tol / (err + 1e-12)));
      }
      return fotos;
    }
  }

  return { D, N, HC, E2, U, KB, ME, NA, ANIO, POZO, NU, ESP, ix, REACS, Red, masa, enlace, Q, pareja, V, tunel, gamow, dospieta, tasa, vida };
});
