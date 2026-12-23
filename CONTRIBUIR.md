# Cómo añadir y probar simulaciones

Aquí se explica cómo se hace una simulación. Las reglas para trabajar los dos a la vez (ramas, pull requests, qué puede tocar cada uno) están en [AGENTS.md](AGENTS.md) y valen para personas y para IA.

## Trabajar con tu IA

- **Codex y Claude Code** leen `AGENTS.md` solos al abrir el repositorio.
- **En un chat normal**, o con otra herramienta, empieza por: «Lee `AGENTS.md` y `CONTRIBUIR.md` del repositorio y síguelos».
- Si tu IA no puede abrir pull requests, súbelo tú a una rama y ábrelo desde GitHub. La comprobación es la misma.

## Añadir una

1. Crea una rama desde `main` al día, como `simulacion/agujero-negro`.
2. Copia `simulaciones/_plantilla` a `simulaciones/<nombre>`, con el nombre en minúsculas y sin tildes, como `agujero-negro`.
3. Rellena `ficha.json`, que es lo que sale en el menú.
4. Escribe la simulación a partir de `index.html`.
5. Añádela a la tabla del `README.md`. El menú la encuentra solo.
6. Abre un pull request y, cuando la comprobación `construir` esté en verde, fusiónalo tú. No hace falta que el otro lo apruebe.

### La ficha

| Campo | Qué poner |
|---|---|
| `titulo` | Nombre corto |
| `descripcion` | Una frase: qué se ve y qué se puede tocar |
| `tema` | Agrupa el menú. Reutiliza uno que ya exista si encaja: Estrellas, Planetas |
| `autores` | Lista de nombres |
| `estado` | `en pruebas` al principio y `lista` cuando una persona la haya probado y la dé por buena, mejor si no es quien la hizo |

La foto del menú es `miniatura.jpg`, en la misma carpeta. Sirve cualquier captura apaisada. Si falta, sale un hueco gris.

### Cómo escribirla

Es una página web normal. Al construir, todo lo que cargue `index.html` acaba dentro del archivo final:

| En `index.html` | Para |
|---|---|
| `<script src="simulacion.js">` | Código sencillo. Puedes probarlo abriendo `index.html` con doble clic |
| `<script type="module" src="app.js">` | Código con `import`, por ejemplo `import * as THREE from 'three'`. Hay que construir para verlo |
| `<link rel="stylesheet" href="estilo.css">` | Estilos |
| `<script type="application/json" id="datos" src="datos.json">` | Datos. Se leen con `JSON.parse(document.getElementById('datos').textContent)` |
| `<script type="text/plain" id="tabla" src="tabla.bin">` | Datos binarios, que llegan en base64 |
| `<img src="foto.jpg">` | Imágenes |

Dos límites:

- **Nada de internet.** `fetch` tampoco sirve, porque el programa se abre como archivo local. La construcción y las pruebas fallan si algo intenta conectarse.
- **Cuidado con el tamaño.** Todo viaja en un solo HTML. Procura no pasar de 5 MB por simulación; los datos se comprimen solos. A partir de 100 MB en total la construcción avisa.

Si haces la simulación con otra herramienta, basta con que produzca un `index.html` que funcione solo.

Añade un `LEEME.md` que diga de dónde salen los datos, qué está calculado y qué es aproximado.

### En el móvil

La simulación se hace completa para ordenador. Al abrir ese mismo archivo en un móvil, tiene que poder manejarse con el dedo. Dos condiciones:

- **Sin lastrar la de ordenador.** No se quita nada ni se simplifica la física para que quepa. Los cambios del móvil van dentro de esta consulta, que en un ordenador no se cumple salvo con la ventana muy estrecha:

  ```css
  @media (max-width:700px),(pointer:coarse) and (max-height:500px) { … }
  ```

  Si hace falta en el código, la misma: `matchMedia('…').matches`. Para aligerar el dibujo en pantallas táctiles, `matchMedia('(pointer:coarse)').matches`.
- **Manejable, no idéntica.** La escena ocupa la pantalla y los mandos se reparten en pestañas abajo. Lo secundario puede quedar a un toque de distancia.

Qué comprobar:

| | |
|---|---|
| De pie y tumbado | Nada se sale por los lados ni se tapa. Tumbado, los mandos van al lado de la escena |
| Dedos | Botones de unos 44 px (la prueba falla por debajo de 34). Nada que dependa solo de pasar el ratón por encima, de la rueda o del teclado |
| Gestos | `touch-action: none` en la escena que se gira y en las líneas de tiempo, para que la página no se mueva a la vez |
| Listas desplegables | Letra de 16 px o más. Con menos, el iPhone amplía la página al tocarlas |
| Rendimiento | Como mucho 1,5 píxeles por punto, y bajar si va lento. Las tres primeras lo hacen con `nitidez` |
| WebGL en iPhone | No interpola texturas de 32 bits: comprueba `OES_texture_float_linear` y, si falta, usa `NearestFilter` |

`npm run probar` abre cada una en tres tamaños de móvil y falla si algo se sale, queda tapado o es demasiado pequeño. No sustituye a probarla en un teléfono de verdad.

## Probar la del otro

Al fusionar, GitHub publica una versión nueva en unos minutos. Para probarla:

1. Ábrela en la [web](https://dieg00.github.io/simulaciones-astrofisica/), en el ordenador y en el móvil, o descarga el archivo con el enlace del [README](README.md).
2. Si ves un fallo, abre un [issue](../../issues/new) que diga qué hiciste, qué esperabas y qué pasó. Una captura ayuda.
3. Si está bien, dilo y cambia su `estado` a `lista` con un pull request.

Si quieres enseñar algo **antes** de fusionarlo, el pull request ya lleva el programa construido: pestaña **Checks**, y abajo, en **Artifacts**, `simulaciones-astrofisica.html`. Un iPhone no ejecuta ese archivo; para el móvil están las capturas, en el mismo sitio.

## Construir en tu ordenador

Es opcional, y hace falta [Node](https://nodejs.org) 22 o posterior. Solo se usa para unir los archivos: no hay ningún servidor.

```
npm install                       una vez
npm run construir                 todo, en dist/simulaciones-astrofisica.html
npm run construir -- orbitas      solo una, en dist/sueltas/orbitas.html
npm run probar                    abre cada una en Chrome, en tamaño de ordenador y de móvil, y busca errores
npm run miniatura -- orbitas      hace la foto del menú
```
