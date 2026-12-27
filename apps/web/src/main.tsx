import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  ArrowRight,
  MapPin,
  Sparkles,
  ShoppingBag,
  Plus,
  Minus,
  X,
  Utensils,
  LoaderCircle,
  ChevronDown,
  UserRound,
} from "lucide-react";
import { cities, diets } from "@twiggy/shared";
import {
  api,
  stream,
  type Profile,
  type Dish,
  type Restaurant,
  type Order,
  type Cart,
  type Preview,
  type Event,
} from "./api";
import "@fontsource-variable/dm-sans";
import "./style.css";
import {
  cuisines,
  photo,
  money,
  Restaurants,
  Tracking,
  DishCard,
} from "./Commerce";
const prompts = [
  "Spicy veg under ₹300",
  "A light Jain lunch",
  "Something sweet",
];
const initial: Profile = {
  city: "Bengaluru",
  diet: "nonveg",
  line: "",
  allergens: [],
  budget: null,
  lat: null,
  lng: null,
};
type Msg = { role: string; text: string; events?: Event[] };
function App() {
  const [page, setPage] = useState("Home"),
    [profile, setProfile] = useState(initial),
    [profileReady, setProfileReady] = useState(false),
    [restaurants, setRows] = useState<Restaurant[]>([]),
    [menu, setMenu] = useState<Restaurant>(),
    [cart, setCart] = useState<Cart>(),
    [preview, setPreview] = useState<Preview>(),
    [extra, setExtra] = useState(false),
    [order, setOrder] = useState<Order>(),
    [orders, setOrders] = useState<Order[]>([]),
    [modal, setModal] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(false),
    [text, setText] = useState(""),
    [messages, setMessages] = useState<Msg[]>([]),
    [filter, setFilter] = useState<Record<string, string>>({}),
    [qty, setQty] = useState<Record<string, number>>({}),
    [signed, setSigned] = useState(!!sessionStorage.token);
  const dialog = useRef<HTMLDialogElement>(null),
    end = useRef<HTMLDivElement>(null);
  const tool = <T,>(name: string, args = {}) => api<T>("tool/" + name, args);
  const fail = (e: Error) => setError(e.message);
  const cartRevision = useRef(0);
  const refresh = async () => {
    const revision = ++cartRevision.current;
    const snapshot = await tool<Cart>("view_cart");
    if (revision === cartRevision.current) setCart(snapshot);
  };
  async function act(fn: () => Promise<void>) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      fail(e as Error);
    } finally {
      setBusy(false);
    }
  }
  function requireLogin() {
    if (!signed) setModal("Sign up");
    return signed;
  }
  function go(to: string) {
    if (["Genie", "Profile", "Orders"].includes(to) && !requireLogin()) return;
    setPage(to);
    setModal("");
    setError("");
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (signed) {
      api<Profile>("profile")
        .then((saved) => {
          setProfile(saved);
          setProfileReady(true);
        })
        .catch(fail);
      refresh().catch(fail);
      api<Msg[]>("history")
        .then((saved) =>
          setMessages((current) => (current.length ? current : saved)),
        )
        .catch(fail);
    }
  }, [signed]);
  useEffect(() => {
    if (!signed || !["Orders", "Profile"].includes(page)) return;
    let active = true;
    api<Order[]>("orders")
      .then((rows) => {
        if (active) setOrders(rows);
      })
      .catch((e) => {
        if (active) fail(e);
      });
    return () => {
      active = false;
    };
  }, [page, signed, order?.status]);
  useEffect(() => {
    if (!order || ["CANCELLED", "DELIVERED"].includes(order.status)) return;
    const ctrl = new AbortController();
    stream<Order>(
      "orders/" + order.id + "/events",
      undefined,
      (next) => {
        if (!ctrl.signal.aborted)
          setOrder((previous) =>
            previous?.id === next.id &&
            !["CANCELLED", "DELIVERED"].includes(previous.status)
              ? next
              : previous,
          );
      },
      ctrl.signal,
    ).catch((e) => {
      if (!ctrl.signal.aborted) fail(e);
    });
    return () => ctrl.abort();
  }, [order?.id, order?.status === "CANCELLED"]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);
  useEffect(() => {
    let live = true;
    if ((signed && !profileReady) || !["Home", "Discover"].includes(page))
      return;
    const filters = page === "Discover" ? filter : {};
    const args: Record<string, unknown> = { city: profile.city };
    for (const [k, v] of Object.entries(filters))
      if (v)
        args[k] = ["q", "diet", "cuisine"].includes(k)
          ? v
          : k === "is_open"
            ? v === "open"
            : Number(v);
    setLoading(true);
    const timer = window.setTimeout(
      () => {
        api<{ restaurants: Restaurant[] }>(
          (signed ? "tool/" : "catalog/") + "search_restaurants",
          args,
        )
          .then((x) => {
            if (live) setRows(x.restaurants);
          })
          .catch((e) => {
            if (live) fail(e);
          })
          .finally(() => {
            if (live) setLoading(false);
          });
      },
      page === "Discover" ? 180 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      live = false;
    };
  }, [profile, profileReady, page, filter, signed, cart?.limit]);
  function discover(cuisine = "") {
    setFilter({ cuisine });
    go("Discover");
  }
  function open(r: Restaurant) {
    act(async () => {
      setMenu(
        await api<Restaurant>((signed ? "tool/" : "catalog/") + "get_menu", {
          restaurant_id: r.id,
        }),
      );
      go("Menu");
    });
  }
  function clearPreview() {
    setPreview(undefined);
    setExtra(false);
  }
  function mutate(name: string, args: object) {
    if (requireLogin())
      act(async () => {
        ++cartRevision.current;
        setCart(await tool<Cart>(name, args));
        clearPreview();
        if (page !== "Genie") setModal("Cart");
      });
  }
  function send(message: string) {
    if (!message.trim()) return;
    setText(message);
    if (!requireLogin()) return;
    go("Genie");
    act(async () => {
      clearPreview();
      setText("");
      const before = [...messages, { role: "user", text: message }];
      const reply: Msg = { role: "model", text: "", events: [] };
      setMessages([...before, reply]);
      try {
        await stream<Event>("chat", { text: message }, (e) => {
          if (e.error) setError(e.error);
          if (e.delta) reply.text += e.delta;
          if (e.tool || e.choices) reply.events!.push(e);
          if (
            e.tool &&
            e.ok &&
            [
              "add_to_cart",
              "update_cart_item",
              "remove_from_cart",
              "set_constraints",
            ].includes(e.tool)
          ) {
            clearPreview();
            refresh().catch(fail);
          }
          if (e.preview) {
            setPreview(e.preview);
            setExtra(false);
          }
          setMessages([...before, { ...reply }]);
        });
      } finally {
        await refresh();
      }
    });
  }
  function checkout() {
    if (preview?.requires_extra_confirmation && !extra) {
      setExtra(true);
      return;
    }
    act(async () => {
      if (!preview) {
        const next = await tool<Preview>("preview_order");
        setPreview(next);
        setCart(next);
        setExtra(false);
        return;
      }
      const placed = await tool<Order>("place_order", {
        confirmation_id: preview.confirmation_id,
        extra_confirmed: extra,
      }).catch((e) => {
        clearPreview();
        throw e;
      });
      clearPreview();
      setOrder(placed);
      go("Orders");
      refresh().catch(fail);
    });
  }
  const composer = (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        send(text);
      }}
    >
      <Sparkles className="accent" />
      <input
        aria-label="Ask Genie"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="What are you craving?"
        maxLength={1200}
        required
      />
      <button className="primary" disabled={busy} aria-label="Ask Genie">
        {busy ? (
          <LoaderCircle className="animate-spin" />
        ) : (
          <>
            <span>Ask Genie</span>
            <ArrowRight size={18} />
          </>
        )}
      </button>
    </form>
  );
  const chips = (
    <div className="flex gap-2 flex-wrap">
      {prompts.map((p) => (
        <button
          className="chip"
          key={p}
          disabled={busy}
          onClick={() => send(p)}
        >
          {p}
        </button>
      ))}
    </div>
  );
  const dish = (d: Dish, c: string, available = true) => (
    <DishCard
      key={d.id}
      d={d}
      c={c}
      available={available}
      busy={busy}
      quantity={qty[d.id] ?? 1}
      change={(value) => setQty({ ...qty, [d.id]: value })}
      add={() =>
        mutate("add_to_cart", { dish_id: d.id, quantity: qty[d.id] ?? 1 })
      }
    />
  );
  const tracking = order && (
    <Tracking
      order={order}
      busy={busy}
      cancel={() =>
        act(async () =>
          setOrder(await tool<Order>("cancel_order", { order_id: order.id })),
        )
      }
    />
  );
  const basket = (
    <aside className="panel">
      <h2>Your cart</h2>
      <p>
        {profile.city} · {profile.diet}
      </p>
      {cart && (
        <>
          <p>{cart.restaurant}</p>
          {cart.items.map(({ dish: d, quantity: q }) => (
            <div key={d.id} className="line">
              <strong>{d.name}</strong>
              <div className="flex items-center justify-between">
                <div className="step">
                  {[-1, 1].map((n) => (
                    <React.Fragment key={n}>
                      <button
                        disabled={busy}
                        aria-label={n === 1 ? "Add one" : "Remove one"}
                        onClick={() =>
                          mutate(
                            q + n ? "update_cart_item" : "remove_from_cart",
                            q + n
                              ? { dish_id: d.id, quantity: q + n }
                              : { dish_id: d.id },
                          )
                        }
                      >
                        {n === 1 ? <Plus /> : <Minus />}
                      </button>
                      {n === -1 && q}
                    </React.Fragment>
                  ))}
                </div>
                {money(q * d.price)}
                <button
                  aria-label="Remove item"
                  disabled={busy}
                  onClick={() => mutate("remove_from_cart", { dish_id: d.id })}
                >
                  <X />
                </button>
              </div>
            </div>
          ))}
          {!cart.items.length ? (
            <p>Choose a dish or ask Genie for a suggestion.</p>
          ) : (
            <>
              <h3>Total · {money(cart.total)}</h3>
              <p>
                {cart.eta} min to {profile.line || profile.city}
              </p>
            </>
          )}
          <p>
            {cart.limit ? "Order limit" : "Preferred budget"} ·{" "}
            {cart.limit || cart.default_budget
              ? money(cart.limit ?? cart.default_budget!)
              : "None"}{" "}
            {cart.default_budget && cart.total > cart.default_budget
              ? " · Above preference"
              : ""}
          </p>
          <p>
            Diet · {[...new Set(cart.diets)].join(", ")}
            {cart.allergens.length
              ? " · Avoid " + cart.allergens.join(", ")
              : ""}
          </p>
          {cart.issues.map((i) => (
            <p key={i} className="accent">
              {i}
            </p>
          ))}
          {preview && (
            <div className="review">
              <strong>Review your order</strong>
              {preview.items.map((i) => (
                <p key={i.dish.id}>
                  {i.quantity} × {i.dish.name}
                </p>
              ))}
              <b>
                {money(preview.total)} · {preview.eta} min
              </b>
              {preview.requires_extra_confirmation && (
                <p>Above ₹2,000. Two approvals required.</p>
              )}
            </div>
          )}
          {!!cart.items.length && (
            <button
              className="primary w-full"
              disabled={busy || !!cart.issues.length}
              onClick={checkout}
            >
              {extra
                ? "Confirm again · " + money(cart.total)
                : preview
                  ? "Yes, place order"
                  : "Review order"}
            </button>
          )}
          {preview && <button onClick={clearPreview}>Dismiss preview</button>}
          <button
            disabled={busy}
            className="chip"
            onClick={() => {
              if (confirm("Clear this cart, order limits and chat history?"))
                act(async () => {
                  await api("reset", {});
                  setMessages([]);
                  clearPreview();
                  await refresh();
                });
            }}
          >
            Start fresh
          </button>
        </>
      )}
    </aside>
  );
  const cards = (
    <Restaurants
      restaurants={restaurants.slice(0, page === "Home" ? 4 : undefined)}
      loading={loading}
      open={open}
    />
  );
  const profileForm = (mode: string) => (
    <form
      className="fields"
      onSubmit={(e) => {
        e.preventDefault();
        const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<
          string,
          string
        >;
        const { email, password, ...rest } = v;
        const fields = {
          ...rest,
          allergens:
            v.allergens
              ?.split(",")
              .map((x) => x.trim())
              .filter(Boolean) ?? [],
          budget: v.budget ? Number(v.budget) : null,
        };
        act(async () => {
          if (mode === "Profile") {
            setProfile(
              await api<Profile>("profile", {
                ...fields,
                lat: v.lat ? Number(v.lat) : null,
                lng: v.lng ? Number(v.lng) : null,
              }),
            );
            clearPreview();
            await refresh();
            go("Home");
          } else {
            const result = await api<{ token: string }>(
              mode === "Login" ? "login" : "register",
              mode === "Login"
                ? { email, password }
                : { email, password, ...fields },
            );
            sessionStorage.token = result.token;
            setSigned(true);
            setModal("");
            setPage(text ? "Genie" : "Home");
          }
        });
      }}
    >
      {mode !== "Profile" && (
        <>
          <label>
            Email
            <input type="email" name="email" required />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              placeholder="At least 10 characters"
              minLength={10}
              required
            />
          </label>
        </>
      )}
      {mode !== "Login" && (
        <>
          <label>
            Delivery city
            <select name="city" defaultValue={profile.city}>
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Diet
            <select name="diet" defaultValue={profile.diet}>
              {diets.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Allergens, separated by commas
            <input
              name="allergens"
              placeholder="peanut, dairy"
              defaultValue={profile.allergens.join(", ")}
            />
          </label>
          <label>
            Default budget (₹)
            <input
              type="number"
              name="budget"
              min="1"
              defaultValue={profile.budget ?? ""}
            />
          </label>
        </>
      )}
      {mode === "Profile" && (
        <>
          <label>
            Address
            <input name="line" defaultValue={profile.line} />
          </label>
          {(["lat", "lng"] as const).map((k) => (
            <label key={k}>
              {k === "lat" ? "Latitude" : "Longitude"}
              <input
                type="number"
                step="any"
                name={k}
                defaultValue={profile[k] ?? ""}
              />
            </label>
          ))}
        </>
      )}
      <button className="primary" disabled={busy}>
        {mode === "Profile" ? "Save profile" : mode}
      </button>
    </form>
  );
  const history = (
    <div className="panel">
      <h2>Order history</h2>
      {orders.length ? (
        orders.map((o) => (
          <button
            key={o.id}
            className="line"
            onClick={() => {
              setOrder(o);
              go("Orders");
            }}
          >
            #{o.id.slice(0, 8)} · {money(o.total)} · {o.status}
            <ArrowUpRight />
          </button>
        ))
      ) : (
        <p>No orders yet.</p>
      )}
    </div>
  );
  const alert = error && (
    <button role="alert" className="error" onClick={() => setError("")}>
      {error}
      <X />
    </button>
  );
  // Never mount uncontrolled profile inputs with guest defaults on a signed-in
  // session. Submitting them would replace the saved diet and allergens.
  if (signed && !profileReady)
    return (
      <main>
        {error ? (
          <div role="alert">
            {error}{" "}
            <button className="primary" onClick={() => location.reload()}>
              Retry loading profile
            </button>
          </div>
        ) : (
          <p role="status">Loading your food preferences…</p>
        )}
      </main>
    );
  return (
    <>
      <header>
        <nav>
          <button className="brand" onClick={() => go("Home")}>
            <span>
              <Utensils />
            </span>
            Twiggy <em>Genie</em>
          </button>
          <button
            className="location"
            onClick={() => (signed ? go("Profile") : setModal("Location"))}
          >
            <MapPin size={17} />
            {profile.city}
            <ChevronDown size={14} />
          </button>
          <div className="links">
            {["Home", "Discover", "Genie", ...(signed ? ["Orders"] : [])].map(
              (p) => (
                <button
                  key={p}
                  className={page === p ? "active" : ""}
                  onClick={() => (p === "Discover" ? discover() : go(p))}
                >
                  {p === "Genie" && <Sparkles size={16} />}
                  {p}
                </button>
              ),
            )}
          </div>
          <button
            className="bag"
            aria-label="Cart"
            onClick={() => {
              if (requireLogin()) setModal("Cart");
            }}
          >
            <ShoppingBag size={21} />
            {!!cart?.items.length && <sup>{cart.items.length}</sup>}
          </button>
          {signed ? (
            <button className="dark" onClick={() => go("Profile")}>
              <UserRound size={17} />
              Profile
            </button>
          ) : (
            <>
              <button onClick={() => setModal("Login")}>Login</button>
              <button className="dark" onClick={() => setModal("Sign up")}>
                Sign up
              </button>
            </>
          )}
        </nav>
      </header>
      <main>
        {!modal && alert}
        {page === "Home" && (
          <>
            <section className="hero">
              <div className="copy">
                <div className="eyebrow">
                  <Sparkles size={17} />
                  AI FOOD ASSISTANT
                </div>
                <h1>
                  Good food
                  <br />
                  starts with a<br />
                  <em>conversation.</em>
                </h1>
                <p>
                  Tell Genie what you like, your budget, and how hungry you are.
                  We’ll find your next meal.
                </p>
                {composer}
                {chips}
              </div>
              <motion.div
                className="art"
                initial={{ opacity: 0, rotate: -6 }}
                animate={{ opacity: 1, rotate: 0 }}
                transition={{ duration: 0.65 }}
              >
                <div className="halo" />
                <div className="bowl photo" />
                <span className="sticker">
                  <Sparkles />
                  Just for you
                </span>
                <span className="star">✦</span>
                <span className="swirl">✳</span>
              </motion.div>
            </section>
            <section>
              <div className="heading">
                <h2>What’s on your mind?</h2>
                <button onClick={() => discover()}>
                  Explore all <ArrowRight />
                </button>
              </div>
              <div className="categories">
                {cuisines.map((c) => (
                  <button key={c} onClick={() => discover(c)}>
                    <div className="photo" style={photo(c)} />
                    {c}
                  </button>
                ))}
              </div>
            </section>
            <div className="heading">
              <h2>Top picks in {profile.city}</h2>
              <button onClick={() => discover()}>
                View all <ArrowRight />
              </button>
            </div>
            {cards}
            <h2>Popular dishes</h2>
            <div className="grid md:grid-cols-2 gap-5">
              {restaurants
                .slice(0, 4)
                .map((r) =>
                  dish({ ...r.dishes[0], restaurant: r.name }, r.cuisine),
                )}
            </div>
          </>
        )}
        {page === "Discover" && (
          <>
            <h2>Discover {profile.city}</h2>
            <div className="filters">
              {Object.entries({
                q: "Search dishes or restaurants",
                cuisine: "Cuisine",
                diet: "Diet",
                max_price: "Max ₹",
                min_rating: "Min rating",
                max_eta: "Max minutes",
                max_spice: "Max spice",
                is_open: "Availability",
              }).map(([k, label]) => {
                const options: Record<string, readonly string[]> = {
                  cuisine: cuisines,
                  diet: diets,
                  is_open: ["open", "closed"],
                };
                const props = {
                  "aria-label": label,
                  value: filter[k] ?? "",
                  onChange: (
                    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
                  ) => setFilter({ ...filter, [k]: e.target.value }),
                };
                return options[k] ? (
                  <select key={k} {...props}>
                    <option value="">{label}</option>
                    {options[k].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    key={k}
                    {...props}
                    placeholder={label}
                    type={k === "q" ? "search" : "number"}
                  />
                );
              })}
            </div>
            {cards}
          </>
        )}
        {page === "Menu" && menu && (
          <>
            <button className="chip" onClick={() => go("Discover")}>
              ← Restaurants
            </button>
            <h2>{menu.name}</h2>
            <p>
              {menu.cuisine} · ★ {menu.rating} ·{" "}
              {menu.is_open ? "Open" : "Closed"}
            </p>
            <div className="grid md:grid-cols-2 gap-5 mt-6">
              {menu.dishes.map((d) => dish(d, menu.cuisine, menu.is_open))}
            </div>
            {!menu.dishes.length && <p>No dishes match your restrictions.</p>}
          </>
        )}
        {page === "Genie" && (
          <div className="split">
            <div className="panel chat">
              <h2>
                Ask Genie <Sparkles />
              </h2>
              <div className="thread" aria-live="polite">
                {!messages.length && (
                  <>
                    <h3>What sounds good today?</h3>
                    {chips}
                  </>
                )}
                {messages.map((m, i) => (
                  <div className={m.role} key={i}>
                    {m.events?.map((v, j) =>
                      v.tool ? (
                        <details key={j}>
                          <summary>
                            {v.ok ? "✓" : "×"} {v.tool.replaceAll("_", " ")}
                          </summary>
                          <code>{JSON.stringify(v.args)}</code>
                        </details>
                      ) : null,
                    )}
                    <p>{m.text}</p>
                    {m.events
                      ?.filter((e) => e.choices)
                      .at(-1)
                      ?.choices?.slice(0, 2)
                      .map((d) => dish(d, d.cuisine ?? ""))}
                  </div>
                ))}
                {busy && <LoaderCircle className="animate-spin" />}
                <div ref={end} />
              </div>
              {composer}
            </div>
            <div>
              {basket}
              {tracking}
            </div>
          </div>
        )}
        {page === "Profile" && (
          <div className="split">
            <div className="panel">
              <h2>Profile</h2>
              {profileForm("Profile")}
              <button
                className="chip"
                onClick={() => {
                  sessionStorage.clear();
                  location.reload();
                }}
              >
                Sign out
              </button>
            </div>
            {history}
          </div>
        )}
        {page === "Orders" && (
          <div className="split">
            {tracking}
            {history}
          </div>
        )}
        <footer className="mt-12 text-center text-sm text-stone-600">
          Cuisine photos are illustrative. Check dish details and allergen
          labels before ordering.
        </footer>
      </main>
      <dialog ref={dialog} onClose={() => setModal("")}>
        <button
          className="close"
          aria-label="Close"
          onClick={() => setModal("")}
        >
          <X />
        </button>
        {alert}
        {modal === "Cart"
          ? basket
          : modal === "Location"
            ? cities.map((city) => (
                <button
                  className="line"
                  key={city}
                  onClick={() => {
                    setProfile({ ...profile, city });
                    setModal("");
                  }}
                >
                  {city}
                </button>
              ))
            : modal && (
                <>
                  <h2>{modal}</h2>
                  {profileForm(modal)}
                  <button
                    onClick={() =>
                      setModal(modal === "Login" ? "Sign up" : "Login")
                    }
                  >
                    {modal === "Login"
                      ? "Create an account"
                      : "Already registered? Login"}
                  </button>
                </>
              )}
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
