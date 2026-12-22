// node pruebas/validar.js [salida.json]  -> comprueba la física y escribe valores para la comparación externa
const F = require('../fisica.js'), out = {};
const SOL = { p: .705, he4: .275, c12: .0030, n14: .0009, o16: .0084, ne20: .0019, mg24: .0008, si28: .0009 };
out.tunel = [['p', 'p', .006], ['p', 'p', .05], ['he3', 'he3', .0214], ['p', 'n14', .0268], ['he4', 'c12', .3], ['c12', 'c12', 1.7], ['c12', 'c12', 2.5], ['n', 'fe58', .03]]
  .map(([a, b, E]) => { const c = F.pareja(a, b), t = F.tunel(c, E); return { a, b, E, P: t.P, mu: c.mu, zz: c.zz, R: c.R, puntos: t.r.length, gamow: Math.exp(-t.dospieta) }; });
out.Q = { 'pp total': F.Q(['p', 'p', 'p', 'p'], ['he4']), '3a': F.Q(['he4', 'he4', 'he4'], ['c12']), 'c12a': F.Q(['c12', 'he4'], ['o16']) };
const sol = F.gamow(F.pareja('p', 'p'), 15.6e6); out.gamowSol = [sol.E0 * 1e3, sol.ancho * 1e3, sol.kT * 1e3];
out.vidaPP = F.vida('p p>d', 'p', 15.6e6, 150, { p: .35 }, .68) / F.ANIO;
out.redes = [[15.6e6, 150, SOL, 5e9], [32e6, 8, SOL, 3e6], [1.5e8, 1e4, { he4: .98, n14: .013, c12: .001, ne20: .002, mg24: .001 }, 1e6], [8.5e8, 2e5, { c12: .4, o16: .58, ne22: .02 }, 3], [1.5e9, 4e6, { o16: .7, ne20: .27, mg24: .03 }, 1e-1]].map(([T, rho, X, a]) => {
  const t0 = Date.now(), f = new F.Red(T, rho, X).evoluciona(a * F.ANIO), u = f.at(-1), ms = Date.now() - t0;
  const B = u.Y.reduce((s, y, i) => s + y * F.N[F.ESP[i]].A, 0);
  return { T, rho, X, a, ms, pasos: f.length, errBariones: B - 1, E: u.E, eps: u.eps, XF: Object.fromEntries(F.ESP.map((n, i) => [n, u.Y[i] * F.N[n].A])) };
});
out.reacs = F.REACS.map(r => r.id); out.tasas = F.REACS.map(r => F.tasa(r.id, 3e7, 1));
// ramas pp en el centro del Sol actual
{ const X = { p: .34, he3: 1e-5, he4: .64, c12: 2.5e-5, n14: .0048, o16: .0083 }, f = new F.Red(15.6e6, 150, X).evoluciona(2e6 * F.ANIO).at(-1);
  const g = id => f.fl[F.REACS.findIndex(r => r.id === id)], s = 2 * 0 + g('he3 he3>he4 p p') + g('he3 he4>be7');
  out.ramas = { ppI: g('he3 he3>he4 p p') / s, 'ppII+III': g('he3 he4>be7') / s, ppIII: g('be7 p>b8') / s, eps: f.eps }; }
// temperatura a la que el CNO iguala a la cadena pp
{ const F2 = T => { const f = new F.Red(T, 150, { p: .7, he4: .28, n14: .012 }).evoluciona(1e5 * F.ANIO).at(-1), g = id => f.fl[F.REACS.findIndex(r => r.id === id)]; return g('n14 p>o15') * 25.0 / (g('p p>d') * 13.1); };
  let a = 1.2e7, b = 2.6e7; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; F2(m) > 1 ? b = m : a = m; } out.cruceCNO = a; }
if (process.argv[2]) require('fs').writeFileSync(process.argv[2], JSON.stringify(out));
delete out.reacs; delete out.tasas; for (const r of out.redes) r.XF = Object.entries(r.XF).filter(e => e[1] > 1e-3).map(([n, x]) => n + ':' + x.toFixed(4)).join(' ');
console.log(JSON.stringify(out, null, 1));
