import test from "node:test";
import assert from "node:assert/strict";
import { extractInlineModule, indexHtmlUrl } from "./helpers/extract-inline-module.mjs";

const { transposeChord, semitoneDistance, parseChord, transposeSections, degreeToChord, degreesToSections, chordToDegree, scaleDegrees, parseMeasureText, chordToDegreeToken, parseDegreeMeasure, withDiatonicQuality, degreeEditLabel, sectionsToDegrees, appendDegreeToken, editPaletteChips } =
  await extractInlineModule(indexHtmlUrl, "transposer-module");
const { songs: chartSongs } = await extractInlineModule(indexHtmlUrl, "content-module");

test("chordToDegree gives the Nashville degree of a chord in a key (quality excluded)", () => {
  assert.equal(chordToDegree("G", "G"), "1");
  assert.equal(chordToDegree("D", "G"), "5");
  assert.equal(chordToDegree("Em", "G"), "6");
  assert.equal(chordToDegree("C", "G"), "4");
  assert.equal(chordToDegree("Am7", "G"), "2");
  assert.equal(chordToDegree("Bm", "D"), "6");
  assert.equal(chordToDegree("C#m", "E"), "6");
  // Prestados / no diatónicos con alteración.
  assert.equal(chordToDegree("F", "G"), "b7");
  assert.equal(chordToDegree("Eb", "C"), "b3");
  assert.equal(chordToDegree("F#", "C"), "#4");
  assert.equal(chordToDegree("Ab", "C"), "b6");
  // Acordes con bajo: grado del acorde / grado del bajo.
  assert.equal(chordToDegree("D/F#", "D"), "1/3");
  assert.equal(chordToDegree("A/C#", "D"), "5/7");
  assert.equal(chordToDegree("B/D#", "B"), "1/3");
  // Enarmónicos y transposición: el grado no cambia con la escritura.
  assert.equal(chordToDegree("Db", "Db"), "1");
  assert.equal(chordToDegree("C#", "Db"), "1");
  // No acorde → vacío.
  assert.equal(chordToDegree("N.C.", "G"), "");
});

test("chordToDegree is the inverse of degreeToChord for diatonic degrees", () => {
  for (const key of ["C", "G", "D", "A", "E", "B", "F", "Bb", "Eb"]) {
    for (const d of ["1", "2m", "3m", "4", "5", "6m", "1/3", "4/5"]) {
      const chord = degreeToChord(d, key);
      assert.equal(chordToDegree(chord, key), d.replace(/m/g, ""), `${d} in ${key} → ${chord}`);
    }
  }
});

test("degree is invariant under capo (shape vs sounding) and transposition", () => {
  // En B con capo 4 se digita G, pero el grado del acorde real sigue siendo 1.
  assert.equal(chordToDegree("B", "B"), chordToDegree(transposeChord("B", 5), transposeChord("B", 5)));
  assert.equal(chordToDegree("G#m", "B"), "6");
  assert.equal(chordToDegree(transposeChord("G#m", -4), transposeChord("B", -4)), "6");
});

test("scaleDegrees lists the diatonic triads with their relatives", () => {
  assert.deepEqual(scaleDegrees("G"), [
    { degree: "1", note: "G", relative: "Em" },
    { degree: "2", note: "Am", relative: "C" },
    { degree: "3", note: "Bm", relative: "D" },
    { degree: "4", note: "C", relative: "Am" },
    { degree: "5", note: "D", relative: "Bm" },
    { degree: "6", note: "Em", relative: "G" },
    { degree: "7", note: "F#dim", relative: "" }
  ]);
  assert.deepEqual(scaleDegrees("F", "flat").map((row) => row.note), ["F", "Gm", "Am", "Bb", "C", "Dm", "Edim"]);
  assert.deepEqual(scaleDegrees("F", "flat").map((row) => row.relative), ["Dm", "Bb", "C", "Gm", "Am", "F", ""]);
  assert.deepEqual(scaleDegrees("Bb", "flat").map((row) => row.note), ["Bb", "Cm", "Dm", "Eb", "F", "Gm", "Adim"]);
  assert.deepEqual(scaleDegrees("Bb", "flat").map((row) => row.relative), ["Gm", "Eb", "F", "Cm", "Dm", "Bb", ""]);
  assert.deepEqual(scaleDegrees("G", "flat").map((row) => row.note), ["G", "Am", "Bm", "C", "D", "Em", "Gbdim"]);
  assert.deepEqual(scaleDegrees("G", "flat").map((row) => row.relative), ["Em", "C", "D", "Am", "Bm", "G", ""]);
  assert.deepEqual(scaleDegrees("H"), []);
});

