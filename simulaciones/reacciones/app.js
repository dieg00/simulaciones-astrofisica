import { Choque } from './choque3d.js';
import { Mapa } from './mapa3d.js';
{
const F = Fisica, N = F.N, $ = id => document.getElementById(id), quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const COL = { p: '#ff7a52', n: '#8fa6c9', g: '#ffd95c', nu: '#a99bff', 'e+': '#ff7dba', 'e-': '#58c4ff', ink: '#f3eeea', ink2: '#b9b0ae', lin: '#3a353b', luz: '#fff0cf', bg: '#131114' };
const FAM = { p: '#338ced', he4: '#e76624', c12: '#00a888', o16: '#d28e05', ne20: '#e24d8b', n14: '#9887ef' };

// ---------- textos ----------
const SUP = s => String(s).replace(/[-\d]/g, c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]);
const SUPL = { g: 'γ', nu: 'ν', anu: 'ν̄', 'e+': 'e⁺', 'e-': 'e⁻', n: 'n', p: '¹H', d: '²H' };
const nom = n => SUPL[n] || SUP(N[n].A) + n[0].toUpperCase() + n.slice(1).replace(/\d/g, '');
const num = (x, c = 3) => {
  if (!isFinite(x)) return '∞'; if (x === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(x)));
  if (e >= -3 && e < 5) return (+x.toPrecision(c)).toLocaleString('es', { maximumFractionDigits: 8 });
  let m = (x / 10 ** e).toFixed(c > 2 ? 1 : 0), k = e; if (Math.abs(+m) >= 10) { m = '1'; k++; }
  return (+m === 1 ? '' : m.replace('.', ',').replace(/,0$/, '') + ' · ') + '10' + SUP(k);
};
const energia = E => Math.abs(E) >= .9995 ? num(E) + ' MeV' : num(E * 1e3) + ' keV';
const temp = T => T >= 1e9 ? num(T / 1e9) + ' mil millones K' : num(T / 1e6) + ' millones K';
const tiempo = s => {
  const a = s / F.ANIO;
  if (a >= 1e13) return num(a, 2) + ' años'; if (a >= 1e9) return num(a / 1e9, 2) + ' mil millones de años'; if (a >= 1e6) return num(a / 1e6, 2) + ' millones de años';
  if (a >= 1) return num(+a.toPrecision(2), 2) + ' años'; if (s >= 86400) return num(s / 86400, 2) + ' días'; if (s >= 3600) return num(s / 3600, 2) + ' h'; if (s >= 60) return num(s / 60, 2) + ' min';
  return num(s, 2) + ' s';
};
const ecu = p => p.r.map(nom).join(' + ') + ' → ' + p.p.map(nom).join(' + ');
const idecu = id => { const [a, b] = id.split('>'), g = l => { const o = []; for (const n of l.split(' ')) { const u = o.find(e => e[0] === n); u ? u[1]++ : o.push([n, 1]); } return o.sort((x, y) => N[y[0]].A - N[x[0]].A).map(([n, c]) => (c > 1 ? c + ' ' : '') + nom(n)).join(' + '); }; return g(a) + ' → ' + g(b); };

// ---------- estado ----------
const S = { c: 0, k: 0, T: 15.6e6, rho: 150, E: null, Eman: null, comp: 'solar', andar: !quieto, seguir: true, vel: 1, rebota: false };
let par = null, tun = null, gam = null; // pareja, solución de la onda, pico de Gamow
const cad = () => CADENAS[S.c], paso = () => cad().pasos[S.k];
const esNuc = n => n in N, choque = p => !p.tipo;
const Qde = p => F.Q(p.r.filter(esNuc), p.p.filter(esNuc)) - (p.tipo === 'foto' ? 0 : 0);
const vidaDe = p => {
  if (!p.id) return null; const c = cad(), X = { ...p.X };
  if (c.nn && X.n) X.n = c.nn / F.NA / S.rho * N.n.A;
  return F.vida(p.id, p.de, S.T, S.rho, X, c.ye);
};

function fisica() {
  const p = paso(); par = tun = gam = null;
  if (choque(p)) {
    par = F.pareja(...p.r); gam = F.gamow(par, S.T);
    S.E = S.rebota ? 1.5 * gam.kT : S.Eman || p.res || gam.E0;
    if (par.zz) S.E = Math.max(S.E, par.EG / 640 ** 2); // por debajo, la onda no cabe en doble precisión
    tun = F.tunel(par, S.E);
  }
}

// Reparto de la energía cinética entre los productos (MeV)
function reparto(p) {
  const m = n => F.masa(n), nu = F.NU[p.id], Qa = Qde(p) + (S.E && choque(p) ? S.E : 0), o = {};
  const ms = p.p.filter(esNuc);
  if (p.p.includes('e+')) { const q = Qa - 2 * F.ME, a = ms.length > 1 ? 1.5 : 0; ms.forEach((n, i) => o[i] = a); o.nu = nu; o.e = q - nu - 2 * a; return o; }
  if (p.p.includes('anu') || p.tipo === 'ec') { if (p.id === 'be7>li7') { o.nu = .862; } return o; }
  if (p.p.includes('g')) { o.g = Qa - Qa * Qa / 2 / m(ms[0]); o[0] = Qa * Qa / 2 / m(ms[0]); return o; }
  if (ms.length === 3) { o[1] = o[2] = Qa * 4 / 9; o[0] = Qa / 9; return o; }
  if (ms.length === 2) { if (p.tipo === 'foto') return o; const M = m(ms[0]) + m(ms[1]); o[0] = Qa * m(ms[1]) / M; o[1] = Qa * m(ms[0]) / M; }
  return o;
}

