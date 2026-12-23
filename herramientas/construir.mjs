/* Construye el programa.
 *
 *   npm run construir            dist/simulaciones-astrofisica.html, con todas dentro
 *   npm run construir -- orbitas solo dist/sueltas/orbitas.html, más rápido para trabajar en una
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { incrustar, dataUrl, RAIZ } from './incrustar.mjs';

const SIMS = join(RAIZ, 'simulaciones'), DIST = join(RAIZ, 'dist');
const ESTADOS = ['en pruebas', 'lista'];
const AVISO_MB = 100;

function ficha(id) {
  const carpeta = join(SIMS, id), falla = (m) => { throw new Error(m); };
  if (!/^[a-z0-9-]+$/.test(id)) falla('el nombre de la carpeta solo puede llevar minúsculas sin tilde, números y guiones');
  for (const f of ['ficha.json', 'index.html']) if (!existsSync(join(carpeta, f))) falla(`falta ${f}`);
  let f;
  try { f = JSON.parse(readFileSync(join(carpeta, 'ficha.json'), 'utf8')); } catch (e) { falla(`ficha.json no es un JSON válido: ${e.message}`); }
  for (const c of ['titulo', 'descripcion', 'tema']) if (typeof f[c] !== 'string' || !f[c].trim()) falla(`ficha.json necesita "${c}"`);
  if (!Array.isArray(f.autores) || !f.autores.length) falla('ficha.json necesita "autores", una lista de nombres');
  if (!ESTADOS.includes(f.estado)) falla(`"estado" tiene que ser "${ESTADOS.join('" o "')}"`);
  const mini = ['miniatura.jpg', 'miniatura.png', 'miniatura.webp'].map((n) => join(carpeta, n)).find(existsSync);
  return { id, titulo: f.titulo, descripcion: f.descripcion, tema: f.tema, autores: f.autores, estado: f.estado, miniatura: mini ? dataUrl(mini) : null };
}

const todas = readdirSync(SIMS, { withFileTypes: true }).filter((d) => d.isDirectory() && !/^[_.]/.test(d.name)).map((d) => d.name).sort();
const pedidas = process.argv.slice(2);
for (const p of pedidas) if (!existsSync(join(SIMS, p))) { console.error(`No existe simulaciones/${p}. Hay: ${todas.join(', ')}`); process.exit(1); }

const mb = (n) => `${(n / 1e6).toFixed(1).replace('.', ',')} MB`;
if (!pedidas.length) rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'sueltas'), { recursive: true });

const fichas = [], datos = [], errores = [];
for (const id of pedidas.length ? pedidas : todas) {
  try {
    const f = ficha(id), html = await incrustar(join(SIMS, id));
    writeFileSync(join(DIST, 'sueltas', `${id}.html`), html);
    const b64 = gzipSync(html, { level: 9 }).toString('base64');
    fichas.push(f);
    datos.push(`<script type="text/plain" id="sim-${id}">${b64}</script>`);
    console.log(`  ${id}: ${mb(b64.length)}`);
  } catch (e) { errores.push(`  ${id}: ${e.message}`); }
}
if (!pedidas.length) {
  const leeme = readFileSync(join(RAIZ, 'README.md'), 'utf8');
  for (const id of todas) if (!leeme.includes(`simulaciones/${id}/`)) {
    // en GitHub es un error; en tu ordenador, un recordatorio para no estorbar a medias
    const m = `  ${id}: falta en la tabla del README.md`;
    if (process.env.CI) errores.push(m); else console.warn(`Aviso:${m}`);
  }
}
if (errores.length) { console.error(`\nNo se ha podido construir:\n${errores.join('\n')}`); process.exit(1); }
if (pedidas.length) { console.log('Listo en dist/sueltas/'); process.exit(0); }

const json = JSON.stringify({ version: process.env.VERSION || 'local', fecha: new Date().toISOString().slice(0, 10), fichas }).replace(/</g, '\\u003c');
const partes = { '<!-- @fichas -->': `<script type="application/json" id="fichas">${json}</script>`, '<!-- @simulaciones -->': datos.join('\n') };
let h = await incrustar(join(RAIZ, 'lanzador'));
for (const [marca, valor] of Object.entries(partes)) h = h.replace(marca, () => valor);
const salida = join(DIST, 'simulaciones-astrofisica.html');
writeFileSync(salida, h);
console.log(`\n${fichas.length} simulaciones, ${mb(h.length)}: dist/simulaciones-astrofisica.html`);
if (h.length > AVISO_MB * 1e6) console.warn(`Aviso: pasa de ${AVISO_MB} MB y tardará en abrirse. Conviene aligerar los datos de las más grandes.`);
