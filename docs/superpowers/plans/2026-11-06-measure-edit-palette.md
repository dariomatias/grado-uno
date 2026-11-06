# Measure Edit Palette Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a measure is being edited, show an under-field chip palette (scale + borrowed + qualities) so training musicians can tap degrees into the input, each chip labeled with degree + sounding chord.

**Architecture:** Add two pure helpers in the existing `transposer-module` (`editPaletteChips`, `appendDegreeToken`). Wire them only inside `openMeasureEditor` so the sticky `.scale-rail` is untouched. Chord labels use `stageKeyRoot` (sounding key / same as degree subscripts), not capo shape spelling.

**Tech Stack:** Single-file app `index.html` (inline ES modules), Node test runner (`node --test` / `npm test`), `tests/helpers/extract-inline-module.mjs`.

**Spec:** `docs/superpowers/specs/2026-11-06-measure-edit-palette-design.md`

---

## File map

| File | Responsibility |
|------|----------------|
| `index.html` (`transposer-module`) | Pure `editPaletteChips` + `appendDegreeToken` |
| `index.html` (CSS) | Styles for `.measure-edit-palette` chips/rows |
| `index.html` (`openMeasureEditor`) | Render palette under input; click → append + focus |
| `tests/transposer.test.mjs` | Unit tests for the two helpers |
| `tests/smoke.test.mjs` | Assert palette markers exist in HTML |

No new files.

---

### Task 1: `appendDegreeToken` (TDD)

**Files:**
- Modify: `tests/transposer.test.mjs`
- Modify: `index.html` (inside `/* transposer-module:start */` … `/* transposer-module:end */`, near `parseDegreeMeasure`)

- [ ] **Step 1: Add failing tests**

In `tests/transposer.test.mjs`, extend the import from `transposer-module` to include `appendDegreeToken` and `editPaletteChips`:

```js
const { transposeChord, semitoneDistance, parseChord, transposeSections, degreeToChord, degreesToSections, chordToDegree, scaleDegrees, parseMeasureText, chordToDegreeToken, parseDegreeMeasure, withDiatonicQuality, degreeEditLabel, sectionsToDegrees, appendDegreeToken, editPaletteChips } =
  await extractInlineModule(indexHtmlUrl, "transposer-module");
```

Add this test (after the existing degree-edit quality test is fine):

```js
test("appendDegreeToken inserts a token with a single separating space", () => {
  assert.equal(appendDegreeToken("", "1"), "1");
  assert.equal(appendDegreeToken("1", "b3"), "1 b3");
  assert.equal(appendDegreeToken("1 ", "b3"), "1 b3");
  assert.equal(appendDegreeToken("1 5", "6"), "1 5 6");
  assert.equal(appendDegreeToken("  1 5  ", "6"), "1 5 6");
});
```

- [ ] **Step 2: Run test — expect FAIL**

Run: `node --test tests/transposer.test.mjs`

Expected: fail because `appendDegreeToken` is not exported / undefined.

- [ ] **Step 3: Implement**

In `index.html` transposer module, after `parseDegreeMeasure`:

```js
/** Agrega un grado al texto del editor, con un solo espacio separador. */
export function appendDegreeToken(fieldValue, token) {
  const base = String(fieldValue ?? "").trimEnd();
  const next = String(token ?? "").trim();
  if (!next) return String(fieldValue ?? "");
  if (!base.trim()) return next;
  return `${base.trim()} ${next}`;
}
```

- [ ] **Step 4: Run test — expect PASS**

Run: `node --test tests/transposer.test.mjs`

Expected: the new test passes (other tests still pass).

- [ ] **Step 5: Commit**

```bash
git add tests/transposer.test.mjs index.html
git commit -m "$(cat <<'EOF'
feat: append degree tokens with clean spacing

EOF
)"
```

---

### Task 2: `editPaletteChips` (TDD)

**Files:**
- Modify: `tests/transposer.test.mjs`
- Modify: `index.html` (transposer-module)

- [ ] **Step 1: Add failing test**