// ---------- escena 3D ----------
let A = null, mundo = null, mapa = null; const suave = u => u * u * (3 - 2 * u), min1 = u => Math.max(0, Math.min(1, u));
try { mundo = new Choque($('esce'), $('et')); mapa = new Mapa($('carta'), $('etm'), F.ESP.map(n => ({ n, Z: N[n].Z, N: N[n].A - N[n].Z })), n => FAM[n] || '#6b6468', nom); } catch (e) { mundo = null; $('sin3d').hidden = false; console.warn(e); }
function arranca() {
  fisica(); const p = paso(), re = p.r.filter(esNuc); A = { p, re, nn: [], t: 0, fase: 'viene', en: reparto(p) };
  A.dur = { viene: 2.8, tunel: par && par.zz && tun.rc > par.R ? 2 : .25, junto: 1.1, sale: 3.8, vuelve: 2.4 }; if (p.tipo === 'beta') A.dur.viene = 1.8;
  mundo?.arranca(A, { par, tun, E: S.E, N, nom, energia, T: S.T }); lecturas(); perfil();
}
function avanza(dt) {
  A.t += dt; A.giro += dt * .5; const D = A.dur, u = A.t / D[A.fase];
  if (u >= 1) {
    A.t = 0;
    if (A.fase === 'viene') A.fase = S.rebota ? 'vuelve' : 'tunel';
    else if (A.fase === 'tunel') A.fase = 'junto';
    else if (A.fase === 'junto') { A.fase = 'sale'; mundo?.separa(A); }
    else if (A.fase === 'vuelve') { S.rebota = false; $('rebota').setAttribute('aria-pressed', false); arranca(); }
    else { if (S.seguir) { S.k = (S.k + 1) % cad().pasos.length; pintaPasos(); S.Eman = null; todo(); } else arranca(); }
  }
}
function dibuja(dt) {
  if (!A || !mundo) return; const p = A.p, Qn = Qde(p), f = A.fase, lib = par && !par.zz, z = A.re.reduce((s, n) => s + N[n].Z, 0), a = A.re.reduce((s, n) => s + N[n].A, 0);
  mundo.pinta(A, dt, S, { Q: Qn, num, junto: p.tipo ? nom(A.re[0]) : z + ' protones y ' + (a - z) + ' neutrones' });
  const ms = { viene: p.tipo === 'beta' ? 'Un núcleo inestable, a la espera' : p.tipo === 'ec' ? 'Se acerca un electrón' : p.tipo === 'foto' ? 'Llega un fotón del baño térmico' : lib ? 'El neutrón se acerca sin que nada lo frene' : 'Se acercan y la repulsión los frena', vuelve: 'Rebotan: así acaban casi todos los choques', tunel: lib || p.tipo ? '' : tun.rc > par.R ? 'Atraviesan la barrera por efecto túnel' : 'Tienen energía para superar la barrera', junto: p.tipo === 'beta' || p.tipo === 'ec' ? 'Un nucleón cambia de tipo' : 'Forman un solo núcleo durante un instante', sale: Qn >= 0 ? 'Se liberan ' + energia(Qn) : 'Se absorben ' + energia(-Qn) };
  if (ms[f] && $('dice').textContent !== ms[f]) $('dice').textContent = ms[f];
}

