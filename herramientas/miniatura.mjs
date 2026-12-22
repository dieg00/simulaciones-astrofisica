/* Hace la foto que sale en el menú: simulaciones/<nombre>/miniatura.jpg
 *
 *   npm run construir && npm run miniatura -- orbitas [segundos de espera]
 *
 * Si la simulación dibuja en un canvas, sale solo el dibujo, sin botones ni textos.
 * También vale poner a mano cualquier captura tuya con ese nombre, en 960 x 600 o parecido.
 */
import { join } from 'node:path';
import { abreNavegador, esperaSimulacion } from './navegador.mjs';
import { RAIZ } from './incrustar.mjs';

const [id, seg = '5'] = process.argv.slice(2);
if (!id) { console.error('Uso: npm run miniatura -- <nombre de la carpeta> [segundos]'); process.exit(1); }
const nav = await abreNavegador();
const { p } = await nav.pagina(id, { width: 1280, height: 841 });
const marco = await esperaSimulacion(p, +seg);
await marco.evaluate(() => {
  const lienzos = [...document.querySelectorAll('canvas')].map((c) => [c, c.clientWidth * c.clientHeight]).sort((a, b) => b[1] - a[1]);
  if (!lienzos.length || lienzos[0][1] < innerWidth * innerHeight / 4) return;
  document.head.insertAdjacentHTML('beforeend', '<style>body *{visibility:hidden!important}body canvas[data-foto]{visibility:visible!important;position:fixed!important;inset:0!important}</style>');
  lienzos[0][0].dataset.foto = '';
});
await p.waitForTimeout(1500);
const foto = join(RAIZ, 'simulaciones', id, 'miniatura.jpg');
await (await p.$('#hueco')).screenshot({ path: foto, type: 'jpeg', quality: 80, timeout: 120000 });
await nav.cierra();
console.log(`Guardada en ${foto}. Vuelve a construir para verla en el menú.`);
