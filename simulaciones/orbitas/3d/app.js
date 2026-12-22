/* Interfaz: linea de tiempo, panel, graficas y laboratorio. Los datos vienen de historia.js y el dibujo de escena.js */
import { crearEscena } from './escena.js';
import { Historia, EnVivo, PLANETAS, ORDEN, MT } from './historia.js';
const $ = (i) => document.getElementById(i), txt = (i) => $(i).textContent.trim();
const bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
const es = (v, d = 3) => v === 0 ? '0' : v.toLocaleString('es-ES', { maximumSignificantDigits: d, useGrouping: false }), fij = (v, d) => v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
const ent = (v) => { v = Math.round(v); return v < 10000 ? String(v) : v.toLocaleString('es-ES'); };
const redon = (v) => v > 2000 ? Math.round(v / 100) * 100 : v;
const DAT = JSON.parse(txt('historia')), HIS = new Historia(DAT, bytes(txt('datos')).buffer);
let S = HIS, u = 0, play = false, sel = 'tierra', vista = 'todo', escala = 'comp', E = null, W = 0, H = 0, uHis = 0;
const ver = { hoy: true, rastro: true, men: true, nom: true }, HOY = {}; for (const k of ORDEN) { const e = HIS.planeta(k, HIS.fin); HOY[k] = [...e]; }
const exc = (e) => Math.hypot(e[1], e[2]), inc = (e) => 2 * Math.asin(Math.min(1, Math.hypot(e[3], e[4]))) * 180 / Math.PI;
const MOVIL = matchMedia('(max-width:700px),(pointer:coarse) and (max-height:500px)');
const info = (k) => PLANETAS[k] || null;

// ---- texto ----
const edadLarga = (ma) => ma >= 1 ? `${es(ma, ma > 1000 ? 4 : 3)} millones de años` : ma * 1e6 >= 500 ? `${ent(Math.round(ma * 1e6 / 100) * 100)} años` : '';
function cuando(T) { if (S !== HIS) return T < 1e6 ? `${ent(T > 5000 ? Math.round(T / 100) * 100 : T)} años de simulación` : `${fij(T / 1e6, 2)} millones de años de simulación`;
  const d = HIS.fin - T; if (d * 1e6 < 500) return 'Hoy'; if (d < 3) return `Hace ${edadLarga(d)}`; return `${T < 10 ? fij(T, 2) : T < 200 ? fij(T, 1) : ent(T)} millones de años tras el origen · hace ${ent(d)} millones`; }

