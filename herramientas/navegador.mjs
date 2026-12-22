/* Abre el Chrome instalado, sin ventana y sin red, y anota todo lo que falle. */
import { chromium } from 'playwright-core';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RAIZ } from './incrustar.mjs';

export const PROGRAMA = join(RAIZ, 'dist', 'simulaciones-astrofisica.html');

export async function abreNavegador() {
  const nav = await chromium.launch({
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  return {
    cierra: () => nav.close(),
    async pagina(hash = '', tam = { width: 1440, height: 900 }, movil = false) {
      const ctx = await nav.newContext({ viewport: tam, reducedMotion: 'no-preference', ...(movil && { isMobile: true, hasTouch: true }) }), fallos = [];
      await ctx.route(/^(https?|wss?):/, (r) => { fallos.push(`intenta cargar de internet ${r.request().url()}`); return r.abort(); });
      const p = await ctx.newPage();
      p.setDefaultTimeout(120000);
      p.on('pageerror', (e) => fallos.push(e.message));
      p.on('console', (m) => { if (m.type() === 'error') fallos.push(m.text()); });
      await p.goto(pathToFileURL(PROGRAMA).href + (hash && `#${hash}`), { waitUntil: 'load' });
      return { p, fallos, cierra: () => ctx.close() };
    },
  };
}

/* Espera a que la simulación haya cargado y le da unos segundos para dibujar. */
export async function esperaSimulacion(p, segundos = 4) {
  const marco = await (await p.waitForSelector('#hueco iframe')).contentFrame();
  await marco.waitForLoadState('load');
  await p.waitForTimeout(segundos * 1000);
  return marco;
}
