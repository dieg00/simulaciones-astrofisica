# Simulaciones de astrofísica

Lee `CONTRIBUIR.md` antes de tocar nada: explica la estructura, la ficha y cómo se incrustan los archivos.

- El resultado es un solo HTML que se abre con doble clic. Sin servidor, sin internet y sin `fetch`.
- Cada simulación es independiente. No importes código de una en otra ni cambies la de otra persona sin que lo pida.
- Todo en español: interfaz, documentación y commits.
- Física real y con fuentes. Lo aproximado se distingue en pantalla de lo calculado.
- Cada simulación se hace completa para ordenador y, en el mismo `index.html`, manejable en el móvil. Lo del móvil va aparte y no recorta ni ralentiza la de ordenador. Las reglas están en «En el móvil», en `CONTRIBUIR.md`.
- Antes de subir: `npm run construir && npm run probar`, y mira las capturas de `dist/capturas/`.
- `dist/` no se sube: lo genera GitHub.