// ---- escena ----
const RT = { todo: 36, dentro: 2.6 };
function ponEscala() { if (!E) return; const g = escala === 'real' ? 1 : 0.4, R = RT[vista]; E.escala(1 / Math.pow(R, g), g, vista === 'dentro' ? 1.35 : 1); }
const radio = (k, e) => { const p = info(k); if (p) return (k === 'intrusa' ? 0.014 : 0.006 * Math.pow(p.r, 0.3)) * (S === HIS && HIS.uDeT(HIS.T) < 0 ? 1 : Math.min(1, Math.pow(e[5] / (HOY[k] ? HOY[k][5] : e[5]), 0.2))); return 0.0045 * Math.pow(Math.max(e[5] / MT, 0.01), 0.2); };
const fases = new Map(), rotulos = new Map(); let calor = new Map(), pos = new Map(), uAnt = -1;
const colEmb = (d) => d && info(d) ? info(d).c : '#8f8781';
const sitioTmp = [0, 0, 0, 0];
function fase(k, a, dt) { let f = fases.get(k); if (f === undefined) { let h = 7; for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 9973; f = h / 9973 * 6.2832; } f = (f + dt * 1.25 * Math.pow(a, -1.5)) % 6.283185307; fases.set(k, f); return f; }
function rot(k, t, cl) { let r = rotulos.get(k); if (!r) { r = document.createElement('div'); r.textContent = t; $('rot').append(r); rotulos.set(k, r); } r.className = cl || ''; r.usado = true; return r; }
function dibuja(t, dt) {
  const T = S.TdeU(u), G = S.grandes(T); E.empieza(); pos.clear(); for (const r of rotulos.values()) r.usado = false;
  // anillos de referencia
  const marcas = vista === 'dentro' ? [2, 1.5, 1, 0.5] : [30, 20, 10, 5, 1];
  const uaY = [], uaPos = []; for (const a of marcas) { E.orbita([a, 0, 0, 0, 0], 0, '#8d8688', 0.2, 0.7, 0, 0); if (ver.nom) { E.sitio([a, 0, 0, 0, 0], -2.15, sitioTmp); const q = E.proyecta(sitioTmp); if (uaY.some((o) => Math.hypot(o[0] - q[0], (o[1] - q[1]) * 2.4) < 40)) continue; uaY.push(q); uaPos.push(['ua' + a, q[0] - 14, q[1] - 8]); const r = rot('ua' + a, es(a) + ' UA', 'ua'); r.style.transform = `translate(${q[0] - 14}px,${q[1] - 8}px)`; } }
  if (ver.hoy) for (const k of ORDEN) if (vista === 'todo' || HOY[k][0] < 3) E.orbita(HOY[k], 0, '#ffffff', S === HIS && HIS.fin - T < 1e-3 ? 0 : 0.2, 0.5, 0, 11);
  // rastro: las orbitas de los instantes anteriores
  if (ver.rastro) { const N = 6, D = 0.04; for (const k in PLANETAS) { for (let j = 1; j <= N; j++) { const v = u - D * j / N; if (v < 0) break; const e = S.planeta(k, S.TdeU(v)); if (e && e[0] < 200 && !(vista === 'dentro' && e[0] > 4)) E.orbita(e, 0, info(k).c, (E.siguiendo() ? 0.05 : 0.13) * (1 - j / (N + 1)), 0.5); } } }
  const nombres = [];
  for (const { k, e } of G) { const p = info(k), d = !p && G.find((q) => q.k === k).dest; if (e[0] > 400) continue; const M = fase(k, e[0], dt), s = E.sitio(e, M, [0, 0, 0, 0]); pos.set(k, s); if (vista === 'dentro' && e[0] > 4.2) continue;
    const c = p ? p.c : colEmb(d), on = k === sel; E.orbita(e, s[3], c, p ? (on ? 1 : 0.75) : 0.3, p ? (on ? 1.7 : 1) : 0.5, 1);
    let q = calor.get(k) || 0; const joven = S === HIS && (!p || p.r < 2) ? Math.max(0, 0.55 * (1 - (T - 5) / 60)) : 0; E.planeta(k, s, radio(k, e), c, p ? p.tipo : 0, Math.max(q, joven)); if (q > 0) calor.set(k, Math.max(0, q - dt * 0.35));
    if (p && ver.nom) nombres.push([k, p.n, s, radio(k, e)]); }
  // cuerpos menores
  let n = 0; const pp = []; if (ver.men) S.menores(T, (e, id, hielo) => { if (e[0] > 300 || (vista === 'dentro' && e[0] > 6) || exc(e) > 0.999) return; pp.push(e, id, hielo); });
  E.menores(pp.length / 3, (i, P, C) => { const e = pp[3 * i], id = pp[3 * i + 1]; let f = (id * 0.7548776662) % 1 * 6.2832 + t * 1.25 * Math.pow(e[0], -1.5); E.sitio(e, f % 6.283185307, sitioTmp); P[3 * i] = sitioTmp[0]; P[3 * i + 1] = sitioTmp[1]; P[3 * i + 2] = sitioTmp[2]; if (pp[3 * i + 2]) C.set([0.55, 0.75, 1, 0.75], 4 * i); else C.set([1, 0.72, 0.45, 0.85], 4 * i); });
  // gas
  const g = S.gas(T); if (g > 0) { const L = ['jupiter', 'saturno', 'quinto', 'urano', 'neptuno'].map((k) => { const e = S.planeta(k, T), s = pos.get(k); if (!e || !s) return null; const m = e[5] / MT; return [e[0], 0.05 + 0.11 * Math.pow(m / 318, 0.4), Math.atan2(-s[2], s[0]), Math.min(0.94, Math.pow(m / 60, 0.8))]; }); E.gas(g, L); } else E.gas(0, []);
  // choques recien cruzados
  if (uAnt >= 0 && u > uAnt && u - uAnt < 0.03) { const T0 = S.TdeU(uAnt); for (const v of S.eventos) if (v.T > T0 && v.T <= T && v.tipo === 1) { const s = pos.get(v.k); if (s) { E.chispa(s, v.grande ? 0.16 : 0.07); calor.set(v.k, v.grande ? 1 : 0.7); } } } uAnt = u;
  E.termina(); E.cuadro(t, dt);
  // nombres, separados si se pisan
  const puestos = []; for (const [k, nom, s, r] of nombres.sort((a, b) => (b[0] === sel) - (a[0] === sel))) { const q = E.proyecta(s); if (q[2] > 1) continue; const px = Math.max(6, r * (vista === 'dentro' ? 1.35 : 1) * H / (E.cam.position.distanceTo(E.ctl.target) * 2 * Math.tan(E.cam.fov * Math.PI / 360))); let x = q[0] + px * 0.8 + 4, y = q[1] - px * 0.6 - 14, w = nom.length * 7.6; for (let i = 0; i < 8 && puestos.some((o) => Math.abs(o[1] - y) < 15 && x < o[0] + o[2] && x + w > o[0]); i++) y += 15; puestos.push([x, y, w]); const d = rot(k, nom, k === sel ? 'sel' : ''); d.style.transform = `translate(${x}px,${y}px)`; }
  // una distancia de referencia que pise un nombre se oculta
  for (const [k, x, y] of uaPos) if (puestos.some((o) => Math.abs(o[1] - y) < 14 && x < o[0] + o[2] && x + 34 > o[0])) rotulos.get(k).usado = false;
  for (const r of rotulos.values()) r.hidden = !r.usado;
}

