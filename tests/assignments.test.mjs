import test from "node:test";
import assert from "node:assert/strict";
import { extractInlineModule, indexHtmlUrl } from "./helpers/extract-inline-module.mjs";

const {
  GROUPS, normalizeGroups, dateIdsOf, assignedDateIds, withDate, withoutDate,
  withGroup, withoutGroup, applyDateAssignments, parseSongOrders, reorderIds, applySongOrder
} = await extractInlineModule(indexHtmlUrl, "catalog-module");
const { setlists, songs } = await extractInlineModule(indexHtmlUrl, "content-module");

test("groups stay inside A, B and C, in that order", () => {
  assert.deepEqual(GROUPS, ["A", "B", "C"]);
  assert.deepEqual(normalizeGroups(["C", "A", "Z", "A"]), ["A", "C"]);
  assert.deepEqual(withGroup(["C"], "A"), ["A", "C"]);
  assert.deepEqual(withoutGroup(["A", "B"], "A"), ["B"]);
  assert.deepEqual(withGroup(["A"], "B"), ["A", "B"]);
  assert.deepEqual(withGroup(["A", "B"], "C"), ["A", "B", "C"]);
});

test("songs can belong to more than one group", () => {
  assert.deepEqual(songs.find((song) => song.id === "praise").groups, ["A"]);
  assert.deepEqual(songs.find((song) => song.id === "confia-en-dios").groups, ["A", "B", "C"]);
  assert.deepEqual(songs.find((song) => song.id === "primer-amor").groups, ["C"]);
  assert.deepEqual(songs.find((song) => song.id === "nada-es-imposible").groups, ["B"]);
  assert.ok(songs.every((song) => song.groups.length > 0 && song.groups.every((group) => ["A", "B", "C"].includes(group))));
});

test("a song can gain and lose dates without touching the bundled setlists", () => {
  const id = "encuentreme-otra-vez";
  assert.deepEqual(dateIdsOf(setlists, id), ["2026-11-13"]);
  const added = withDate(dateIdsOf(setlists, id), "2026-10-09");
  assert.deepEqual(added, ["2026-11-13", "2026-10-09"]);
  const both = withDate(["2026-10-09"], "2026-09-27");
  assert.deepEqual(both, ["2026-10-09", "2026-09-27"]);
  assert.deepEqual(withoutDate(both, "2026-10-09"), ["2026-09-27"]);

  const next = applyDateAssignments(setlists, songs, {
    [id]: { dateIds: both, groups: ["B"] }
  });
  assert.equal(setlists.find((sl) => sl.id === "2026-11-13").songs.some((s) => s.id === id), true);
  const oct = next.find((sl) => sl.id === "2026-10-09");
  const sep = next.find((sl) => sl.id === "2026-09-27");
  assert.equal(oct.songs.at(-1).id, id);
  assert.equal(oct.songs.at(-1).assignedKey, "D");
  assert.equal(sep.songs.some((s) => s.id === id), true);
  assert.equal(next.find((sl) => sl.id === "2026-11-13").songs.some((s) => s.id === id), false);
  assert.equal(next.find((sl) => sl.id === "2026-09-04").songs.some((s) => s.id === id), false);
});

test("without an edit, assignments leave every meeting as it was", () => {
  const next = applyDateAssignments(setlists, songs, {});
  assert.deepEqual(
    next.map((sl) => [sl.id, sl.songs.map((s) => s.id)]),
    setlists.map((sl) => [sl.id, sl.songs.map((s) => s.id)])
  );
});

test("an edited date list replaces the bundled dates", () => {
  const id = "lavado";
  assert.deepEqual(assignedDateIds(setlists, id, undefined).sort(), ["2026-09-13", "2026-10-09", "2026-11-15"]);
  const onlyFriday = applyDateAssignments(setlists, songs, { [id]: { dateIds: ["2026-10-09"], groups: [] } });
  assert.equal(onlyFriday.find((sl) => sl.id === "2026-09-13").songs.some((s) => s.id === id), false);
  assert.equal(onlyFriday.find((sl) => sl.id === "2026-10-09").songs.some((s) => s.id === id), true);
});

test("a saved order moves songs and keeps new ones at the end", () => {
  const songs = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(reorderIds(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
  assert.deepEqual(reorderIds(["a", "b"], 1, 1), ["a", "b"]);
  assert.deepEqual(applySongOrder(songs, ["c", "a"]).map((s) => s.id), ["c", "a", "b"]);
  assert.deepEqual(applySongOrder(songs, null).map((s) => s.id), ["a", "b", "c"]);
  assert.deepEqual(parseSongOrders({ "2026-10-16": ["ruido", "confia-en-dios"], bad: "x", empty: [] }), {
    "2026-10-16": ["ruido", "confia-en-dios"]
  });
});
