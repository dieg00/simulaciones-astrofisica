# Cómo añadir y probar simulaciones

## Añadir una

1. Crea una rama.
2. Copia `simulaciones/_plantilla` a `simulaciones/<nombre>`, con el nombre en minúsculas y sin tildes, como `agujero-negro`.
3. Rellena `ficha.json`, que es lo que sale en el menú.
4. Escribe la simulación a partir de `index.html`.
5. Sube la rama y abre un pull request.

No hay que registrarla en ningún otro sitio: el menú la encuentra solo.

### La ficha

| Campo | Qué poner |
|---|---|
| `titulo` | Nombre corto |
| `descripcion` | Una frase: qué se ve y qué se puede tocar |
| `tema` | Agrupa el menú. Reutiliza uno que ya exista si encaja: Estrellas, Planetas |
| `autores` | Lista de nombres |
| `estado` | `en pruebas` al principio y `lista` cuando el otro la haya probado |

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

1. Abre su pull request y entra en la pestaña **Checks**.
2. En la página del resumen, abajo, en **Artifacts**, descarga `simulaciones-astrofisica.html`.
3. Ábrelo con doble clic. Lleva la simulación nueva y todas las demás.
4. Míralo también en el móvil. En un iPhone no basta con descargar el archivo, porque la vista previa no ejecuta el programa: mira las capturas `movil` del apartado **Artifacts** y pruébalo en la web al fusionar.
5. Comenta en el pull request lo que veas. Si está bien, cambia `estado` a `lista` y fusiónalo.

Al fusionar, GitHub publica una versión nueva. El enlace de descarga del README y la página web pasan a apuntar a ella.

## Construir en tu ordenador

Es opcional, y hace falta [Node](https://nodejs.org) 22 o posterior. Solo se usa para unir los archivos: no hay ningún servidor.

```
npm install                       una vez
npm run construir                 todo, en dist/simulaciones-astrofisica.html
npm run construir -- orbitas      solo una, en dist/sueltas/orbitas.html
npm run probar                    abre cada una en Chrome, en tamaño de ordenador y de móvil, y busca errores
npm run miniatura -- orbitas      hace la foto del menú
```