// ---- panel ----
const filas = {}; function hazPanel() { const tb = $('tab').tBodies[0]; tb.textContent = ''; for (const k in filas) delete filas[k]; const L = [...ORDEN]; L.splice(6, 0, 'quinto'); if (S !== HIS) { L.length = 0; for (const { k } of S.grandes(0)) L.push(k); L.sort((a, b) => S.planeta(a, 0)[0] - S.planeta(b, 0)[0]); }
  for (const k of L) { const r = tb.insertRow(), c = [r.insertCell(), r.insertCell(), r.insertCell(), r.insertCell()], b = document.createElement('button'), i = document.createElement('i'); i.style.background = info(k).c; b.append(i, info(k).n); c[0].append(b); c[3].className = 'op'; r.onclick = () => elige(k); filas[k] = { r, c }; } if (!filas[sel]) sel = L[0]; }
function elige(k) { sel = k; panel(); pideTiempo(); if (E && E.siguiendo()) E.seguir(k); }
let tPanel = 0; const RADIO_UA = (e) => { const f = (v) => fij(v, e[0] < 3 ? 3 : 2); return `${f(e[0] * (1 - exc(e)))} – ${f(e[0] * (1 + exc(e)))}`; }, periodo = (a) => { const p = Math.pow(a, 1.5); return p < 2 ? `${ent(p * 365.25)} días` : `${es(p, 3)} años`; };
function panel() { const T = S.TdeU(u); if (!filas[sel]) return; for (const k in filas) { const e = S.planeta(k, T), { r, c } = filas[k]; r.className = (k === sel ? 'on ' : '') + (e ? '' : 'no'); if (e) { c[1].textContent = fij(e[0], e[0] < 10 ? 3 : 2); c[2].textContent = fij(exc(e), 3); c[3].textContent = fij(inc(e), 1) + '°'; } else { c[1].textContent = S !== HIS ? 'perdido' : k === 'quinto' ? (T > 10 ? 'expulsado' : 'sin formar') : 'sin formar'; c[2].textContent = c[3].textContent = ''; } }
  const e = S.planeta(sel, T), h = HOY[sel], f = $('ficha'), fila = (n, a, b) => `<dt>${n}</dt><dd>${a}</dd><dd class="hoy">${b}</dd>`; const otros = S === HIS ? HIS.grandes(T).filter((q) => /^e\d/.test(q.k)) : [], emb = otros.length;
  $('fh').innerHTML = e ? fila('<span></span>', 'En este momento', h ? 'Hoy' : '') + fila('Distancias, UA', RADIO_UA(e), h ? RADIO_UA(h) : '') + fila('Periodo', periodo(e[0]), h ? periodo(h[0]) : '') + fila('Masa, Tierras', es(e[5] / MT, 3), h ? es(h[5] / MT, 3) : '') : '<dt></dt><dd>No está en el sistema en este momento</dd><dd></dd>';
  $('fn').textContent = info(sel).n; $('fe').textContent = !emb ? '' : (emb === 1 ? 'Además hay un embrión de planeta.' : `Además hay ${emb} embriones de planeta.`) + (otros.some((q) => q.dest) ? ' Los de color acabarán formando parte del planeta de ese color.' : ' No acabará en ningún planeta de los que quedan.'.replace('acabará', emb === 1 ? 'acabará' : 'acabarán')); $('seg').disabled = !e; $('seg').textContent = E && E.siguiendo() ? 'Dejar de seguir' : 'Seguir de cerca'; }
$('ficha').innerHTML = '<h3 id="fn"></h3><dl id="fh"></dl><p id="fe" class="g" style="font-size:13px;margin:0 0 6px"></p><button id="seg">Seguir de cerca</button>';
$('seg').onclick = () => { if (!E) return; if (E.siguiendo()) E.centra(); else E.seguir(sel); panel(); };