// ---------- la barrera de perfil (2D, con escalas) ----------
const cp = $('perfil'), oculto = e => !e.clientWidth, cx = cp.getContext('2d'), HS = 0, HV = 200, HP = 90, H = HV + HP, FY = 'Archivo,system-ui,sans-serif'; let W = 500; const PX = 84;
const px = r => PX + (W - 26 - PX) * Math.log(Math.max(r, par.R) / par.R) / Math.log(tun.fin / par.R), pr = x => par.R * Math.exp((x - PX) / (W - 26 - PX) * Math.log(tun.fin / par.R));
const txt = (s, x, y, c = COL.ink2, t = 13, al = 'left', w = 400) => { cx.font = w + ' ' + t + 'px ' + FY; cx.textAlign = al; cx.fillStyle = c; cx.fillText(s, x, y); };
function perfil() {
  if (oculto(cp)) return;
  const dpr = Math.min(devicePixelRatio || 1, 2); W = cp.clientWidth; cp.width = Math.round(W * dpr); cp.height = Math.round(H * dpr); cp.style.height = H + 'px'; cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
  $('gPt').textContent = par ? 'La misma barrera que en la escena, con sus escalas. Abajo, la probabilidad de encontrar a los núcleos a cada distancia.' : 'En este paso no hay barrera: se compara la energía de antes y de después.'; if (par) barrera(); else niveles(1, 'sale');
}
function barrera() {
  const y1 = HS + 26, y2 = HS + HV - 6, izq = PX, der = W - 26 - 0, E = S.E;
  const lo = Math.min(E, par.alto || E) * .25, hi = par.zz ? Math.max(par.alto, E) * 2.2 : E * 60, Y = v => y2 - (y2 - y1) * Math.log(Math.max(v, lo) / lo) / Math.log(hi / lo);
  txt(W < 560 ? 'Energía' : 'Energía potencial', 10, HS + 14, COL.ink2, 14);
  cx.strokeStyle = COL.lin; cx.lineWidth = 1;
  for (let e = Math.ceil(Math.log10(lo)); 10 ** e <= hi; e++) { const y = Y(10 ** e); if (y < y1 + 4) continue; cx.beginPath(); cx.moveTo(izq, y); cx.lineTo(W - 10, y); cx.stroke(); txt(energia(10 ** e), izq - 10, y + 4, COL.ink2, 13, 'right'); }
  if (par.zz) {
    const pts = []; for (let i = 0; i <= 90; i++) { const x = izq + (der - izq) * i / 90; pts.push([x, Y(F.E2 * par.zz / pr(x))]); }
    cx.beginPath(); cx.moveTo(izq, y2); pts.forEach(q => cx.lineTo(...q)); cx.lineTo(der, y2); cx.closePath(); const g = cx.createLinearGradient(0, y1, 0, y2); g.addColorStop(0, 'rgba(255,122,82,.42)'); g.addColorStop(1, 'rgba(255,122,82,.04)'); cx.fillStyle = g; cx.fill();
    cx.strokeStyle = COL.p; cx.lineWidth = 2.5; cx.beginPath(); cx.moveTo(izq, y2); pts.forEach(q => cx.lineTo(...q)); cx.stroke();
    { const s = 'Cima: ' + energia(par.alto), y = Y(par.alto) - 7; cx.font = '400 14px ' + FY; cx.fillStyle = COL.bg; cx.fillRect(izq + 8, y - 13, cx.measureText(s).width + 8, 16); txt(s, izq + 12, y, COL.p, 14); }
  } else txt('Sin barrera: el neutrón no tiene carga', izq + 14, y1 + 30, COL.n, 15);
  const ye = Y(E); cx.strokeStyle = COL.luz; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(izq, ye); cx.lineTo(W - 10, ye); cx.stroke();
  const xc = tun.rc > par.R ? px(tun.rc) : izq;
  if (tun.rc > par.R) { cx.setLineDash([5, 5]); cx.strokeStyle = COL.bg; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(izq, ye); cx.lineTo(xc, ye); cx.stroke(); cx.setLineDash([]); }
  txt('Energía del choque: ' + energia(E), W - 12, ye - 8, COL.luz, 14, 'right');
  // onda
  const p1 = HS + HV + 20, p2 = H - 22; let mn = 0; for (const v of tun.psi2) mn = Math.min(mn, Math.log10(v)); mn = Math.floor(Math.min(mn, -1.2)); const mx = 1, Yp = l => p2 - (p2 - p1) * (Math.max(l, mn) - mn) / (mx - mn);
  txt('Onda |ψ|²', 10, HS + HV + 14, COL.ink2, 14);
  for (const l of [0, mn]) { cx.strokeStyle = COL.lin; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(izq, Yp(l)); cx.lineTo(W - 10, Yp(l)); cx.stroke(); txt(l ? '10' + SUP(l) : '1', izq - 10, Yp(l) + 4, COL.ink2, 13, 'right'); }
  cx.beginPath(); cx.moveTo(izq, p2); let xu = izq; tun.r.forEach((r, i) => { const x = px(r); if (x <= der) { cx.lineTo(x, Yp(Math.log10(tun.psi2[i] + 1e-300))); xu = x; } }); cx.strokeStyle = COL.nu; cx.lineWidth = 2; cx.stroke(); cx.lineTo(xu, p2); cx.closePath(); cx.fillStyle = 'rgba(169,155,255,.25)'; cx.fill();
  // distancias
  let ul = -99; for (let e = 0; e < 8; e++) for (const m of [1, 2, 5]) { const r = m * 10 ** e; if (r < par.R * 1.05 || r > tun.fin) continue; const x = px(r); if (x > der || x - ul < 52) continue; ul = x; txt(num(r) + (ul === x && r < 1e5 ? ' fm' : ''), x, H - 5, COL.ink2, 13, 'center'); }
  txt('Se tocan', izq - 10, H - 5, COL.ink2, 13, 'right');
  if (tun.rc > par.R && xc < der) { cx.setLineDash([2, 5]); cx.strokeStyle = COL.ink2; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(xc, y1); cx.lineTo(xc, p2); cx.stroke(); cx.setLineDash([]); }
}
function niveles(u, f) { // sin choque: diagrama de niveles antes / después
  const p = A.p, Qn = Qde(p), y1 = HS + 60, y2 = HS + HV + 30, sube = Qn < 0, ya = sube ? y2 : y1, yb = sube ? y1 : y2, m = W * .5, a = Math.max(20, W * .08), b = W - a;
  txt('Energía en reposo, antes y después', 10, HS + 16, COL.ink2, 14); cx.lineWidth = 4; cx.strokeStyle = COL.ink; cx.beginPath(); cx.moveTo(a, ya); cx.lineTo(m - 34, ya); cx.stroke(); cx.strokeStyle = COL.luz; cx.beginPath(); cx.moveTo(m + 34, yb); cx.lineTo(b, yb); cx.stroke();
  txt(p.r.filter(esNuc).map(nom).join(' + '), a, ya - 12, COL.ink, 17, 'left', 620); txt(p.p.filter(esNuc).map(nom).join(' + '), b, yb - 12, COL.ink, 17, 'right', 620);
  const v = f === 'sale' ? 1 : f === 'junto' ? suave(u) : 0; cx.strokeStyle = COL.g; cx.lineWidth = 2; cx.setLineDash([4, 5]); cx.beginPath(); cx.moveTo(m - 34, ya); cx.lineTo(m + 34, yb); cx.stroke(); cx.setLineDash([]);
  cx.fillStyle = COL.ink; cx.beginPath(); cx.arc(m - 34 + 68 * v, ya + (yb - ya) * v, 7, 0, 7); cx.fill();
  txt((sube ? '+' : '−') + energia(Math.abs(Qn)), m + 46, (y1 + y2) / 2 + 5, COL.g, 16, 'left', 620);
  txt(p.tipo === 'foto' ? 'La energía la pone el fotón' : 'No hay barrera que cruzar: lo gobierna la fuerza débil', a, H - 16, COL.ink2, 14);
}


