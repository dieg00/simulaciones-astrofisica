/*
 * laboratorio.js - experimentos del laboratorio, sobre el mismo integrador (motor.wasm) que la historia de referencia.
 * Corre en un Web Worker y tambien en Node (pruebas). crea(bytes) devuelve { inestabilidad, desdeHoy }.
 */
(function (raiz) {
  const MT = 3.0034896e-6, MU = (0.01720209895 * 365.25) ** 2;
  async function crea(bytes) {
    const { instance } = await WebAssembly.instantiate(bytes, {}), w = instance.exports;
    const vista = (p, n) => new Float64Array(w.memory.buffer, p, n);
    let sem = 1; const azar = () => { sem |= 0; sem = sem + 0x6D2B79F5 | 0; let t = Math.imul(sem ^ sem >>> 15, 1 | sem); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const ray = (s) => s * Math.sqrt(-2 * Math.log(1 - azar()));
    // a, e cos, e sen, sen(i/2) cos, sen(i/2) sen
    function elem(s, k, mu) {
      const x = s[k], y = s[k + 1], z = s[k + 2], u = s[k + 3], v = s[k + 4], q = s[k + 5], r = Math.hypot(x, y, z), a = 1 / (2 / r - (u * u + v * v + q * q) / mu);
      const hx = y * q - z * v, hy = z * u - x * q, hz = x * v - y * u, H = Math.hypot(hx, hy, hz), ex = (v * hz - q * hy) / mu - x / r, ey = (q * hx - u * hz) / mu - y / r, ez = (u * hy - v * hx) / mu - z / r;
      const i = Math.acos(Math.min(1, hz / H)); let Om = Math.atan2(hx, -hy), vp; if (Math.sin(i) < 1e-7) { Om = 0; vp = Math.atan2(ey, ex); } else vp = Om + Math.atan2(ez / Math.sin(i), ex * Math.cos(Om) + ey * Math.sin(Om));
      const e = Math.hypot(ex, ey, ez), si = Math.sin(i / 2); return [a, e * Math.cos(vp), e * Math.sin(vp), si * Math.cos(Om), si * Math.sin(Om)];
    }
    function marco() { // [id, m, a, h, k, p, q] por cuerpo, solo orbitas ligadas
      const n = w.cuantos(), na = w.activos(), s = vista(w.estado(), 6 * n), id = new Int32Array(w.memory.buffer, w.pID(), n), m = vista(w.pM(), n), G = [], P = [];
      for (let i = 0; i < n; i++) { const e = elem(s, 6 * i, MU * (1 + m[i])); if (!(e[0] > 0 && e[0] < 3000)) continue; (i < na ? G : P).push(id[i], m[i], ...e); }
      return { t: w.tiempo(), g: new Float32Array(G), p: new Float32Array(P) };
    }
    const suc = (desde) => { const n = w.sucesos(), v = vista(w.pSucesos(), 4 * n), o = []; for (let i = desde; i < n; i++) o.push({ t: v[4 * i], tipo: v[4 * i + 1], a: v[4 * i + 2], b: v[4 * i + 3] }); return o; };
    function kep(id, act, m, rho, a, e, inc) {
      const L = azar() * 6.283185307, om = azar() * 6.283185307, Om = azar() * 6.283185307; let E = L; for (let k = 0; k < 40; k++) E -= (E - e * Math.sin(E) - L) / (1 - e * Math.cos(E));
      const b = Math.sqrt(1 - e * e), x = a * (Math.cos(E) - e), y = a * b * Math.sin(E), nn = Math.sqrt(MU / a) / (1 - e * Math.cos(E)), u = -nn * Math.sin(E), v = nn * b * Math.cos(E);
      const cw = Math.cos(om), sw = Math.sin(om), cO = Math.cos(Om), sO = Math.sin(Om), ci = Math.cos(inc), si = Math.sin(inc);
      const R = (p, q) => [cO * (cw * p - sw * q) - sO * ci * (sw * p + cw * q), sO * (cw * p - sw * q) + cO * ci * (sw * p + cw * q), si * (sw * p + cw * q)];
      w.anade(id, act, m, rho, ...R(x, y), ...R(u, v));
    }
    // Gigantes en cadena resonante + disco de planetesimales
    const MASAS = { 4: [317.83, 95.16, 14.54, 17.15], 5: [317.83, 95.16, 15, 14.54, 17.15], 6: [317.83, 95.16, 10, 10, 14.54, 17.15] };
    const IDS = { 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 6, 4, 5] };
    const RAZON = { 4: [1.5, 1.5, 4 / 3], 5: [1.5, 1.5, 2, 1.5], 6: [1.5, 4 / 3, 1.5, 1.5, 1.5] };
    function* inestabilidad({ gigantes = 5, disco = 20, semilla = 1, n = 150, anos = 30e6 }) {
      sem = semilla * 7919 + gigantes; const m = MASAS[gigantes], ids = IDS[gigantes], rz = RAZON[gigantes], a = [5.45]; for (const r of rz) a.push(a[a.length - 1] * r ** (2 / 3));
      for (let intento = 0; ; intento++) {
        w.inicia(0.4, 0); w.limites(1, 1000); m.forEach((x, i) => kep(ids[i], 1, x * MT, i < 2 ? 1 : 1.5, a[i] * (1 + 0.012 * i), 0.002, 0.002)); w.cierra(); w.ponGas(1); w.disco(0, 0.05);
        const N = m.length, TA = vista(w.campo(8), N), AT = vista(w.campo(9), N), TE = vista(w.campo(10), N), TI = vista(w.campo(11), N);
        for (let i = 0; i < N; i++) { TA[i] = i ? 4e5 : 5e4; AT[i] = i ? a[i] * (1 - 0.012 * i) : a[0]; TE[i] = i < 2 ? 1e4 : 3e3; TI[i] = 2e4; }
        const fin = 5e5 + 2e5 * azar(); for (let k = 0; w.tiempo() < fin; k++) { w.avanza(20000); yield { fase: 'cadena', hecho: Math.min(1, w.tiempo() / fin) }; } if (w.cuantos() === N || intento > 4) break;
      }
      const N = w.cuantos(), s = Array.from(vista(w.estado(), 6 * N)), ae = elem(s, 6 * (N - 1), MU)[0];
      w.inicia(0.5, 0); for (let i = 0; i < N; i++) w.anade(ids[i], 1, m[i] * MT, i < 2 ? 1 : 1.5, ...s.slice(6 * i, 6 * i + 6));
      const r0 = ae + 0.5, r1 = 30; for (let i = 0; i < n; i++) kep(1000 + i, 0, disco / n * MT, 1, r0 + (r1 - r0) * azar(), ray(0.01), ray(0.005)); w.cierra();
      let ns = 0, u = 0; yield { marco: marco(), sucesos: [], hecho: 0 };
      while (w.tiempo() < anos) { w.avanza(5000); u++; const c = suc(ns); ns += c.length; yield { marco: marco(), sucesos: c, hecho: w.tiempo() / anos }; if (w.activos() < 2) break; }
    }
    // Sistema solar actual con cambios
    function* desdeHoy({ estados, jupiter = 1, sinRel = false, sin = [], anos = 3e5, paso = 5, estrella = 0 }) {
      w.inicia(paso / 365.25, sinRel ? 0 : 1); w.limites(0.005, 1000);
      estados.forEach((e, i) => { if (!sin.includes(i)) w.anade(10 + i, 1, e.m * (i === 4 ? jupiter : 1), i < 4 ? 5 : 1.3, ...e.s); });
      if (estrella > 0) { const b = estrella, m = 0.3, v = 4.2, r = 700, q = MU * (1 + m) / (b * v * v); w.limites(0.005, 3000); // v en UA/ano: 20 km/s
        const vp = Math.sqrt(v * v + 2 * MU * (1 + m) / b), h = b * vp, vr = Math.sqrt(v * v + 2 * MU * (1 + m) / r - (h / r) ** 2), e = 1 + b * v * v / (MU * (1 + m)), f = Math.acos((h * h / (MU * (1 + m)) / r - 1) / e), c = Math.cos(-f), s = Math.sin(-f), vt = h / r;
        const R = (x, y) => [x * 0.8, y, x * 0.6]; void q; w.anade(99, 1, m, 100, ...R(r * c, r * s), ...R(-vr * c - vt * s, -vr * s + vt * c)); }
      w.cierra(); let ns = 0; const por = Math.max(1, Math.round(anos / 600 * 365.25 / paso)); yield { marco: marco(), sucesos: [], hecho: 0 };
      while (w.tiempo() < anos) { let k = por; while (k > 0) { w.avanza(Math.min(k, 40000)); k -= 40000; if (k > 0) yield { hecho: w.tiempo() / anos }; } const c = suc(ns); ns += c.length; yield { marco: marco(), sucesos: c, hecho: w.tiempo() / anos }; }
    }
    return { inestabilidad, desdeHoy, w };
  }
  raiz.Laboratorio = { crea };
  if (typeof module !== 'undefined') module.exports = raiz.Laboratorio;
  if (typeof WorkerGlobalScope !== 'undefined' && raiz instanceof WorkerGlobalScope) {
    let turno = 0, L = null;
    raiz.onmessage = async (ev) => {
      const d = ev.data, yo = ++turno; if (d.bytes) { try { L = await crea(d.bytes); raiz.postMessage({ listo: true }); } catch (e) { raiz.postMessage({ fallo: String(e) }); } return; } if (!d.tipo || !L) return;
      const it = L[d.tipo](d.opciones); let t0 = Date.now(); const sigue = () => { if (yo !== turno) return; t0 = Date.now(); try { do { const { value, done } = it.next(); if (done) { raiz.postMessage({ fin: true, n: d.n }); return; } raiz.postMessage({ ...value, n: d.n }); } while (Date.now() - t0 < 60); } catch (e) { raiz.postMessage({ fallo: String(e) }); return; } setTimeout(sigue, 0); }; sigue();
    };
  }
})(typeof self !== 'undefined' ? self : globalThis);
