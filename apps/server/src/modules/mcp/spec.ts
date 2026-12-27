import { z } from "zod";
import { diet, city, allergens, money } from "@twiggy/shared";
const dish_id = z.string().regex(/^D\d{4}$/),
  restaurant_id = z.string().regex(/^R\d{3}$/),
  quantity = z.number().int().min(1).max(99),
  order_id = z.uuid();
const constraints = {
  diet: diet.optional(),
  allergens: allergens.optional(),
  budget: money.optional(),
};
export const filters = {
  ...constraints,
  q: z.string().max(100).optional(),
  max_price: money.optional(),
  min_rating: z.number().min(0).max(5).optional(),
  max_eta: money.optional(),
  min_spice: z.number().int().min(0).max(5).optional(),
  max_spice: z.number().int().min(0).max(5).optional(),
  jain_friendly: z.boolean().optional(),
};
const dish = z
  .object({
    id: z.string(),
    restaurant_id: z.string(),
    name: z.string(),
    price: z.number(),
    veg_type: z.string(),
    jain_friendly: z.boolean(),
    spice_level: z.number(),
    rating: z.number(),
    prep_minutes: z.number(),
    allergens: z.array(z.string()),
    eta: z.number(),
  })
  .passthrough();
const item = z
  .object({ dishId: z.string(), quantity, dish: dish.omit({ eta: true }) })
  .passthrough();
const cart = z
  .object({
    items: z.array(item),
    total: z.number(),
    eta: z.number(),
    limit: z.number().nullable(),
    default_budget: z.number().nullable(),
    issues: z.array(z.string()),
    allergens: z.array(z.string()),
    diets: z.array(z.string()),
  })
  .passthrough();
const order = z
  .object({
    id: order_id,
    status: z.string(),
    events: z.array(
      z.object({ status: z.string(), at: z.string() }).passthrough(),
    ),
    items: z.array(item),
    total: z.number(),
    eta: z.number(),
  })
  .passthrough();
function def(description: string, input: z.ZodRawShape, output: z.ZodObject) {
  return { description, input: z.strictObject(input), output };
}
export const specs = {
  search_restaurants: def(
    "Find restaurants with matching dishes. Prices in INR, ETA minutes, spice 0-5. Defaults to open in profile city.",
    {
      ...filters,
      city: city.optional(),
      cuisine: z.string().max(60).optional(),
      is_open: z.boolean().optional(),
      price_band: z.number().int().min(1).max(4).optional(),
    },
    z.object({
      restaurants: z.array(
        z
          .object({
            id: z.string(),
            name: z.string(),
            is_open: z.boolean(),
            city: z.string(),
            rating: z.number(),
            eta: z.number().nullable(),
            cuisine: z.string(),
            dishes: z.array(dish),
          })
          .passthrough(),
      ),
    }),
  ),
  get_menu: def(
    "Eligible dishes for a restaurant ID.",
    { restaurant_id, ...filters },
    z
      .object({ dishes: z.array(dish), name: z.string(), is_open: z.boolean() })
      .passthrough(),
  ),
  add_to_cart: def(
    "Increment quantity, default 1. Pass all explicit constraints. One restaurant per cart.",
    { dish_id, quantity: quantity.optional(), ...constraints },
    cart,
  ),
  update_cart_item: def(
    "Set absolute quantity or atomically replace with replacement_id.",
    { dish_id, quantity, replacement_id: dish_id.optional() },
    cart,
  ),
  remove_from_cart: def("Remove one line.", { dish_id }, cart),
  view_cart: def("Read items, restrictions and total.", {}, cart),
  set_constraints: def(
    "Tighten current order restrictions before selecting food. Cannot loosen.",
    constraints,
    cart,
  ),
  preview_order: def(
    "Check cart and issue five minute confirmation. Show user exact items and total.",
    constraints,
    cart.extend({
      confirmation_id: z.string(),
      requires_extra_confirmation: z.boolean(),
    }),
  ),
  place_order: def(
    "Only after explicit approval of preview. Above INR 2000 obtain second approval.",
    {
      confirmation_id: z.string().min(1).max(128),
      extra_confirmed: z.boolean().optional(),
    },
    order,
  ),
  track_order: def("Read own order and timeline.", { order_id }, order),
  cancel_order: def(
    "Cancel only after explicit request while PLACED or ACCEPTED.",
    { order_id },
    order,
  ),
};
export type Action = keyof typeof specs;
