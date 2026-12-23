/* Hilo aparte: calcula sin parar la pagina. Se carga junto a particulas.js e iniciales.js, sin sus export. */
let S = null, INI = null, corre = false, ritmo = 2, meta = 0, ultimo = 0, libre = true, exp = null, turno = 0, nG = 0, tG = 0, vez = 0;
const canal = new MessageChannel(); canal.port1.onmessage = (e) => { if (e.data === vez) tic(); }; const sigue = () => canal.port2.postMessage(vez);
/* Trozos sueltos: grupos de al menos 10 particulas que casi se tocan */
function grumos() {
  const n = S.w.nVivas(), X = S.X, l2 = (2.3 * S.radio) ** 2, orden = Array.from({ length: n }, (_, i) => i).sort((a, b) => X[3 * a] - X[3 * b]), de = new Int32Array(n).fill(-1), raiz = (i) => { while (de[i] >= 0) i = de[i]; return i; }, l = Math.sqrt(l2);
  for (let a = 0; a < n; a++) { const i = orden[a]; for (let b = a + 1; b < n; b++) { const j = orden[b], dx = X[3 * j] - X[3 * i]; if (dx > l) break; if (dx * dx + (X[3 * j + 1] - X[3 * i + 1]) ** 2 + (X[3 * j + 2] - X[3 * i + 2]) ** 2 < l2) { let p = raiz(i), q = raiz(j); if (p !== q) { if (de[p] > de[q]) [p, q] = [q, p]; de[p] += de[q]; de[q] = p; } } } }
  let c = 0; for (let i = 0; i < n; i++) if (de[i] <= -10) c++; return c;
}
function envia() {
  if (!libre) return; libre = false; S.w.salida(); const n = S.w.nVivas(), P = new Float32Array(S.mem, S.w.pSal(), 4 * n).slice(), id = Uint16Array.from(new Int32Array(S.mem, S.w.pId(), n)), { E, lig } = S.energias(), est = new Uint8Array(n); let ne = 0, nb = 0; const caen = [];
  for (let i = 0; i < n; i++) if (!lig[i]) { if (E[i] < 0) { est[i] = 1; nb++; caen.push(E[i]); } else { est[i] = 2; ne++; } }
  const t = S.w.tiempo(), ahora = performance.now(); if (exp.modelo === 'rocas' && ahora - tG > 700) { tG = ahora; nG = grumos(); }
  const m = { op: 'foto', turno, n, P, id, est, t, nuc: Array.from(S.nuc), lig: S.w.masaLigada(), comido: S.w.masaComida(), cae: nb / S.n, escapa: ne / S.n, grumos: nG, freno: S.w.enFreno() > 0, E: Float32Array.from(caen) }; postMessage(m, [P.buffer, id.buffer, est.buffer, m.E.buffer]);
}
function tic() {
  if (!S || !corre) return; const t0 = performance.now(); meta = Math.min(meta + Math.min(0.1, (t0 - ultimo) / 1000) * ritmo, S.w.tiempo() + ritmo * 0.2); ultimo = t0;
  if (S.w.tiempo() < meta && S.w.nVivas() > 1) { do S.avanza(1, Infinity, exp.dtmax); while (S.w.tiempo() < meta && performance.now() - t0 < 12); envia(); sigue(); } else { const v = vez; setTimeout(() => { if (v === vez) tic(); }, 6); }
}
onmessage = async ({ data: q }) => {
  if (q.op === 'carga') { INI = leeIniciales(q.ini); S = await cargaMotor(q.wasm); postMessage({ op: 'listo' }); }
  else if (q.op === 'pon') { exp = q; turno = q.turno; const I = INI[`${q.talla}-${q.modelo}`]; S.pon(q.modelo, I.X, I.radio); S.radio = I.radio; if (q.parabola) S.parabola(q.M, q.R, q.rp, q.r0); else { S.circular(q.M, q.R, q.r0); S.w.ponFreno(q.tau, q.meta); } S.avanza(1, Infinity, 1e-4); meta = S.w.tiempo(); nG = 1; tG = 0; libre = true; envia(); vez++; ultimo = performance.now(); if (corre) sigue(); }
  else if (q.op === 'corre') { corre = q.si; ritmo = q.ritmo; vez++; ultimo = performance.now(); if (S && exp) { meta = S.w.tiempo(); if (corre) sigue(); } }
  else if (q.op === 'meta') { exp.meta = q.meta; S.w.ponFreno(q.tau, q.meta); }
  else if (q.op === 'ok') { libre = true; }
};
