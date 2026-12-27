import type { Prisma, Address } from "@prisma/client";
import { GuardrailService, check } from "../guardrails/index";
import { eligible, type Filter } from "../dishes/index";
import { travel } from "../../utils/location";
export async function discover(
  t: Prisma.TransactionClient,
  a: Address,
  g: GuardrailService,
  f: Filter,
) {
  const menu = !!f.restaurant_id;
  const rows = await t.restaurant.findMany({
    where: {
      id: f.restaurant_id,
      city: menu ? undefined : (f.city ?? a.city),
      is_open: menu ? undefined : (f.is_open ?? true),
      cuisine: { contains: f.cuisine, mode: "insensitive" },
      price_band: f.price_band,
      rating: { gte: f.min_rating },
    },
    include: { dishes: { orderBy: [{ rating: "desc" }, { id: "asc" }] } },
    orderBy: [{ rating: "desc" }, { id: "asc" }],
  });
  const restaurants = rows.map(({ description, dishes: all, ...r }) => {
    const minutes = travel(r, a);
    const dishes = eligible(all, r, minutes, g, f);
    return {
      ...r,
      dishes: menu || f.full ? dishes : dishes.slice(0, 5),
      eta: dishes.length ? Math.min(...dishes.map((d) => d.eta)) : null,
    };
  });
  if (menu) {
    check(restaurants.length, "Unknown restaurant", 404);
    return restaurants[0];
  }
  return { restaurants: restaurants.filter((r) => r.dishes.length) };
}
