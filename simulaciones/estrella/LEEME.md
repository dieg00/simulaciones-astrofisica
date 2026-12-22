# Vida de una estrella

Simulador de estructura y evolución estelar en una dimensión, con visualización en 3D.

Lleva dentro el motor, los datos y las vidas ya calculadas de 1, 3, 5 y 20 M☉.

| Archivo | Qué es |
|---|---|
| `motor.js` | Ecuaciones de estructura (Henyey), ecuación de estado, opacidad, red nuclear, viento y evolución |
| `trabajador.js` | Ejecuta el motor en segundo plano en el navegador |
| `3d/` | `app.js` (interfaz), `escena.js` (dibujo), `finales.js` (nombres de las fases y final aproximado de las masivas) |
| `datos/` | Tasas REACLIB, opacidades OPAL y Ferguson, neutrinos de Itoh, modelos de arranque y `vida_*.bin.gz` |
| `pruebas/validar.js` | `node pruebas/validar.js sol` y `node pruebas/validar.js masas 1,5,15` |
| `herramientas/` | Cómo se generaron los datos. `generar_vidas.js` calcula una vida completa y `empaquetar_vidas.mjs` la comprime |

## Qué está calculado y qué no

- **Calculado:** toda la vida del Sol y de 3 M☉ hasta la enana blanca fría; 5 M☉ hasta que le quedan unas 0,05 M☉ de envoltura; y 20 M☉ hasta agotar el carbono.
- **Aproximado** (`3d/finales.js`, marcado en pantalla): el final de 5 M☉, que es el de 3 M☉ reescalado a la masa de su núcleo; y en 20 M☉, Ne, O y Si, colapso, supernova y resto compacto. Duraciones y temperaturas de Woosley y Heger, astro-ph/0211062.
- **Pérdida de masa:** Reimers (η = 0,45) y, en la AGB, Blöcker (η = 0,05; 0,1 por encima de 4 M☉), con un tope de 10⁻⁴ M☉/año. Por encima de 2,3 M☉, cuando a la envoltura le quedan menos de 1,5 M☉, se impone ese tope como superviento final.
- **Envoltura inestable:** en la AGB de las estrellas de más de 2,3 M☉ se elimina el exceso de gradiente convectivo por encima de unos 50 000 K, parecido al MLT++ de MESA (Paxton y otros 2013). Sin eso la envoltura roza el límite de Eddington (Lau y otros 2012, https://arxiv.org/abs/1204.3931) y el cálculo no converge.
- **Pulsos térmicos:** se congela la quema de la capa de helio cuando baja del 2 % de la luminosidad y domina la capa de hidrógeno. En el Sol eso ocurre tras los primeros pulsos; en 3 M☉, tras el primero; en 5 M☉, antes.
- **Destello de helio:** resuelto. En esos pasos de segundos solo se admite convección junto a la zona ya convectiva y nunca bajo el máximo de temperatura.
- **Suavizado:** al empaquetar, L, R y Teff de la AGB con la capa de helio congelada llevan una media móvil de 7 instantáneas, porque oscilan unos pocos % por ruido numérico.
- **Falta:** rotación, difusión, campos magnéticos, cristalización de la enana blanca. De 8 a 11 M☉ el cálculo se detiene cuando el carbono prende fuera del centro.
