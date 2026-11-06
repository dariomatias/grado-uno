# Paleta de grados al editar un compás

**Fecha:** 2026-11-06  
**Estado:** aprobado en brainstorm  
**App:** chords-master (`index.html`, editor de compases por grado)

## Problema

Al editar un compás, un músico en formación no tiene a mano qué grados puede escribir (escala, prestados, cualidades). La escala sticky de la derecha es referencia, no acción.

## Decisión

Paleta fija de chips **debajo del campo** del editor, visible solo mientras se edita. Tocar un chip inserta el token de grado. La escala de la derecha no se modifica.

## UX

### Visibilidad

- Aparece al abrir `openMeasureEditor`.
- Desaparece al Guardar, Cancelar o Escape.
- No reemplaza `.scale-rail`.

### Layout

Debajo del `<input>`, un bloque “Podés agregar” con tres filas:

1. **Escala** — grados `1`–`7`
2. **Prestados** — `b7`, `b3`, `#4`
3. **Cualidades** — tokens listos `57`, `6m7`, `4sus2`

Cada chip muestra **grado + acorde en el tono actual** (ej. `6 F#m`, `57 E7` en A). El acorde es solo guía visual.

### Interacción

- Click/tap en un chip → `appendDegreeToken` al valor del input (espacio si hace falta).
- Se escribe el **token** (`b7`, `57`), nunca el símbolo de acorde (`G`, `E7`).
- El foco vuelve al input.
- No valida ni guarda al tocar; la validación sigue en Guardar (`parseDegreeMeasure` + `withDiatonicQuality`).

### Mobile

Misma paleta debajo del campo; chips con wrap. Sin layout aparte.

## Arquitectura

### Puro (exportado, testeable)

- `editPaletteChips(keyRoot, accidentalMode)` →  
  `[{ id, label, chips: [{ token, chord }] }]`  
  Filas: `scale`, `borrowed`, `qualities`.  
  Reusa `scaleDegrees` / `degreeToChord` / `withDiatonicQuality` para etiquetas.
- `appendDegreeToken(fieldValue, token)` → string con espaciado correcto  
  (`"1" + "b3"` → `"1 b3"`; `"1 "` + `"b3"` → `"1 b3"`).

### DOM

- En `openMeasureEditor`, tras el input (antes o junto a Guardar/Cancelar), renderizar la paleta con el tono de escenario vigente (`stageKeyRoot` + spelling del capo/accidentals, alineado al rail).
- Listeners de click en chips → append + `input.focus()`.

### Fuera de alcance

- No reescribir el rail de escala.
- No flujo “grado + luego sufijo” (5 → 7).
- No autoguardado al tocar chip.
- No ampliar el set de prestados/cualidades más allá de lo listado (se puede extender después).

## Contenido fijo de chips

| Fila | Tokens |
|------|--------|
| Escala | `1` `2` `3` `4` `5` `6` `7` |
| Prestados | `b7` `b3` `#4` |
| Cualidades | `57` `6m7` `4sus2` |

Los acordes de etiqueta se calculan en el tono actual (con la misma lógica de spelling que la partitura/rail).

## Tests

- Escala en G: chip `6` → chord `Em`; `7` → `F#dim` (o equivalente vía `degreeToChord`).
- Prestados en G: `b7` → `F`; `b3` → `Bb`.
- Cualidad: `57` en G → `D7`.
- `appendDegreeToken("1", "b3") === "1 b3"`; `appendDegreeToken("1 ", "b3") === "1 b3"`; `appendDegreeToken("", "1") === "1"`.
- Smoke: el módulo/HTML incluye `editPaletteChips` (o el marcador de paleta en el editor).

## Criterio de éxito

Un músico en formación abre un compás, ve qué puede agregar (grado + cómo suena), toca chips para armar `1 b3` o `1 57`, guarda, y al reabrir el editor recupera esos grados (comportamiento ya corregido con `measureDegreesForEdit`).
