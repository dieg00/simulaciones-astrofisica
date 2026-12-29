/* Tres estrellas: orbitas que se repiten, orbitas que no, y las que ponga uno. Con un planeta si se quiere. */
import { THREE, flechas, aEscena, linea } from '../3d/base.js';
import { Pelicula, Serie } from '../3d/pelicula.js';
import { Trayectoria, invariantes, centra } from '../motor/motor.js';
import { CASOS, caso } from '../fisica/casos.js';
import { luz, temperatura } from '../fisica/unidades.js';
import { rango, grupo, interruptor, datos, nodo, marco, traza } from '../ui.js';
import { COL, NOM, tiempo as tiempo1, ritmo as ritmo1, distancia as distancia1, veloz as veloz1, radioE, radioReal, es, fij, cien, ejeT, alCentro, graficaDist } from './comun.js';
const PLANETA = '#d8cfca';
export function modoTres(B, motor) {
  const peli = new Pelicula(B, 4), fl = flechas(12, 0.011), rejilla = linea(97, '#fff0cf', 0.16), g = new THREE.Group(); g.add(peli.g, fl, rejilla);
  let q = caso('ocho'), C = q.cuerpos(), T = null, planeta = false, ver = 'no', edita = false, cogido = null, Tg = 1, e0 = null, dibujada = null, mio = false; const o = new THREE.Vector3(), w = new THREE.Vector3(), ini = new Float64Array(24);
  const dist = new Serie((S) => alCentro(S, C), 700);
  /* Newton no tiene tamaño propio: el mismo movimiento vale s veces mas grande si el tiempo se alarga s^1,5. Con planeta se elige s para que empiece a 10 grados */
  let esc = 1; const tiempo = (t) => tiempo1(t * esc ** 1.5), ritmo = (r) => ritmo1(r * esc ** 1.5), distancia = (d) => distancia1(d * esc), veloz = (v) => veloz1(v / Math.sqrt(esc));
  const flujo = (S) => { let f = 0; for (let i = 0; i < 3; i++) f += luz(C[i].m) / Math.max(1e-9, (S[18] - S[6 * i]) ** 2 + (S[19] - S[6 * i + 1]) ** 2 + (S[20] - S[6 * i + 2]) ** 2); return f / esc ** 2; }, temp = new Serie((S) => temperatura(flujo(S)) - 273.15, 700);
  /* Planeta en orbita circular alrededor de la primera estrella, a la quinta parte de la distancia a la vecina */
  function ponPlaneta() { const a = C[0], d = Math.min(...[1, 2].map((i) => Math.hypot(...a.x.map((v, k) => v - C[i].x[k])))) * 0.2, v = Math.sqrt(a.m / d); return { m: 0, x: [a.x[0], a.x[1] + d, a.x[2]], v: [a.v[0] - v, a.v[1], a.v[2]] }; }
  const datosAstros = () => [...COL.map((c, i) => ({ color: c, radio: radioE(C[i].m), nombre: NOM[i] })), ...(planeta ? [{ tipo: 'tierra', color: PLANETA, radio: 0.026, nombre: 'Planeta', cuenta: false }] : [])];
  function arranca() {
    if (planeta && C.length < 4) C.push(ponPlaneta()); if (!planeta) C.length = 3;
    T = new Trayectoria(motor, C); esc = 1; if (planeta) { T.calcula(1e-6); esc = Math.sqrt(flujo(T.en(0)) / (283.15 / 278.3) ** 4); } const r0 = mio ? Math.max(0.4, ...C.slice(0, 3).map((c) => Math.hypot(...c.x))) * 1.25 : q.r0; peli.pon(T, { astros: datosAstros(), r0, ritmo: q.ritmo, cola: !mio && q.T ? q.T * (q.tercio ? 0.332 : 1.02) : q.cola || 4, fija: !mio && !!q.T && !q.cola, tmax: mio ? 400 : q.tmax || 4000, zmin: q.zmin, frenan: 3 });
    Tg = !mio && q.T ? Math.max(q.T * 2, 12) : 16; e0 = null; dibujada = null;
  }
  /* Al cambiar algo a mano deja de ser la orbita del catalogo */
  const suelto = () => { mio = true; arranca(); };
  function elige(id) { q = caso(id); mio = false; C = q.cuerpos(); rM.forEach((r, i) => r.pon(C[i].m)); planeta = false; bP.pon(false); arranca(); }
  // ---- panel ----
  const info = datos(), sel = nodo('select', { id: 'caso' }, ...CASOS.map(([n, L]) => nodo('optgroup', { label: n }, ...L.map((c) => nodo('option', { value: c.id }, c.nombre))))); sel.onchange = () => { edita && ponEdita(false); elige(sel.value); };
  const rM = [0, 1, 2].map((i) => { const r = rango(NOM[i], 0.1, 5, 0.1, 1, (v) => `${fij(v, 1)} ${v === 1 ? 'sol' : 'soles'}`, (v) => { C = q.id === 'azar' || mio ? C : q.cuerpos(); C = C.map((c) => ({ ...c })); C[i].m = v; rM.forEach((r, k) => { C[k].m = r.valor(); }); C = centraTres(C); suelto(); }); r.style.setProperty('--marca', COL[i]); r.classList.add('marca'); return r; });
  const centraTres = (C) => centra(C.slice(0, 3));
  const bE = nodo('button', { type: 'button', on: { click: () => ponEdita(!edita) } }, 'Mover a mano'); bE.setAttribute('aria-pressed', false);
  function ponEdita(v) { edita = v; bE.textContent = v ? 'Soltar' : 'Mover a mano'; bE.setAttribute('aria-pressed', v); if (v) { peli.va(0); peli.rehaz(); peli.cambia({ sigue: false }); M.pide?.(false); } else { suelto(); M.pide?.(true); } }
  const bP = interruptor('Añadir un planeta', false, (v) => { planeta = v; if (!v) C.length = 3; arranca(); }), bF = interruptor('Frenar en los encuentros', true, (v) => { peli.freno = v; });
  const panel = nodo('div', {}, nodo('label', { htmlFor: 'caso' }, 'Empezar con', sel), nodo('div', { className: 'fila par' }, bE, nodo('button', { type: 'button', on: { click: () => { sel.value = 'azar'; edita && ponEdita(false); elige('azar'); } } }, 'Al azar')), info, nodo('h3', {}, 'Masas'), ...rM, bP, bF);
  const barra = [grupo('Flechas', [['no', 'Ninguna'], ['v', 'Velocidad'], ['a', 'Atracción']], 'no', (v) => { ver = v; }), grupo('Estela', [[0.25, 'Corta'], [1, 'Media'], [4, 'Larga']], 1, (v) => peli.colas(v)), grupo('Ver', [['alto', 'Desde arriba'], ['lado', 'En ángulo']], '', (v) => (v === 'alto' ? B.vista(0, 11, 0.01) : B.vista(2, 6.5, 8.6)), 'accion')];
  // ---- mover a mano: el raton coge una estrella o la punta de su flecha ----
  const KV = 0.55, base = new THREE.Vector3(), pl = new THREE.Plane(), rc = new THREE.Raycaster();
  const punta = (i, r) => { const s = peli.escala, c = C[i]; return aEscena((c.x[0] + c.v[0] * KV * peli.o.r0) * s, (c.x[1] + c.v[1] * KV * peli.o.r0) * s, (c.x[2] + c.v[2] * KV * peli.o.r0) * s, r); };
  function enPlano(v2, p) { rc.setFromCamera(v2, B.cam); base.set(0, 1, 0); if (Math.abs(rc.ray.direction.y) < 0.3) base.copy(rc.ray.direction).negate(); pl.setFromNormalAndCoplanarPoint(base, p); return rc.ray.intersectPlane(pl, new THREE.Vector3()); }
  const M = {
    id: 'tres', nombre: 'Tres estrellas', g, panel, barra, peli, velocidades: [[0.25, 'Muy lento'], [0.5, 'Lento'], [1, 'Normal'], [3, 'Rápido'], [10, 'Muy rápido']], vel: 1, etiquetaGrafica: 'Distancia de cada estrella al centro de masas a lo largo del tiempo',
    entra() { if (!T) elige('ocho'); B.vista(0.8, 9.2, 6.2); B.bloom.strength = 0.35; }, reinicia() { if (edita) ponEdita(false); else { peli.va(0); peli.rehaz(); } }, acabado: () => peli.acabado,
    empieza() { if (edita) ponEdita(false); },
    agarra(v2, px) { if (!edita) return false; let mejor = 26; cogido = null; for (let i = 0; i < 3; i++) for (const que of ['x', 'v']) { const p = que === 'x' ? peli.pos[i] : punta(i, o), s = B.proyecta(p), d = Math.hypot(s[0] - px[0], s[1] - px[1]) - (que === 'v' ? 4 : 0); if (d < mejor) { mejor = d; cogido = [i, que]; } } return !!cogido; },
    lleva(v2) { const [i, que] = cogido, p = enPlano(v2, que === 'x' ? peli.pos[i] : punta(i, o)); if (!p) return; const s = peli.escala, x = [p.x / s, -p.z / s, p.y / s]; C = C.map((c) => ({ ...c, x: [...c.x], v: [...c.v] })); for (let k = 0; k < 3; k++) if (que === 'x') C[i].x[k] = Math.max(-3 * peli.o.r0, Math.min(3 * peli.o.r0, x[k])); else C[i].v[k] = Math.max(-4, Math.min(4, (x[k] - C[i].x[k]) / KV / peli.o.r0)); if (C[3]) C.length = 3; if (planeta) C.push(ponPlaneta()); T = new Trayectoria(motor, C); peli.relevo(T); mio = true; },
    suelta() { cogido = null; C = centraTres(C); planeta && C.push(ponPlaneta()); T = new Trayectoria(motor, C); peli.relevo(T); },
    cuadro(t, dt, corre) {
      peli.vel = M.vel; peli.cuadro(dt, corre && !edita, t); const n = C.length, s = peli.escala, P = peli.P; fl.empieza();
      if (edita || ver !== 'no') { let mx = 1e-9; const F = []; for (let i = 0; i < n; i++) { if (ver === 'a' && !edita) { const a = [0, 0, 0]; for (let j = 0; j < 3; j++) if (j !== i) { const d = [0, 1, 2].map((k) => P[6 * j + k] - P[6 * i + k]), r = Math.hypot(...d); for (let k = 0; k < 3; k++) a[k] += C[j].m * d[k] / r ** 3; } const A = Math.hypot(...a), f = Math.min(1.6, 0.45 * Math.sqrt(A)) / (A || 1); F.push(a.map((v) => v * f)); } else F.push([0, 1, 2].map((k) => P[6 * i + 3 + k] * KV * (edita ? 3 * peli.zoom : Math.min(3, 3 / Math.max(1, Math.hypot(P[6 * i + 3], P[6 * i + 4], P[6 * i + 5]) / 1.6))))); }
        for (let i = 0; i < (edita ? 3 : n); i++) fl.pon(peli.pos[i], aEscena(...F[i], w), COL[i] || PLANETA, edita ? 1.5 : 1); } fl.termina();
      if (peli.t > Tg * 0.98) Tg *= 1.6; rejilla.visible = edita; if (edita && dibujada !== s) { dibujada = s; rejilla.pon((u) => [3 * Math.cos(u * 2 * Math.PI), 0, 3 * Math.sin(u * 2 * Math.PI)]); }
      if (e0 === null) { ini.set(T.en(0)); e0 = invariantes(T.m, ini); }
      if (T.fuga && peli.t > T.fuga.t * 1.02 + 25 && corre) M.pide?.(false);
    },
    etiquetas(E) { const n = C.length; for (let i = 0; i < n; i++) E(i < 3 ? NOM[i] : 'Planeta', peli.pos[i], i < 3 ? radioE(C[i].m) : 0.03, edita && i < 3 ? veloz(Math.hypot(...C[i].v)) : ''); },
    texto() {
      const P = peli.P, t = peli.t; let d = Infinity; for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) d = Math.min(d, Math.hypot(P[6 * i] - P[6 * j], P[6 * i + 1] - P[6 * j + 1], P[6 * i + 2] - P[6 * j + 2])); const v = Math.max(...[0, 1, 2].map((i) => Math.hypot(P[6 * i + 3], P[6 * i + 4], P[6 * i + 5]))), I = invariantes(T.m, P), min = T.dmin, toca = min.d * esc < radioReal(C[min.i]?.m || 0) + radioReal(C[min.j]?.m || 0), err = Math.abs(I.E / e0.E - 1);
      const f = [['Más cerca ahora', distancia(d)], ['Velocidad mayor', veloz(v)], ...(min.t <= t && min.j < 3 ? [['Paso más cercano', distancia(min.d)]] : []), ['Error de la energía', err < 1e-15 ? 'menos de 10⁻¹⁵' : cien(err, 1)]]; if (planeta) f.push(['Planeta', `${fij(temperatura(flujo(P)) - 273.15, 0)} °C`], ['Tamaño del trío', `× ${es(esc, 2)}`]); f.push(['Ritmo', ritmo(peli.r)]); info.pon(f);
      if (edita) return ['Coloca las estrellas', '<b>Mover a mano.</b> Arrastra cada estrella a su sitio y la punta de su flecha para cambiar la velocidad. Después, pulsa «Soltar».'];
      let tx = mio ? '<b>Tu sistema.</b> Has cambiado masas, posiciones o velocidades. Lo normal es que acabe con una estrella despedida.' : q.txt;
      if (T.choque && t >= T.tFin * 0.999) tx = '<b>Choque.</b> Dos estrellas han caído una sobre otra y el cálculo se para aquí.';
      else if (T.fuga && t >= T.fuga.t) { const i = T.fuga.q; tx = `<b>La ${NOM[i].toLowerCase()} se va para siempre</b>, a ${veloz(Math.hypot(P[6 * i + 3], P[6 * i + 4], P[6 * i + 5]))}. Las otras dos quedan en pareja, más juntas que antes: de ahí ha salido la energía.`; }
      else if (planeta) { const c = temperatura(flujo(P)) - 273.15; tx = `<b>Un planeta con tres soles.</b> Ahora está a ${fij(c, 0)} °C. ${c > 100 ? 'El agua herviría.' : c < -60 ? 'Todo estaría helado.' : 'Podría haber agua líquida.'} Sale solo de la luz que recibe, sin atmósfera. El trío se ha agrandado para que empiece a 10 °C.`; }
      if (toca && min.t <= t && min.j < 3 && t - min.t < 3 * peli.r + 0.5) tx += ' <b>Han pasado tan cerca que dos soles de verdad se habrían tocado.</b>'; return [tiempo(t), tx];
    },
    grafica(c, W, H) {
      const L = planeta ? temp.pon(T, Math.min(Tg, peli.o.tmax)) : dist.pon(T, Math.min(Tg, peli.o.tmax)); let X; if (planeta) { const e15 = esc ** 1.5, ej = ejeT(Tg * e15, W), tx = ej.tx.map((v) => v / e15), fx = (v) => ej.fx(v * e15); let a = 0, b = 0; for (const [, v] of L) { a = Math.min(a, v); b = Math.max(b, v); } b = Math.min(Math.max(b, 120), 1500); a = Math.max(Math.min(a, -50), -273); const p = b - a > 900 ? 500 : b - a > 350 ? 200 : 100, ty = []; for (let v = Math.ceil(a / p) * p; v <= b; v += p) ty.push(v); X = marco(c, W, H, { x: [0, Tg], y: [a - 10, b + 10], ty, fy: (v) => `${v}°`.replace('-', '−'), tx, fx, titulo: 'Temperatura del planeta, °C' }); X.den(() => { c.fillStyle = 'rgba(90,170,120,.2)'; c.fillRect(X.ml, X.Y(100), W, X.Y(0) - X.Y(100)); traza(c, L.map(([t, v]) => [X.X(t), X.Y(v)]), '#fff0cf', 1.6); }); }
      else X = graficaDist(c, W, H, L, Tg);
      return { x: X.X(Math.min(peli.t, Tg)), M: X };
    },
    arrastra(X, p) { peli.va(X.xInv(p)); }, mueve(k) { peli.va(peli.t + k * Tg); },
  }; return M;
}