// ---------- lecturas ----------
function lecturas() {
  const p = paso(), Qn = Qde(p), v = vidaDe(p), l = [], nu = F.NU[p.id];
  $('ec').textContent = ecu(p); $('txt').textContent = p.txt;
  if (par) {
    l.push(['Altura de la barrera', par.zz ? energia(par.alto) : 'no hay']);
    if (par.zz) { l.push(['Se frenan a', num(tun.rc) + ' fm']); const q = tun.P; l.push(['Atraviesan la barrera', tun.rc < par.R ? 'pasan por encima' : '1 de cada ' + num(1 / q, q < 1e-4 ? 3 : 2)]); }
  }
  l.push([Qn < 0 ? 'Energía absorbida' : 'Energía liberada', '<b>' + energia(Math.abs(Qn)) + '</b>']);
  if (nu) l.push(['Se va en neutrinos', energia(nu)]);
  if (Qn > 0) l.push(['Masa convertida', num(100 * Qn / p.r.filter(esNuc).reduce((s, n) => s + F.masa(n), 0), 2) + ' %']);
  if (v !== null) { const co = Object.keys(p.X); l.push(['Espera media de un ' + nom(p.de), '<b>' + tiempo(v) + '</b>']); if (co.length && !cad().nn) l.push(['suponiendo', co.map(n => num(100 * p.X[n], 2) + ' % de ' + nom(n)).join(', ')]); }
  else l.push(['El ⁸Be se rompe en', '<b>' + num(N.be8.t, 2) + ' s</b>']);
  $('lect').innerHTML = l.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  $('T1O').textContent = temp(S.T); $('T1').value = Math.log10(S.T);
  $('cajaE').hidden = !par; if (par) { $('EO').textContent = energia(S.E); $('E').value = Math.log10(S.E); }
  $('pico').setAttribute('aria-pressed', !S.Eman);
}
function pintaPasos() {
  const c = cad(); $('pasos').innerHTML = c.pasos.map((p, i) => { const v = vidaDe(p); return `<button data-k="${i}" aria-pressed="${i === S.k}">${ecu(p)}<small>${energia(Qde(p)).replace('-', '−')}${v !== null ? ' · ' + tiempo(v) : ''}</small></button>`; }).join('');
  $('nota').textContent = c.sitio + ': ' + temp(S.T) + ' y ' + num(S.rho) + ' g/cm³. ' + c.nota;
}