test("parseMeasureText accepts chord symbols separated by spaces", () => {
  assert.deepEqual(parseMeasureText("  G   C Em ").chords, ["G", "C", "Em"]);
  assert.deepEqual(parseMeasureText("N.C. D/F#").chords, ["N.C.", "D/F#"]);
  assert.equal(parseMeasureText("").ok, false);
  assert.equal(parseMeasureText("Hola").ok, false);
  assert.equal(parseMeasureText("1").ok, false);
});

test("degree tokens keep the chord quality and round-trip", () => {
  assert.equal(chordToDegreeToken("C", "G"), "4");
  assert.equal(chordToDegreeToken("Em", "G"), "6m");
  assert.equal(chordToDegreeToken("Bm7", "G"), "3m7");
  assert.equal(chordToDegreeToken("F#dim", "G"), "7°");
  assert.equal(chordToDegreeToken("D/F#", "G"), "5/7");
  assert.equal(chordToDegreeToken("F", "G"), "b7");
  assert.equal(chordToDegreeToken("N.C.", "G"), "N.C.");
  assert.equal(degreeToChord("b7", "G"), "F");
  assert.equal(degreeToChord("#4", "C"), "F#");
  assert.equal(degreeToChord("1/b3", "C"), "C/Eb");
  assert.equal(degreeToChord(chordToDegreeToken("Bb", "C"), "C"), "Bb");
  assert.equal(degreeToChord(chordToDegreeToken("A#", "F"), "F"), "Bb");
  for (const chord of ["G", "Am", "Bm", "C", "D", "Em", "F#dim", "D/F#", "F", "Csus2"]) {
    assert.equal(degreeToChord(chordToDegreeToken(chord, "G"), "G"), chord, chord);
  }
  assert.deepEqual(parseDegreeMeasure("  4  6 5 3 ").degrees, ["4", "6", "5", "3"]);
  assert.equal(parseDegreeMeasure("G").ok, false);
  assert.equal(parseDegreeMeasure("b7 #4").ok, true);
  assert.equal(parseDegreeMeasure("").ok, false);
  assert.equal(withDiatonicQuality("6"), "6m");
  assert.equal(withDiatonicQuality("2"), "2m");
  assert.equal(withDiatonicQuality("3"), "3m");
  assert.equal(withDiatonicQuality("4"), "4");
  assert.equal(withDiatonicQuality("7"), "7°");
  assert.equal(withDiatonicQuality("b7"), "b7");
  assert.equal(withDiatonicQuality("5/7"), "5/7");
  assert.equal(withDiatonicQuality("6/4"), "6m/4");
  assert.equal(degreeToChord(withDiatonicQuality("4"), "G"), "C");
  assert.equal(degreeToChord(withDiatonicQuality("6"), "G"), "Em");
  assert.equal(degreeToChord(withDiatonicQuality("3"), "G"), "Bm");
  assert.equal(degreeToChord(withDiatonicQuality("7"), "G"), "F#dim");
  assert.equal(degreeToChord(withDiatonicQuality("1"), "G"), "G");
});