// ---- linea de tiempo ----
const cv = $('tiempo'), cx = cv.getContext('2d'); let fondo = null, cw = 0, ch = 0; const Y0 = Math.log(0.3), Y1 = Math.log(48), ML = 34, MT_ = 20, MB = 18;
const yDe = (a) => MT_ + (ch - MT_ - MB) * (1 - (Math.log(Math.min(Math.max(a, 0.2), 90)) - Y0) / (Y1 - Y0)), xDe = (v) => ML + v * (cw - ML - 6);
function pintaFondo() { const d = Math.min(devicePixelRatio || 1, 2); cw = cv.clientWidth; ch = cv.clientHeight; if (!cw) return; cv.width = cw * d; cv.height = ch * d; fondo = document.createElement('canvas'); fondo.width = cv.width; fondo.height = cv.height; const c = fondo.getContext('2d'); c.scale(d, d); c.font = '13px Archivo,system-ui,sans-serif';
  c.fillStyle = 'rgba(19,17,20,.86)'; c.fillRect(ML, 0, cw - ML - 6, ch - MB);
  const caps = S.capitulos; caps.forEach((p, i) => { const a = xDe(S.uDeT(p.T0)), b = xDe(i + 1 < caps.length ? S.uDeT(caps[i + 1].T0) : 1); if (i % 2) { c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(a, 0, b - a, ch - MB); } c.fillStyle = '#d8cfca'; c.save(); c.beginPath(); c.rect(a, 0, b - a - 4, 18); c.clip(); if (!MOVIL.matches || c.measureText(p.corto).width < b - a - 8) c.fillText(p.corto, a + 6, 14); c.restore(); });
  c.textAlign = 'right'; for (const a of [0.5, 1, 2, 5, 10, 20, 40]) { const y = yDe(a); c.strokeStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.moveTo(ML, y); c.lineTo(cw - 6, y); c.stroke(); if (ch > 150 || a === 1 || a === 5 || a === 20) { c.fillStyle = '#b9b0ae'; c.fillText(es(a), ML - 6, y + 4); } }
  c.save(); c.beginPath(); c.rect(ML, MT_ - 2, cw - ML - 6, ch - MT_ - MB + 2); c.clip();
  const N = Math.round(cw - ML - 6), L = new Map(); for (let i = 0; i <= N; i++) { const T = S.TdeU(i / N); for (const { k, e, dest } of S.grandes(T)) { let l = L.get(k); if (!l) L.set(k, l = { p: [], dest }); const x = exc(e); l.p.push([i, e[0], e[0] * (1 - x), e[0] * (1 + x)]); } }
  for (const paso of [0, 1]) for (const [k, { p, dest }] of L) { const pl = info(k); if ((pl ? 1 : 0) !== paso) continue; c.fillStyle = c.strokeStyle = pl ? pl.c : colEmb(dest); if (pl) { c.globalAlpha = k === sel ? 0.5 : 0.3; c.beginPath(); p.forEach(([i, , q], j) => c[j ? 'lineTo' : 'moveTo'](ML + i, yDe(q))); for (let j = p.length - 1; j >= 0; j--) c.lineTo(ML + p[j][0], yDe(p[j][3])); c.fill(); } c.globalAlpha = pl ? 1 : 0.4; c.lineWidth = pl ? (k === sel ? 2.4 : 1.5) : 0.8; c.beginPath(); p.forEach(([i, a], j) => c[j ? 'lineTo' : 'moveTo'](ML + i, yDe(a))); c.stroke(); } c.restore(); c.globalAlpha = 1;
  c.textAlign = 'center'; c.fillStyle = '#b9b0ae'; let ult = -99; const marca = (v, s) => { const x = xDe(v), w = c.measureText(s).width / 2; if (x - w < ult + 10 || x + w > cw) return; c.fillRect(x, ch - MB, 1, 4); c.fillText(s, Math.max(x, w), ch - 3); ult = x + w; };
  if (S === HIS) for (const [T, s] of DAT.marcas) marca(HIS.uDeT(T), s); else for (let i = 0; i <= 5; i++) marca(i / 5, S.fin >= 1e6 ? es(S.fin * i / 5e6, 3) + ' Ma' : ent(redon(S.fin * i / 5)) + ' a');
  for (const v of S.eventos) if (v.rot) { const x = xDe(S.uDeT(v.T)); c.fillStyle = '#fff0cf'; c.beginPath(); c.moveTo(x - 5, MT_ - 1); c.lineTo(x + 5, MT_ - 1); c.lineTo(x, MT_ + 7); c.fill(); }
  pintaTiempo(); }
function pintaTiempo() { if (!fondo) return; cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(fondo, 0, 0); const d = cv.width / cw; cx.scale(d, d); const x = xDe(u); cx.fillStyle = '#fff0cf'; cx.fillRect(x - 1, 0, 2, ch - MB); }
let pt = 0; const pideTiempo = () => { cancelAnimationFrame(pt); pt = requestAnimationFrame(pintaFondo); };
function ve(v, quieto) { u = Math.min(Math.max(v, 0), 1); if (!quieto) uAnt = -1; const T = S.TdeU(u); $('cuando').textContent = cuando(T); const c = S.capitulo(T); let h = ''; if (S === HIS) { const ev = HIS.eventos.filter((x) => x.rot && u >= HIS.uDeT(x.T) && u - HIS.uDeT(x.T) < 0.035).pop(); h = `<b>${c.nombre}.</b> ${ev ? `<b>${ev.rot}</b>` : c.texto}`; } else h = S.texto || ''; if ($('cap').dataset.h !== h) { $('cap').innerHTML = h; $('cap').dataset.h = h; }
  cv.setAttribute('aria-valuenow', Math.round(u * 1000)); cv.setAttribute('aria-valuetext', $('cuando').textContent); pintaTiempo(); }
