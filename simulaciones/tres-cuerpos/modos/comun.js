/* Lo que comparten los modos: colores, nombres y formato de tiempos y distancias */
import { C1, C2, C3, es, fij, cien, marco, traza, leyenda, ticksLog, MOVIL } from '../ui.js';
import { ANO, DIA, UA, KMS, RSOL } from '../fisica/unidades.js';
export const COL = [C1, C2, C3], NOM = ['Estrella 1', 'Estrella 2', 'Estrella 3'];
export const tiempo = (t) => { const d = t / DIA; return d < 0.05 ? '0 días' : d < 2 ? `${fij(d * 24, 0)} horas` : d < 700 ? `${fij(d, d < 10 ? 1 : 0)} días` : d < 36525 ? `${fij(t / ANO, 1)} años` : d < 3.6525e8 ? `${es(t / ANO, 3)} años` : `${es(t / ANO / 1e6, 3)} millones de años`; };
export const ritmo = (r) => { const d = r / DIA; return d === 0 ? 'en pausa' : d < 1 ? `${es(d * 24, 2)} h por segundo` : d < 500 ? `${es(d, 2)} días por segundo` : `${es(r / ANO, 2)} años por segundo`; };
export const distancia = (d) => { const km = d * UA; return km < 1 ? `${es(km * 1000, 2)} m` : km < 1e6 ? `${es(km, 3)} km` : d < 0.02 ? `${es(km / 1e6, 3)} millones de km` : `${es(d, 3)} ua`; };
export const veloz = (v) => `${es(v * KMS, 3)} km/s`;
/* Tamano dibujado de una estrella: crece con la masa, pero mucho menos de lo que le toca */
export const radioE = (m) => 0.062 * Math.max(m, 0.02) ** 0.3;
export const radioReal = (m) => RSOL * m ** 0.8; // secuencia principal, aproximado
export { es, fij, cien };
/* Marcas redondas para un eje de tiempo de 0 a T, en años o en dias */
export function ejeT(T, w) { const a = T / ANO, enDias = a < 2.2, tot = enDias ? T / DIA : a, u = enDias ? DIA : ANO, n = Math.max(2, w / 110); let p = 10 ** Math.floor(Math.log10(tot / n)); for (const k of [1, 2, 5, 10]) if (tot / (p * k) <= n) { p *= k; break; } const L = []; for (let v = 0; v <= tot * 1.0001; v += p) L.push(v * u); return { tx: L, fx: (v) => { const q = Math.round(v / u / p) * p; return q === 0 ? '0' : enDias ? `${es(q, 4)} días` : q >= 1e4 ? `${es(q / 1000, 4)} mil años` : `${es(q, 4)} años`; } }; }
export const potencias = (v) => { const n = Math.round(Math.log10(v)); return n >= -2 && n <= 4 ? es(v, 1) : cien(v, 1).replace('1 × ', ''); };
/* Distancia de cada estrella al centro de masas, y su grafica. L: [[t, [d1, d2, d3]], ...] */
export function alCentro(S, C) { const M = C[0].m + C[1].m + C[2].m, c = [0, 1, 2].map((k) => (C[0].m * S[k] + C[1].m * S[6 + k] + C[2].m * S[12 + k]) / M); return [0, 1, 2].map((i) => Math.hypot(S[6 * i] - c[0], S[6 * i + 1] - c[1], S[6 * i + 2] - c[2])); }
export function graficaDist(c, W, H, L, Tg, col = COL) {
  let a = Infinity, b = 0; for (const [, v] of L) for (const x of v) { if (x > 0) a = Math.min(a, x); b = Math.max(b, x); } if (!isFinite(a)) { a = 0.1; b = 1; } a = Math.max(a, b * 3e-3);
  const k = b / a > 6, y0 = k ? a * 0.85 : 0, y1 = b * (k ? 1.25 : 1.12), paso = [0.1, 0.2, 0.5, 1, 2, 5, 10].find((p) => y1 / p < 4.5) || 20, ty = k ? ticksLog(y0, y1, y1 / y0 > 60 ? [1] : [1, 3]) : Array.from({ length: 6 }, (_, i) => i * paso), X = marco(c, W, H, { x: [0, Tg], y: [y0, y1], ty, fy: k ? potencias : (v) => es(v, 2), ...ejeT(Tg, W), logy: k, titulo: MOVIL.matches ? 'Distancia al centro, ua' : 'Distancia de cada estrella al centro de masas, ua' });
  X.den(() => { for (let i = 0; i < 3; i++) traza(c, L.map(([t, v]) => [X.X(t), X.Y(Math.max(v[i], y0))]), col[i], 1.6); }); if (W > 620) leyenda(c, W - 130, 15, [['1', COL[0]], ['2', COL[1]], ['3', COL[2]]]); return X;
}