```js
test("editPaletteChips lists scale, borrowed, and quality tokens with sounding chords", () => {
  const rows = editPaletteChips("G", "sharp");
  assert.deepEqual(rows.map((r) => r.id), ["scale", "borrowed", "qualities"]);
  assert.equal(rows[0].label, "Escala");
  assert.equal(rows[1].label, "Prestados");
  assert.equal(rows[2].label, "Cualidades");

  const byToken = (row) => Object.fromEntries(row.chips.map((c) => [c.token, c.chord]));
  const scale = byToken(rows[0]);
  assert.equal(scale["1"], "G");
  assert.equal(scale["6"], "Em");
  assert.equal(scale["7"], "F#dim");

  const borrowed = byToken(rows[1]);
  assert.deepEqual(Object.keys(borrowed), ["b7", "b3", "#4"]);
  assert.equal(borrowed.b7, "F");
  assert.equal(borrowed.b3, "Bb");
  assert.equal(borrowed["#4"], "C#");

  const qualities = byToken(rows[2]);
  assert.deepEqual(Object.keys(qualities), ["57", "6m7", "4sus2"]);
  assert.equal(qualities["57"], "D7");
  assert.equal(qualities["6m7"], "Em7");
  assert.equal(qualities["4sus2"], "Csus2");
});
```

- [ ] **Step 2: Run test — expect FAIL**

Run: `node --test tests/transposer.test.mjs`

Expected: fail — `editPaletteChips` missing.

- [ ] **Step 3: Implement**

In `index.html` transposer module, next to `appendDegreeToken`:

```js
const EDIT_PALETTE_BORROWED = ["b7", "b3", "#4"];
const EDIT_PALETTE_QUALITIES = ["57", "6m7", "4sus2"];

/**
 * Filas de chips para el editor de compás: escala, prestados, cualidades.
 * Cada chip: token (lo que se escribe) + chord (guía en el tono que suena).
 */
export function editPaletteChips(keyRoot, accidentalMode = "sharp") {
  const chordOf = (token) => degreeToChord(withDiatonicQuality(token), keyRoot, accidentalMode);
  const chipsFor = (tokens) => tokens.map((token) => ({ token, chord: chordOf(token) }));
  return [
    { id: "scale", label: "Escala", chips: chipsFor(["1", "2", "3", "4", "5", "6", "7"]) },
    { id: "borrowed", label: "Prestados", chips: chipsFor(EDIT_PALETTE_BORROWED) },
    { id: "qualities", label: "Cualidades", chips: chipsFor(EDIT_PALETTE_QUALITIES) }
  ];
}
```

- [ ] **Step 4: Run test — expect PASS**

Run: `node --test tests/transposer.test.mjs`

Expected: all tests in that file pass.

- [ ] **Step 5: Commit**

```bash
git add tests/transposer.test.mjs index.html
git commit -m "$(cat <<'EOF'
feat: build measure-edit palette chip rows

EOF
)"
```

---

### Task 3: CSS for the palette

**Files:**
- Modify: `index.html` (style block near `.measure-edit`, ~lines 356–364)

- [ ] **Step 1: Add styles**

Immediately after `.edit-actions button { … }`:

```css
.measure-edit-palette {
  border: 1px solid var(--gold);
  border-radius: var(--radius);
  background: var(--panel);
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.measure-edit-palette .palette-title {
  margin: 0;
  font-size: .72rem;
  font-weight: 700;
  color: var(--gold-strong);
  text-align: center;
}
.measure-edit-palette .palette-row-label {
  margin: 0;
  font-size: .65rem;
  color: var(--muted);
  font-weight: 600;
}
.measure-edit-palette .palette-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.measure-edit-palette button.chip {
  font: inherit;
  font-size: .75rem;
  font-weight: 700;
  padding: 3px 8px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--bg);
  color: var(--text);
  cursor: pointer;
}
.measure-edit-palette .palette-row[data-row="borrowed"] button.chip,
.measure-edit-palette .palette-row[data-row="qualities"] button.chip {
  border-color: var(--gold);
  background: color-mix(in srgb, var(--gold) 12%, var(--bg));
}
.measure-edit-palette button.chip .chord {
  font-weight: 600;
  color: var(--muted);
  margin-left: 3px;
}
```

- [ ] **Step 2: Visual sanity (optional)**

Serve locally (`python3 -m http.server 8080`) and confirm CSS does not break `.measure-edit` layout when the palette is not yet wired (no DOM yet — styles unused is fine).

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "$(cat <<'EOF'
style: measure-edit palette chips

