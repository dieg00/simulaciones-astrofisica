# Fuerzas de marea

Cuatro experimentos: la marea en la Tierra, el frenado de los giros, el límite de Roche y una estrella rota por un agujero negro.

| Carpeta o archivo | Qué es |
|---|---|
| `fisica/tierra.js` | Posición de la Luna y el Sol, fuerza de marea y marea de equilibrio |
| `fisica/acople.js` | Evolución de giros y órbita con retraso constante, y los seis sistemas de ejemplo con sus datos |
| `motor/motor.c`, `motor.wasm`, `compila.sh` | Partículas: gravedad directa, SPH para gas y líquido, esferas con contacto para las rocas. Se compila con clang y wasm-ld |
| `motor/particulas.js`, `iniciales.js`, `trabajador.js` | Preparan cada experimento y lo ejecutan en un hilo aparte |
| `datos/iniciales.bin` | Estrellas y satélites ya en equilibrio, de `herramientas/generar_iniciales.mjs` |
| `datos/costas.bin` | Costas de Natural Earth (dominio público), de `herramientas/generar_costas.mjs` |
| `3d/base.js`, `modos/`, `app.js`, `ui.js` | Dibujo e interfaz |
| `pruebas/validar.mjs` | Compara con resultados publicados |

Si cambias `motor.c`: `motor/compila.sh`, después `node herramientas/generar_iniciales.mjs` y `node pruebas/validar.mjs`.

## Unidades del motor

La masa, el radio y G del cuerpo que se rompe valen 1. El cuerpo grande es una masa puntual fija. Cada partícula avanza por su órbita de Kepler exacta entre impulso e impulso, así que el paso de tiempo solo depende de la física interna.

## Qué es aproximado

- Marea de equilibrio: no hay cuencas ni corrientes. Las alturas en la costa real no se parecen.
- Retraso constante: no recoge las resonancias de los océanos. Para la historia de la Luna, el rozamiento se ajusta para que llegue a la distancia de hoy en 4430 millones de años; sale 0,27 veces el actual.
- El rozamiento de Caronte se elige para que la excentricidad no se dispare, como en Cheng, Lee y Peale (2014).
- Las estrellas son gas ideal sin choques fuertes ni radiación. La «como el Sol» tiene estructura de politropo n = 3; la roja y la blanca, n = 1,5.
- Agujero negro newtoniano. Se traga lo que pasa a menos de dos radios de Schwarzschild, el límite de captura de una órbita parabólica.
- Los satélites que se acercan miden 1/9 del planeta, para que se vean. El cometa sí lleva su tamaño, 1,5 km.

En ordenador se usan 3200 partículas (2000 rocas) y en pantallas táctiles 1400 (900 rocas).

Las fuentes están en «¿Es real?», dentro de la simulación.
