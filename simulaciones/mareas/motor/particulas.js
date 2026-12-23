/* Envoltorio de motor.wasm: prepara cada experimento y lee los resultados. Sirve igual en el trabajador y en Node.
 * Unidades: masa, radio y G del cuerpo que se rompe valen 1. */
export const MODELOS = {
  sol: { tipo: 0, gama: 5 / 3, n: 3, KN: 0.36394 }, // interior concentrado, como el Sol
  convectiva: { tipo: 0, gama: 5 / 3, n: 1.5, KN: 0.42422 }, // estrella convectiva, menos concentrada
  liquido: { tipo: 1, gama: 7 },
  rocas: { tipo: 2, gama: 1 },
};
/* Politropo de indice n con masa y radio 1 (ecuacion de Lane-Emden): filas [r, masa interior, densidad] */
export function laneEmden(n) {
  const h = 1e-3, T = []; let x = 1e-6, y = 1, z = 0; const f = (x, y, z) => [z / (x * x), -(Math.max(y, 0) ** n) * x * x];
  while (y > 0) { T.push([x, -z, y ** n]); const a = f(x, y, z), b = f(x + h / 2, y + h / 2 * a[0], z + h / 2 * a[1]), c = f(x + h / 2, y + h / 2 * b[0], z + h / 2 * b[1]), d = f(x + h, y + h * c[0], z + h * c[1]); y += h / 6 * (a[0] + 2 * b[0] + 2 * c[0] + d[0]); z += h / 6 * (a[1] + 2 * b[1] + 2 * c[1] + d[1]); x += h; }
  const [X, Mt] = T.at(-1); return T.map(([x, m, r]) => [x / X, m / Mt, r * X ** 3 / (4 * Math.PI * Mt)]);
}
const TABLAS = {}; const tabla = (n) => TABLAS[n] ||= laneEmden(n);
/* fila en la que la masa interior es m */
export const enMasa = (n, m) => { const T = tabla(n); let a = 0, b = T.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (T[c][1] < m) a = c; else b = c; } return T[b]; };
export async function cargaMotor(bytes) {
  const { instance } = await WebAssembly.instantiate(bytes, { env: { pow: Math.pow } });
  return new Particulas(instance.exports);
}
export class Particulas {
  constructor(w) { this.w = w; this.mem = w.memory.buffer; }
  f64(p, n) { return new Float64Array(this.mem, p, n); }
  /* La particula i-esima es la i-esima desde el centro: de ahi sale su entropia.
   * ini: Float64Array 3N con las posiciones del cuerpo en reposo; radio: el de cada roca */
  pon(modelo, ini, radio = 0) {
    const q = MODELOS[modelo], n = ini.length / 3; this.n = n; this.modelo = modelo;
    this.w.inicia(n, q.tipo, q.gama, radio); this.X = this.f64(this.w.pX(), 3 * n); this.V = this.f64(this.w.pV(), 3 * n); this.nuc = this.f64(this.w.pNuc(), 6);
    this.X.set(ini); this.V.fill(0); this.nuc.fill(0);
    if (q.n) { const K = this.f64(this.w.pK(), n); for (let i = 0; i < n; i++) K[i] = q.KN * enMasa(q.n, (i + 0.5) / n)[2] ** (1 + 1 / q.n - q.gama); }
  }
  mueve(x, v, giro = 0) { const { X, V, n } = this; for (let i = 0; i < n; i++) { const a = X[3 * i], b = X[3 * i + 1]; V[3 * i] += v[0] - giro * b; V[3 * i + 1] += v[1] + giro * a; V[3 * i + 2] += v[2]; for (let k = 0; k < 3; k++) X[3 * i + k] += x[k]; } if (giro) { const W = this.f64(this.w.pW(), 3 * n); for (let i = 0; i < n; i++) W[3 * i + 2] = giro; } for (let k = 0; k < 3; k++) { this.nuc[k] = x[k]; this.nuc[k + 3] = v[k]; } }
  /* Orbita circular en el plano xy, mirando siempre con la misma cara */
  circular(M, R, dist) { const w = Math.sqrt((M + 1) / dist ** 3); this.w.ponCentro(M, R); this.mueve([dist, 0, 0], [0, w * dist * Math.sqrt(M / (M + 1)), 0], w); this.M = M; }
  /* Paso parabolico con pericentro rp, empezando a la distancia r0, antes del pericentro */
  parabola(M, R, rp, r0) {
    const c = 2 * rp / r0 - 1, s = -Math.sqrt(Math.max(0, 1 - c * c)), h = Math.sqrt(2 * M * rp), k = M / h;
    this.w.ponCentro(M, R); this.mueve([r0 * c, r0 * s, 0], [-k * s, k * (1 + c), 0]); this.M = M;
  }
  avanza(n, tmax = Infinity, dtmax = 1) { return this.w.avanza(n, tmax, dtmax); }
  /* Energia orbital de cada particula respecto al cuerpo grande */
  energias() { const n = this.w.nVivas(), { X, V, M } = this, E = new Float64Array(n), lig = new Int32Array(this.mem, this.w.pLig(), n); for (let i = 0; i < n; i++) { const a = 3 * i; E[i] = (V[a] ** 2 + V[a + 1] ** 2 + V[a + 2] ** 2) / 2 - M / Math.hypot(X[a], X[a + 1], X[a + 2]); } return { E, lig: lig.slice(), n }; }
}
