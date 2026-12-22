/* Abre el programa ya construido como lo haría una persona, entra en cada simulación
 * y falla si alguna da un error, se queda en blanco o intenta usar internet.
 * También la abre como en un móvil, de pie y tumbado, y falla si algo se sale por los lados
 * o si un botón queda tapado o es demasiado pequeño para el dedo.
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
// se ejecuta dentro de la página: qué no se podría manejar con el dedo
function revisaMovil() {
  const mal = [], ancho = document.documentElement.scrollWidth, visible = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  if (ancho > innerWidth + 1) mal.push(`en móvil se sale por los lados: mide ${ancho} px y la pantalla, ${innerWidth}`);
  for (const b of document.querySelectorAll('button, select, input')) {
    if (!visible(b) || b.closest('[inert]')) continue;
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, nombre = (b.getAttribute('aria-label') || b.labels?.[0]?.textContent || b.textContent || b.id).trim().slice(0, 40);
    if (b.matches('button, select') && (r.height < 34 || r.width < 34)) mal.push(`en móvil "${nombre}" es demasiado pequeño para el dedo (${Math.round(r.width)} × ${Math.round(r.height)} px)`);
    // lo que está fuera de la vista porque hay que desplazarse hasta ello no cuenta como tapado
    let fuera = x < 0 || y < 0 || x > innerWidth || y > innerHeight;
    if (fuera && getComputedStyle(document.body).overflowY === 'hidden') { let p = b.parentElement; while (p && !/auto|scroll/.test(getComputedStyle(p).overflow)) p = p.parentElement; if (!p) mal.push(`en móvil "${nombre}" queda fuera de la pantalla`); }
    for (let p = b.parentElement; p && !fuera; p = p.parentElement) if (getComputedStyle(p).overflow !== 'visible') { const q = p.getBoundingClientRect(); fuera = p !== document.body && p !== document.documentElement && (x < q.left || x > q.right || y < q.top || y > q.bottom); }
    if (fuera) continue;
    const e = document.elementFromPoint(x, y);
    if (e && e !== b && !b.contains(e) && !e.contains(b)) mal.push(`en móvil "${nombre}" queda tapado por otro elemento`);
  }
  return mal;
}
async function pruebaMovil(id, modo, tam) {
  const { p, fallos, cierra } = await nav.pagina(id, tam, true);
  try {
    const marco = id ? await esperaSimulacion(p, 3) : p;
    fallos.push(...await marco.evaluate(revisaMovil));
    await p.screenshot({ path: join(CAP, `${id || '_menu'}-${modo}.png`), timeout: 120000 });
  } catch (e) { fallos.push(e.message.split('\n')[0]); }
  informa(`${id || 'menú'} (${modo})`, fallos);
  await cierra();
}
const MOVILES = { movil: { width: 390, height: 664 }, 'movil-estrecho': { width: 360, height: 580 }, 'movil-tumbado': { width: 750, height: 342 } };
const cola = [...ids.map((id) => () => prueba(id)), ...['', ...ids].flatMap((id) => Object.entries(MOVILES).map(([m, t]) => () => pruebaMovil(id, m, t)))];
await Promise.all(Array.from({ length: PARALELO }, async () => { while (cola.length) await cola.shift()(); }));
await nav.cierra();
process.exit(mal ? 1 : 0);