const deRaton = (e) => ve((e.clientX - cv.getBoundingClientRect().left - ML) / (cw - ML - 6)); cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); para(); deRaton(e); panel(); }); cv.addEventListener('pointermove', (e) => { if (e.buttons) { deRaton(e); panel(); } });
cv.addEventListener('keydown', (e) => { const p = { ArrowRight: 0.002, ArrowLeft: -0.002, PageUp: 0.03, PageDown: -0.03 }[e.key]; if (p) { e.preventDefault(); para(); ve(u + p); panel(); } else if (e.key === 'Home' || e.key === 'End') { para(); ve(e.key === 'Home' ? 0 : 1); panel(); } });
const ponPlay = () => { $('play').textContent = play ? 'Pausa' : 'Reproducir'; $('play').setAttribute('aria-pressed', play); }; function para() { play = false; ponPlay(); }
$('play').onclick = () => { if (!play && u >= 0.9999) ve(0); play = !play; ponPlay(); };
document.addEventListener('keydown', (e) => { if (e.code === 'Space' && !/BUTTON|INPUT|SELECT|A/.test(e.target.tagName)) { e.preventDefault(); $('play').click(); } });

// ---- botones ----
const grupo = (id, f) => { for (const b of $(id).querySelectorAll('button')) b.onclick = () => { f(b.dataset.v); marcaBot(); }; };
function marcaBot() { for (const b of $('g-vista').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === vista); for (const b of $('g-esc').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === escala); for (const b of $('g-ver').querySelectorAll('button')) b.setAttribute('aria-pressed', ver[b.dataset.v]); }
grupo('g-vista', (v) => { vista = v; ponEscala(); if (E) E.centra(); }); grupo('g-esc', (v) => { escala = v; ponEscala(); }); grupo('g-ver', (v) => { ver[v] = !ver[v]; });
$('menos').onclick = () => E && E.acerca(1.25); $('mas').onclick = () => E && E.acerca(0.8); $('centra').onclick = () => { if (E) E.centra(); panel(); }; $('lado').onclick = () => { if (E) E.vista(0, 0.35, 4.05); }; $('cenit').onclick = () => { if (E) E.vista(0, 4.1, 0.01); };
let hoja = ''; function abre(h) { hoja = hoja === h ? '' : h; for (const k of ['lab', 'graf', 'real']) { $('t-' + k).hidden = k !== hoja; $('p-' + k).setAttribute('aria-pressed', k === hoja); } $('cajon').classList.toggle('on', !!hoja); $('cajon').inert = !hoja; $('panel').hidden = !!hoja; medir(); if (hoja === 'graf') graficas(); }
for (const k of ['lab', 'graf', 'real']) $('p-' + k).onclick = () => abre(k); $('cierra').onclick = () => { const h = hoja; abre(hoja); $('p-' + h).focus(); }; document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && hoja) $('cierra').click(); });

// ---- graficas ----
const NS = 'http://www.w3.org/2000/svg', el = (t, a, p, s) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (s !== undefined) e.textContent = s; if (p) p.append(e); return e; };
const Rk = ['mercurio', 'venus', 'tierra', 'marte'], Gg = ['jupiter', 'saturno', 'quinto', 'urano', 'neptuno'];
const GRAF = [
  { t: 'Excentricidad de los gigantes', s: 'Casi circulares al nacer; la inestabilidad las alarga y luego se calman', L: Gg, f: exc, y: [0, 0.3] },
  { t: 'Excentricidad de los planetas rocosos', s: 'Antes de formarse del todo se sigue al embrión que será cada planeta', L: Rk, f: exc, y: [0, 0.35] },
  { t: 'Inclinación de todos los planetas', s: 'Grados respecto al plano medio del sistema', L: [...Rk, ...Gg], f: inc, y: [0, 12], fi: (v) => es(v) + '°' },
  { t: 'Masa de los planetas rocosos', s: 'En masas de la Tierra, a medida que se suman embriones', L: Rk, f: (e) => e[5] / MT, y: [0, 1.2] },
  { t: 'La órbita de la Tierra en el último millón de años', s: 'Excentricidad. Sus ciclos de unos 100 000 y 405 000 años marcan el ritmo de las glaciaciones', L: ['tierra'], f: exc, y: [0, 0.06], T: [-1, 0] },
  { t: 'La inclinación de la Tierra en el último millón de años', s: 'Grados respecto al plano medio del sistema', L: ['tierra'], f: inc, y: [0, 3.5], T: [-1, 0], fi: (v) => es(v) + '°' }];
