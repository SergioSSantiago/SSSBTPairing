import assert from "node:assert/strict";
import test from "node:test";
import { applyStat, emptyStats, readStats } from "./stats.js";

test("counters only move for the three public events", () => {
  const start = emptyStats();
  assert.deepEqual(applyStat(start, "visits"), { visits: 1, paired: 0, confirmed: 0 });
  assert.deepEqual(applyStat(start, "paired"), { visits: 0, paired: 1, confirmed: 0 });
  assert.deepEqual(applyStat(start, "confirmed"), { visits: 0, paired: 0, confirmed: 1 });
  assert.equal(applyStat(start, "other"), null);
});

test("stored numbers stay non-negative integers", () => {
  assert.deepEqual(readStats({ visits: 4, paired: -1, confirmed: 1.5, extra: 9 }), {
    visits: 4,
    paired: 0,
    confirmed: 0,
  });
});
