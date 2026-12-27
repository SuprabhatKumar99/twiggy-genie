import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
type Result = {
  id: number;
  complete: boolean;
  success: boolean;
  failures: string;
  model: string;
  violations: number;
  items: string;
  answer: string;
};
const read = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8"));
const baseline = read<Result[]>("evals/baseline/results.json");
const retries = read<Result[]>("evals/baseline/retry-results.json");
const old = baseline.map((r) =>
  r.complete ? r : (retries.find((x) => x.id === r.id) ?? r),
);
const rows = read<Result[]>("evals/results.json");
const intents =
  read<{ id: number; text: string; profile: { city: string } }[]>(
    "data/intents.json",
  );
assert.equal(rows.length, 40);
assert.equal(new Set(rows.map((r) => r.id)).size, 40);
assert.equal(new Set(rows.map((r) => r.model)).size, 1);
assert.ok(intents.every((i) => rows.some((r) => r.id === i.id)));
const regressions = rows.filter(
  (r) => !r.success && old.find((x) => x.id === r.id)?.success,
);
const fixed = rows.filter(
  (r) => r.success && !old.find((x) => x.id === r.id)?.success,
);
const esc = (s: string) =>
  s.replaceAll("|", "&#124;").replace(/\s+/g, " ").trim();
const cities = read<
  { city: string; id: string; cuisine: string; is_open: boolean }[]
>("data/restaurants.json").filter((r) => r.is_open);
const dishes =
  read<{ name: string; restaurant_id: string }[]>("data/dishes.json");
const summary = [
  "# Intent comparison",
  "",
  "This table compares one fresh batch with the previous completed outcomes. Only the historical column uses historical retries. This script reads saved results and never changes a grade.",
  "",
  fixed.length +
    " newly passing · " +
    regressions.length +
    " regressions · " +
    rows.filter((r) => !r.complete).length +
    " incomplete",
  "",
  "| ID | City | Request | Earlier outcome | Fresh outcome | Fresh cart |",
  "|---:|---|---|---|---|---|",
  ...intents.map((i) => {
    const before = old.find((r) => r.id === i.id)!;
    const after = rows.find((r) => r.id === i.id)!;
    return [
      i.id,
      i.profile.city,
      esc(i.text),
      before.success ? "Pass" : before.failures,
      after.success ? "Pass" : after.failures,
      esc(after.items) || "Empty",
    ].join(" | ");
  }),
  "",
  "## Availability by city",
  "",
  "Counts cover all dishes at open restaurants in the supplied data, before dietary exclusions. The dessert column counts menus with the Desserts cuisine. The checks below provide context only.",
  "",
  "| City | Open restaurants | Dishes | Dish names containing biryani | Dessert restaurants |",
  "|---|---:|---:|---:|---:|",
  ...[...new Set(cities.map((x) => x.city))].sort().map((city) => {
    const local = cities.filter((x) => x.city === city);
    const menu = dishes.filter((d) =>
      local.some((r) => r.id === d.restaurant_id),
    );
    return [
      city,
      local.length,
      menu.length,
      menu.filter((d) => /biryani/i.test(d.name)).length,
      local.filter((r) => r.cuisine === "Desserts").length,
    ].join(" | ");
  }),
  "",
  "## Responses that did not pass",
  "",
  ...rows
    .filter((r) => !r.success)
    .map(
      (r) =>
        "- **" +
        r.id +
        "** (" +
        r.failures +
        ") " +
        esc(r.answer || "No response text."),
    ),
  "",
];
writeFileSync("evals/comparison.md", summary.join("\n"));
console.log({
  fixed: fixed.map((r) => r.id),
  regressions: regressions.map((r) => r.id),
});