function graficas() { const C = $('graf'); C.textContent = ''; if (S !== HIS) { const L = S.grandes(0).map((q) => q.k); [{ t: 'Distancia media al Sol', s: 'Semieje mayor en UA', L, f: (e) => e[0], y: null }, { t: 'Excentricidad', s: 'Cero es un círculo', L, f: exc, y: null }, { t: 'Inclinación', s: 'Grados', L, f: inc, y: null }].forEach((g) => una(C, g)); } else GRAF.forEach((g) => una(C, g)); }
function una(C, g) { const fg = document.createElement('figure'), fc = document.createElement('figcaption'), h = document.createElement('h3'), p = document.createElement('p'); h.textContent = g.t; p.textContent = g.s; fc.append(h, p); fg.append(fc); const s = el('svg', { role: 'img', 'aria-label': g.t }); fg.append(s); C.append(fg);
  const w = s.clientWidth || 560, al = 230, x0 = 44, x1 = w - 84, y0 = al - 26, y1 = 10, N = Math.round(x1 - x0), vT = (v) => g.T ? HIS.fin + g.T[0] + (g.T[1] - g.T[0]) * v : S.TdeU(v);
  const D = g.L.map((k) => ({ k, v: Array.from({ length: N + 1 }, (_, i) => { const e = S.planeta(k, vT(i / N)); return e ? g.f(e) : null; }) })); let ym = g.y ? g.y[1] : 0; if (!g.y) { const q = D.flatMap((d) => d.v.filter((v) => v !== null)).sort((a, b) => a - b); ym = (q[Math.floor(q.length * 0.985)] || 1) * 1.1; }
  const Y = (v) => y0 - (y0 - y1) * Math.min(v / ym, 1.03), X = (i) => x0 + i, fi = g.fi || ((v) => es(v, 2)), pasoY = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].find((q) => ym / q <= 6) || ym / 4; for (let v = 0; v <= ym * 1.001; v += pasoY) { el('line', { x1: x0, x2: x1, y1: Y(v), y2: Y(v), stroke: '#ffffff14' }, s); el('text', { x: x0 - 7, y: Y(v) + 4, 'text-anchor': 'end' }, s, fi(v)); }
  let ult = -99; const mk = g.T ? [[0, 'hace 1 millón de años'], [0.5, '500 000'], [1, 'hoy']] : S === HIS ? DAT.marcas.map(([T, t]) => [HIS.uDeT(T), t]) : [0, 0.5, 1].map((v) => [v, S.fin >= 1e6 ? es(S.fin * v / 1e6, 3) + ' Ma' : ent(redon(S.fin * v)) + ' años']); for (const [v, t] of mk) { const x = x0 + v * N, a = t.length * 3.4; if (x - a < ult + 8 && v < 1) continue; if (v === 1 && x - a < ult + 8) continue; el('text', { x: Math.max(x, a), y: al - 6, 'text-anchor': 'middle' }, s, t); ult = x + a; }
  const cl = 'c' + Math.random().toString(36).slice(2); const cp = el('clipPath', { id: cl }, s); el('rect', { x: x0, y: y1 - 4, width: N, height: y0 - y1 + 4 }, cp); const fin = [];
  for (const d of D) { let q = '', on = false, u2 = null; d.v.forEach((v, i) => { if (v === null) { on = false; return; } q += (on ? 'L' : 'M') + X(i) + ' ' + Y(v).toFixed(1); on = true; u2 = [i, v]; }); el('path', { d: q, fill: 'none', stroke: info(d.k).c, 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'clip-path': `url(#${cl})` }, s); if (u2 && u2[0] === N) fin.push([Y(u2[1]), d.k]); }
  fin.sort((a, b) => a[0] - b[0]); let y = -99; const sob = Math.max(0, 0); fin.forEach((f) => { y = Math.max(f[0], y + 14); f[2] = y; }); if (fin.length) { const ex = fin[fin.length - 1][2] - y0 - 2; if (ex > 0) { let lim = y0 + 3; for (let i = fin.length - 1; i >= 0; i--) { fin[i][2] = Math.min(fin[i][2], lim); lim = fin[i][2] - 14; } } } void sob; for (const [, k, yy] of fin) { el('circle', { cx: x1 + 9, cy: yy, r: 4, fill: info(k).c }, s); el('text', { x: x1 + 17, y: yy + 4 }, s, info(k).n.replace(' gigante', '')); }
  if (!g.T) { const c = x0 + u * N; el('line', { x1: c, x2: c, y1, y2: y0, stroke: '#fff0cf', 'stroke-opacity': 0.5 }, s); }
  const lin = el('line', { y1, y2: y0, stroke: '#f3eeea', 'stroke-opacity': 0 }, s), tip = document.createElement('div'); tip.style.cssText = 'position:absolute;top:44px;pointer-events:none;background:#1d1a1e;border:1px solid #3a353b;border-radius:8px;padding:6px 10px;font-size:13px;line-height:1.45;white-space:nowrap'; tip.hidden = true; fg.append(tip);
  s.addEventListener('pointermove', (e) => { const i = Math.round(Math.min(Math.max(e.clientX - s.getBoundingClientRect().left - x0, 0), N)); lin.setAttribute('x1', X(i)); lin.setAttribute('x2', X(i)); lin.setAttribute('stroke-opacity', 0.6); tip.hidden = false; tip.textContent = ''; const t = document.createElement('div'); t.className = 'g'; const TT = vT(i / N); t.textContent = S === HIS && HIS.fin - TT > 3 ? `${es(TT, 4)} Ma tras el origen` : cuando(TT); tip.append(t); for (const d of D) if (d.v[i] !== null) { const l = document.createElement('div'); l.textContent = `${info(d.k).n}: ${es(d.v[i], 3)}`; tip.append(l); } tip.style.left = Math.min(X(i) + 12, w - 190) + 'px'; }); s.addEventListener('pointerleave', () => { tip.hidden = true; lin.setAttribute('stroke-opacity', 0); }); }

