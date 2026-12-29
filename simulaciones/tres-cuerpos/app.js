/* Une los cuatro modos con la interfaz */
import { crearBase, THREE } from './3d/base.js';
import { $, MOVIL, nodo } from './ui.js';
import { cargaMotor } from './motor/motor.js';
import { modoTres } from './modos/tres.js';
import { modoCaos } from './modos/caos.js';
import { modoLagrange } from './modos/lagrange.js';
import { modoReales } from './modos/reales.js';

let B = null; try { B = crearBase($('lienzo')); } catch (e) { $('sin').hidden = false; $('lienzo').hidden = true; console.warn(e); }
if (!B) { const cam = new THREE.PerspectiveCamera(); B = { nada: true, esc: new THREE.Scene(), cam, bloom: {}, ctl: {}, W: 1, H: 1, medir() {}, cuadro() {}, proyecta: () => [0, 0, 2], vista() {}, acerca() {}, enPixeles: () => 1 }; }
const bytes = (id) => Uint8Array.from(atob($(id).textContent.trim()), (c) => c.charCodeAt(0)), wasm = bytes('d-wasm');
let m = null, corre = true, gra = null, pintar = 0, MODOS = [], bot = [];

// ---- cambio de modo ----
const zoom = nodo('div', { className: 'gr' }, nodo('span', {}, 'Acercar'), nodo('button', { type: 'button', ariaLabel: 'Alejar', on: { click: () => B.acerca(1.25) } }, '−'), nodo('button', { type: 'button', ariaLabel: 'Acercar', on: { click: () => B.acerca(0.8) } }, '+'));
function entra(q) {
  if (m) { m.sale?.(); m.g.visible = false; } m = q; m.g.visible = true; bot.forEach((b, i) => b.setAttribute('aria-pressed', MODOS[i] === m)); $('panel').replaceChildren(m.panel); $('barra').replaceChildren(...m.barra, zoom); $('panel').scrollTop = 0; B.ctl.enabled = true;
  $('vel').replaceChildren(...m.velocidades.map(([v, n]) => nodo('option', { value: v }, n))); $('vel').value = m.vel; for (const r of rot.values()) r.remove(); rot.clear();
  ponPlay(m.entra() !== false); medir(); sucio();
}
function ponPlay(v) { corre = v; $('play').textContent = v ? 'Pausa' : 'Reproducir'; $('play').setAttribute('aria-pressed', v); if (v) m.empieza?.(); }
$('play').onclick = () => { if (!corre && m.acabado?.()) m.reinicia(); ponPlay(!corre); }; $('vel').onchange = () => { m.vel = +$('vel').value; }; $('repite').onclick = () => { m.reinicia(); ponPlay(true); };
document.addEventListener('keydown', (e) => { if (e.code === 'Space' && !/BUTTON|INPUT|SELECT|A/.test(e.target.tagName)) { e.preventDefault(); $('play').click(); } if (e.key === 'Escape' && $('cajon').classList.contains('on')) cajon(false); });

// ---- cajon y pestañas del movil ----
let quien = null; function cajon(v) { if (v) quien = document.activeElement; $('cajon').classList.toggle('on', v); $('cajon').inert = !v; $('p-real')?.setAttribute('aria-pressed', v); if (v) $('cierra').focus(); else quien?.focus(); if (!v) pesta(''); }
$('cierra').onclick = () => cajon(false);
function pesta(v) { $('panel').classList.toggle('on', v === 'datos'); $('barra').classList.toggle('on', v === 'vista'); document.body.classList.toggle('otra', v === 'datos' || v === 'vista'); for (const k of ['escena', 'datos', 'vista']) $('p-' + k).setAttribute('aria-pressed', (v || 'escena') === k); medir(); }
$('p-escena').onclick = () => pesta(''); for (const k of ['datos', 'vista']) $('p-' + k).onclick = () => pesta($('p-' + k).getAttribute('aria-pressed') === 'true' ? '' : k); $('p-real2').onclick = () => cajon(true);

// ---- tamaño ----
function medir() {
  // en el movil los mandos van dentro de la zona de abajo
  const donde = MOVIL.matches ? $('abajo') : document.body; if ($('panel').parentNode !== donde) donde.insertBefore($('panel'), MOVIL.matches ? $('barra') : $('abajo'));
  const W = innerWidth, H = innerHeight, ab = $('abajo').getBoundingClientRect(), mov = MOVIL.matches; let x = 0, y = 0;
  if (mov && W > H) { x = W / 4; y = -H * 0.1; } else if (mov) y = Math.max(-H * 0.25, (H - ab.top - 118) / 2); else { $('panel').style.maxHeight = ab.top - 76 - 6 + 'px'; x = W > 900 ? ($('panel').offsetWidth + 16) / 2 : 0; y = (H - ab.top - 60) / 2; }
  if (mov) $('panel').style.maxHeight = ''; B.medir(W, H, x, y); const c = $('tiempo'), d = Math.min(devicePixelRatio || 1, 2); if (c.clientWidth) { c.width = c.clientWidth * d; c.height = c.clientHeight * d; } sucio();
}
addEventListener('resize', medir); MOVIL.addEventListener('change', medir); document.fonts?.ready.then(sucio);

