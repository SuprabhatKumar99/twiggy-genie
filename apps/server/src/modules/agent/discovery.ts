// A fragment with no referent must not authorize the model to edit a cart.
// Leave normal dish names, cuisines and concrete preferences to Gemini.
export function missingDetail(
  text: string,
  empty: boolean,
  hasHistory: boolean,
) {
  const words = text
    .toLowerCase()
    .replace(/[.,!?]/g, " ")
    .trim()
    .split(/\s+/);
  const fragment = words.join(" ");
  if (
    empty &&
    /^(?:please )?(?:make|change|set|increase|reduce) (?:it|that|this|the quantity)(?: to)? (?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)(?: please)?$/.test(
      fragment,
    )
  )
    return "The cart is empty. Ask which dish the quantity should apply to.";
  const vague = new Set(
    "i would like want need get me some a an to eat food order send bring suggest recommend please anything something nice great tasty delicious good yummy best meal dinner lunch breakfast snack hungry am very really for today now".split(
      " ",
    ),
  );
  if (!hasHistory && empty && words.every((word) => vague.has(word)))
    return "There is no actionable food preference. Ask which cuisine or dish the customer would like.";
}

// These are hints for a read-only search. Only Gemini can request a mutation.
export function initialSearch(text: string, restricted: boolean) {
  const t = text.toLowerCase().trim();
  if (/\b(swap|remove|replace|cancel|track|instead|except|not)\b/.test(t))
    return;
  const filters: Record<string, string | number> = {};
  const minutes = t.match(/\b(?:in|within|under)\s+(\d+)\s*min/);
  if (minutes)
    filters.max_eta =
      Number(minutes[1]) - Number(minutes[0].startsWith("under"));
  if (/\bspicy\b/.test(t) && !/\b(less|mildly|avoid|no) spicy\b/.test(t))
    filters.min_spice = 4;
  if (/\b(desserts?|sweets?|mithai)\b/.test(t)) filters.cuisine = "Desserts";
  else if (/\bchinese\b/.test(t)) filters.cuisine = "Chinese";
  else {
    const portions = t.match(
      /^([a-z][a-z -]{2,55}) for (?:one|two|three|four|five|six|\d+)[.!]?$/,
    );
    if (portions)
      filters.q = portions[1].replace(/^(?:get me |order |please add )/, "");
  }
  if (
    Object.keys(filters).length ||
    (restricted && /\b(food|meal|breakfast|lunch|dinner|snack)\b/.test(t))
  )
    return filters;
}

type Candidate = {
  name: string;
  rating: number;
  eta: number;
  price: number;
  id: string;
};

// A singular meal request needs a top pick. Keep comparisons, price sorting
// and browsing requests open-ended. Explicit MCP searches always return the
// normal shortlist even after the first recommendation.
export function initialRecommendations<T>(text: string, choices: T[]) {
  const singular =
    /\b(a|an|one|single)\s+(?:[\w-]+\s+){0,3}(breakfast|lunch|dinner|snack|meal|dessert|sweet|dish)\b/i.test(
      text,
    );
  const browse =
    /\b(browse|options?|compare|choose between|cheapest|least expensive|fastest|cheaper|list|show|alternatives?|suggestions?|or|and|lowest|highest)\b/i.test(
      text,
    );
  if (!singular || browse || choices.length < 2) return { choices };
  return { choices: choices.slice(0, 1), moreChoicesAvailable: true };
}

// MCP results arrive grouped by restaurant. Compare dishes before truncating,
// so the first few restaurants don't occupy the entire recommendation list.
export function shortlist<T extends Candidate>(choices: T[]) {
  const score = (dish: T) => dish.rating - dish.eta / 50;
  const sorted = [...choices].sort(
    (a, b) =>
      score(b) - score(a) || a.price - b.price || a.id.localeCompare(b.id),
  );
  const seen = new Set<string>();
  const distinct: T[] = [],
    variants: T[] = [];
  for (const dish of sorted) {
    const name = dish.name
      .toLowerCase()
      .replace(/\s*\((regular|large|combo|special)\)$/, "");
    (seen.has(name) ? variants : distinct).push(dish);
    seen.add(name);
  }
  return [...distinct, ...variants].slice(0, 16);
}

export const orderingPolicy = `
The current cart and any initial search are live MCP results. The search already applies all current cart restrictions. Never repeat those constraints or the same search. Check the user's request against the choices. If moreChoicesAvailable is true, you have a single top pick. Search for more options if it is unsuitable. If necessary refine the search using dish names in q, not the restaurant cuisine. Never claim a dish is absent from just a broad shortlist.
For an ordering request, a meal type with concrete diet, allergy, price or taste requirements is enough to prepare a reversible cart. A short noun phrase can be a meal request. Do not require a specific dish name or ask for another preference when a suitable match is available. The choices are ranked by rating and delivery time. Take the first match satisfying every requirement and call add_to_cart immediately. For a named dish only add the named dish, using one serving per person unless otherwise specified. Never add alternatives without approval. Never add anything for browsing-only requests.
When the cart is empty and a quantity has no referent, ask which item to change. When there is no usable constraint or dish, ask for one preference. Phrase clarifications as a direct question ending in ?. If a requested food conflicts with an allergy or diet, explicitly explain the conflict. If no eligible item exists, explain what is unavailable and ask about a safe alternative. Keep the cart unchanged in these cases.
`;
