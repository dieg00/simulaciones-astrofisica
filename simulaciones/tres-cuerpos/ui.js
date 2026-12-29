/* Piezas de interfaz: mandos, numeros en español y graficas en canvas */
export const $ = (i) => document.getElementById(i);
export const es = (v, d = 3) => v === 0 ? '0' : v.toLocaleString('es-ES', { maximumSignificantDigits: d, useGrouping: Math.abs(v) >= 1e4 });
export const fij = (v, d) => v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: Math.abs(v) >= 1e4 });
export const MOVIL = matchMedia('(max-width:700px),(pointer:coarse) and (max-height:500px)');
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'; export const pot = (n) => '10' + (n < 0 ? '⁻' : '') + String(Math.abs(n)).split('').map((c) => SUP[c]).join('');
export const cien = (v, d = 2) => { if (!v) return '0'; const n = Math.floor(Math.log10(Math.abs(v))); return n > -4 && n < 6 ? es(v, d) : `${es(v / 10 ** n, d)} × ${pot(n)}`; };
export function nodo(t, a = {}, ...h) { const e = document.createElement(t); for (const k in a) if (k === 'on') for (const q in a.on) e.addEventListener(q, a.on[q]); else if (k in e && k !== 'list') e[k] = a[k]; else e.setAttribute(k, a[k]); e.append(...h.filter((x) => x !== null)); return e; }
let nid = 0;
/* f(v) devuelve el texto que se ve al lado */
export function rango(nombre, min, max, paso, v, f, cambia) { const id = 'r' + nid++, o = nodo('output', { htmlFor: id }), i = nodo('input', { type: 'range', id, min, max, step: paso }); i.value = v; const pinta = () => { o.textContent = f(+i.value); }; i.oninput = () => { pinta(); cambia(+i.value); }; pinta(); const l = nodo('label', { htmlFor: id }, o, nombre, i); l.pon = (x, avisa) => { i.value = x; pinta(); if (avisa) cambia(+i.value); }; l.repinta = pinta; l.valor = () => +i.value; return l; }
export function lista(nombre, ops, v, cambia) { const id = 'r' + nid++, s = nodo('select', { id }, ...ops.map(([a, b]) => nodo('option', { value: a }, b))); s.value = v; s.onchange = () => cambia(s.value); const l = nodo('label', { htmlFor: id }, nombre, s); l.pon = (x) => { s.value = x; }; l.sel = s; return l; }
export function grupo(nombre, ops, v, cambia, clase = '') { const B = ops.map(([a, b]) => nodo('button', { type: 'button', on: { click: () => { g.pon(a); cambia(a); } } }, b)), g = nodo('div', { className: 'gr ' + clase, role: 'group', ariaLabel: nombre }, nodo('span', {}, nombre), ...B); g.pon = (x) => ops.forEach(([a], i) => B[i].setAttribute('aria-pressed', a === x)); g.pon(v); return g; }
export function interruptor(nombre, v, cambia) { const b = nodo('button', { type: 'button', on: { click: () => { v = !v; b.setAttribute('aria-pressed', v); cambia(v); } } }, nombre); b.setAttribute('aria-pressed', v); b.pon = (x) => { v = x; b.setAttribute('aria-pressed', v); }; return b; }
export function datos() { const d = nodo('dl'), F = new Map(); d.pon = (filas) => { const vis = new Set(), orden = filas.map((q) => q[0]).join('|'), mueve = orden !== d.orden; d.orden = orden; for (const [k, v] of filas) { vis.add(k); if (mueve && F.has(k)) d.append(...F.get(k)); let f = F.get(k); if (!f) { f = [nodo('dt', {}, k), nodo('dd')]; F.set(k, f); d.append(...f); } if (f[1].textContent !== v) f[1].textContent = v; f[0].hidden = f[1].hidden = false; } for (const [k, f] of F) if (!vis.has(k)) f[0].hidden = f[1].hidden = true; }; return d; }

export const C1 = '#4f93ea', C2 = '#d9822b', C3 = '#c55a9e', TINTA = '#b9b0ae';
/* Marco de una grafica: devuelve las funciones de escala y deja dibujados los ejes. */
export function marco(c, w, h, { x: [x0, x1], y: [y0, y1], ty, fy, tx, fx, logx, logy, ml = 46, mr = 10, mt = 22, mb = 20, titulo = '' }) {
  const lx = logx ? Math.log10 : (v) => v, ly = logy ? Math.log10 : (v) => v, X = (v) => ml + (lx(v) - lx(x0)) / (lx(x1) - lx(x0)) * (w - ml - mr), Y = (v) => h - mb - (ly(v) - ly(y0)) / (ly(y1) - ly(y0)) * (h - mt - mb);
  c.font = '13px Archivo,system-ui,sans-serif'; c.fillStyle = 'rgba(19,17,20,.86)'; c.fillRect(ml, 0, w - ml - mr, h - mb); c.textBaseline = 'alphabetic'; c.lineWidth = 1; c.textAlign = 'right'; let yu = 1e9;
  for (const v of ty) { const y = Y(v); if (y < mt - 4 || y > h - mb + 1) continue; c.strokeStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.moveTo(ml, y); c.lineTo(w - mr, y); c.stroke(); if (Math.abs(y - yu) < 15) continue; yu = y; c.fillStyle = TINTA; c.fillText(fy(v), ml - 6, y + 4); }
  c.textAlign = 'center'; let ult = -99; for (const v of tx) { const x = X(v), s = fx(v), q = c.measureText(s).width / 2, xx = Math.min(Math.max(x, q), w - q); if (x < ml - 1 || x > w - mr + 1 || xx - q < ult + 10) continue; c.fillStyle = TINTA; c.fillRect(x, h - mb, 1, 4); c.fillText(s, xx, h - 4); ult = xx + q; }
  c.textAlign = 'left'; c.fillStyle = '#d8cfca'; if (titulo) c.fillText(titulo, ml + 8, 15); const den = (f) => { c.save(); c.beginPath(); c.rect(ml, mt - 6, w - ml - mr, h - mt - mb + 7); c.clip(); f(); c.restore(); };
  return { X, Y, den, xInv: (p) => { const u = Math.min(1, Math.max(0, (p - ml) / (w - ml - mr))); return logx ? 10 ** (lx(x0) + u * (lx(x1) - lx(x0))) : x0 + u * (x1 - x0); }, ml, mr, mt, mb };
}
export function traza(c, P, col, gr = 2, rayas = []) { c.strokeStyle = col; c.lineWidth = gr; c.setLineDash(rayas); c.lineJoin = 'round'; c.beginPath(); let on = false; for (const [x, y] of P) { if (!isFinite(y)) { on = false; continue; } c[on ? 'lineTo' : 'moveTo'](x, y); on = true; } c.stroke(); c.setLineDash([]); }
/* Nombres de las series: marca de color y texto en tinta */
export function leyenda(c, x, y, L) { c.textAlign = 'left'; for (const [t, col, r] of L) { c.strokeStyle = col; c.lineWidth = 2.5; c.setLineDash(r || []); c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x + 14, y - 4); c.stroke(); c.setLineDash([]); c.fillStyle = '#d8cfca'; c.fillText(t, x + 19, y); x += 19 + c.measureText(t).width + 14; } }
export const ticksLog = (a, b, pasos = [1]) => { const L = []; for (let n = Math.floor(Math.log10(a)); n <= Math.ceil(Math.log10(b)); n++) for (const p of pasos) { const v = p * 10 ** n; if (v >= a * 0.999 && v <= b * 1.001) L.push(v); } return L; };
