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

## Añadir una simulación o probar la del otro

Está explicado en [CONTRIBUIR.md](CONTRIBUIR.md). En resumen: cada simulación es una carpeta dentro de `simulaciones/`, la propones con un pull request y GitHub genera el HTML para que el otro lo pruebe.

## Qué hay en cada sitio

| Carpeta | Contenido |
|---|---|
| `simulaciones/` | Una carpeta por simulación, independiente de las demás |
| `simulaciones/_plantilla/` | Ejemplo mínimo para copiar |
| `lanzador/` | El menú |
| `comun/` | Lo que comparten: de momento, la letra |
| `herramientas/` | Lo que une todo en un solo HTML |
| `pruebas/` | Abre cada simulación en un navegador y comprueba que no falla |
