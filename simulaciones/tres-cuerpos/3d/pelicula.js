/* Lleva una trayectoria a la escena: calcula por delante, avanza el tiempo, coloca los astros, dibuja las estelas y ajusta la escala. */
import { THREE, astro, Estela, aEscena, esTactil } from './base.js';
const PTS = esTactil ? 4000 : 9000;
export class Pelicula {
  constructor(B, n = 4) { this.B = B; this.g = new THREE.Group(); this.lienzo = new THREE.Group(); this.g.add(this.lienzo); this.astros = []; this.estelas = []; for (let i = 0; i < n; i++) { const a = astro('estrella', '#ffffff', 0.05), e = new Estela('#ffffff', PTS); this.astros.push(a); this.estelas.push(e); this.g.add(a); this.lienzo.add(e.o); } this.P = new Float64Array(24); this.Q = new Float64Array(12); this.vel = 1; this.t = 0; this.freno = true; this.zoom = 1; this.pos = this.astros.map((a) => a.position); }
  /* T: trayectoria. o: { astros: [{ tipo, color, radio, nombre }], r0: tamano que cabe en pantalla, ritmo: unidades de tiempo por segundo,
   *   cola: duracion de la estela, fija: que no se apague, marco(P, t, Q): cambia de sistema de referencia, sigue: ajustar la escala, tmax,
   *   muestra: si va tan deprisa que no hay que dibujar cada paso, un punto de la estela cada tanto tiempo } */
  pon(T, o) {
    this.T = T; this.o = { cola: 5, ritmo: 1, r0: 1, sigue: true, tmax: Infinity, ...o }; this.t = 0; this.zoom = 1; this.meta = null; this.astros.forEach((a, i) => { const q = o.astros[i]; a.visible = !!q; this.estelas[i].o.visible = !!q && q.estela !== false; if (q) { a.pinta(q.tipo || 'estrella', q.color, q.radio); this.estelas[i].u.uC.value.set(q.color); } }); this.colas(); T.calcula(1e-6); this.P.fill(0); this.P.set(T.en(0));
  }
  /* Cambia de trayectoria sin tocar lo demas */
  relevo(T) { this.T = T; T.calcula(1e-6); this.P.fill(0); this.P.set(T.en(0)); this.rehaz(); }
  colas(v = this.largo ?? 1) { this.largo = v; for (const e of this.estelas) { e.u.uVent.value = Math.max(1e-9, this.o.cola * v); e.u.uMin.value = this.o.fija ? 0.55 : 0.06; e.u.uOp.value = v ? 0.9 : 0; } this.rehaz(); }
  rehaz() { for (const e of this.estelas) e.vacia(); this.sig = null; }
  cambia(o) { Object.assign(this.o, o); this.colas(); }
  get escala() { return 3 / this.o.r0 * this.zoom; }
  /* Mete en las estelas los pasos hasta t. Cada paso se parte segun lo que giran las parejas en el */
  estela() {
    const { T, o, M = T.M } = this, n = o.astros.length, s0 = 3 / o.r0, kt = T.busca(this.t); if (this.sig === null || kt < this.sig - PTS / 3 || (this.t < this.tEst - this.o.cola * 0.02 && o.muestra) || (this.t < this.tEst - this.o.cola * 0.02 && this.sig - T.busca(Math.max(0, this.t - o.cola * this.largo)) > PTS / 5)) { for (const e of this.estelas) e.vacia(); this.nueva = true; this.sig = Math.max(T.busca(Math.max(0, this.t - o.cola * this.largo)), kt - Math.floor(PTS / 4)); }
    if (o.muestra) { T.calcula(this.t + o.muestra, 10); this.sigT = this.nueva ? Math.max(0, this.t - o.cola * this.largo) : this.sigT; this.nueva = false; for (let i = 0; i < 400 && this.sigT <= Math.min(T.tFin, this.t + o.muestra); i++, this.sigT += o.muestra) { this.marca(T.en(this.sigT), this.sigT, n); for (let i = 0; i < n; i++) if (o.astros[i].estela !== false) this.estelas[i].mete(this.Q[3 * i] * s0, this.Q[3 * i + 1] * s0, this.Q[3 * i + 2] * s0, this.sigT); } this.sig = kt; this.tEst = this.t; for (const e of this.estelas) e.u.uT.value = this.t; return; }
    let hechos = 0; if (kt - this.sig > 900) this.sig = kt - 900; // si va muy deprisa, no se dibuja todo
    while (this.sig <= kt && this.sig < T.N) {
      const k = this.sig++, t0 = T.tk(k), h = T.tk(k + 1) - t0; T.carga(k); let w = 0; const E = M.E; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (T.m[i] + T.m[j]) { const d = Math.hypot(E[6 + 3 * i] - E[6 + 3 * j], E[7 + 3 * i] - E[7 + 3 * j], E[8 + 3 * i] - E[8 + 3 * j]); w = Math.max(w, h * Math.sqrt((T.m[i] + T.m[j]) / d ** 3)); }
      const c = o.partes || Math.min(16, Math.max(2, Math.ceil(w * 11))); for (let q = 0; q < c; q++) { const t = t0 + h * q / c; M.w.evalua(h * q / c); this.marca(M.S, t, n); for (let i = 0; i < n; i++) if (o.astros[i].estela !== false) this.estelas[i].mete(this.Q[3 * i] * s0, this.Q[3 * i + 1] * s0, this.Q[3 * i + 2] * s0, t); }
      if (++hechos > 900) break;
    }
    if (this.sig >= T.N) this.sig = Math.max(0, T.N); this.tEst = this.t; for (const e of this.estelas) e.u.uT.value = this.t;
  }
  marca(S, t, n) { const { Q, o } = this; for (let i = 0; i < n; i++) { Q[3 * i] = S[6 * i]; Q[3 * i + 1] = S[6 * i + 1]; Q[3 * i + 2] = S[6 * i + 2]; } o.marco?.(S, t, Q, n); }
  /* Tiempo que tarda la pareja mas junta en dar la vuelta, como si fuera una orbita: sirve para frenar en los encuentros */
  lento() { const { P, T } = this; let m = Infinity; for (let i = 0; i < (this.o.frenan || T.n); i++) for (let j = 0; j < i; j++) if (T.m[i] + T.m[j]) { const d = Math.hypot(P[6 * i] - P[6 * j], P[6 * i + 1] - P[6 * j + 1], P[6 * i + 2] - P[6 * j + 2]); m = Math.min(m, Math.sqrt(d ** 3 / (T.m[i] + T.m[j]))); } return m; }
  cuadro(dt, corre, tReloj) {
    const { T, o } = this, n = o.astros.length;
    if (corre) { let r = o.ritmo * this.vel; if (this.freno && o.frena !== false) r = Math.max(r * 0.12, Math.min(r, this.lento() * 1.6 * Math.max(1, this.vel))); this.r = r; let t = Math.min(this.t + dt * r, o.tmax); T.calcula(t, 25); if (T.tFin < t) t = T.tFin; this.t = t; } else this.r = 0;
    this.P.set(T.en(this.t)); this.estela(); this.marca(this.P, this.t, n);
    let rm = 0; for (let i = 0; i < n; i++) if (o.astros[i].cuenta !== false) rm = Math.max(rm, Math.hypot(this.Q[3 * i], this.Q[3 * i + 1], this.Q[3 * i + 2])); const z = o.sigue ? Math.min(1, Math.max(o.zmin ?? 0.2, o.r0 / Math.max(rm, 1e-12))) : 1; this.zoom = this.meta === null ? z : this.zoom * Math.exp(Math.log(z / this.zoom) * Math.min(1, dt * 1.6)); this.meta = z;
    this.lienzo.scale.setScalar(this.zoom); const s = this.escala; for (let i = 0; i < n; i++) { aEscena(this.Q[3 * i] * s, this.Q[3 * i + 1] * s, this.Q[3 * i + 2] * s, this.astros[i].position); this.astros[i].u.uT.value = tReloj; }
  }
  va(t) { this.t = Math.min(Math.max(0, t), this.T.tFin); }
  get acabado() { return this.t >= this.o.tmax || this.T.lleno && this.t >= this.T.tFin; }
}
/* Valores en puntos repartidos entre 0 y tmax, que se van completando segun avanza el calculo */
export class Serie {
  constructor(f, n = 500) { this.f = f; this.n = n; this.clave = null; }
  pon(T, tmax) { if (this.T !== T || this.tmax !== tmax) { this.T = T; this.tmax = tmax; this.L = []; } T.calcula(tmax, 5); const t0 = performance.now(); while (this.L.length <= this.n && performance.now() - t0 < 6) { const t = tmax * this.L.length / this.n; if (t > T.tFin) break; this.L.push([t, this.f(T.en(t), t)]); } return this.L; }
}