// ---------- gráficas SVG ----------
const esc = (s, a) => `<${s} ${Object.entries(a).map(([k, v]) => k + '="' + v + '"').join(' ')}/>`, tx = (s, x, y, o = '') => `<text x="${x}" y="${y}" ${o}>${s}</text>`;
let gEsc = null;
function gGamow() {
  if (oculto($('gG'))) return;
  const s = $('gG'), w = s.clientWidth, h = s.clientHeight, p = paso(); gEsc = null;
  if (!par || !par.zz) { s.innerHTML = ''; s.style.height = '90px'; $('gGt').textContent = par ? 'Sin barrera de Coulomb no hay pico de Gamow: los neutrones reaccionan a la energía térmica, ' + energia(gam.kT) + '.' : 'En este paso no chocan dos núcleos, así que no hay pico de Gamow. Elige un paso con choque para verlo.'; return; }
  s.style.height = ''; const xm = Math.max(gam.E0 + 1.7 * gam.ancho, p.res ? p.res * 1.25 : 0), b = Math.sqrt(par.EG), X = E => 6 + (w - 12) * E / xm, y1 = 34, y2 = h - 40, Y = v => y2 - (y2 - y1) * v;
  gEsc = x => (x - 6) / (w - 12) * xm; const M = E => Math.exp(-E / gam.kT), P = E => Math.exp(b / Math.sqrt(xm) - b / Math.sqrt(E)), G0 = -gam.E0 / gam.kT - b / Math.sqrt(gam.E0), G = E => Math.exp(-E / gam.kT - b / Math.sqrt(E) - G0);
  const cur = (f, z = 160) => { let d = ''; for (let i = 1; i <= z; i++) d += (d ? 'L' : 'M') + X(xm * i / z).toFixed(1) + ' ' + Y(f(xm * i / z)).toFixed(1); return d; };
  let o = esc('path', { d: cur(G) + `L${X(xm)} ${y2}L${X(xm / 160)} ${y2}Z`, fill: COL.luz, 'fill-opacity': .22 }) + esc('path', { d: cur(M), fill: 'none', stroke: COL['e-'], 'stroke-width': 2 }) + esc('path', { d: cur(P), fill: 'none', stroke: COL.nu, 'stroke-width': 2 }) + esc('path', { d: cur(G), fill: 'none', stroke: COL.luz, 'stroke-width': 2.5 });
  o += esc('line', { x1: 6, x2: w - 6, y1: y2, y2, stroke: COL.lin });
  const pasoT = [1, 2, 5].flatMap(m => [-3, -2, -1, 0, 1].map(e => m * 10 ** e)).sort((a, b) => a - b).find(t => xm / t < 6); for (let e = pasoT; e < xm; e += pasoT) o += tx(energia(+e.toPrecision(6)), X(e), y2 + 18, 'text-anchor="middle"');
  o += tx('Hay choques de esta energía', 14 + X(gam.kT * .35), y1 - 14, `style="fill:${COL['e-']}"`) + tx('Atraviesan', w - 6, y1 - 14, `text-anchor="end" style="fill:${COL.nu}"`);
  if (p.res) o += esc('line', { x1: X(p.res), x2: X(p.res), y1, y2, stroke: COL.g, 'stroke-width': 2, 'stroke-dasharray': '6 4' }) + tx('resonancia', X(p.res) - 6, y1 + 34, `text-anchor="end" style="fill:${COL.g}"`);
  else o += tx('Reaccionan', X(gam.E0), Y(.45), `text-anchor="middle" style="fill:${COL.luz};font-weight:620"`);
  if (S.E < xm) o += esc('circle', { cx: X(S.E), cy: y2, r: 6, fill: COL.ink });
  o += tx('Energía del choque', w / 2, h - 4, 'text-anchor="middle"'); s.innerHTML = o;
  $('gGt').textContent = p.res ? `Aquí manda una resonancia a ${energia(p.res)}: a esa energía la probabilidad se dispara. El pico liso solo muestra lo que pasaría sin ella.` : `La mayoría choca con unos ${energia(gam.kT)}, muy poco para pasar. Reaccionan los pocos más rápidos, alrededor de ${energia(gam.E0)}. Toca la gráfica para elegir la energía.`;
}
function gEnlace() {
  if (oculto($('gB'))) return;
  const s = $('gB'), w = s.clientWidth, h = s.clientHeight, p = paso(), y1 = 14, y2 = h - 40, x1 = 26, X = a => x1 + (w - x1 - 14) * Math.log(a) / Math.log(240), Y = b => y2 - (y2 - y1) * b / 9.4; let o = '';
  for (const b of [0, 2, 4, 6, 8]) o += esc('line', { x1, x2: w - 6, y1: Y(b), y2: Y(b), stroke: COL.lin }) + tx(b, x1 - 8, Y(b) + 4, 'text-anchor="end"');
  for (const a of [1, 2, 4, 12, 56, 238]) o += tx(a, X(a), y2 + 18, 'text-anchor="middle"');
  o += esc('polyline', { points: F.D.enlace.map(([a, , b]) => X(a).toFixed(1) + ',' + Y(b).toFixed(1)).join(' '), fill: 'none', stroke: COL.ink2, 'stroke-width': 1.6 });
  const r = [...new Set(p.r.filter(esNuc))], q = [...new Set(p.p.filter(esNuc))], g = l => l.reduce((a, b) => N[b].A > N[a].A ? b : a), a = g(r), b = g(q), P = n => [X(N[n].A), Y(F.enlace(n))];
  o += esc('line', { x1: P(a)[0], y1: P(a)[1], x2: P(b)[0], y2: P(b)[1], stroke: COL.g, 'stroke-width': 2.5 }); const us = [];
  for (const [l, c, k] of [[r, COL.ink, 0], [q, COL.g, 1]]) for (const n of l) { const [x, y] = P(n); if (k && r.includes(n)) continue; o += esc('circle', { cx: x, cy: y, r: 6, fill: c, stroke: COL.bg, 'stroke-width': 2 }); let ty = k ? y - 13 : y + 24; if (N[n].A === 1) ty = y - 13; while (us.some(([ux, uy]) => Math.abs(ux - x) < 44 && Math.abs(uy - ty) < 15)) ty += k ? -16 : 16; us.push([x, ty]); o += tx(nom(n), x, ty, `text-anchor="middle" style="fill:${c};font-size:15px;font-weight:620;paint-order:stroke;stroke:${COL.bg};stroke-width:4px"`); }
  o += tx('Número de protones y neutrones', w / 2, h - 4, 'text-anchor="middle"'); s.innerHTML = o;
  const Qn = Qde(p); $('gBt').textContent = 'Energía de enlace por nucleón, en MeV. ' + (p.tipo === 'foto' ? 'Este paso baja por la curva, y por eso hay que aportar energía.' : Qn < 0 ? 'Este paso queda un poco por debajo del punto de partida: cuesta energía.' : 'Cuanto más arriba, más ligado. La cima está cerca del hierro: hasta ahí, unir núcleos libera energía.');
}

