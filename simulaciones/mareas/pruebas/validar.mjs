/* Comprueba el motor de particulas con resultados publicados.
 *   node pruebas/validar.mjs [estrellas|roche|todo] [p|g]
 * p: cuerpos pequenos, tarda alrededor de un minuto. g: los que usa la version de ordenador, varios minutos. */
import { readFileSync } from 'node:fs';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { cargaMotor } from '../motor/particulas.js';
import { leeIniciales } from '../motor/iniciales.js';
const aqui = (r) => new URL(r, import.meta.url);
async function caso({ que, talla, modelo, x }) {
  const I = leeIniciales(readFileSync(aqui('../datos/iniciales.bin')))[`${talla}-${modelo}`], S = await cargaMotor(readFileSync(aqui('../motor/motor.wasm'))); S.pon(modelo, I.X, I.radio);
  if (que === 'estrella') { // masa que conserva la estrella tras un paso con factor de penetracion x
    const M = 1e6, rt = 100; S.parabola(M, 5, rt / x, 5 * rt); const t0 = Math.SQRT2 / 3 * 5 ** 1.5 * 1.1; while (S.w.tiempo() < t0 + 60) S.avanza(40, t0 + 60, 0.3); return S.w.masaLigada();
  }
  // satelite de la misma densidad que el planeta (radio 9), que baja hasta la distancia x y se queda ahi unas diez vueltas
  const R = 9, M = R ** 3; S.circular(M, R, (x + 0.35) * R); S.w.ponFreno(200, x * R); while (S.w.tiempo() < 240 && S.w.masaLigada() > 0.5) S.avanza(20, 240); return S.w.masaLigada();
}
/* Lo que no son particulas */
async function calculo() {
  const T = await import('../fisica/tierra.js'), K = await import('../fisica/acople.js'), dice = (n, v, r) => console.log(`${n}: ${v}  (${r})`), H = (gm, d) => (T.altura([1, 0, 0], [d, 0, 0], gm) - T.altura([0, 1, 0], [d, 0, 0], gm)) / T.GAMMA2;
  const l = T.lunaEcl(2448724.5 - 2451545); dice('Luna el 12-4-1992', `${(((l.lon % 360) + 360) % 360).toFixed(3)}, ${l.lat.toFixed(3)}, ${l.r.toFixed(0)} km`, 'Meeus, ejemplo 47.a: 133,163, -3,229, 368410 km');
  dice('Marea de equilibrio, Luna y Sol', `${H(T.GML, 384400).toFixed(3)} y ${H(T.GMS, T.UA).toFixed(3)} m`, '0,54 y 0,25 m'); const io = K.calcula('io'); dice('Calor de Io', io.R.q2[0].toExponential(2) + ' W', 'formula clasica 21/2 k2/Q n5 R5 e2/G con k2/Q = 0,015: 9,3e13; medido, alrededor de 1e14');
  const f = K.calcula('futura').R, dia = (w) => (2 * Math.PI / w / 86400).toFixed(1); dice('Final de la Tierra y la Luna', `${dia(f.w1.at(-1))} dias, a ${(f.a.at(-1) / 1e3).toFixed(0)} km`, 'unos 47 dias'); const p = K.calcula('pluton'); dice('Pluton y Caronte', `${dia(p.R.w1.at(-1))} dias, a ${(p.R.a.at(-1) / 1e3).toFixed(0)} km`, 'hoy: 6,39 dias y 19600 km');
  const F = K.CASOS.fobos; dice('Fobos', `${(K.da(F.A, F.B, F.a, 0, F.w[0]) * K.ANO * 100).toFixed(2)} cm/ano; cae en ${(K.calcula('fobos').R.t.at(-1) / K.MA).toFixed(0)} Ma`, 'de la aceleracion medida, 1,257e-3 grados/ano2: -3,8 cm/ano; decenas de Ma');
}
if (!isMainThread) parentPort.postMessage(await caso(workerData)); else {
  const [cual = 'todo', talla = 'p'] = process.argv.slice(2), cola = []; await calculo();
  if (cual !== 'roche') { for (const x of [0.5, 0.6, 0.7, 0.8, 0.9, 1]) cola.push({ que: 'estrella', talla, modelo: 'convectiva', x }); for (const x of [1, 1.4, 1.8, 2.2]) cola.push({ que: 'estrella', talla, modelo: 'sol', x }); }
  if (cual !== 'estrellas') for (const [modelo, X] of [['liquido', [2.3, 2.4, 2.5, 2.6, 2.7]], ['rocas', [1.7, 1.9, 2.1, 2.3]]]) for (const x of X) cola.push({ que: 'roche', talla, modelo, x });
  // ajuste de Guillochon y Ramirez-Ruiz (2013), masa perdida con gama 5/3
  const GR = (b) => b >= 0.9 ? 1 : b <= 0.5 ? 0 : Math.exp((3.1647 - 6.3777 * b + 3.1797 * b * b) / (1 - 3.4137 * b + 2.4616 * b * b));
  let k = 0; const res = []; await Promise.all(Array.from({ length: 4 }, async () => { while (k < cola.length) { const i = k++, c = cola[i]; res[i] = await new Promise((ok, mal) => new Worker(new URL(import.meta.url), { execArgv: ['--no-warnings'], workerData: c }).once('message', ok).once('error', mal)); } }));
  cola.forEach((c, i) => console.log(c.que === 'estrella' ? `${c.modelo.padEnd(11)} beta ${c.x}: pierde ${(1 - res[i]).toFixed(3)}${c.modelo === 'convectiva' ? `  (Guillochon y Ramirez-Ruiz: ${GR(c.x).toFixed(3)})` : ''}` : `${c.modelo.padEnd(11)} a ${c.x} radios: ${res[i] > 0.9 ? 'aguanta' : 'se rompe'}${c.modelo === 'liquido' ? '  (Roche, liquido incompresible: limite en 2,456)' : ''}`));
}
