/* Convierte los datos calculados en "estado del sistema en el instante T". T en millones de anos desde el origen (CAI). */
export const PLANETAS = {
  mercurio: { n: 'Mercurio', c: '#b9aea2', r: 0.383, tipo: 0 }, venus: { n: 'Venus', c: '#ecd08f', r: 0.95, tipo: 4 }, tierra: { n: 'Tierra', c: '#5aa6f0', r: 1, tipo: 1 }, marte: { n: 'Marte', c: '#e2683f', r: 0.532, tipo: 0 },
  jupiter: { n: 'Júpiter', c: '#dda878', r: 11.2, tipo: 2 }, saturno: { n: 'Saturno', c: '#f1d9a6', r: 9.45, tipo: 3 }, urano: { n: 'Urano', c: '#8fe3dd', r: 4.0, tipo: 4 }, neptuno: { n: 'Neptuno', c: '#5b7cf5', r: 3.88, tipo: 4 },
  quinto: { n: 'Quinto gigante', c: '#c79bf2', r: 3.9, tipo: 4 }, sexto: { n: 'Sexto gigante', c: '#f29bc4', r: 3.6, tipo: 4 }, intrusa: { n: 'Estrella intrusa', c: '#ff8a5c', r: 30, tipo: 0 } };
export const ORDEN = ['mercurio', 'venus', 'tierra', 'marte', 'jupiter', 'saturno', 'urano', 'neptuno'];
export const MT = 3.0034896e-6;
const liso = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
export const mezcla = (a, b, w) => { const o = [Math.exp(Math.log(a[0]) * (1 - w) + Math.log(b[0]) * w)]; for (let i = 1; i < 5; i++) o[i] = a[i] * (1 - w) + b[i] * w; o[5] = a[5] * (1 - w) + b[5] * w; return o; };

/* Serie de marcos: T[], y por cuerpo un tramo [k0,k1] con sus elementos */
export class Serie {
  constructor(d, bin) { this.T = d.T; this.c = new Map(); const L0 = Math.log(0.05), L1 = Math.log(3000);
    for (const [id, k0, n, off, m] of d.c) { const u = new Uint16Array(bin, off, n), s = new Int16Array(bin, off + 2 * n, 4 * n), e = new Float32Array(5 * n); for (let i = 0; i < n; i++) { e[5 * i] = Math.exp(L0 + u[i] / 65535 * (L1 - L0)); for (let j = 0; j < 4; j++) e[5 * i + 1 + j] = s[j * n + i] / 32767; } this.c.set(id, { id, k0, k1: k0 + n - 1, e, m }); } }
  k(T) { const t = this.T; if (T <= t[0]) return 0; if (T >= t[t.length - 1]) return t.length - 1; let a = 0, b = t.length - 1; while (b - a > 1) { const m = a + b >> 1; t[m] <= T ? a = m : b = m; } return a + (T - t[a]) / (t[b] - t[a]); }
  vivo(c, k) { return k >= c.k0 && k <= c.k1; }
  masa(c, k) { let m = c.m[0][1]; for (const [q, v] of c.m) if (q <= k) m = v; else break; return m; }
  lee(c, k) { k = Math.min(Math.max(k, c.k0), c.k1); const i = Math.floor(k), f = k - i, e = c.e, p = 5 * (i - c.k0), q = f > 0 ? p + 5 : p, o = [e[p] * (1 - f) + e[q] * f]; for (let j = 1; j < 5; j++) o[j] = e[p + j] * (1 - f) + e[q + j] * f; o[5] = this.masa(c, k); return o; }
}

