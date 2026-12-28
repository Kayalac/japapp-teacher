# Japapp

Aplicación web para aprender japonés desde cero, en español. Tiene lecciones cortas con vidas, racha, XP y repaso espaciado. Cubre hiragana, katakana, vocabulario, frases y los primeros 25 kanji.

No necesita instalación ni compilación. Para probarla en tu computadora:

```sh
python3 -m http.server 8000
```

y abre <http://localhost:8000>.

## Archivos

- `course.js`: el temario. Aquí se añaden lecciones, palabras y frases; el formato está explicado al inicio.
- `app.js`: la lógica (ruta, ejercicios, trazos, progreso).
- `art.js`: ilustraciones e iconos.
- `app.css`: el aspecto.
- `strokes.js`: el orden de los trazos.

El progreso se guarda en el navegador de cada dispositivo. La voz es la japonesa del propio dispositivo.

## Créditos

Los trazos de `strokes.js` proceden de [KanjiVG](https://kanjivg.tagaini.net), © Ulrich Apel, con licencia [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es). Ese archivo conserva la misma licencia.