test("degree edits keep the scale default and allow quality outside it", () => {
  assert.equal(parseDegreeMeasure("6m").ok, true);
  assert.equal(parseDegreeMeasure("57").ok, true);
  assert.equal(parseDegreeMeasure("b7m").ok, true);
  assert.equal(parseDegreeMeasure("6m7").ok, true);
  assert.equal(parseDegreeMeasure("4sus2").ok, true);
  assert.equal(parseDegreeMeasure("5/7").ok, true);
  assert.equal(parseDegreeMeasure("G").ok, false);
  assert.equal(withDiatonicQuality("6"), "6m");
  assert.equal(withDiatonicQuality("6m"), "6m");
  assert.equal(withDiatonicQuality("57"), "57");
  assert.equal(withDiatonicQuality("b7"), "b7");
  assert.equal(withDiatonicQuality("b7m"), "b7m");
  assert.equal(withDiatonicQuality("6m7"), "6m7");
  assert.equal(degreeToChord(withDiatonicQuality("57"), "G"), "D7");
  assert.equal(degreeToChord(withDiatonicQuality("b7m"), "G"), "Fm");
  assert.equal(degreeToChord(withDiatonicQuality("6m7"), "G"), "Em7");
  assert.equal(degreeEditLabel("6m"), "6");
  assert.equal(degreeEditLabel("7°"), "7");
  assert.equal(degreeEditLabel("4"), "4");
  assert.equal(degreeEditLabel("b7"), "b7");
  assert.equal(degreeEditLabel("57"), "57");
  assert.equal(degreeEditLabel("6m7"), "6m7");
  assert.equal(degreeEditLabel("5/7"), "5/7");
  assert.equal(degreeEditLabel("6m/5"), "6/5");
});

test("appendDegreeToken inserts a token with a single separating space", () => {
  assert.equal(appendDegreeToken("", "1"), "1");
  assert.equal(appendDegreeToken("1", "b3"), "1 b3");
  assert.equal(appendDegreeToken("1 ", "b3"), "1 b3");
  assert.equal(appendDegreeToken("1 5", "6"), "1 5 6");
  assert.equal(appendDegreeToken("  1 5  ", "6"), "1 5 6");
});

