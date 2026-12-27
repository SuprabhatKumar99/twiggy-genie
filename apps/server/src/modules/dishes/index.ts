import type { Dish, Restaurant } from "@prisma/client";
import type { GuardrailService } from "../guardrails/index";
export type Filter = {
  full?: boolean;
  restaurant_id?: string;
  city?: string;
  cuisine?: string;
  is_open?: boolean;
  price_band?: number;
  q?: string;
  min_rating?: number;
  max_price?: number;
  max_eta?: number;
  min_spice?: number;
  max_spice?: number;
  jain_friendly?: boolean;
};
export function eligible(
  all: Dish[],
  r: Pick<Restaurant, "name" | "cuisine">,
  minutes: number,
  g: GuardrailService,
  f: Filter,
) {
  const query = f.q?.trim().toLowerCase() ?? "";
  return all
    .map((d) => ({ ...d, eta: d.prep_minutes + minutes }))
    .filter(
      (d) =>
        !g.issue(d) &&
        (!f.jain_friendly || d.jain_friendly) &&
        d.price <= (f.max_price ?? Infinity) &&
        d.rating >= (f.min_rating ?? 0) &&
        d.eta <= (f.max_eta ?? Infinity) &&
        d.spice_level >= (f.min_spice ?? 0) &&
        d.spice_level <= (f.max_spice ?? 5) &&
        [r.name, r.cuisine, d.name].join(" ").toLowerCase().includes(query),
    );
}
