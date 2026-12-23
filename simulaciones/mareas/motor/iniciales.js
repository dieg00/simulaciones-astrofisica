/* Lee datos/iniciales.bin: cuerpos en reposo ya relajados. */
export function leeIniciales(b) {
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), I = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), q = new Int16Array(b.slice(4 + n).buffer), R = {}; let p = 0;
  for (const [k, N, e, s] of I) { R[k] = { X: Float64Array.from(q.subarray(p, p + 3 * N), (v) => v / 32767 * e), radio: s }; p += 3 * N; } return R;
}
