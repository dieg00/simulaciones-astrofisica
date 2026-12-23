/* Evolucion lenta de dos cuerpos que se deforman y se frenan: la marea va retrasada un tiempo fijo.
 * Modelo de retraso constante (Hut 1981), en la forma de Leconte et al. (2010) para giros perpendiculares a la orbita.
 * El momento angular total se conserva por construccion: lo que pierde un giro lo gana la orbita. SI. */
export const G = 6.6743e-11, ANO = 3.15576e7, MA = ANO * 1e6, MT = 5.9722e24, RT = 6.371e6;
const f = (e) => { const x = e * e, u = 1 - x; return { na: (1 + 15.5 * x + 255 / 8 * x * x + 185 / 16 * x ** 3 + 25 / 64 * x ** 4) / u ** 7.5, n: (1 + 7.5 * x + 45 / 8 * x * x + 5 / 16 * x ** 3) / u ** 6, o: (1 + 3 * x + 3 / 8 * x * x) / u ** 4.5, oe: (1 + 1.5 * x + x * x / 8) / u ** 5, ne: (1 + 15 / 4 * x + 15 / 8 * x * x + 5 / 64 * x ** 3) / u ** 6.5 }; };
export const orbital = (a, M) => Math.sqrt(G * M / a ** 3);
/* c: {m, r, i (C/mr2), k (k2 por el retraso, s)}; e: {a, e, w: [giro1, giro2]} */
const K = (c, o, a, n) => 1.5 * c.k * G * o.m * o.m * c.r ** 5 / a ** 6 * n * n;
export const calor = (c, o, a, e, w) => { const n = orbital(a, c.m + o.m), q = f(e), x = w / n; return 2 * K(c, o, a, n) * (q.na - 2 * q.n * x + q.o * x * x); };
/* Velocidad de cambio del semieje mayor, m/s */
export const da = (c, o, a, e, w) => { const n = orbital(a, c.m + o.m), q = f(e); return 4 * a * a / (G * c.m * o.m) * K(c, o, a, n) * (q.n * w / n - q.na); };
/* Giro al que tiende un cuerpo: el de la orbita si es circular, algo mas rapido si no */
export const giroFinal = (a, e, M) => { const q = f(e); return orbital(a, M) * q.n / q.o; };
export function evoluciona(A, B, ini, { tf, amin = 0, fijaE = false, log = false, pot = 1, n: NM = 900 }) {
  const C = [A, B], I = C.map((c) => c.i * c.m * c.r * c.r), M = A.m + B.m, mu = A.m * B.m / M, w = [...ini.w]; let { a, e } = ini, t = 0; const R = { t: [], a: [], e: [], w1: [], w2: [], q1: [], q2: [], fin: '' };
  const L0 = mu * Math.sqrt(G * M * a * (1 - e * e)) + I[0] * w[0] + I[1] * w[1], anota = () => { R.t.push(t); R.a.push(a); R.e.push(e); R.w1.push(w[0]); R.w2.push(w[1]); R.q1.push(calor(A, B, a, e, w[0])); R.q2.push(calor(B, A, a, e, w[1])); };
  const tl = (j) => log ? log * ((tf / log) ** (j / NM)) : tf * (j / NM) ** pot; let j = 1; anota(); let pasos = 0;
  while (t < tf && pasos++ < 400000) {
    const n = orbital(a, M), q = f(e), k = [K(A, B, a, n), K(B, A, a, n)], g = k.map((v, i) => 2 * v * q.o / (n * n * I[i])), we = n * q.n / q.o; // dw/dt = -g (w - we)
    let te = 0; for (let i = 0; i < 2; i++) te += 22 * a / (G * A.m * B.m) * k[i] * (q.oe * w[i] / n - 18 / 11 * q.ne); // (de/dt)/e
    let ta = 0; for (let i = 0; i < 2; i++) ta += 4 * a / (G * A.m * B.m) * k[i] * (q.n * w[i] / n - q.na);
    let h = Math.min(0.004 / (Math.abs(ta) + 1e-40), e > 1e-6 && !fijaE ? 0.01 / (Math.abs(te) + 1e-40) : 1e40);
    for (let i = 0; i < 2; i++) { const dw = Math.abs(w[i] - we); if (dw > 0.002 * we && g[i] > 0) h = Math.min(h, 0.01 * Math.max(Math.abs(w[i]), we) / (g[i] * dw)); }
    const meta = Math.min(tl(j), tf); let marca = false; if (t + h >= meta) { h = meta - t; marca = true; }
    const w0 = [...w]; for (let i = 0; i < 2; i++) w[i] = we + (w[i] - we) * Math.exp(-g[i] * h);
    if (!fijaE) { e *= Math.exp(te * h); if (e > 0.95) e = 0.95; const L = L0 - I[0] * w[0] - I[1] * w[1]; a = (L / mu) ** 2 / (G * M * (1 - e * e)); } else a *= Math.exp((4 * a / (G * A.m * B.m)) * k[0] * (q.n * w0[0] / n - q.na) * h * (fijaE === 'todo' ? 0 : 1));
    t = marca ? meta : t + h; if (marca) { anota(); while (tl(j) <= t && j <= NM) j++; }
    if (a * (1 - e) < amin) { anota(); R.fin = 'choque'; break; }
  }
  R.pasos = pasos; return R;
}

