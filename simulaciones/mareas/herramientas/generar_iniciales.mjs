/* Calcula los cuerpos en reposo de los que parte cada experimento y los guarda en datos/iniciales.bin.
 *   node herramientas/generar_iniciales.mjs
 * Las estrellas parten del perfil de Lane-Emden y se relajan con el propio motor hasta quedar en equilibrio. */
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { cargaMotor, enMasa, MODELOS } from '../motor/particulas.js';
const aqui = (r) => new URL(r, import.meta.url), wasm = readFileSync(aqui('../motor/motor.wasm'));
let sem = 12345; const azar = () => { sem = (Math.imul(sem, 1103515245) + 12345) & 0x7fffffff; return sem / 0x7fffffff; };

/* red compacta hexagonal con n puntos, mas un pequeno desorden */
function bola(n) { const L = []; let a = (4 / 3 * Math.PI / n * Math.SQRT2) ** (1 / 3); const q = Math.ceil(1.3 / a) + 2; for (let k = -q; k <= q; k++) for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) L.push([a * (i + ((j + k) & 1) / 2 + 0.13), a * (Math.sqrt(3) / 2 * (j + (k & 1) / 3) + 0.07), a * Math.sqrt(2 / 3) * k + 0.03]); L.sort((p, q) => Math.hypot(...p) - Math.hypot(...q)); L.length = n; const R = Math.hypot(...L.at(-1)) * (1 + 0.3 / Math.cbrt(n)); return L.map((p) => p.map((v) => v / R + (azar() - 0.5) * 0.15 * a)); }
const cen = (X) => { const n = X.length / 3; for (let k = 0; k < 3; k++) { let s = 0; for (let i = 0; i < n; i++) s += X[3 * i + k]; s /= n; for (let i = 0; i < n; i++) X[3 * i + k] -= s; } return X; };
const radios = (X) => Array.from({ length: X.length / 3 }, (_, i) => Math.hypot(X[3 * i], X[3 * i + 1], X[3 * i + 2])).sort((a, b) => a - b);

const CUANTAS = { g: { sol: 3200, convectiva: 3200, liquido: 3200, rocas: 2000 }, p: { sol: 1400, convectiva: 1400, liquido: 1400, rocas: 900 } };
async function relaja({ talla, m }) {
  const n = CUANTAS[talla][m], S = await cargaMotor(wasm); let P = bola(n), s = 0;
  if (MODELOS[m].n) P = P.map((p) => { const r = Math.min(Math.hypot(...p), 0.9999), f = enMasa(MODELOS[m].n, r ** 3)[0] / Math.max(r, 1e-9); return p.map((v) => v * f); });
  if (m === 'rocas') { s = (0.6 / n) ** (1 / 3); P = P.map((p) => p.map((v) => v * 1.25 + (azar() - 0.5) * 1.1 * s)); }
  S.pon(m, Float64Array.from(P.flat()), s);
  for (const [am, dur] of m === 'rocas' ? [[0.3, 12], [3, 12]] : [[2, 12], [0.7, 12], [4, 6]]) { S.w.ponAmort(am); const t0 = S.w.tiempo(); while (S.w.tiempo() < t0 + dur) S.avanza(200, t0 + dur, 0.06); }
  let X = cen(Float64Array.from(S.X)), v = 0; const r = radios(X); for (const q of S.V) v += q * q;
  // para las rocas, el radio 1 es el que da la densidad media dentro del 90 % de la masa
  const R = m === 'rocas' ? r[Math.floor(0.9 * n)] / 0.9 ** (1 / 3) : 1; X = X.map((v) => v / R); s /= R;
  const esc = Math.max(...X.map(Math.abs)) * 1.0001;
  return { talla, m, n, esc, s, q: Int16Array.from(X, (v) => Math.round(v / esc * 32767)), nota: `R ${R.toFixed(4)} r50 ${r[n >> 1].toFixed(3)} r99 ${r[Math.floor(n * 0.99)].toFixed(3)} max ${r.at(-1).toFixed(3)} v ${Math.sqrt(v / n).toExponential(1)} teoria r50 ${MODELOS[m].n ? enMasa(MODELOS[m].n, 0.5)[0].toFixed(3) + ' r99 ' + enMasa(MODELOS[m].n, 0.99)[0].toFixed(3) : ''}` };
}
if (isMainThread) {
  const cola = Object.keys(CUANTAS).flatMap((talla) => Object.keys(CUANTAS[talla]).map((m) => ({ talla, m }))), res = cola.map(() => null); let sig = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { while (sig < cola.length) { const k = sig++; res[k] = await new Promise((ok, mal) => new Worker(new URL(import.meta.url), { execArgv: ['--no-warnings'], workerData: cola[k] }).once('message', ok).once('error', mal)); console.log(res[k].talla, res[k].m, res[k].n, res[k].nota); } }));
  const cab = Buffer.from(JSON.stringify(res.map((r) => [`${r.talla}-${r.m}`, r.n, r.esc, r.s]))), par = cab.length & 1, largo = Buffer.alloc(4); largo.writeUInt32LE(cab.length + par);
  writeFileSync(aqui('../datos/iniciales.bin'), Buffer.concat([largo, cab, Buffer.alloc(par, 32), ...res.map((r) => Buffer.from(r.q.buffer))]));
} else parentPort.postMessage(await relaja(workerData));
