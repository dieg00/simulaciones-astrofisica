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

## Probar la del otro

1. Abre su pull request y entra en la pestaña **Checks**.
2. En la página del resumen, abajo, en **Artifacts**, descarga `simulaciones-astrofisica.html`.
3. Ábrelo con doble clic. Lleva la simulación nueva y todas las demás.
4. Comenta en el pull request lo que veas. Si está bien, cambia `estado` a `lista` y fusiónalo.

Al fusionar, GitHub publica una versión nueva y el enlace de descarga del README pasa a apuntar a ella.

## Construir en tu ordenador

Es opcional, y hace falta [Node](https://nodejs.org) 22 o posterior. Solo se usa para unir los archivos: no hay ningún servidor.

```
npm install                       una vez
npm run construir                 todo, en dist/simulaciones-astrofisica.html
npm run construir -- orbitas      solo una, en dist/sueltas/orbitas.html
npm run probar                    abre cada una en Chrome y busca errores
npm run miniatura -- orbitas      hace la foto del menú
```
