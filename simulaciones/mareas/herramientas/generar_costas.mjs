/* Pasa el contorno de los continentes de Natural Earth (dominio publico) a un binario pequeno.
 *   npm pack world-atlas && tar xzf world-atlas-*.tgz
 *   node herramientas/generar_costas.mjs package/land-110m.json */
import { readFileSync, writeFileSync } from 'node:fs';
const T = JSON.parse(readFileSync(process.argv[2], 'utf8')), { scale: s, translate: q } = T.transform;
const arcos = T.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * s[0] + q[0], (y += dy) * s[1] + q[1]]); });
const anillo = (L) => L.flatMap((i, k) => { const a = i < 0 ? [...arcos[~i]].reverse() : arcos[i]; return k ? a.slice(1) : a; }), R = [];
/* Sin saltos de 180 a -180. La Antartida da la vuelta entera: se cierra por el polo. */
function seguido(a) { let d = 0; const r = a.map(([x, y], i) => { if (i) { const s = x - a[i - 1][0]; if (s > 180) d -= 360; else if (s < -180) d += 360; } return [x + d, y]; }), u = r.at(-1)[0], p = r[0][0]; if (Math.abs(u - p) > 180) r.push([u, -90], [p, -90]); const m = (Math.min(...r.map((q) => q[0])) + Math.max(...r.map((q) => q[0]))) / 2, k = Math.round(m / 360) * 360; return r.map(([x, y]) => [x - k, y]); }
for (const g of T.objects.land.geometries) for (const p of g.type === 'Polygon' ? [g.arcs] : g.arcs) for (const r of p) R.push(seguido(anillo(r)));
// por cada contorno: numero de puntos y despues longitud y latitud en centesimas de grado
writeFileSync(new URL('../datos/costas.bin', import.meta.url), Buffer.from(Int16Array.from(R.flatMap((r) => [r.length, ...r.flatMap(([a, b]) => [Math.round(a * 100), Math.round(b * 100)])])).buffer)); console.log(R.length, 'contornos,', R.reduce((a, r) => a + r.length, 0), 'puntos');
