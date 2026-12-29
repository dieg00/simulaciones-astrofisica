/* Calcula datos/mapa.bin: quien sale despedido segun donde se suelte la tercera estrella. Tarda media hora con 4 nucleos.
 * Un byte por punto: 2 bits para quien se va (0, nadie en 100 unidades de tiempo) y 6 para lo pronto que ocurre.
 * Es un cuarto del plano, x de 0 a 1,6 e y de 0 a 1,2; el resto sale por simetria. */
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { cargaMotor } from '../motor/motor.js';
import { MAPA } from '../fisica/mapa.js';
const { ancho: W, alto: H, paso, tmax } = MAPA;
if (isMainThread) {
  const D = new Uint8Array(W * H), n = +(process.env.HILOS || 4); let y = 0, vivos = n, hechas = 0;
  for (let k = 0; k < n; k++) { const w = new Worker(fileURLToPath(import.meta.url), { workerData: k }); const da = () => (y < H ? w.postMessage(y++) : (w.terminate(), --vivos || writeFileSync(new URL('../datos/mapa.bin', import.meta.url), D)));
    w.on('message', ({ y, f }) => { D.set(f, y * W); if (++hechas % 40 === 0) console.log(`${hechas} de ${H} filas`); da(); }); da(); }
} else {
  const M = await cargaMotor(readFileSync(new URL('../motor/motor.wasm', import.meta.url))), B = new Uint8Array(M.w.memory.buffer, M.w.pFila(), 2 * W);
  parentPort.on('message', (y) => { M.w.fila(paso / 2, paso, (y + 0.5) * paso, W, tmax); parentPort.postMessage({ y, f: Uint8Array.from({ length: W }, (_, i) => B[2 * i] << 6 | B[2 * i + 1] >> 2) }); });
}
