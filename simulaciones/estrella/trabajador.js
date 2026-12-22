/* Ejecuta motor.js fuera del hilo de la pagina y envia una instantanea cada vez que la estrella cambia de forma apreciable. */
importScripts('motor.js');
self.onmessage = (ev) => {
  const p = ev.data, t0 = Date.now();
  try {
    Motor.cargarNuclear(p.nuclear); Motor.cargarOpacidad(p.opacidad);
    const e = new Motor.Estrella({ masa: p.masa, X: 1 - p.Y - p.opacidad.Z, alfa: p.alfa, over: p.over, semillas: p.semillas });
    if (!e.edadCero()) { postMessage({ fin: 'no-converge' }); return; }
    let ult = e.foto(130), fin = '', t = 0; postMessage({ foto: ult }); ult = ult.r;
    while (!fin && e.paso < 20000) {
      if (!e.avanzar()) { fin = 'no-converge'; break; }
      const r = e.resumen(); fin = e.fin(r);
      if (fin || Motor.salto(ult, r) > 1) { postMessage({ foto: e.foto(130) }); ult = r; }
      else if (Date.now() - t > 1000) { t = Date.now(); postMessage({ edad: r.edad, paso: e.paso }); }
    }
    postMessage({ fin: fin || 'pasos', seg: (Date.now() - t0) / 1000 });
  } catch (err) { postMessage({ fin: 'error', detalle: String(err && err.message || err) }); }
};