// ---------- red de reacciones ----------
let R = null, iR = 0, sel = 'he4', andaR = false; const TMAX = 1.7e9, ESP = F.ESP;
const reacPar = (() => { const m = new Map(), g = []; F.REACS.forEach((r, i) => { const k = [r.de, r.a].sort((a, b) => a - b).join('-'); if (r.de === r.a) return; if (!m.has(k)) { m.set(k, g.length); g.push({ a: r.de, b: r.a, l: [] }); } const G = g[m.get(k)]; G.l.push([i, r.de === G.a ? 1 : -1]); }); return g; })();
function calculaRed() {
  const T = Math.min(S.T, TMAX), fo = new F.Red(T, S.rho, COMPOS[S.comp].X).evoluciona(), Em = Math.max(...fo.map(f => f.E));
  let a = fo.findIndex(f => f.E > 1e-4 * Em && f.t > 0), b = fo.findIndex(f => f.E >= .998 * Em); a = Math.max(1, a); if (b <= a) b = fo.length - 1; const tb = fo[b].t * 1.6; b = Math.max(b, fo.findLastIndex(f => f.t <= tb));
  R = { fo: fo.slice(a, b + 1), T }; const m = R.fo.findIndex(f => f.E > .5 * Em); iR = Math.max(0, m);
  R.t0 = Math.log10(R.fo[0].t); R.t1 = Math.log10(R.fo.at(-1).t); R.max = ESP.map((n, i) => Math.max(...R.fo.map(f => f.Y[i])) * N[n].A);
  $('aviso').hidden = S.T <= TMAX; $('aviso').textContent = 'La red llega hasta el silicio-28 y solo sirve hasta 1700 millones de kelvin. Se calcula a esa temperatura, no a la elegida arriba.';
  $('T2').value = Math.log10(T); $('T2O').textContent = temp(T); $('rho').value = Math.log10(S.rho); $('rhoO').textContent = num(S.rho) + ' g/cm³'; $('comp').value = S.comp;
  $('tR').value = pos(R.fo[iR].t) * 1000; curvas(); pintaR();
}
const pos = t => (Math.log10(t) - R.t0) / (R.t1 - R.t0 || 1);
const color = n => FAM[n] || '#b9b0ae';
function curvas() {
  R.X = null; if (oculto($('gX'))) return;
  const s = $('gX'), w = s.clientWidth, h = s.clientHeight, x1 = 38, x2 = w - 44, y1 = 8, y2 = h - 38, X = t => x1 + (x2 - x1) * pos(t), Y = v => y2 + (y2 - y1) * Math.max(-5, Math.log10(Math.max(v, 1e-9))) / -5 * -1; const Yv = v => y1 + (y2 - y1) * Math.min(1, -Math.log10(Math.max(v, 1e-9)) / 5); let o = '';
  for (let e = 0; e >= -5; e--) o += esc('line', { x1, x2, y1: Yv(10 ** e), y2: Yv(10 ** e), stroke: COL.lin }) + tx(e ? '10' + SUP(e) : '1', x1 - 6, Yv(10 ** e) + 4, 'text-anchor="end"');
  const us = []; ESP.map((n, i) => [n, i]).filter(([, i]) => R.max[i] > 3e-4).sort((a, b) => R.fo.at(-1).Y[b[1]] * N[b[0]].A - R.fo.at(-1).Y[a[1]] * N[a[0]].A).forEach(([n, i]) => {
    const f = !!FAM[n]; o += esc('polyline', { points: R.fo.map(q => X(q.t).toFixed(1) + ',' + Yv(q.Y[i] * N[n].A).toFixed(1)).join(' '), fill: 'none', stroke: color(n), 'stroke-width': f ? 2.5 : 1.3, 'stroke-opacity': f ? 1 : .7 });
    let y = Yv(R.fo.at(-1).Y[i] * N[n].A), x = x2 + 5; if (y > y2 - 3) { const m = R.fo.reduce((a, q) => q.Y[i] > a.Y[i] ? q : a), xm = X(m.t); y = Yv(m.Y[i] * N[n].A) - 7; if (f || !us.some(u => Math.abs(u[1] - y) < 14 && Math.abs(u[0] - xm) < 40)) { us.push([xm, y]); o += tx(nom(n), Math.max(x1 + 14, Math.min(xm, x2 - 14)), Math.max(y, 14), `text-anchor="middle" style="fill:${color(n)};paint-order:stroke;stroke:${COL.bg};stroke-width:4px"`); } return; }
    if (us.some(u => u[0] === x && Math.abs(u[1] - y) < 13)) { if (!f) return; while (us.some(u => u[0] === x && Math.abs(u[1] - y) < 13)) y += 13; } us.push([x, y]); o += tx(nom(n), x, y + 4, `style="fill:${color(n)}"`); });
  const ini = Math.ceil(R.t0), n = Math.max(1, Math.ceil((R.t1 - ini) / (w / 175))); for (let e = ini; e <= R.t1; e += n) o += tx(tiempo(10 ** e), Math.max(x1 + 20, X(10 ** e)), y2 + 18, 'text-anchor="middle"');
  o += `<line id="cur" y1="${y1}" y2="${y2}" stroke="${COL.ink}" stroke-width="1.5"/>`; s.innerHTML = o; R.X = X;
}
const cr = $('carta');
function carta() {
  if (!mapa) return; const f = R.fo[iR], net = reacPar.map(g => g.l.reduce((s, [i, q]) => s + q * f.fl[i], 0)), mx = Math.max(...net.map(Math.abs), 1e-300);
  mapa.pon(ESP.map((n, i) => f.Y[i] * N[n].A), reacPar.map((g, i) => ({ a: net[i] > 0 ? g.a : g.b, b: net[i] > 0 ? g.b : g.a, q: 1 + Math.log10(Math.abs(net[i]) / mx + 1e-99) / 5 })).filter(e => e.q > 0).sort((x, y) => y.q - x.q), sel);
}
function pintaR() {
  const f = R.fo[iR], c = $('cur'); if (c && R.X) { const x = R.X(f.t); c.setAttribute('x1', x); c.setAttribute('x2', x); }
  $('lectR').innerHTML = [['Tiempo', tiempo(f.t)], ['Energía por gramo y segundo', num(f.eps) + ' erg'], ['Se escapa en neutrinos', num(100 * f.nu / (Math.abs(f.eps) + f.nu), 2) + ' %'], ['Energía ya liberada', num(f.E) + ' erg/g']].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  const q = F.REACS.map((r, i) => [r, (F.Q(r.t.r, r.t.p) - r.nu) * f.fl[i]]), inv = new Map(q.map(e => [e[0].id, e]));
  const net = []; for (const [r, v] of q) { const o = inv.get(r.id.split('>').reverse().join('>')); if (o && o[1] !== 0 && Math.abs(o[1]) > Math.abs(v)) continue; net.push([r, v + (o ? o[1] : 0)]); }
  const tot = net.reduce((s, e) => s + e[1], 0); net.sort((a, b) => b[1] - a[1]);
  $('top').innerHTML = tot > 0 ? net.slice(0, 5).filter(e => e[1] > tot * .002).map(([r, v]) => `<div><span>${idecu(r.id)}</span><span>${num(100 * v / tot, 2)} %</span><i style="width:${Math.min(100, 100 * v / tot)}%"></i></div>`).join('') : '<p class="g">En este instante el gas absorbe energía.</p>';
  const i = F.ix[sel], mas = [], men = []; F.REACS.forEach((r, j) => { const d = r.d.find(e => e[0] === i); if (d) (d[1] > 0 ? mas : men).push([r.id, Math.abs(d[1]) * f.fl[j]]); });
  const fr = l => { const s = l.reduce((a, e) => a + e[1], 0); return s > 0 ? l.sort((a, b) => b[1] - a[1]).slice(0, 2).filter(e => e[1] > s * .02).map(e => idecu(e[0]) + ' (' + num(100 * e[1] / s, 2) + ' %)').join(', ') : 'nada'; };
  $('det').innerHTML = `<b>${nom(sel)}</b>, ${num(100 * f.Y[i] * N[sel].A)} % de la masa. Lo crea: ${fr(mas)}. Lo destruye: ${fr(men)}.`;
  carta();
}

