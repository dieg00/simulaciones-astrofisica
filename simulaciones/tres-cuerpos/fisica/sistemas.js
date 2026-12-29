/* Trios de verdad. Masas en soles, distancias en ua. Cada uno devuelve sus tres cuerpos con el centro de masas quieto. */
import { centra } from '../motor/motor.js';
import { estado, RAD } from './kepler.js';
import { UA, MT, ML, MJ } from './unidades.js';
/* Une una pareja (m1, m2) y un tercero m3 que da vueltas alrededor de los dos */
export function jerarquico(m1, m2, m3, dentro, fuera) { const a = estado(m1 + m2, dentro), b = estado(m1 + m2 + m3, fuera), f = m2 / (m1 + m2); return centra([{ m: m1, x: a.x.map((q) => -q * f), v: a.v.map((q) => -q * f) }, { m: m2, x: a.x.map((q) => q * (1 - f)), v: a.v.map((q) => q * (1 - f)) }, { m: m3, x: b.x, v: b.v }]); }
/* Tierra, Luna y Sol. k: distancia de la Luna respecto a la real. Medias de la orbita: a = 384 748 km, e = 0,0549, i = 5,145 grados.
 * El Sol la perturba tanto que la elipse de partida no es la media: se empieza un 1,2 % mas cerca para que el mes salga de 27,32 dias. */
export const tierraLuna = (k = 1) => jerarquico(MT, ML, 1, { a: 384748 / UA * k * 0.98834, e: 0.0549, i: 5.145 * RAD, am: 0 }, { a: 1, e: 0.0167, w: 1.2, am: 0.4 });
export const HILL = Math.cbrt((MT + ML) / 3); // en ua, unos 1,5 millones de km
/* Kepler-16: Doyle et al. (2011). a: distancia del planeta */
export const KEPLER16 = { m1: 0.6897, m2: 0.20255, a: 0.22431, e: 0.15944, ap: 0.7048 };
export const kepler16 = (a = 0.7048) => jerarquico(KEPLER16.m1, KEPLER16.m2, 0.333 * MJ, { a: KEPLER16.a, e: KEPLER16.e, w: 263.464 * RAD }, { a, e: 0.0069, w: 318 * RAD, am: 1 });
/* Distancia minima estable de un planeta alrededor de dos estrellas: Holman y Wiegert (1999) */
export function limiteHW({ m1, m2, a, e }) { const u = m2 / (m1 + m2); return a * (1.6 + 5.1 * e - 2.22 * e * e + 4.12 * u - 4.27 * e * u - 5.09 * u * u + 4.61 * e * e * u * u); }
/* Alfa Centauri: A y B, Akeson et al. (2021); Proxima, Kervella, Thevenin y Lovis (2017). Angulos respecto al cielo. a: semieje de Proxima */
export const alfaCen = (a = 8700) => jerarquico(1.0788, 0.9092, 0.1221, { a: 23.299, e: 0.51947, i: 79.243 * RAD, nodo: 205.073 * RAD, w: 231.519 * RAD, am: 0 }, { a, e: 0.5, i: 107.6 * RAD, nodo: 126 * RAD, w: 72.3 * RAD, am: 2 * Math.PI * (1 - 283 / 547) });
/* Un planeta como Jupiter a 1 ua de una estrella como el Sol, con otra igual a 15 ua y las orbitas cruzadas. Caso inventado, para ver el efecto Kozai-Lidov */
export const kozai = (i = 75, a3 = 15) => jerarquico(1, MJ, 1, { a: 1, e: 0.01, i: i * RAD, w: 0 }, { a: a3, e: 0 });
export const eMaxKozai = (i) => Math.sqrt(Math.max(0, 1 - 5 / 3 * Math.cos(i * RAD) ** 2));
