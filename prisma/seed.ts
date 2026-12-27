import { db } from "../apps/server/src/config/index";
import { readFileSync } from "node:fs";
import type { Restaurant, Dish } from "@prisma/client";
const read = (name: string) =>
  JSON.parse(readFileSync("data/" + name + ".json", "utf8"));
const restaurants: Restaurant[] = read("restaurants"),
  dishes: Dish[] = read("dishes");
if (
  new Set(restaurants.map((r) => r.id)).size !== 120 ||
  new Set(dishes.map((d) => d.id)).size !== 3000 ||
  restaurants.some(
    (r) => dishes.filter((d) => d.restaurant_id === r.id).length !== 25,
  )
)
  throw Error("Dataset mismatch");
await db.$transaction(
  async (t) => {
    await t.restaurant.createMany({ data: restaurants, skipDuplicates: true });
    await t.dish.createMany({ data: dishes, skipDuplicates: true });
  },
  { maxWait: 30000, timeout: 90000 },
);
console.log(
  await db.restaurant.count(),
  await db.dish.count(),
  read("intents").length,
);
await db.$disconnect();
