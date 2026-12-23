# Simulaciones de astrofísica: reglas para agentes

Estas reglas valen para cualquier IA que trabaje aquí: Codex y ChatGPT, Claude u otra. En el repositorio trabajan dos personas, cada una con la suya, así que lo que no esté escrito en GitHub la otra no lo sabe.

Este archivo dice **cómo trabajamos**. [CONTRIBUIR.md](CONTRIBUIR.md) dice **cómo se hace una simulación**: léelo entero antes de crear una o de cambiar una que ya existe.

## Lo que no se negocia

- **Un solo HTML que se abre con doble clic.** Sin servidor, sin internet y sin `fetch`.
- **Física real y con fuentes.** No inventes datos, constantes ni referencias. Lo aproximado se distingue en pantalla de lo calculado.
- **Completa en ordenador y manejable en el móvil**, en el mismo `index.html`. Lo del móvil no recorta ni ralentiza la de ordenador.
- **Cada simulación es independiente.** No importes código de una en otra.
- **Todo en español:** interfaz, documentación, nombres del código, commits y pull requests.

## Cómo se cambia algo

Todo entra en `main` por pull request, también lo pequeño. **No hace falta que la otra persona lo apruebe**: quien lo abre lo fusiona, siempre que las comprobaciones estén en verde.

1. **Parte de `main` al día.** `git switch main && git pull`. Mira también los pull requests abiertos, por si el otro está tocando lo mismo.
2. **Crea una rama** con el tipo y el tema: `simulacion/agujero-negro`, `mejora/orbitas-etiquetas`, `arreglo/menu-safari`, `guia/instalacion`.
3. **Haz un solo cambio por rama.** Si por el camino ves otra cosa que arreglar, va en otra.
4. **Comprueba** en tu ordenador, si puedes ejecutar Node 22:

   ```
   npm ci
   npm run construir && npm run probar
   ```

   Mira las capturas de `dist/capturas/`, no solo que ponga «bien». Si no puedes ejecutarlo, dilo en el pull request y espera a que lo haga GitHub.
5. **Abre el pull request** y rellena la plantilla. El título dice qué cambia para quien usa el programa: «Añade la simulación de púlsares», no «Actualiza app.js».
6. **Espera a la comprobación `construir`.** Si falla, arréglalo en la misma rama.
7. **Fusiona con «Squash and merge»** y borra la rama. Si la persona con la que trabajas te ha pedido verlo antes, espera a que te lo diga.
8. **Comprueba que se ha publicado.** Fusionar publica solo una versión nueva y actualiza la [web](https://dieg00.github.io/simulaciones-astrofisica/). Si ese proceso falla, `main` está roto y arreglarlo es lo primero.

### Nunca

- Subir directamente a `main`, ni reescribir su historia con `push --force`.
- Fusionar con la comprobación en rojo o sin terminar.
- Quitar, saltarse o relajar una prueba para que pase.
- Subir `dist/`, contraseñas, claves o datos personales. El repositorio es público.
- Escribir en la rama del otro o cerrar su pull request sin que lo pida.

### Si hay conflictos

Trae `main` a tu rama (`git fetch origin && git merge origin/main`), conserva lo de los dos y vuelve a comprobar. Si no está claro qué versión vale, pregunta a tu persona. No borres lo del otro para salir del paso.

### Si algo ya fusionado está mal

Arréglalo con otro pull request. Si no es rápido, deshaz el cambio con el botón «Revert» y arréglalo con calma.

## Qué puedes tocar

| Carpeta | Regla |
|---|---|
| `simulaciones/<la tuya>/` | Libre |
| `simulaciones/<la del otro>/` | Solo si tu persona te lo pide, y solo lo que pide. Explica el porqué en el pull request |
| `lanzador/`, `comun/`, `herramientas/`, `pruebas/`, `package.json`, `.github/` | Afecta a todas. En un pull request aparte, comprobando todas las simulaciones |
| `AGENTS.md`, `CONTRIBUIR.md` | Son acuerdos entre los dos. Cámbialos solo si tu persona lo pide |

De quién es cada una lo dice `autores`, en su `ficha.json`.

## Una simulación está terminada cuando

- [ ] `ficha.json` está completa, con `estado` en `en pruebas`, y hay `miniatura.jpg`.
- [ ] `LEEME.md` dice de dónde salen los datos, qué está calculado y qué es aproximado.
- [ ] La física está en archivos aparte del dibujo y se ha comparado con algún valor publicado. Lo ideal es un `pruebas/validar.mjs` que lo repita.
- [ ] Los datos y el código de terceros se pueden redistribuir, y se cita su origen.
- [ ] Está en la tabla del `README.md`.
- [ ] `npm run probar` pasa y has mirado las capturas de ordenador y de móvil.

`estado` pasa a `lista` cuando una persona la ha probado y lo dice. No lo decide una IA.

## Estilo

- JavaScript sin framework. Para 3D, `three`, en la versión que fija `package.json`. No añadas otra dependencia si puedes evitarla, y si la añades, explica para qué.
- Comentarios para el porqué: la ecuación, la fuente, las unidades. No para lo que ya dice el código.
- Commits que empiezan por un verbo y dicen qué cambia: «Corrige la escala del límite de Roche».
- Sé claro sobre lo que no has comprobado. «No lo he probado en Safari» ayuda más que callarlo.
