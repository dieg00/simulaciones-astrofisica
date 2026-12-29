/* Puntos de partida para tres estrellas. Masas en soles, distancias en ua, tiempos en años / 2 pi (ver unidades.js). */
import { centra } from '../motor/motor.js';
import { estado } from './kepler.js';
import { jerarquico } from './sistemas.js';
import ORB from '../datos/orbitas.json';
const c = (m, x, v) => ({ m, x: [x[0], x[1], x[2] || 0], v: [v[0], v[1], v[2] || 0] });
/* Orbitas de Suvakov y Dmitrasinovic (2013): en fila, con las dos de fuera a la misma velocidad y la del centro al doble y al reves */
const sd = (n) => { const [a, b, T] = ORB.periodicas[n]; return { cuerpos: () => [c(1, [-1, 0], [a, b]), c(1, [1, 0], [a, b]), c(1, [0, 0], [-2 * a, -2 * b])], T }; };
const giro = (f, k) => [Math.cos(f) * k, Math.sin(f) * k];
/* Lagrange (1772): triangulo equilatero de lado 1; cada una recorre su elipse de excentricidad e */
function triangulo(m, e) { const M = m[0] + m[1] + m[2], P = [[0, 0], [1, 0], [0.5, Math.sqrt(3) / 2]], w = Math.sqrt(M * (1 - e)); return centra(P.map((p, i) => c(m[i], p, [-w * p[1], w * p[0]]))); }
/* Euler (1767): tres iguales en linea, a distancia 1, girando a la vez */
const linea = () => { const w = Math.sqrt(5 / 4); return [c(1, [-1, 0], [0, -w]), c(1, [0, 0], [0, 0]), c(1, [1, 0], [0, w])]; };
export function azar(rnd = Math.random) {
  const g = () => { let u; do u = [0, 1, 2].map(() => 2 * rnd() - 1); while (Math.hypot(...u) > 1); return u; }; let C; do C = [0, 1, 2].map(() => ({ m: Math.round((0.5 + 1.5 * rnd()) * 10) / 10, x: g(), v: g() })); while (Math.min(Math.hypot(...C[0].x.map((a, k) => a - C[1].x[k])), Math.hypot(...C[0].x.map((a, k) => a - C[2].x[k])), Math.hypot(...C[1].x.map((a, k) => a - C[2].x[k]))) < 0.5);
  // movimiento con un tercio de la energia que haria falta para deshacer el trio
  C = centra(C); let T = 0, U = 0; C.forEach((a, i) => { T += a.m * (a.v[0] ** 2 + a.v[1] ** 2 + a.v[2] ** 2) / 2; for (let j = 0; j < i; j++) U += a.m * C[j].m / Math.hypot(...a.x.map((q, k) => q - C[j].x[k])); }); const f = Math.sqrt(U * 0.33 / T); return C.map((a) => ({ ...a, v: a.v.map((q) => q * f) }));
}
export function intruso() { const b = estado(2, { a: 0.5, e: 0.2, am: 1 }); return centra([c(1, b.x.map((q) => -q / 2), b.v.map((q) => -q / 2)), c(1, b.x.map((q) => q / 2), b.v.map((q) => q / 2)), c(1.2, [-4, 0.9, 0.5], [0.55, 0, 0])]); }
/* T: periodo; cola: lo que dura la estela; ritmo: unidades de tiempo por segundo; r0: tamano */
const OCHO = [0.97000436, -0.24308753, -0.93240737, -0.86473146]; // Chenciner y Montgomery (2000), cifras de Carles Simo
export const CASOS = [
  ['Se repiten', [
    { id: 'ocho', nombre: 'El ocho', T: 6.32591398, tercio: true, r0: 1.15, ritmo: 0.9, cuerpos: () => [c(1, [OCHO[0], OCHO[1]], [-OCHO[2] / 2, -OCHO[3] / 2]), c(1, [-OCHO[0], -OCHO[1]], [-OCHO[2] / 2, -OCHO[3] / 2]), c(1, [0, 0], [OCHO[2], OCHO[3]])], txt: '<b>El ocho.</b> Tres estrellas iguales se persiguen por el mismo camino. Lo encontró Moore en 1993 y es estable: aguanta pequeños empujones.' },
    { id: 'triangulo', nombre: 'Triángulo de Lagrange', T: 2 * Math.PI / Math.sqrt(3 * 1.3 ** 3), r0: 1.0, ritmo: 0.9, cola: 4, cuerpos: () => triangulo([1, 1, 1], 0.3), txt: '<b>Triángulo de Lagrange.</b> Siempre forman un triángulo equilátero que se encoge y crece. Con masas parecidas es inestable: el error de redondeo de la cifra 16 acaba por romperlo.' },
    { id: 'linea', nombre: 'Línea de Euler', T: 2 * Math.PI / Math.sqrt(1.25), r0: 1.1, ritmo: 0.9, cola: 3, cuerpos: linea, txt: '<b>Línea de Euler.</b> La primera solución conocida, de 1767: tres estrellas en fila. Es como un lápiz de pie, cualquier empujón la deshace.' },
    { id: 'mariposa', nombre: 'Mariposa', r0: 1.15, ritmo: 0.8, ...sd('mariposa'), txt: '<b>Mariposa.</b> Una de las órbitas que encontraron Šuvakov y Dmitrašinović en 2013. Se cierra cada vuelta, con pasos muy cercanos.' },
    { id: 'polilla', nombre: 'Polilla', r0: 1.15, ritmo: 1.2, ...sd('polilla'), txt: '<b>Polilla.</b> Otra de las órbitas de 2013. Una vuelta completa dura más del doble que la del ocho.' },
    { id: 'yinyang', nombre: 'Yin y yang', r0: 1.2, ritmo: 1.3, ...sd('yinyang'), txt: '<b>Yin y yang.</b> Dos lazos que se abrazan. También es de 2013.' },
    { id: 'libelula', nombre: 'Libélula', r0: 1.15, ritmo: 1.4, ...sd('libelula'), txt: '<b>Libélula.</b> Otra de las órbitas de 2013, con cuatro alas.' },
    { id: 'hilo', nombre: 'Ovillo', r0: 1.15, ritmo: 2.2, ...sd('hilo'), txt: '<b>Ovillo.</b> Tarda casi nueve años en volver al principio, y vuelve exactamente.' },
  ]],
  ['No se repiten', [
    { id: 'pitagoras', nombre: 'Pitagórico', r0: 3.2, ritmo: 1.4, cola: 5, tmax: 80, zmin: 0.3, cuerpos: () => [c(3, [1, 3], [0, 0]), c(4, [-2, -1], [0, 0]), c(5, [1, -1], [0, 0])], txt: '<b>Problema pitagórico.</b> Masas 3, 4 y 5 soltadas quietas en las esquinas de un triángulo de lados 3, 4 y 5. Lo planteó Burrau en 1913; el final no se supo hasta 1967.' },
    { id: 'intruso', nombre: 'Una pareja y un intruso', r0: 2.6, ritmo: 1.1, cola: 4, tmax: 150, zmin: 0.3, cuerpos: intruso, txt: '<b>Una pareja y un intruso.</b> Una estrella llega de lejos y se mete entre otras dos. Puede llevarse a una, echarla o salir despedida.' },
    { id: 'azar', nombre: 'Al azar', r0: 1.5, ritmo: 0.8, cola: 4, tmax: 400, zmin: 0.25, cuerpos: () => azar(), txt: '<b>Al azar.</b> Posiciones, velocidades y masas a suertes. Casi siempre acaba igual: una sale despedida y quedan dos.' },
    { id: 'jerarquico', nombre: 'Pareja con una lejana', r0: 2.1, ritmo: 1.2, cola: 12, cuerpos: () => jerarquico(1, 0.8, 0.6, { a: 0.35, e: 0.1 }, { a: 2, e: 0.1, i: 0.35 }), txt: '<b>Pareja con una lejana.</b> Así son casi todos los tríos de estrellas de verdad: dos juntas y la tercera a distancia. Es la forma de durar.' },
  ]],
];
export const caso = (id) => CASOS.flatMap((g) => g[1]).find((q) => q.id === id);