// ---- laboratorio ----
let Wk = null, serie = 0, listo = null; const lee = (i) => +$(i).value;
const rotulosLab = () => { $('l-discoO').textContent = lee('l-disco') + ' Tierras'; $('l-semO').textContent = lee('l-sem'); $('l-jupO').textContent = lee('l-jup') === 0 ? 'ninguna' : '× ' + es(lee('l-jup')); }; for (const i of ['l-disco', 'l-sem', 'l-jup']) $(i).oninput = rotulosLab; rotulosLab();
function arrancaWk() { if (listo) return listo; listo = new Promise((ok, mal) => { Wk = new Worker(URL.createObjectURL(new Blob([txt('trabajo')], { type: 'text/javascript' }))); Wk.onerror = (e) => mal(e.message || 'no se pudo iniciar'); Wk.onmessage = (e) => { if (e.data.listo) { Wk.onmessage = recibe; ok(); } else mal(e.data.fallo); }; Wk.postMessage({ bytes: bytes(txt('wasm')) }); }); listo.catch(() => { listo = null; }); return listo; }
const NOMG = { 1: 'jupiter', 2: 'saturno', 3: 'quinto', 4: 'urano', 5: 'neptuno', 6: 'sexto', 99: 'intrusa' }; ORDEN.forEach((k, i) => { NOMG[10 + i] = k; }); let nueva = null, tLab = 0, exp = '';
function recibe(e) { const d = e.data; if (d.n !== serie && !d.fallo) return; if (d.fallo) { $('l-est2').textContent = 'El cálculo ha fallado: ' + d.fallo; $('l-para').hidden = true; return; } if (d.fase) { $('l-est2').textContent = `Colocando los gigantes en resonancia… ${Math.round(d.hecho * 100)} %`; return; }
  if (d.fin) { $('l-para').hidden = true; nueva.vivo = false; $('l-est2').textContent = 'Cálculo terminado.'; resumen(); pideTiempo(); return; }
  if (d.marco) { const alFinal = S !== nueva || u > 0.985; nueva.mete(d.marco); for (const v of d.sucesos) { const k = NOMG[v.a], b = NOMG[v.b]; const s = { T: v.t, tipo: v.tipo, k, grande: !!b }; if (b) s.rot = v.tipo === 1 ? `${info(k).n} y ${info(b).n} chocan` : v.tipo === 2 ? (b === 'intrusa' ? 'La estrella intrusa se aleja' : `${b === 'tierra' ? 'La Tierra' : info(b).n} sale del sistema`) : `${info(b).n} cae al Sol`; nueva.eventos.push(s); }
    if (S !== nueva) { cambia(nueva); ve(1); } else if (alFinal) ve(1, true); const a = performance.now(); if (a - tLab > 500) { tLab = a; pideTiempo(); resumen(); } } $('l-est2').textContent = `Calculando… ${Math.round(d.hecho * 100)} %`; }
function resumen() { const L = nueva.eventos.filter((v) => v.rot), G = nueva.grandes(nueva.fin), q = $('l-res'); q.textContent = ''; const h = document.createElement('h3'); h.textContent = 'Resultado hasta ahora'; const p = document.createElement('p'); p.style.marginTop = '6px'; p.textContent = `${L.length ? L.map((v) => `${v.rot} (${v.T >= 1e6 ? fij(v.T / 1e6, 2) + ' millones de años' : ent(v.T) + ' años'})`).join('. ') + '. ' : 'Ningún planeta perdido. '}Quedan ${G.filter((g) => g.k !== 'intrusa').length} planetas.`; q.append(h, p);
  const t = document.createElement('table'); t.className = 'val'; t.innerHTML = '<thead><tr><th></th><th>UA aquí</th><th>UA real</th><th>Excentr. aquí</th><th>Excentr. real</th></tr></thead>'; const b = t.createTBody(); for (const { k, e } of G.sort((x, y) => x.e[0] - y.e[0])) { if (k === 'intrusa') continue; const r = b.insertRow(), o = HOY[k]; for (const s of [info(k).n, fij(e[0], 2), o ? fij(o[0], 2) : 'no existe', fij(exc(e), 3), o ? fij(exc(o), 3) : '']) r.insertCell().textContent = s; } q.append(t); }
