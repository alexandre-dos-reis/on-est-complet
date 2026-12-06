// Lancer avec `npm test` (fuseau forcé à Europe/Paris, comme les vrais utilisateurs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPlanningMonths } from "./format.js";

test("planning : semaines et barre de séjour", () => {
  const stay = { id: "s1", profile_id: "p1", start_date: "2026-03-02", end_date: "2026-03-04" };
  const [march] = buildPlanningMonths(new Date(2026, 2, 15), 0, 1, [stay]);

  // Le 1er mars 2026 est un dimanche : 6 cases vides puis le 1er.
  assert.deepEqual(march.weeks[0].days, [null, null, null, null, null, null, "2026-03-01"]);
  assert.equal(march.weeks[0].lanes.length, 0);

  const [lane] = march.weeks[1].lanes;
  assert.equal(lane.startCol, 0);
  assert.equal(lane.endCol, 2);
  assert.ok(lane.startCap && lane.endCap && lane.showName);
});
