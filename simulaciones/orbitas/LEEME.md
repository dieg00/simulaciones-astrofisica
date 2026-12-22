# Las órbitas del sistema solar, de su formación a hoy

| Carpeta o archivo | Qué es |
|---|---|
| `motor/motor.c` | Integrador de N cuerpos: Wisdom-Holman en coordenadas heliocéntricas democráticas, con encuentros por Bulirsch-Stoer, migración impuesta y rozamiento con el gas |
| `motor/motor.wasm`, `compila.sh` | El mismo integrador para el navegador (clang y wasm-ld) |
| `motor/laboratorio.js` | Experimentos del laboratorio; corre en un Web Worker o en Node |
| `gen/` | Programas que calcularon cada etapa y scripts que las unen |
| `datos/` | Historia ya calculada y frecuencias seculares |
| `3d/` | `escena.js` dibuja, `historia.js` interpola los datos, `app.js` es la interfaz |

## Etapas

1. `gen/disco.c`: disco de gas con el Gran Viraje (recorrido de los gigantes impuesto), 26 embriones y 120 planetesimales.
2. `gen/rocosos.c`: choques entre embriones, con Júpiter y Saturno en resonancia. A los 39,75 millones de años `gen/rocosos2.c` sigue con Júpiter y Saturno ya en sus órbitas posteriores a la inestabilidad (cambio brusco). Los tramos usados son `roc31`, `r34` y `p4`; los une `gen/une_rocosos.py`.
3. `gen/gigantes.c`: cinco gigantes en cadena resonante y 300 planetesimales. Tramo común con `DELTA=0.5 PUNTO=1 DET=1 gigantes 2 a2 22 300 40` y clon elegido con `CLON=a2.t3 DET=1 gigantes 1 final 22 300 100`.
4. `gen/hoy.c`: el sistema real desde J2000 hacia atrás (posiciones de la efeméride JPL DE421, `gen/estado_j2000.py`); `gen/modos.py` saca sus frecuencias.

`gen/config.json` dice qué simulación se usa y qué embrión es cada planeta. `gen/empaqueta_datos.py` y `gen/tablas.py` preparan los datos.

Límites: la Tierra y la Luna son un solo cuerpo; las colisiones siempre fusionan; el paso de las órbitas simuladas a las reales (entre 73 y 174 millones de años) es un empalme suave, no un cálculo. La simulación elegida deja un cuerpo de 0,16 masas terrestres de más entre la Tierra y Marte, que se retira al empezar el empalme; Mercurio sale unas cinco veces más pesado que el real, y el último gran choque de la Tierra llega demasiado pronto para ser el de la Luna.

Los resultados completos de cada simulación no se guardan aquí (solo la historia ya resumida en `datos/`); se pueden volver a calcular. Los programas de `gen/` leen y escriben en `out/`, dentro de esta carpeta, que no se sube a GitHub. Lo que la página usa se copia después a `datos/`, incluido `out/real.html`, que sale de rellenar `gen/real_plantilla.html`.
