/* Calcula vidas completas (del nacimiento a la enana blanca, o hasta agotar el carbono) y guarda las instantaneas.
   Uso: node herramientas/generar_vidas.js masa carpeta_de_trabajo [segundos]
   Tarda entre 1 y 25 minutos por estrella; si se corta, continua desde el ultimo punto guardado. */
const fs = require('fs'), path = require('path'), v8 = require('v8'), D = process.env.DATOS || path.join(__dirname, '..', 'datos'), M = require(process.env.MOTOR || '../motor.js');
const lee = (f) => JSON.parse(fs.readFileSync(path.join(D, f)));
M.cargarNuclear(lee('nuclear.json')); M.cargarOpacidad(lee('opacidad_z018.json'));
const masa = +process.argv[2], fuera = process.argv[3], seg = +(process.argv[4] || 3600), punto = path.join(fuera, `punto_${masa}.bin`), t0 = Date.now();
const e = new M.Estrella({ masa, X: 1 - 0.278 - 0.018, semillas: lee('semillas.json') });
let F = [], ult = null, fin = '';
if (fs.existsSync(punto)) { const d = v8.deserialize(fs.readFileSync(punto)); e.retoma(d.e); F = d.F; ult = d.ult; } else { e.edadCero(); F.push(e.foto(130)); ult = F[0].r; }
const guarda = () => fs.writeFileSync(punto, v8.serialize({ e: e.estado(), F, ult }));
while (!fin && (Date.now() - t0) / 1000 < seg) {
  const parada = 4.57e9 * M.cte.ANIO; if (masa === 1 && e.edad < parada * (1 - 1e-9)) e.dt = Math.min(e.dt, parada - e.edad);
  if (masa === 1 && e.resumen().Xc > 1e-3) e.dt = Math.min(e.dt, 9e7 * M.cte.ANIO); // mas instantaneas de la vida tranquila del Sol
  if (!e.avanzar()) { fin = 'no-converge'; break; }
  const r = e.resumen(); fin = e.fin(r);
  if (fin || M.salto(ult, r) > (masa === 1 && r.Xc > 1e-3 ? 0.05 : 1) || Math.abs(e.edad / parada - 1) < 1e-9) { F.push(e.foto(130)); ult = r; }
  if (e.paso % 100 === 0) { guarda(); console.log(e.paso, F.length, (r.edad / 1e6).toFixed(3), 'M', r.M.toFixed(4), 'L', r.L.toPrecision(4), 'R', r.R.toPrecision(3), 'Te', r.Teff.toFixed(0), 'Tc', (r.Tc / 1e6).toFixed(1), 'dt', (e.dt / M.cte.ANIO).toPrecision(2)); }
}
guarda(); if (fin) fs.writeFileSync(path.join(fuera, `vida_${masa}.bin`), v8.serialize({ masa, Y: 0.278, Z: 0.018, alfa: e.alfa, over: e.over, fin, fotos: F }));
console.log('FIN', fin, e.paso, 'pasos', F.length, 'fotos', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