/* --- casos --- */
const HORA = 3600, DIA = 86400, giro = (T) => 2 * Math.PI / T;
export const TIERRA = { nombre: 'Tierra', m: MT, r: RT, i: 0.3307 }, LUNA = { nombre: 'Luna', m: 7.346e22, r: 1.7374e6, i: 0.3929, k: 0.024 / (38 * 2.6617e-6) };
export const HOY = { a: 3.844e8, w: giro(86164.1) }, RETROCESO = 0.0383; // m/ano, laser lunar (Williams y Boggs 2016)
/* k2 por el retraso que explica el alejamiento medido hoy */
TIERRA.k = RETROCESO / ANO / da({ ...TIERRA, k: 1 }, LUNA, HOY.a, 0, HOY.w);
const LT = (a, w) => LUNA.m * TIERRA.m / (LUNA.m + TIERRA.m) * Math.sqrt(G * (MT + LUNA.m) * a) + TIERRA.i * MT * RT * RT * w;
/* Giro de la Tierra que hace falta para que el momento angular sea el de hoy */
export const giroTierra = (a) => (LT(HOY.a, HOY.w) - LT(a, 0)) / (TIERRA.i * MT * RT * RT);
const MARTE = { nombre: 'Marte', m: 6.4171e23, r: 3.3895e6, i: 0.3644 }, FOBOS = { nombre: 'Fobos', m: 1.066e16, r: 1.11e4, i: 0.4, k: 1 }; const wM = giro(88642.66), aF = 9.376e6;
MARTE.k = 0.169 / 93.68 / (2 * (orbital(aF, MARTE.m) - wM)); // Lainey et al. 2020
const PLUTON = { nombre: 'Plutón', m: 870.3e9 / G, r: 1.153e6, i: 0.328, k: 0.058 * 600 }, CARONTE = { nombre: 'Caronte', m: 101.4e9 / G, r: 6.06e5, i: 0.4, k: 118 }; // la de Caronte, para que A = 10 y la excentricidad no se dispare: Cheng, Lee y Peale 2014
const JUPITER = { nombre: 'Júpiter', m: 1.8982e27, r: 6.9911e7, i: 0.2756 }, IO = { nombre: 'Ío', m: 8.9319e22, r: 1.8216e6, i: 0.3782 }, aI = 4.217e8, nI = orbital(aI, JUPITER.m + IO.m);
IO.k = 0.015 / nI; JUPITER.k = 1.102e-5 / (2 * (giro(35729.7) - nI)); // Lainey et al. 2009
const PROXIMA = { nombre: 'Próxima Centauri', m: 0.123 * 1.98841e30, r: 0.141 * 6.957e8, i: 0.2, k: 0 }, PROXB = { nombre: 'Próxima b', m: 1.27 * MT, r: 1.08 * RT, i: 0.33, k: TIERRA.k }; // Ribas et al. 2016
export const CASOS = {
  futura: { nombre: 'La Tierra y la Luna, desde hoy', A: TIERRA, B: LUNA, a: HOY.a, e: 0.0549, w: [HOY.w, 2.6617e-6], tf: 1e6 * MA, log: 100 * MA, sinE: true, sol: 7600 },
  pasada: { nombre: 'La Luna, desde su formación', A: TIERRA, B: LUNA, a: 4 * RT, e: 0, w: [giroTierra(4 * RT), giro(6 * HORA)], tf: 4430 * MA, pot: 5, historia: true },
  fobos: { nombre: 'Fobos cae hacia Marte', A: MARTE, B: FOBOS, a: aF, e: 0, w: [wM, orbital(aF, MARTE.m)], tf: 120 * MA },
  pluton: { nombre: 'Plutón y Caronte se enfrentan', A: PLUTON, B: CARONTE, a: 4 * PLUTON.r, e: 0.2, w: [giro(3.15 * HORA), 2 * orbital(4 * PLUTON.r, PLUTON.m + CARONTE.m)], tf: 10 * MA, log: 10 * ANO },
  io: { nombre: 'Ío se calienta junto a Júpiter', A: JUPITER, B: IO, a: aI, e: 0.0041, w: [giro(35729.7), nI], tf: 0.6 * MA, fijaE: true },
  proxima: { nombre: 'Un planeta junto a una enana roja', A: PROXIMA, B: PROXB, a: 0.0485 * 1.495978707e11, e: 0, w: [giro(83 * DIA), giro(24 * HORA)], tf: 4800 * MA, log: 1000 * ANO },
};
/* Disipacion media que lleva la Luna desde su formacion hasta la distancia de hoy en 4430 millones de anos */
let fPas = 0; export function factorPasado() { if (fPas) return fPas; let lo = 0.1, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2, c = CASOS.pasada, r = evoluciona({ ...c.A, k: c.A.k * m }, c.B, c, { tf: c.tf, pot: c.pot, n: 10 }); if (r.a.at(-1) > HOY.a) hi = m; else lo = m; } return fPas = (lo + hi) / 2; }
export function calcula(id, { disip = 1, masa = 1, dist = 1, exc = null, dia = null, suelta = false } = {}) {
  const c = CASOS[id], fd = disip * (c.historia ? factorPasado() : 1), A = { ...c.A, k: c.A.k * fd }, B = { ...c.B, k: c.B.k * disip, m: c.B.m * masa }, a = c.a * dist, e = exc ?? (c.sinE ? 0 : c.e), w = [...c.w]; const prin = id === 'proxima' ? 1 : 0;
  if (dia) w[prin] = giro(dia * HORA); else if (c.historia && dist !== 1) w[0] = giroTierra(a); if (dist !== 1 && (id === 'fobos' || id === 'io' || id === 'futura')) w[1] = orbital(a, A.m + B.m);
  return { A, B, c, prin, R: evoluciona(A, B, { a, e, w }, { tf: c.tf, log: c.log, pot: c.pot, amin: A.r + B.r * 0.5, fijaE: c.fijaE && !suelta }) };
}
/* Altura del abultamiento, en metros: (3/2)·h2/2... se da el del cuerpo fluido (h2 = 5/2) por el factor real h */
export const bulto = (c, o, a, h) => 1.5 * h * (o.m / c.m) * (c.r / a) ** 3 * c.r;
/* Duracion del dia deducida de sedimentos y fosiles: [hace Ma, distancia en radios terrestres, dia en horas, lugar]. Tablas D.1 y D.2 de Farhat et al. (2022) */
export const GEO = [[55, 59.94, 23.8, 'Walvis'], [268, 58.57, 22.56, 'Lucaogou'], [310, 58.89, 22.85, 'Mansfield'], [445, 58.52, 22.53, 'Yangtsé'], [493, 57.88, 21.99, 'Alum'], [500, 57.67, 21.82, 'Luoyixi'], [620, 58.22, 22.27, 'Elatina'], [900, 55.06, 19.87, 'Cottonwood'], [1400, 53.27, 18.7, 'Xiamaling'], [2450, 52.01, 17.95, 'Weeli Wolli'], [2460, 50.24, 16.98, 'Joffre'], [3200, 46.45, 15.17, 'Moodies']];
