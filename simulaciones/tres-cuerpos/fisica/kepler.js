/* Orbitas de dos cuerpos: de elementos a posicion y al reves. Angulos en radianes, G = 1. */
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], pro = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const RAD = Math.PI / 180;
/* M: masa total; am: anomalia media */
export function estado(M, { a, e = 0, i = 0, nodo = 0, w = 0, am = 0 }) {
  let E = e > 0.8 ? Math.PI : am; for (let k = 0; k < 60; k++) { const d = (E - e * Math.sin(E) - am) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-15) break; }
  const n = Math.sqrt(M / a ** 3), b = Math.sqrt(1 - e * e), q = 1 - e * Math.cos(E), X = a * (Math.cos(E) - e), Y = a * b * Math.sin(E), U = -a * n * Math.sin(E) / q, V = a * n * b * Math.cos(E) / q;
  const [cn, sn, ci, si, cw, sw] = [Math.cos(nodo), Math.sin(nodo), Math.cos(i), Math.sin(i), Math.cos(w), Math.sin(w)], P = [cn * cw - sn * sw * ci, sn * cw + cn * sw * ci, sw * si], Q = [-cn * sw - sn * cw * ci, -sn * sw + cn * cw * ci, cw * si];
  return { x: P.map((p, k) => p * X + Q[k] * Y), v: P.map((p, k) => p * U + Q[k] * V) };
}
/* Elementos osculadores: la elipse que seguiria si en ese momento desapareciera el tercer cuerpo */
export function elementos(M, x, v) {
  const r = Math.hypot(...x), h = cruz(x, v), H = Math.hypot(...h), c = cruz(v, h), ev = c.map((q, k) => q / M - x[k] / r), e = Math.hypot(...ev), a = 1 / (2 / r - pro(v, v) / M), i = Math.acos(Math.min(1, Math.max(-1, h[2] / H))), nodo = Math.atan2(h[0], -h[1]);
  const N = [Math.cos(nodo), Math.sin(nodo), 0], w = Math.atan2(pro(cruz(N, ev), h) / H, pro(N, ev)); return { a, e, i, nodo, w, h, periodo: a > 0 ? 2 * Math.PI * Math.sqrt(a ** 3 / M) : Infinity };
}
/* La pareja i, j vista desde i. P: salida del motor */
export function relativo(P, i, j) { const a = 6 * i, b = 6 * j; return { x: [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v: [P[b + 3] - P[a + 3], P[b + 4] - P[a + 4], P[b + 5] - P[a + 5]] }; }
