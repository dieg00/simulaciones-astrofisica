# Reacciones nucleares en las estrellas

Choques entre núcleos en 3D, con su barrera de energía y el efecto túnel, en diez cadenas que van del hidrógeno al hierro y la captura de neutrones. Incluye una red de reacciones que se resuelve en la página.

| Archivo | Qué es |
|---|---|
| `datos.js` | Masas AME2020, vidas medias NUBASE2020 y tasas JINA REACLIB (edición 2025-03-30) |
| `fisica.js` | Efecto túnel, pico de Gamow, tasas y red de reacciones |
| `cadenas.js` | Los pasos de cada cadena y sus textos |
| `app.js` | Interfaz |
| `mundo.js`, `choque3d.js`, `mapa3d.js` | Escena 3D del choque y mapa de núcleos |
| `pruebas/validar.js` | `node pruebas/validar.js salida.json`. `comparar.py` lo contrasta con mpmath, SciPy y pynucastro |
| `herramientas/generar_datos.py` | Cómo se generó `datos.js` |

## Qué está calculado y qué no

- **Calculado:** energías, probabilidad de atravesar la barrera, tasas y evolución de la red.
- **Esquemático:** el dibujo de los núcleos y su movimiento.
- **Falta:** apantallamiento electrónico. La red llega hasta el silicio-28 y 1,7 GK.
