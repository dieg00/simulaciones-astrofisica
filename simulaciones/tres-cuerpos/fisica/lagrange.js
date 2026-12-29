/* Problema restringido circular de tres cuerpos: dos cuerpos en orbita circular y un tercero que no pesa.
 * Distancia entre los dos, masa total y velocidad angular valen 1. El grande esta en (-mu, 0) y el pequeno en (1 - mu, 0), girando con ellos. */
import { UA, MT, ML, MJ, DIA } from './unidades.js';
export const MU_ROUTH = (1 - Math.sqrt(23 / 27)) / 2; // 0,0385: por encima, L4 y L5 dejan de ser estables
/* km: distancia entre los dos; dias: periodo; R: radios en km */
const P = (a, M) => 2 * Math.PI * Math.sqrt((a / UA) ** 3 / M) / DIA;
export const PARES = {
  jupiter: { nombre: 'Sol y Júpiter', a: 'Sol', b: 'Júpiter', mu: MJ / (1 + MJ), km: 778340821, dias: P(778340821, 1 + MJ), R: [695700, 69911], col: ['#ffd99a', '#d9a877'] },
  luna: { nombre: 'Tierra y Luna', a: 'Tierra', b: 'Luna', mu: ML / (MT + ML), km: 384748, dias: P(384748, MT + ML), R: [6371, 1737.4], col: ['#5f9ae8', '#c9c5bd'] },
  tierra: { nombre: 'Sol y Tierra', a: 'Sol', b: 'Tierra', mu: (MT + ML) / (1 + MT + ML), km: UA, dias: P(UA, 1 + MT + ML), R: [695700, 6371], col: ['#ffd99a', '#5f9ae8'] },
};
export const omega = (x, y, z, mu) => (x * x + y * y) / 2 + (1 - mu) / Math.hypot(x + mu, y, z) + mu / Math.hypot(x - 1 + mu, y, z);
/* Constante de Jacobi: lo unico que se conserva. Donde 2 omega < C no puede entrar */
export const jacobi = (q, mu) => 2 * omega(q[0], q[1], q[2], mu) - q[3] ** 2 - q[4] ** 2 - q[5] ** 2;
export function puntos(mu) {
  const f = (x) => x - (1 - mu) * (x + mu) / Math.abs(x + mu) ** 3 - mu * (x - 1 + mu) / Math.abs(x - 1 + mu) ** 3, ce = (a, b) => { let fa = f(a); for (let i = 0; i < 200; i++) { const c = (a + b) / 2, q = f(c); if (q === 0 || b - a < 1e-16) return c; if ((q > 0) === (fa > 0)) { a = c; fa = q; } else b = c; } return (a + b) / 2; }, p = 1 - mu;
  return [[ce(-mu + 1e-9, p - 1e-9), 0, 0], [ce(p + 1e-9, 3), 0, 0], [ce(-3, -mu - 1e-9), 0, 0], [0.5 - mu, Math.sqrt(3) / 2, 0], [0.5 - mu, -Math.sqrt(3) / 2, 0]];
}
/* Del sistema que gira al que no, y al reves, en el instante t */
export function aQuieto(q, t) { const c = Math.cos(t), s = Math.sin(t), u = q[3] - q[1], v = q[4] + q[0]; return [c * q[0] - s * q[1], s * q[0] + c * q[1], q[2], c * u - s * v, s * u + c * v, q[5]]; }
export function aGiro(p, t) { const c = Math.cos(t), s = Math.sin(t), x = c * p[0] + s * p[1], y = -s * p[0] + c * p[1], u = c * p[3] + s * p[4], v = -s * p[3] + c * p[4]; return [x, y, p[2], u + y, v - x, p[5]]; }
/* Los tres cuerpos para el motor, con la particula en q (sistema que gira) */
export function cuerpos(q, mu) { const p = aQuieto(q, 0); return [{ m: 1 - mu, x: [-mu, 0, 0], v: [0, -mu, 0] }, { m: mu, x: [1 - mu, 0, 0], v: [0, 1 - mu, 0] }, { m: 0, x: p.slice(0, 3), v: p.slice(3) }]; }
