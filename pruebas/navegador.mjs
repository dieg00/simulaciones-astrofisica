/* Abre el programa ya construido como lo haría una persona, entra en cada simulación
 * y falla si alguna da un error, se queda en blanco o intenta usar internet.
 * Deja una captura de cada una en dist/capturas/.
 *
 *   npm run construir && npm run probar
 */
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { abreNavegador, esperaSimulacion, PROGRAMA } from '../herramientas/navegador.mjs';
import { RAIZ } from '../herramientas/incrustar.mjs';

if (!existsSync(PROGRAMA)) { console.error('Falta dist/simulaciones-astrofisica.html. Ejecuta antes: npm run construir'); process.exit(1); }
const CAP = join(RAIZ, 'dist', 'capturas');
mkdirSync(CAP, { recursive: true });

// se prueban varias a la vez; PARALELO=1 si el ordenador va justo
const PARALELO = +(process.env.PARALELO || 3);

const nav = await abreNavegador();
let mal = 0;
const informa = (nombre, fallos) => {
  console.log(`${fallos.length ? 'FALLA' : 'bien '}  ${nombre}`);
  for (const f of new Set(fallos)) console.log(`         ${f}`);
  if (fallos.length) mal++;
};

const menu = await nav.pagina();
const ids = await menu.p.$$eval('.sim', (l) => l.map((e) => e.dataset.id));
if (!ids.length) menu.fallos.push('el menú sale vacío');
await menu.p.screenshot({ path: join(CAP, '_menu.png') });
if (ids.length) { // ida y vuelta con el ratón
  await menu.p.click('.sim');
  await esperaSimulacion(menu.p, 1);
  await menu.p.click('#volver');
  await menu.p.waitForSelector('.sim:visible');
  if (await menu.p.$('#hueco iframe')) menu.fallos.push('al volver al menú la simulación sigue abierta');
}
informa('menú', menu.fallos);
await menu.cierra();

async function prueba(id) {
  const { p, fallos, cierra } = await nav.pagina(id);
  try {
    const marco = await esperaSimulacion(p);
    if (!await marco.evaluate(() => document.body && document.body.innerHTML.trim().length)) fallos.push('la página está vacía');
    await p.screenshot({ path: join(CAP, `${id}.png`), timeout: 120000 });
  } catch (e) { fallos.push(e.message.split('\n')[0]); }
  informa(id, fallos);
  await cierra();
}
const cola = [...ids];
await Promise.all(Array.from({ length: PARALELO }, async () => { while (cola.length) await prueba(cola.shift()); }));
await nav.cierra();
process.exit(mal ? 1 : 0);
