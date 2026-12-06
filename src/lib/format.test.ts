// Lancer avec `npm test` (fuseau forcé à Europe/Paris, comme les vrais utilisateurs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPlanningMonths, getDatesBetween } from "./format.ts";
import type { Stay } from "./types.ts";

test("planning : semaines et barre de séjour", () => {
  const stay = { id: "s1", profile_id: "p1", start_date: "2026-03-02", end_date: "2026-03-04" } as Stay;
  const [march] = buildPlanningMonths(new Date(2026, 2, 15), 0, 1, [stay]);

  // Le 1er mars 2026 est un dimanche : 6 cases vides puis le 1er.
  assert.deepEqual(march.weeks[0].days, [null, null, null, null, null, null, "2026-03-01"]);
  assert.equal(march.weeks[0].lanes.length, 0);

  const [lane] = march.weeks[1].lanes;
  assert.equal(lane.startCol, 0);
  assert.equal(lane.endCol, 2);
  assert.ok(lane.startCap && lane.endCap && lane.showName);
});

test("repas : les dates du séjour ne sont pas décalées (heure de Paris)", () => {
  assert.deepEqual(getDatesBetween("2026-03-01", "2026-03-03"), ["2026-03-01", "2026-03-02", "2026-03-03"]);
  assert.deepEqual(getDatesBetween("2026-07-14", "2026-07-15"), ["2026-07-14", "2026-07-15"]);
  // Passage à l'heure d'été (29 mars 2026).
  assert.deepEqual(getDatesBetween("2026-03-28", "2026-03-30"), ["2026-03-28", "2026-03-29", "2026-03-30"]);
});
