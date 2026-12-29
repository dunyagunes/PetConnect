import { test } from "node:test";
import assert from "node:assert/strict";
import { timeline } from "../src/features/dashboard/timeline.ts";
test("Panel, gece yarısında Türkiye saatini ve boş günleri korur", () => {
  const graph = timeline(new Date("2026-01-01T21:03:00Z"));
  assert.equal(graph.start, "2025-12-04T00:00:00+03:00");
  assert.equal(graph.data().length, 30);
  assert.ok(graph.data().every((d) => !d.value));
  graph.add([
    { created_at: "2026-01-01T20:59:59Z" },
    { created_at: "2026-01-01T21:00:00Z" },
  ]);
  graph.add([
    { created_at: "2026-01-01T21:02:00Z" },
    { created_at: "2026-01-01T23:00:00Z" },
  ]);
  assert.deepEqual(
    graph
      .data()
      .slice(-3)
      .map((d) => d.value),
    [0, 1, 2],
  );
});
test("Yedi ve otuz günlük toplamlar ayrı hesaplanır", () => {
  const graph = timeline(new Date("2026-05-31T10:00:00Z"));
  graph.add(
    ["01", "02", "24", "25", "31"].map((day) => ({
      created_at: "2026-05-" + day + "T11:00:00+03:00",
    })),
  );
  const total = (period: number) =>
    graph
      .data()
      .slice(-period)
      .reduce((s, d) => s + d.value, 0);
  assert.deepEqual([total(7), total(30)], [2, 4]);
});