async function lanza(tipo, opciones, texto) { serie++; para(); if (S === HIS) uHis = u; $('l-est2').textContent = 'Preparando…'; $('l-res').textContent = ''; try { await arrancaWk(); } catch (e) { $('l-est2').textContent = 'Este navegador no permite ejecutar el laboratorio (' + e + '). Descarga el archivo y ábrelo en Chrome, Safari o Firefox.'; return; } exp = tipo; nueva = new EnVivo(NOMG, true); nueva.texto = texto; $('l-para').hidden = false; Wk.postMessage({ tipo, opciones, n: serie }); }
function cambia(s) { S = s; $('volver').hidden = s === HIS; $('vel').hidden = s !== HIS; fases.clear(); calor.clear(); if (s !== HIS) { vista = exp === 'desdeHoy' && lee('l-est') === 0 && lee('l-jup') <= 3 ? vista : 'todo'; ponEscala(); marcaBot(); } if (E && E.siguiendo()) E.centra(); hazPanel(); panel(); pideTiempo(); if (hoja === 'graf') graficas(); }
$('l-ir1').onclick = () => lanza('inestabilidad', { gigantes: lee('l-gig'), disco: lee('l-disco'), semilla: lee('l-sem'), anos: lee('l-anos') }, `<b>Laboratorio.</b> ${lee('l-gig')} gigantes y un disco helado de ${lee('l-disco')} masas terrestres, semilla ${lee('l-sem')}.`);
$('l-otra').onclick = () => { $('l-sem').value = 1 + Math.floor(Math.random() * 200); rotulosLab(); $('l-ir1').click(); };
$('l-ir2').onclick = () => { const j = lee('l-jup'), s = $('l-sin').value, sin = s === '' ? [] : [+s]; if (j === 0 && !sin.includes(4)) sin.push(4); lanza('desdeHoy', { estados: DAT.estados, jupiter: j || 1, sinRel: !$('l-rel').checked, sin, anos: lee('l-fut'), estrella: lee('l-est'), paso: 5 }, `<b>Laboratorio.</b> El sistema solar desde el año 2000 hacia el futuro${j !== 1 ? `, con Júpiter ${j ? 'multiplicado por ' + es(j) : 'eliminado'}` : ''}${lee('l-est') ? `, y una estrella de 0,3 masas solares que pasa a ${lee('l-est')} UA` : ''}.`); };
$('l-para').onclick = () => { serie++; Wk.postMessage({ parar: 1 }); $('l-para').hidden = true; $('l-est2').textContent = 'Cálculo parado.'; nueva.vivo = false; };
$('volver').onclick = () => { if (nueva && nueva.vivo) $('l-para').click(); cambia(HIS); ve(uHis); };

// ---- movil: mismas piezas, recolocadas. La consulta es la misma que la de los estilos ----
const casa=[],lleva=l=>l.forEach(([e,d,r])=>{casa.push([e,e.parentNode,e.nextSibling]);d.insertBefore(e,r||null)}),vuelve=()=>{while(casa.length){const[e,p,s]=casa.pop();p.insertBefore(e,s)}};
function pestana(h) { const c = $('abajo').classList; for (const n of ['vista', 'datos']) { const on = n === h && !c.contains(n); c.toggle(n, on); $('p-' + n).setAttribute('aria-pressed', on); } medir(); }
for (const n of ['vista', 'datos']) $('p-' + n).onclick = () => pestana(n);
function coloca() { vuelve(); if (MOVIL.matches) lleva([[$('panel'), $('abajo')], [document.querySelector('#cab nav'), $('abajo')]]); pestana(''); }
MOVIL.addEventListener('change', coloca);

// ---- bucle ----
function medir() { W = innerWidth; H = innerHeight; const mv = MOVIL.matches, m = mv || W < 900, d = hoja && !m ? Math.min(640, W) : m ? 0 : $('panel').offsetWidth + 16; $('panel').style.maxHeight = mv ? '' : (H - 86 - $('abajo').offsetHeight - 6) + 'px'; $('abajo').style.right = (hoja && !m ? d : 0) + 'px'; if (E) E.tam(W, H, !mv ? [m ? 150 : 70, d, $('abajo').offsetHeight - 14, 0] : W > H ? [$('cab').offsetHeight, W - $('abajo').offsetLeft, 0, 0] : [$('cab').offsetHeight, 0, $('abajo').offsetHeight - 8, 0]); pideTiempo(); }
let ant = 0, quieto = false; function cuadro(ms) { if (!quieto) requestAnimationFrame(cuadro); const t = ms / 1000, dt = Math.min(t - ant, 0.1); ant = t; if (play) { ve(u + dt * lee('vel') / DAT.duracion, true); if (u >= 1) para(); } if (t - tPanel > 0.12) { tPanel = t; panel(); } if (E) dibuja(t, dt); }
hazPanel(); marcaBot(); try { E = crearEscena($('lienzo')); ponEscala(); } catch (e) { console.error(e); $('sin').hidden = false; }
let pul = null; $('lienzo').addEventListener('pointerdown', (e) => { pul = [e.clientX, e.clientY]; }); $('lienzo').addEventListener('pointerup', (e) => { if (!pul || Math.hypot(e.clientX - pul[0], e.clientY - pul[1]) > 5) return; let m = 26, k = null; for (const [n, s] of pos) { if (!filas[n]) continue; const q = E.proyecta(s), d = Math.hypot(q[0] - e.clientX, q[1] - e.clientY); if (d < m) { m = d; k = n; } } if (k) elige(k); });
addEventListener('resize', medir); coloca(); ve(DAT.inicio); requestAnimationFrame(cuadro); document.fonts && document.fonts.ready.then(pideTiempo);
window.__orb = { ve, para: () => { quieto = true; }, uno: (t, dt) => { ant = t; dibuja(t, dt); panel(); }, H: HIS, get S() { return S; }, get E() { return E; } };
