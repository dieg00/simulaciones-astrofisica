/* Envoltorio de motor.wasm. Sirve igual en la pagina, en los trabajadores y en Node.
 * Unidades: G = 1. Con masas en soles y distancias en unidades astronomicas, el tiempo va en años / 2 pi. */
export async function cargaMotor(bytes) { const { instance } = await WebAssembly.instantiate(bytes, {}); return new Motor(instance.exports); }
export class Motor {
  /* E es el estado: t, su resto, masas [4], x [4][3], restos de x, v [4][3], restos de v, numero de cuerpos */
  constructor(w) { this.w = w; this.E = new Float64Array(w.memory.buffer, w.pEst(), w.tamEst()); this.S = new Float64Array(w.memory.buffer, w.pSal(), 24); }
  /* cuerpos: [{m, x: [3], v: [3]}] */
  pon(cuerpos, t = 0) { const { E } = this; E.fill(0); E[0] = t; E[E.length - 1] = cuerpos.length; cuerpos.forEach((c, i) => { E[2 + i] = c.m; for (let k = 0; k < 3; k++) { E[6 + 3 * i + k] = c.x[k]; E[30 + 3 * i + k] = c.v[k]; } }); }
  guarda() { return this.E.slice(); }
}
/* Pone el centro de masas quieto en el origen */
export function centra(C) { const M = C.reduce((s, c) => s + c.m, 0), o = [0, 1, 2].map((k) => C.reduce((s, c) => s + c.m * c.x[k], 0) / M), u = [0, 1, 2].map((k) => C.reduce((s, c) => s + c.m * c.v[k], 0) / M); return C.map((c) => ({ ...c, x: c.x.map((a, k) => a - o[k]), v: c.v.map((a, k) => a - u[k]) })); }
/* Energia y momento angular. P: salida del motor, [x, y, z, vx, vy, vz] por cuerpo */
export function invariantes(m, P) {
  let T = 0, U = 0; const L = [0, 0, 0], n = m.length;
  for (let i = 0; i < n; i++) { const a = 6 * i; T += m[i] * (P[a + 3] ** 2 + P[a + 4] ** 2 + P[a + 5] ** 2) / 2; for (let k = 0; k < 3; k++) { const p = (k + 1) % 3, q = (k + 2) % 3; L[k] += m[i] * (P[a + p] * P[a + 3 + q] - P[a + q] * P[a + 3 + p]); } for (let j = 0; j < i; j++) if (m[i] * m[j]) U -= m[i] * m[j] / Math.hypot(P[a] - P[6 * j], P[a + 1] - P[6 * j + 1], P[a + 2] - P[6 * j + 2]); }
  return { E: T + U, T, U, L: Math.hypot(...L) };
}
/* Una trayectoria que se calcula poco a poco y se puede consultar en cualquier instante ya calculado.
 * Guarda el principio de cada paso; para leer entre medias rehace la serie de ese paso.
 * Lo perdido al redondear solo se guarda en el estado vivo: para dibujar no hace falta y ocuparia el doble.
 * cita, alCitar: para en ese instante y deja cambiar el estado, por ejemplo para encender un motor. */
export class Trayectoria {
  constructor(motor, cuerpos, { tope = 300000 } = {}) { this.M = motor; this.n = cuerpos.length; this.m = cuerpos.map((c) => c.m); this.anc = 1 + 6 * this.n; this.A = new Float64Array(this.anc * 1024); this.N = 0; this.tope = tope; motor.pon(cuerpos); this.vivo = motor.guarda(); this.fuga = null; this.dmin = { d: Infinity, t: 0 }; this.k = -1; this.tFin = 0; this.lleno = false; }
  /* Calcula hasta tmax o hasta gastar ms milisegundos. Devuelve si ha llegado */
  calcula(tmax, ms = Infinity, cada) {
    if (this.tFin >= tmax || this.lleno) return true; const { M, n } = this, E = M.E, w = M.w, t0 = performance.now(); E.set(this.vivo); let c = 0; M.due = null; // el motor es uno para todas: quien tuviera su serie cargada tiene que rehacerla
    while (E[0] < tmax) {
      if (this.N >= this.tope) { this.lleno = true; break; } if ((this.N + 2) * this.anc > this.A.length) { const B = new Float64Array(this.A.length * 2); B.set(this.A); this.A = B; }
      const o = this.N * this.anc, A = this.A; A[o] = E[0]; for (let i = 0; i < 3 * n; i++) { A[o + 1 + i] = E[6 + i]; A[o + 1 + 3 * n + i] = E[30 + i]; }
      const h = w.paso(this.cita ?? Infinity); this.N++; if (this.cita && E[0] >= this.cita) this.alCitar(E); if (!(h > 1e-14)) { this.lleno = true; this.choque = true; break; }
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (this.m[i] || this.m[j]) { const d = Math.hypot(E[6 + 3 * i] - E[6 + 3 * j], E[7 + 3 * i] - E[7 + 3 * j], E[8 + 3 * i] - E[8 + 3 * j]); if (d < this.dmin.d) this.dmin = { d, t: E[0], i, j }; }
      if (!this.fuga && n >= 3) { const q = w.fuga(); if (q) this.fuga = { q: q - 1, t: E[0] }; } cada?.(this.N - 1, h);
      if ((++c & 15) === 0 && performance.now() - t0 > ms) break;
    }
    this.tFin = E[0]; this.vivo = M.guarda(); return this.tFin >= tmax || this.lleno;
  }
  tk(k) { return k < this.N ? this.A[k * this.anc] : this.tFin; }
  busca(t) { let a = 0, b = this.N - 1; if (this.ult < this.N - 1 && this.tk(this.ult) <= t && t < this.tk(this.ult + 1)) return this.ult; while (a < b) { const c = (a + b + 1) >> 1; if (this.tk(c) <= t) a = c; else b = c - 1; } return this.ult = a; }
  /* Deja cargada la serie del paso k */
  carga(k) { if (this.k === k && this.M.due === this) return; const { M, n, A } = this, E = M.E, o = k * this.anc; E.fill(0); E[E.length - 1] = n; E[0] = A[o]; for (let i = 0; i < n; i++) E[2 + i] = this.m[i]; for (let i = 0; i < 3 * n; i++) { E[6 + i] = A[o + 1 + i]; E[30 + i] = A[o + 1 + 3 * n + i]; } M.w.calculaSerie(); this.k = k; M.due = this; }
  /* Posiciones y velocidades en t: [x, y, z, vx, vy, vz] por cuerpo, dentro de la memoria del motor */
  en(t) { t = Math.min(Math.max(t, 0), this.tFin); const k = this.busca(t); this.carga(k); this.M.w.evalua(t - this.tk(k)); return this.M.S; }
}
