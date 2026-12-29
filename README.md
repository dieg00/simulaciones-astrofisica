# Simulaciones de astrofísica

Simulaciones interactivas en un solo archivo HTML. Lo abres con doble clic, eliges una en el menú y funciona, sin instalar nada y sin internet.

**[Descargar la última versión](../../releases/latest/download/simulaciones-astrofisica.html)**

Vale para Mac, Windows y Linux, con una versión reciente de Chrome, Safari, Firefox o Edge.

**En el móvil**, ábrelo en la web: <https://dieg00.github.io/simulaciones-astrofisica/>. Es el mismo archivo, con los mandos recolocados para la pantalla pequeña. Un iPhone no ejecuta archivos HTML descargados.

| Simulación | Qué se ve |
|---|---|
| [Vida de una estrella](simulaciones/estrella/LEEME.md) | La estructura por capas de una estrella, del nacimiento a su final |
| [Reacciones nucleares](simulaciones/reacciones/LEEME.md) | Choques entre núcleos y las cadenas que van del hidrógeno al hierro |
| [Las órbitas del sistema solar](simulaciones/orbitas/LEEME.md) | La historia de las órbitas, desde el disco de gas hasta hoy |
| [Fuerzas de marea](simulaciones/mareas/LEEME.md) | Las mareas de la Tierra, la Luna que se aleja, el límite de Roche y una estrella rota por un agujero negro |
| [El problema de los tres cuerpos](simulaciones/tres-cuerpos/LEEME.md) | Tríos que se repiten y tríos caóticos, puntos de Lagrange y sistemas reales como Alfa Centauri |

## Añadir una simulación o cambiar algo

- [CONTRIBUIR.md](CONTRIBUIR.md): cómo se hace una simulación y cómo se prueba la del otro.
- [AGENTS.md](AGENTS.md): cómo trabajamos, para personas y para cualquier IA.

En resumen: cada simulación es una carpeta dentro de `simulaciones/`. Los cambios entran por pull request, GitHub comprueba que todo funciona y quien lo abre lo fusiona, sin esperar la aprobación del otro. Cada fusión publica una versión nueva.

## Qué hay en cada sitio

| Carpeta | Contenido |
|---|---|
| `simulaciones/` | Una carpeta por simulación, independiente de las demás |
| `simulaciones/_plantilla/` | Ejemplo mínimo para copiar |
| `lanzador/` | El menú |
| `comun/` | Lo que comparten: de momento, la letra |
| `herramientas/` | Lo que une todo en un solo HTML |
| `pruebas/` | Abre cada simulación en un navegador y comprueba que no falla |