test("editPaletteChips lists scale, borrowed, and quality tokens with sounding chords", () => {
  // Sin modo forzado: los bemoles de grado (b3, b7) se escriben bemol, como en la cifra.
  const rows = editPaletteChips("G");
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

test("every chart converts to degrees and comes back on the same pitch", () => {
  for (const song of chartSongs) {
    const key = song.chartKey || song.assignedKey;
    if (!song.sections?.length || !key) continue;
    const stored = sectionsToDegrees(song.sections, key);
    stored.forEach((section, si) => {
      section.measures.forEach((bar, mi) => {
        bar.forEach((token, ci) => {
          const source = song.sections[si].measures[mi][ci];
          assert.equal(parseChord(token), null, `${song.id} stored a letter ${token}`);
          if (source === "N.C.") {
            assert.equal(token, "N.C.");
            return;
          }
          const back = degreeToChord(token, key);
          const sourcePitch = parseChord(source);
          const backPitch = parseChord(back);
          assert.ok(sourcePitch && backPitch, `${song.id} ${source} → ${token} → ${back}`);
          assert.equal(keyToPitch(backPitch.root), keyToPitch(sourcePitch.root), `${song.id} ${source} → ${token} → ${back}`);
          assert.equal(backPitch.suffix, sourcePitch.suffix === "dim" ? "dim" : sourcePitch.suffix, `${song.id} ${source}`);
          if (sourcePitch.bass) assert.equal(keyToPitch(backPitch.bass), keyToPitch(sourcePitch.bass), `${song.id} ${source} → ${back}`);
        });
      });
    });
  }
  function keyToPitch(note) {
    return { "C": 0, "B#": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "Fb": 4, "F": 5, "E#": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11, "Cb": 11 }[note];
  }
});

test("degreeToChord converts Nashville numbers into the key's natural spelling", () => {
  assert.equal(degreeToChord("1", "B"), "B");
  assert.equal(degreeToChord("1/3", "B"), "B/D#");
  assert.equal(degreeToChord("4", "B"), "E");
  assert.equal(degreeToChord("5", "B"), "F#");
  assert.equal(degreeToChord("6m", "B"), "G#m");
  assert.equal(degreeToChord("2m", "B"), "C#m");
  // Tonalidades con bemoles se escriben con bemoles.
  assert.equal(degreeToChord("4", "F"), "Bb");
  assert.equal(degreeToChord("5", "Eb"), "Bb");
  assert.equal(degreeToChord("6m", "Eb"), "Cm");
  // Sufijos se conservan; ° se normaliza a dim; lo que no es grado queda intacto.
  assert.equal(degreeToChord("4sus2", "G"), "Csus2");
  assert.equal(degreeToChord("7°", "C"), "Bdim");
  assert.equal(degreeToChord("N.C.", "B"), "N.C.");
});

test("degreesToSections maps every token and keeps metadata", () => {
  const out = degreesToSections([{ label: "Coro", repeats: 2, measures: [["1"], ["4", "6m"]] }], "B");
  assert.deepEqual(out[0].measures, [["B"], ["E", "G#m"]]);
  assert.equal(out[0].repeats, 2);
});

test("mandatory examples from the spec", () => {
  assert.equal(transposeChord("G", 2, "sharp"), "A");
  assert.equal(transposeChord("Em7", 2, "sharp"), "F#m7");
  assert.equal(transposeChord("D/F#", 2, "sharp"), "E/G#");
  assert.equal(transposeChord("Cadd9", -1, "sharp"), "Badd9");
  assert.equal(transposeChord("Bbsus4", 2, "flat"), "Csus4");
  assert.equal(transposeChord("Db/F", 1, "sharp"), "D/F#");
});

test("suffix families are preserved", () => {
  assert.equal(transposeChord("Am", 3, "sharp"), "Cm");
  assert.equal(transposeChord("G7", 5, "sharp"), "C7");
  assert.equal(transposeChord("Cmaj7", 2, "sharp"), "Dmaj7");
  assert.equal(transposeChord("Dm7", 2, "sharp"), "Em7");
  assert.equal(transposeChord("Dsus2", 2, "sharp"), "Esus2");
  assert.equal(transposeChord("Bdim", 1, "sharp"), "Cdim");
  assert.equal(transposeChord("Caug", 2, "sharp"), "Daug");
});

test("accidental preference", () => {
  assert.equal(transposeChord("A", 1, "sharp"), "A#");
  assert.equal(transposeChord("A", 1, "flat"), "Bb");
});

test("N.C. and unknown tokens are returned unchanged", () => {
  assert.equal(transposeChord("N.C.", 4, "sharp"), "N.C.");
  assert.equal(transposeChord("%%%", 3, "sharp"), "%%%");
});

test("octave wrap: ±12 is identity, ±13 shifts by one", () => {
  assert.equal(transposeChord("G", 12, "sharp"), "G");
  assert.equal(transposeChord("G", -12, "sharp"), "G");
  assert.equal(transposeChord("G", 13, "sharp"), "G#");
  assert.equal(transposeChord("G", -13, "sharp"), "F#");
});

test("semitoneDistance is signed nearest", () => {
  assert.equal(semitoneDistance("E", "G"), 3);
  assert.equal(semitoneDistance("B", "Bb"), -1);
  assert.equal(semitoneDistance("C", "C"), 0);
});

test("parseChord splits root, suffix, bass", () => {
  assert.deepEqual(parseChord("D/F#"), { root: "D", suffix: "", bass: "F#" });
  assert.deepEqual(parseChord("Em7"), { root: "E", suffix: "m7", bass: null });
  assert.equal(parseChord("N.C."), null);
});

test("transposeSections is non-mutating and preserves metadata", () => {
  const sections = [
    { type: "verse", label: "Verso", repeats: 2, measures: [["G", "D"], ["Em7"]] }
  ];
  const out = transposeSections(sections, 2, "sharp");
  assert.deepEqual(out[0].measures, [["A", "E"], ["F#m7"]]);
  assert.equal(out[0].label, "Verso");
  assert.equal(out[0].repeats, 2);
  // original untouched
  assert.deepEqual(sections[0].measures, [["G", "D"], ["Em7"]]);
});
