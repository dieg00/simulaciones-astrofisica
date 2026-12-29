# El problema de los tres cuerpos

Cuatro modos: tres estrellas (órbitas que se repiten, que no, y las que pongas tú), caos, puntos de Lagrange y tríos reales.

| Carpeta o archivo | Qué es |
|---|---|
| `motor/motor.c`, `motor.wasm`, `compila.sh` | Integrador de Taylor de orden 20 para 3 o 4 cuerpos, el mapa de finales y la nube de asteroides (Runge-Kutta 4). Se compila con clang y wasm-ld |
| `motor/motor.js` | Lo envuelve. `Trayectoria` calcula por delante y se puede consultar en cualquier instante |
| `motor/trabajador.js` | Hilo aparte para la lupa del mapa |
| `fisica/casos.js` | Tríos de partida: el ocho, Lagrange, Euler, pitagórico… |
| `fisica/sistemas.js` | Tierra y Luna, Kepler-16, Alfa Centauri y Kozai-Lidov, con sus datos |
| `fisica/lagrange.js` | Problema restringido: puntos L1 a L5, constante de Jacobi, cambio al sistema que gira |
| `fisica/kepler.js`, `unidades.js`, `mapa.js` | Elementos orbitales, unidades y medidas del mapa |
| `datos/orbitas.json` | Condiciones iniciales afinadas, de `herramientas/generar_orbitas.mjs` (medio minuto) |
| `datos/mapa.bin` | El mapa de finales, de `herramientas/generar_mapa.mjs` (media hora con 4 núcleos) |
| `3d/`, `modos/`, `app.js`, `ui.js` | Dibujo e interfaz |
| `pruebas/validar.mjs` | Compara con resultados publicados |

Unidades: G = 1, masas en soles y distancias en ua. El tiempo sale en años / 2π, unos 58 días.

## Cuidado al cambiar `motor.c`

Cada punto del mapa tiene que acabar igual que la trayectoria que se ve al soltar las estrellas ahí. En una zona caótica eso exige el mismo resultado **hasta el último bit**, así que el motor solo usa sumas, productos, divisiones y raíces, sin `pow` ni SIMD, y se compila sin `-ffast-math`.

Si cambias la serie, el paso o la condición de fuga: `motor/compila.sh`, `node herramientas/generar_mapa.mjs` y `node pruebas/validar.mjs`. La última comprueba que el archivo y el motor coinciden.

## Qué está calculado

Todas las trayectorias, con Newton y sin aproximar la fuerza. El giro de la órbita de la Luna, la expulsión de los planetas demasiado cercanos de Kepler-16 y el efecto Kozai-Lidov no están puestos a mano: salen del cálculo.

## Qué es aproximado

- Cuerpos puntuales, sin choques, relatividad ni mareas. La interfaz avisa cuando dos soles se habrían tocado; para eso, el radio es el del Sol por la masa elevada a 0,8.
- Una estrella se da por expulsada cuando las otras dos forman pareja y ella se aleja a más de la velocidad de escape, a más de 10 veces el tamaño de esa pareja.
- En el mapa, gris es que nadie se ha ido en 100 unidades de tiempo (16 años), que dos han chocado de frente o que hacían falta más de 40 000 pasos.
- La Luna empieza un 1,2 % más cerca de su distancia media, para que el mes salga de 27,32 días: la elipse instantánea y la media no son la misma, por la atracción del Sol.
- La temperatura del planeta es la de equilibrio de un cuerpo oscuro sin atmósfera, con luminosidad = masa^3,5.
- El caso Kozai-Lidov es inventado. Los demás usan medidas publicadas.
- En pantallas táctiles hay menos copias (16 en vez de 30) y menos asteroides (700 en vez de 1500). La física es la misma.

Las fuentes están en «¿Es real?», dentro de la simulación.