EOF
)"
```

---

### Task 4: Render palette in `openMeasureEditor`

**Files:**
- Modify: `index.html` — `openMeasureEditor` (~5791–5855)

- [ ] **Step 1: Build palette DOM and wire clicks**

Replace the form assembly so the palette sits between `input` and `err`/`actions`.

After creating `input` / `err` / `actions`, before `form.append(...)`, add:

```js
  const paletteKey = stageKeyRoot;
  const paletteMode = FLAT_KEYS.has(paletteKey) ? "flat" : "sharp";
  const palette = document.createElement("div");
  palette.className = "measure-edit-palette";
  palette.setAttribute("aria-label", "Podés agregar grados");
  const paletteTitle = document.createElement("p");
  paletteTitle.className = "palette-title";
  paletteTitle.textContent = "Podés agregar";
  palette.appendChild(paletteTitle);
  for (const row of editPaletteChips(paletteKey, paletteMode)) {
    const rowEl = document.createElement("div");
    rowEl.className = "palette-row";
    rowEl.dataset.row = row.id;
    const lab = document.createElement("p");
    lab.className = "palette-row-label";
    lab.textContent = row.label;
    const chips = document.createElement("div");
    chips.className = "palette-chips";
    for (const chip of row.chips) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      btn.dataset.token = chip.token;
      btn.setAttribute("aria-label", `Agregar ${chip.token}, ${chip.chord}`);
      btn.append(chip.token + " ");
      const chordSpan = document.createElement("span");
      chordSpan.className = "chord";
      chordSpan.textContent = chip.chord;
      btn.appendChild(chordSpan);
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        input.value = appendDegreeToken(input.value, chip.token);
        err.hidden = true;
        input.focus();
      });
      chips.appendChild(btn);
    }
    rowEl.append(lab, chips);
    palette.appendChild(rowEl);
  }
```

Change append order to:

```js
  form.append(input, palette, err, actions);
```

Keep Guardar / Cancelar / Escape behavior unchanged — `renderStage()` tears down the editor, so the palette disappears with it.

- [ ] **Step 2: Manual check**

1. Open stage for a song in G (or A).
2. Click a measure → palette under the field with three rows.
3. Tap `b3` then `57` → input shows degrees with spaces; labels show sounding chords.
4. Scale rail on the right still shows the scale table (unchanged).
5. Guardar / Cancelar / Escape hide the palette with the editor.
6. Reopen edited measure → previous degrees still load (`measureDegreesForEdit`).

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "$(cat <<'EOF'
feat: show degree chip palette under measure editor

EOF
)"
```

---

### Task 5: Smoke coverage + full suite

**Files:**
- Modify: `tests/smoke.test.mjs`

- [ ] **Step 1: Extend smoke assertions**

In the test `"a measure can be edited and the chord diagram no longer opens"`, add:

```js
  assert.match(html, /editPaletteChips/);
  assert.match(html, /appendDegreeToken/);
  assert.match(html, /measure-edit-palette/);
  assert.match(html, /Podés agregar/);
```

- [ ] **Step 2: Run full suite**

Run: `npm test`

Expected: all tests pass (including prior 153+ and the new ones).

- [ ] **Step 3: Commit**

```bash
git add tests/smoke.test.mjs
git commit -m "$(cat <<'EOF'
test: smoke-check measure-edit palette markers

EOF
)"
```

---

## Spec coverage check

| Spec requirement | Task |
|------------------|------|
| Palette under field while editing | Task 4 |
| Three rows: Escala / Prestados / Cualidades | Task 2 + 4 |
| Fixed tokens `1–7`, `b7 b3 #4`, `57 6m7 4sus2` | Task 2 |
| Chip = degree + sounding chord | Task 2 + 4 |
| Tap inserts token only | Task 1 + 4 |
| No validate/save on tap | Task 4 |
| Scale rail unchanged | Task 4 (no rail edits) |
| Disappears on save/cancel/esc | Task 4 (`renderStage`) |
| Unit tests for chips + append | Tasks 1–2 |
| Smoke markers | Task 5 |

## Out of scope (do not implement)

- Rewriting `.scale-rail`
- Two-step degree + suffix picker
- Autosave on chip tap
- Extra borrowed/quality tokens beyond the table
