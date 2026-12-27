export type Dish = {
  id: string;
  name: string;
  restaurant_id: string;
  veg_type: string;
  jain_friendly: boolean;
  price: number;
  rating: number;
  spice_level: number;
  allergens: string[];
  eta: number;
  restaurant?: string;
  cuisine?: string;
};
export type Restaurant = {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  is_open: boolean;
  eta: number;
  price_band: number;
  dishes: Dish[];
};
export type Cart = {
  items: { dish: Dish; quantity: number }[];
  total: number;
  limit: number | null;
  default_budget: number | null;
  eta: number;
  issues: string[];
  restaurant: string;
  allergens: string[];
  diets: string[];
};
export type Preview = Cart & {
  confirmation_id: string;
  requires_extra_confirmation: boolean;
};
export type Order = Cart & { id: string; status: string };
export type Profile = {
  diet: string;
  allergens: string[];
  city: string;
  budget: number | null;
  line: string;
  lat: number | null;
  lng: number | null;
};
export type Event = {
  delta?: string;
  error?: string;
  tool?: string;
  ok?: boolean;
  args?: object;
  choices?: Dish[];
  preview?: Preview;
};
export async function request(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
) {
  const token = sessionStorage.token;
  const r = await fetch("/api/" + path, {
    method: body === undefined ? "GET" : path === "profile" ? "PUT" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
    signal,
  });
  if (!r.ok) {
    if (r.status === 401 && token) {
      sessionStorage.clear();
      location.reload();
    }
    throw Error((await r.json()).error ?? "Request failed");
  }
  return r;
}
export async function api<T>(path: string, body?: unknown): Promise<T> {
  // Only retry reads. In particular, a lost checkout response does not mean
  // the transaction failed. Never replay a mutation or a confirmation.
  const read =
    (body === undefined && ["profile", "history", "orders"].includes(path)) ||
    /^(catalog|tool)\/(search_restaurants|get_menu)$/.test(path) ||
    (path === "tool/view_cart" && JSON.stringify(body) === "{}");
  if (!read) return (await request(path, body)).json();
  const owner = sessionStorage.token;
  for (const ms of [2000, 4000, 8000, 16000]) {
    const signal = AbortSignal.timeout(ms);
    try {
      return await (await request(path, body, signal)).json();
    } catch (error) {
      if (
        sessionStorage.token !== owner ||
        (!signal.aborted && !(error instanceof TypeError))
      )
        throw error;
    }
  }
  throw new Error("Connection interrupted. Please try again.");
}
export async function stream<T>(
  path: string,
  body: unknown,
  on: (e: T) => void,
  signal?: AbortSignal,
) {
  const reader = (await request(path, body, signal))
    .body!.pipeThrough(new TextDecoderStream())
    .getReader();
  let tail = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const lines = (tail + value).split("\n");
    tail = lines.pop()!;
    for (const line of lines)
      if (line.startsWith("data: ")) on(JSON.parse(line.slice(6)));
  }
}
