import { db } from "../../config/index";
import { randomBytes } from "node:crypto";
import { GuardrailService, normalize, check } from "../guardrails/index";
import { travel } from "../../utils/location";
import type { Filter } from "../dishes/index";
import { discover } from "../restaurants/index";
import { track, include } from "../orders/index";
import { tick } from "../simulator/index";
import { specs, type Action } from "../mcp/spec";
type Args = Filter & {
  diet?: string;
  allergens?: string[];
  budget?: number;
  dish_id: string;
  quantity?: number;
  replacement_id?: string;
  confirmation_id: string;
  extra_confirmed?: boolean;
  order_id: string;
};
export async function execute(
  userId: string,
  action: Action,
  raw: unknown,
  full = false,
) {
  const f = specs[action].input.parse(raw) as Args;
  if (
    process.env.VERCEL === "1" &&
    (action === "track_order" || action === "cancel_order")
  ) {
    await tick(new Date(), f.order_id, userId);
  }
  return db.$transaction(
    async (t) => {
      const where = { userId };
      if (action === "track_order" || action === "cancel_order")
        return track(t, userId, f.order_id, action === "cancel_order");
      await t.$queryRaw`SELECT "userId" FROM "Cart" WHERE "userId"=${userId} FOR UPDATE`;
      let cart = await t.cart.findUniqueOrThrow({ where });
      const a = await t.address.findUniqueOrThrow({ where }),
        p = await t.userProfile.findUniqueOrThrow({ where });
      const g = new GuardrailService(p, cart, f);
      if (action === "search_restaurants" || action === "get_menu")
        return discover(t, a, g, { ...f, full });
      const mutation = [
        "add_to_cart",
        "update_cart_item",
        "remove_from_cart",
        "set_constraints",
      ].includes(action);
      if (mutation || f.budget || f.diet || f.allergens) {
        cart = await t.cart.update({
          where,
          data: {
            version: { increment: 1 },
            limit: g.limit,
            diets: [...new Set([...cart.diets, ...(f.diet ? [f.diet] : [])])],
            allergens: normalize([...cart.allergens, ...(f.allergens ?? [])]),
          },
        });
      }
      if (f.dish_id) {
        const target = f.replacement_id ?? f.dish_id;
        const key = { userId_dishId: { userId, dishId: f.dish_id } };
        if (action !== "add_to_cart") {
          const removed = await t.cartItem.deleteMany({
            where: key.userId_dishId,
          });
          check(removed.count, "Item not in your cart");
        }
        if (action !== "remove_from_cart") {
          check(
            await t.dish.findUnique({ where: { id: target } }),
            "Unknown dish",
          );
          const quantity = f.quantity ?? 1;
          await t.cartItem.upsert({
            where: { userId_dishId: { userId, dishId: target } },
            create: { userId, dishId: target, quantity },
            update: { quantity: { increment: quantity } },
          });
        }
      }
      const lines = await t.cartItem.findMany({
        where,
        include: { dish: { include: { restaurant: true } } },
        orderBy: { dishId: "asc" },
      });
      const restaurant = lines[0]?.dish.restaurant;
      let total = 0,
        eta = 0;
      const issues = new Set<string>();
      const items = lines.map(
        ({ dishId, quantity, dish: { restaurant: r, ...dish } }) => {
          const issue = g.issue(dish);
          if (issue) issues.add(issue);
          if (!r.is_open) issues.add("Restaurant closed");
          if (r.city !== a.city) issues.add("Outside delivery city");
          if (r.id !== restaurant.id)
            issues.add("Choose dishes from one restaurant");
          if (quantity > 99) issues.add("Quantity exceeds 99");
          total += quantity * dish.price;
          eta = Math.max(eta, dish.prep_minutes + travel(r, a));
          return { dishId, dish, quantity };
        },
      );
      if (g.limit && total > g.limit) issues.add("Over order budget");
      const summary = {
        items,
        total,
        eta,
        issues: [...issues],
        limit: g.limit,
        default_budget: p.budget,
        allergens: g.avoid,
        diets: g.diets,
        restaurant: restaurant?.name,
      };
      if (["view_cart", "remove_from_cart", "set_constraints"].includes(action))
        return summary;
      check(!issues.size, [...issues].join(", "));
      if (mutation) return summary;
      check(items.length, "Empty cart");
      const version = cart.version;
      if (action === "preview_order") {
        const id = randomBytes(32).toString("hex"),
          expires = new Date(Date.now() + 300000);
        await t.orderConfirmation.create({
          data: { id, userId, version, total, expires },
        });
        return {
          ...summary,
          confirmation_id: id,
          expires: expires.toISOString(),
          requires_extra_confirmation: total > 2000,
        };
      }
      check(action === "place_order", "Invalid operation");
      check(total <= 2000 || f.extra_confirmed, "Second approval required");
      const claim = await t.orderConfirmation.updateMany({
        where: {
          id: f.confirmation_id,
          userId,
          version,
          total,
          used: false,
          expires: { gt: new Date() },
        },
        data: { used: true },
      });
      check(claim.count, "Invalid, used or expired preview", 409);
      const order = await t.order.create({
        data: {
          userId,
          restaurantId: restaurant.id,
          total,
          eta,
          destination: { city: a.city, line: a.line, lat: a.lat, lng: a.lng },
          items: {
            create: items.map((i) => ({
              dishId: i.dishId,
              price: i.dish.price,
              quantity: i.quantity,
            })),
          },
          events: { create: { status: "PLACED" } },
        },
        include,
      });
      await t.cartItem.deleteMany({ where });
      await t.cart.update({
        where,
        data: {
          version: { increment: 1 },
          limit: null,
          allergens: [],
          diets: [],
        },
      });
      return order;
    },
    { timeout: 10000 },
  );
}
