import { motion } from "motion/react";
import { Check, Minus, Plus, Clock3 } from "lucide-react";
import type { Dish, Restaurant, Order } from "./api";
import { states } from "@twiggy/shared";
export const cuisines = [
  "South Indian",
  "Chinese",
  "Biryani",
  "Street Food",
  "Healthy",
  "Desserts",
  "North Indian",
  "Seafood",
];
export const photo = (c: string) => ({
  backgroundPosition:
    (Math.max(0, cuisines.indexOf(c)) % 3) * 50 +
    "% " +
    [0, 47.5, 100][Math.floor(Math.max(0, cuisines.indexOf(c)) / 3)] +
    "%",
});
export const money = (n: number) => "₹" + n.toLocaleString("en-IN");
export function DishCard({
  d,
  c,
  available,
  busy,
  quantity,
  change,
  add,
}: {
  d: Dish;
  c: string;
  available: boolean;
  busy: boolean;
  quantity: number;
  change: (value: number) => void;
  add: () => void;
}) {
  return (
    <article className="dish">
      <div>
        <small>
          {d.veg_type === "veg"
            ? "🟢 Veg"
            : d.veg_type === "egg"
              ? "🟡 Egg"
              : "🔴 Non-veg"}{" "}
          {d.jain_friendly && " · Jain"} · ★ {d.rating}
        </small>
        <h3>{d.name}</h3>
        <p>{d.restaurant}</p>
        <p>
          Spice {d.spice_level}/5 · {d.eta} min
        </p>
        <p>Allergens · {d.allergens.join(", ") || "None listed"}</p>
        <strong>{money(d.price)}</strong>
      </div>
      <div className="actions">
        <div
          className="photo thumb"
          title={c + " cuisine illustration"}
          style={photo(c)}
        />
        <div className="step">
          <button
            aria-label="Decrease"
            onClick={() => change(Math.max(1, quantity - 1))}
          >
            <Minus />
          </button>
          {quantity}
          <button
            aria-label="Increase"
            onClick={() => change(Math.min(99, quantity + 1))}
          >
            <Plus />
          </button>
        </div>
        <button className="primary" disabled={!available || busy} onClick={add}>
          Add to cart
        </button>
      </div>
    </article>
  );
}
export function Tracking({
  order,
  busy,
  cancel,
}: {
  order: Order;
  busy: boolean;
  cancel: () => void;
}) {
  return (
    <div className="panel" aria-live="polite">
      <small>Order #{order.id.slice(0, 8)}</small>
      <h2>{order.status.replaceAll("_", " ")}</h2>
      <p>
        {money(order.total)} · Estimated {order.eta} min
      </p>
      {order.items.map((i) => (
        <p key={i.dish.id}>
          {i.quantity} × {i.dish.name}
        </p>
      ))}
      {order.status !== "CANCELLED" &&
        states.map((s, i) => (
          <motion.div
            layout
            key={s}
            className={
              "state " + (i <= states.indexOf(order.status) ? "done" : "")
            }
          >
            <Check />
            {s.replaceAll("_", " ")}
          </motion.div>
        ))}
      {["PLACED", "ACCEPTED"].includes(order.status) && (
        <button className="chip" disabled={busy} onClick={cancel}>
          Cancel order
        </button>
      )}
    </div>
  );
}
export function Restaurants({
  restaurants,
  loading,
  open,
}: {
  restaurants: Restaurant[];
  loading: boolean;
  open: (r: Restaurant) => void;
}) {
  return (
    <div className="cards" aria-busy={loading}>
      {restaurants.map((r) => (
        <button key={r.id} className="card" onClick={() => open(r)}>
          <div className="photo" style={photo(r.cuisine)}>
            <span>
              <Clock3 size={15} />
              {r.is_open ? r.eta + " min" : "Closed"}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <h3>{r.name}</h3>
            <b>★ {r.rating}</b>
          </div>
          <p>
            {r.cuisine} · {"₹".repeat(r.price_band)}
          </p>
        </button>
      ))}
      {!restaurants.length && (
        <p>
          {loading
            ? "Finding restaurants…"
            : "No matches. Try another cuisine or delivery time."}
        </p>
      )}
    </div>
  );
}