// ---------- mandos ----------
function todo() { arranca(); pintaPasos(); gGamow(); gEnlace(); }
function elige(i) { const c = CADENAS[i]; Object.assign(S, { c: i, k: 0, T: c.T, rho: c.rho, comp: c.comp, Eman: null, rebota: false }); document.querySelectorAll('#cad button').forEach((b, j) => b.setAttribute('aria-pressed', i === j)); todo(); calculaRed(); }
$('cad').innerHTML = CADENAS.map((c, i) => `<button data-i="${i}">${c.n}</button>`).join('');
$('comp').innerHTML = Object.entries(COMPOS).map(([k, c]) => `<option value="${k}">${c.n}</option>`).join('');
$('cad').onclick = e => { const b = e.target.closest('button'); if (b) elige(+b.dataset.i); };
$('pasos').onclick = e => { const b = e.target.closest('button'); if (b) { S.k = +b.dataset.k; S.Eman = null; S.rebota = false; todo(); } };
const anda = v => { S.andar = v; $('play').textContent = v ? 'Pausa' : 'Reproducir'; };
$('play').onclick = () => anda(!S.andar); $('otra').onclick = () => { arranca(); anda(true); };
$('rebota').onclick = () => { if (!par || !par.zz) { S.k = Math.max(0, cad().pasos.findIndex(p => choque(p) && F.pareja(...p.r).zz)); S.Eman = null; if (!choque(paso()) || !F.pareja(...paso().r).zz) return; } S.rebota = true; todo(); anda(true); };
$('seguir').onclick = () => { S.seguir = !S.seguir; $('seguir').setAttribute('aria-pressed', S.seguir); };
$('vel').oninput = e => S.vel = +e.target.value;
let espera; const redLuego = () => { clearTimeout(espera); espera = setTimeout(calculaRed, 120); };
$('T1').oninput = $('T2').oninput = e => { S.T = 10 ** e.target.value; todo(); $('T2O').textContent = temp(Math.min(S.T, TMAX)); redLuego(); };
$('rho').oninput = e => { S.rho = 10 ** e.target.value; $('rhoO').textContent = num(S.rho) + ' g/cm³'; pintaPasos(); lecturas(); redLuego(); };
$('comp').onchange = e => { S.comp = e.target.value; calculaRed(); };
$('E').oninput = e => { S.Eman = 10 ** e.target.value; S.rebota = false; todo(); }; $('pico').onclick = () => { S.Eman = null; todo(); };
$('gG').onpointerdown = e => { if (!gEsc) return; const v = gEsc(e.clientX - $('gG').getBoundingClientRect().left); if (v > 0) { S.Eman = v; S.rebota = false; todo(); } };
const irA = p => { let m = 0; R.fo.forEach((f, i) => { if (Math.abs(pos(f.t) - p) < Math.abs(pos(R.fo[m].t) - p)) m = i; }); iR = m; pintaR(); };
$('tR').oninput = e => irA(e.target.value / 1000);
const andR = v => { andaR = v; $('playR').textContent = v ? 'Pausa' : 'Reproducir'; };
$('playR').onclick = () => { if (!andaR && +$('tR').value > 995) $('tR').value = 0; andR(!andaR); };
let ab = null; cr.addEventListener('pointerdown', e => ab = [e.clientX, e.clientY]); cr.addEventListener('pointerup', e => { if (!ab || Math.hypot(e.clientX - ab[0], e.clientY - ab[1]) > 6) return; const n = mapa?.toca(e); if (n) { sel = n; pintaR(); } });
for (const [id, v] of [['a', mundo?.v], ['b', mapa?.v]]) { $(id + 'mas').onclick = () => v?.zum(.82); $(id + 'men').onclick = () => v?.zum(1.22); $(id + 'cen').onclick = () => v?.centra(); }
$('llena').onclick = () => { const p = document.fullscreenElement ? document.exitFullscreen() : $('hero').requestFullscreen?.(); p?.catch?.(() => {}); };

