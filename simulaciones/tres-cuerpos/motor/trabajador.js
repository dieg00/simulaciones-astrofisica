/* Hilo aparte para la lupa del mapa de finales: una fila cada vez */
let W = null;
onmessage = async ({ data: q }) => {
  if (q.wasm) { W = (await WebAssembly.instantiate(q.wasm, {})).instance.exports; postMessage({ listo: true }); return; }
  W.fila(q.x0, q.dx, q.y, q.n, q.tmax); postMessage({ ...q, f: new Uint8Array(W.memory.buffer, W.pFila(), 2 * q.n).slice() });
};
