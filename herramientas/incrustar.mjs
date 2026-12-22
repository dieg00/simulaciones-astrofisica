/* Convierte el index.html de una carpeta en un HTML autocontenido.
 *
 *   <link rel="stylesheet" href="x.css">          el CSS, con sus imágenes y letras
 *   <script src="x.js">                           el código tal cual
 *   <script type="module" src="x.js">             el código con todo lo que importa (three incluido)
 *   <script type="application/json" src="x.json"> los datos, que se leen con textContent
 *   <script type="text/plain" src="x.bin">        lo mismo; si es binario, queda en base64
 *   <img src="x.jpg">                             la imagen
 *   <!-- incluye: x.html -->                      un trozo de HTML
 *
 * Todo lo que apunte a internet es un error: el resultado tiene que funcionar sin conexión.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

const IMAGENES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.avif': 'image/avif' };
const TEXTO = new Set(['.js', '.mjs', '.json', '.txt', '.csv', '.tsv', '.glsl', '.vert', '.frag', '.svg', '.html', '.xml', '.dat']);
const CARGADORES = Object.fromEntries([...Object.keys(IMAGENES), '.woff2', '.woff', '.ttf'].map((e) => [e, 'dataurl']));

const atributo = (etiqueta, nombre) => etiqueta.match(new RegExp(`\\s${nombre}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'))?.slice(1).find((v) => v !== undefined);
const sinAtributo = (etiqueta, nombre) => etiqueta.replace(new RegExp(`\\s${nombre}\\s*=\\s*(?:"[^"]*"|'[^']*')`, 'i'), '');
// dentro de un <script>, estas secuencias cortarían la página
const codigoSeguro = (t) => t.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const jsonSeguro = (t) => t.replace(/<(?=\/script|!--)/gi, '\\u003c');

export const dataUrl = (archivo) => {
  const tipo = IMAGENES[extname(archivo).toLowerCase()];
  if (!tipo) throw new Error(`Formato de imagen no admitido: ${archivo}`);
  return `data:${tipo};base64,${readFileSync(archivo, 'base64')}`;
};

async function empaqueta(entrada, extra = {}) {
  const r = await build({ entryPoints: [entrada], bundle: true, minifySyntax: true, minifyWhitespace: true, legalComments: 'inline', charset: 'utf8', write: false, logLevel: 'silent', nodePaths: [join(RAIZ, 'node_modules')], loader: CARGADORES, ...extra });
  return r.outputFiles[0].text;
}

async function reemplaza(texto, patron, fn) {
  const trozos = [];
  let fin = 0;
  for (const m of texto.matchAll(patron)) {
    trozos.push(texto.slice(fin, m.index), await fn(...m));
    fin = m.index + m[0].length;
  }
  return trozos.join('') + texto.slice(fin);
}

export async function incrustar(carpeta, entrada = 'index.html') {
  const ruta = (src, etiqueta) => {
    if (/^(https?:)?\/\//i.test(src)) throw new Error(`${etiqueta} carga algo de internet. Guarda el archivo en la carpeta de la simulación o instálalo con npm.`);
    const r = join(carpeta, decodeURI(src));
    if (!existsSync(r)) throw new Error(`${etiqueta} apunta a un archivo que no existe: ${relative(RAIZ, r)}`);
    return r;
  };
  let h = readFileSync(join(carpeta, entrada), 'utf8');

  h = await reemplaza(h, /<!--\s*incluye:\s*(\S+)\s*-->/g, (t, src) => readFileSync(ruta(src, t), 'utf8'));

  // primero las etiquetas de fuera de los scripts, para no tocar código ya incrustado
  h = await reemplaza(h, /<script\b[^>]*>[\s\S]*?<\/script\s*>|<link\b[^>]*>|<img\b[^>]*>/gi, async (todo) => {
    const etiqueta = todo.match(/^<[^>]*>/)[0];
    if (/^<link/i.test(etiqueta)) {
      if (!/stylesheet/i.test(atributo(etiqueta, 'rel') || '')) return todo;
      return `<style>${(await empaqueta(ruta(atributo(etiqueta, 'href'), etiqueta))).replace(/<\/style/gi, '<\\/style')}</style>`;
    }
    const src = atributo(etiqueta, 'src');
    if (src === undefined || src.startsWith('data:')) return todo;
    const archivo = ruta(src, etiqueta);
    if (/^<img/i.test(etiqueta)) return sinAtributo(etiqueta, 'src').replace(/^<img/i, `<img src="${dataUrl(archivo)}"`);
    const abre = sinAtributo(etiqueta, 'src'), tipo = (atributo(etiqueta, 'type') || '').toLowerCase();
    let dentro;
    if (tipo === 'module') dentro = codigoSeguro(await empaqueta(archivo, { format: 'esm', target: 'es2022' }));
    else if (tipo === '' || /javascript/.test(tipo)) dentro = codigoSeguro(readFileSync(archivo, 'utf8'));
    else if (!TEXTO.has(extname(archivo).toLowerCase())) dentro = readFileSync(archivo, 'base64');
    else dentro = (extname(archivo) === '.json' ? jsonSeguro : codigoSeguro)(readFileSync(archivo, 'utf8'));
    return `${abre}${dentro}</script>`;
  });
  return h;
}