let visE = true, visC = false, ant = 0; const io = new IntersectionObserver(l => l.forEach(e => e.target === $('esce') ? visE = e.isIntersecting : visC = e.isIntersecting)); io.observe($('esce')); io.observe(cr);
function cuadro(t) {
  requestAnimationFrame(cuadro); if (self.__quieto) return; const dt = Math.min(.05, (t - ant) / 1000 || 0); ant = t;
  if (visE) { const d = S.andar ? dt * S.vel : 0; if (d) avanza(d); dibuja(d || 1e-5); }
  if (visC && R) { if (andaR) { const v = +$('tR').value + dt * 90; $('tR').step = 'any'; $('tR').value = v; irA(v / 1000); if (v >= 1000) andR(false); } mapa?.pinta(dt, !quieto); }
}
// móvil: mismas piezas, recolocadas en pestañas. La consulta es la misma que la de los estilos
const MOVIL = matchMedia('(max-width:700px),(pointer:coarse) and (max-height:500px)');
const casa=[],lleva=l=>l.forEach(([e,d,r])=>{casa.push([e,e.parentNode,e.nextSibling]);d.insertBefore(e,r||null)}),vuelve=()=>{while(casa.length){const[e,p,s]=casa.pop();p.insertBefore(e,s)}};
const graficas = () => { perfil(); gGamow(); gEnlace(); curvas(); pintaR(); };
function pestana(p) { document.body.dataset.p = p; for (const b of $('pest').children) b.setAttribute('aria-pressed', b.dataset.v === p); scrollTo(0, 0); if (R) graficas(); }
$('pest').onclick = e => { const b = e.target.closest('button'); if (b) pestana(b.dataset.v); };
function coloca() { const m = MOVIL.matches, p = $('panel'), i = p.firstElementChild; vuelve(); if (m) lleva([[$('cad'), p, i], [$('pasos'), p, i], [$('mv-mandos'), p, i], [$('nota'), p]]); $('esce').style.touchAction = m ? 'none' : 'pan-y'; encaja(); pestana(document.body.dataset.p); }
MOVIL.addEventListener('change', coloca); $('llena').hidden = !document.fullscreenEnabled;
const encaja = () => { if (mundo) mundo.v.dcha = innerWidth > 900 && !MOVIL.matches ? $('hero').clientWidth - $('panel').offsetLeft + 10 : 0; };
coloca(); elige(0); anda(S.andar);
let anW = innerWidth; const ro = new ResizeObserver(() => { encaja(); if (innerWidth === anW) return; anW = innerWidth; graficas(); }); ro.observe($('hero'));
const hot = self.claude?.hot; hot?.snapshot?.(() => ({ c: S.c, k: S.k, T: S.T, rho: S.rho, comp: S.comp }));
const repon = d => { if (d && CADENAS[d.c]?.pasos[d.k]) { elige(d.c); Object.assign(S, d); todo(); calculaRed(); } }; hot?.ready ? hot.ready(repon) : repon(hot?.data);
self.__sim = { mundo, mapa, S, avanza, dibuja, elige, todo, estado: () => A, ir: k => { S.k = k; todo(); } };
requestAnimationFrame(cuadro);
}