export class Historia {
  constructor(d, bin) { this.d = d; this.s = {}; for (const k in d.series) this.s[k] = new Serie(d.series[k], bin); this.nodos = d.nodos; this.fin = d.fin; this.capitulos = d.capitulos; this.eventos = d.eventos; this.nombre = 'historia';
    this.emb = []; for (const [sn, dest] of Object.entries(d.destinos)) for (const c of this.s[sn].c.values()) if (c.id >= 100 && c.id < 1000) this.emb.push({ s: this.s[sn], sn, c, dest: dest[c.id] || null, T0: this.s[sn].T[c.k0], T1: this.s[sn].T[c.k1] }); }
  uDeT(T) { const n = this.nodos; for (let i = 1; i < n.length; i++) if (T <= n[i][1] || i === n.length - 1) { const [a, b] = [n[i - 1], n[i]]; return a[0] + (b[0] - a[0]) * Math.min(1, Math.max(0, (T - a[1]) / (b[1] - a[1]))); } return 1; }
  TdeU(u) { const n = this.nodos; for (let i = 1; i < n.length; i++) if (u <= n[i][0] || i === n.length - 1) { const [a, b] = [n[i - 1], n[i]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0]))); } return this.fin; }
  modal(clave, T) { const m = this.d.modos[clave], t = (T - this.fin) * 1e6; let h = 0, k = 0, p = 0, q = 0; for (const [g, A, f] of m.z) { const x = g * t + f; h += A * Math.cos(x); k += A * Math.sin(x); } for (const [g, A, f] of m.w) { const x = g * t + f; p += A * Math.cos(x); q += A * Math.sin(x); } return [m.a, h, k, p, q, m.m]; }
  fuente(clave, f, T) { if (f.serie === 'modos') return this.modal(clave, T); const s = this.s[f.serie], c = s.c.get(f.id); return s.lee(c, s.k(T)); }
  // elementos de un planeta en T, o null si aun no existe o ya no esta. Entre fuentes hay un empalme suave de duracion f.w
  planeta(clave, T) { const F = this.d.fuentes[clave]; if (!F) return null; for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; if (T < f.T0) continue; if (T > f.T1) return null; let o = this.fuente(clave, f, T); if (i > 0 && T < f.T0 + f.w) o = mezcla(this.fuente(clave, F[i - 1], Math.min(T, F[i - 1].hasta ?? f.T0)), o, liso((T - f.T0) / f.w)); return o; } return null; }
  grandes(T) { const o = []; for (const k in this.d.fuentes) { const e = this.planeta(k, T); if (e) o.push({ k, e }); }
    for (const q of this.emb) if (T >= q.T0 && T <= q.T1) { const d = q.dest && q.dest.p; if (d && this.d.fuentes[d].some((f) => f.id === q.c.id && f.serie === q.sn)) continue; o.push({ k: 'e' + q.c.id, e: q.s.lee(q.c, q.s.k(T)), dest: d }); } return o; }
  // cuerpos menores: llama a f(elementos, id, hielo)
  menores(T, f) { for (const m of this.d.menores) { if (T < m.T0 || T > m.T1) continue; const s = this.s[m.serie], k = s.k(T); for (const c of s.c.values()) if (c.id >= 1000 && s.vivo(c, k)) f(s.lee(c, k), c.id + (m.hielo ? 5000 : 0), m.hielo); } }
  gas(T) { const g = this.d.gas; return T <= g[0] ? 1 : T >= g[1] ? 0 : (1 - (T - g[0]) / (g[1] - g[0])) ** 0.7; }
  capitulo(T) { let c = this.capitulos[0]; for (const x of this.capitulos) if (T >= x.T0) c = x; return c; }
}

/* Mismo contrato, pero se va llenando con lo que calcula el laboratorio. Tiempo en anos */
export class EnVivo {
  constructor(nombres, menoresHielo) { this.m = []; this.nombre = 'laboratorio'; this.ids = nombres; this.hielo = menoresHielo; this.eventos = []; this.capitulos = []; this.fin = 1; this.vivo = true; }
  mete(m) { const f = (v) => { const o = new Map(); for (let i = 0; i < v.length; i += 7) o.set(v[i], [v[i + 2], v[i + 3], v[i + 4], v[i + 5], v[i + 6], v[i + 1]]); return o; }; this.m.push({ t: m.t, g: f(m.g), p: f(m.p) }); if (this.m.length > 1800) this.m = this.m.filter((_, i) => i % 2 === 0 || i > this.m.length - 3); this.fin = Math.max(m.t, 1); }
  uDeT(T) { return T / this.fin; } TdeU(u) { return u * this.fin; }
  par(T) { const M = this.m; let a = 0, b = M.length - 1; if (b < 1) return [M[0], M[0], 0]; while (b - a > 1) { const m = a + b >> 1; M[m].t <= T ? a = m : b = m; } return [M[a], M[b], Math.min(1, Math.max(0, (T - M[a].t) / (M[b].t - M[a].t)))]; }
  grandes(T) { if (!this.m.length) return []; const [a, b, w] = this.par(T), o = []; for (const [id, e] of a.g) { const f = b.g.get(id); if (!f && w > 0) continue; o.push({ k: this.ids[id], e: f ? mezcla(e, f, w) : e }); } return o; }
  planeta(k, T) { const x = this.grandes(T).find((q) => q.k === k); return x ? x.e : null; }
  menores(T, f) { if (!this.m.length) return; const [a, b, w] = this.par(T); for (const [id, e] of a.p) { const g = b.p.get(id); if (!g && w > 0) continue; f(g ? mezcla(e, g, w) : e, id, true); } }
  gas() { return 0; } capitulo() { return null; }
}