// ---- grafica ----
const cv = $('tiempo'), cx = cv.getContext('2d'); function sucio() { pintar = 0; }
function grafica() { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !m) return; const d = cv.width / w; cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, w, h); gra = m.grafica(cx, w, h) || {}; if (cv.getAttribute('aria-label') !== m.etiquetaGrafica) cv.setAttribute('aria-label', m.etiquetaGrafica); cv.className = gra.M ? 'mueve' : ''; if (gra.x !== undefined) { cx.fillStyle = '#fff0cf'; cx.fillRect(gra.x - 1, 18, 2, h - 38); } }
const mueve = (e) => { if (!gra?.M) return; m.arrastra(gra.M, e.clientX - cv.getBoundingClientRect().left); sucio(); }; let seguia = false;
cv.addEventListener('pointerdown', (e) => { if (!gra?.M) return; cv.setPointerCapture(e.pointerId); seguia = corre; ponPlay(false); mueve(e); }); cv.addEventListener('pointermove', (e) => { if (e.buttons) mueve(e); }); cv.addEventListener('pointerup', () => { if (seguia) ponPlay(true); seguia = false; });
cv.addEventListener('keydown', (e) => { const k = { ArrowRight: 0.004, ArrowLeft: -0.004, PageUp: 0.05, PageDown: -0.05 }[e.key]; if (k && gra?.M) { e.preventDefault(); ponPlay(false); m.mueve(k); sucio(); } });

// ---- toques y arrastres en la escena. Si el modo coge algo, la camara no gira ----
const li = $('lienzo'); let ini = null, lleva = false; const v2 = (e) => new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
// setViewOffset ya va dentro de la matriz de la camara, asi que v2 vale tal cual
document.addEventListener('pointerdown', (e) => { if (e.target !== li || !e.isPrimary || !m) return; ini = [e.clientX, e.clientY]; lleva = !!m.agarra?.(v2(e), ini); B.ctl.enabled = !lleva; if (lleva) { li.setPointerCapture(e.pointerId); e.preventDefault(); } }, true);
li.addEventListener('pointermove', (e) => { if (lleva && e.isPrimary) { m.lleva(v2(e)); sucio(); } });
const fin = (e) => { if (!e.isPrimary) return; if (lleva) { lleva = false; m.suelta?.(); } else if (ini && e.type === 'pointerup' && Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) < 6) m.toca?.(v2(e)); ini = null; B.ctl.enabled = true; sucio(); }; li.addEventListener('pointerup', fin); li.addEventListener('pointercancel', fin);

// ---- nombres ----
const rot = new Map(); let puestos = [], tope = 0;
function E(txt, p, r, sub = '', cl = '') { const q = B.proyecta(p); if (q[2] > 1 || q[2] < -1) return; let e = rot.get(txt); if (!e) { e = nodo('div', {}, txt, nodo('small')); $('rot').append(e); rot.set(txt, e); } e.v = true; if (e.className !== cl) e.className = cl; if (e.lastChild.textContent !== sub) e.lastChild.textContent = sub; const px = Math.max(4, B.enPixeles(r, p)), w = txt.length * 7.8, h = sub ? 32 : 17; let x = q[0] + px * 0.75 + 5, y = q[1] - px * 0.7 - 15; if (x < tope && x + w > tope - 4) x = tope - 4 - w; for (let i = 0; i < 8 && puestos.some((o) => Math.abs(o[1] - y) < h && x < o[0] + o[2] && x + w > o[0]); i++) y += 16; puestos.push([x, y, w]); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }

// ---- cada cuadro ----
let ant = 0, tTx = -1; function cuadro(ms) {
  requestAnimationFrame(cuadro); const t = ms / 1000, dt = Math.min(0.1, Math.max(0, t - ant)); ant = t; if (corre && m.acabado?.()) ponPlay(false); m.cuadro(t, dt, corre); B.cuadro(dt); puestos = []; tope = MOVIL.matches && innerWidth > innerHeight ? innerWidth / 2 : innerWidth; for (const r of rot.values()) r.v = false; m.etiquetas(E); for (const r of rot.values()) r.hidden = !r.v;
  if (t - tTx > 0.12) { tTx = t; const [a, b] = m.texto(); if ($('cuando').textContent !== a) $('cuando').textContent = a; if ($('cap').dataset.h !== b) { $('cap').innerHTML = b; $('cap').dataset.h = b; } }
  if (t - pintar > (corre ? 0.06 : 0.2)) { pintar = t; grafica(); }
}
cargaMotor(wasm).then((motor) => {
  MODOS = [modoTres(B, motor), modoCaos(B, motor, { wasm, mapa: bytes('d-mapa'), codigo: $('c-trab').textContent }), modoLagrange(B, motor), modoReales(B, motor)]; for (const q of MODOS) { q.g.visible = false; B.esc.add(q.g); q.pide = (v) => { if (q === m) ponPlay(v); }; }
  bot = MODOS.map((q) => nodo('button', { type: 'button', on: { click: () => entra(q) } }, q.nombre)); $('modos').append(...bot, nodo('button', { id: 'p-real', className: 'solo-pc', type: 'button', on: { click: () => cajon(true) } }, '¿Es real?'));
  new ResizeObserver(() => medir()).observe($('barra')); entra(MODOS.find((q) => '#' + q.id === location.hash) || MODOS[0]); requestAnimationFrame(cuadro);
}).catch((e) => { console.error(e); $('cuando').textContent = 'No se ha podido arrancar el cálculo'; });
