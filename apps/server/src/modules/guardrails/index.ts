import type { Dish, Cart, UserProfile } from "@prisma/client";

export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function check(x: unknown, message: string, status = 400): asserts x {
  if (!x) throw new Problem(message, status);
}
const aliases: Record<string, string> = {
  peanuts: "peanut",
  groundnut: "peanut",
  groundnuts: "peanut",
  milk: "dairy",
  lactose: "dairy",
  eggs: "egg",
  soya: "soy",
  treenuts: "tree_nut",
  treenut: "tree_nut",
  almonds: "tree_nut",
  walnuts: "tree_nut",
  walnut: "tree_nut",
  cashews: "tree_nut",
  pistachio: "tree_nut",
  pistachios: "tree_nut",
  hazelnuts: "tree_nut",
  shrimps: "shellfish",
  cashew: "tree_nut",
  almond: "tree_nut",
  wheat: "gluten",
  shrimp: "shellfish",
  prawn: "shellfish",
  prawns: "shellfish",
};
export function normalize(values: string[]) {
  return [
    ...new Set(
      values.flatMap((x) => {
        let k = x.toLowerCase().replace(/[ _-]/g, "");
        if (k === "nuts" || k === "nut") return ["peanut", "tree_nut"];
        let a = aliases[k] ?? k;
        check(
          [
            "peanut",
            "tree_nut",
            "shellfish",
            "dairy",
            "egg",
            "gluten",
            "soy",
          ].includes(a),
          "Unsupported allergen. Choose peanut, tree nut, shellfish, dairy, egg, gluten or soy.",
        );
        return a;
      }),
    ),
  ];
}
export class GuardrailService {
  diets: string[];
  avoid: string[];
  limit: number | null;
  constructor(
    profile: UserProfile,
    cart: Cart,
    extra: { diet?: string; allergens?: string[]; budget?: number } = {},
  ) {
    this.diets = [
      ...new Set([
        profile.diet,
        ...cart.diets,
        ...(extra.diet ? [extra.diet] : []),
      ]),
    ];
    this.avoid = normalize([
      ...profile.allergens,
      ...cart.allergens,
      ...(extra.allergens ?? []),
    ]);
    this.limit = extra.budget
      ? Math.min(extra.budget, cart.limit ?? Infinity)
      : cart.limit;
  }
  issue(d: Dish) {
    if (
      d.allergens.some((a) => this.avoid.includes(a)) ||
      (d.veg_type === "egg" && this.avoid.includes("egg"))
    )
      return "Allergen conflict";
    if (
      !this.diets.every(
        (p) =>
          p === "nonveg" ||
          (p === "eggetarian"
            ? d.veg_type !== "nonveg"
            : d.veg_type === "veg" && (p !== "jain" || d.jain_friendly)),
      )
    )
      return "Diet conflict";
    if (this.limit && d.price > this.limit) return "Over order budget";
  }
}
