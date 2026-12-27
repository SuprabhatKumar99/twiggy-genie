import { errors } from "./middleware/errors";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db, config } from "./config/index";
import { create, login, identity } from "./modules/auth/index";
import { discover } from "./modules/restaurants/index";
import { GuardrailService, check } from "./modules/guardrails/index";
import { execute } from "./modules/cart/index";
import { me, update } from "./modules/users/index";
import { include } from "./modules/orders/index";
import { mcp, connect } from "./modules/mcp/index";
import { specs, type Action } from "./modules/mcp/spec";
import { chat } from "./modules/agent/index";
import { tick } from "./modules/simulator/index";
export const app = express();
if (process.env.VERCEL === "1") app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(
  helmet(),
  cors({ origin: config.ORIGIN }),
  (req, res, next) => {
    const id = randomUUID();
    const start = performance.now();
    res.set("X-Request-ID", id);
    res.on("finish", () =>
      console.log(
        JSON.stringify({
          id,
          path: req.path,
          status: res.statusCode,
          durationMs: Math.round(performance.now() - start),
        }),
      ),
    );
    check(
      !req.headers.origin || req.headers.origin === config.ORIGIN,
      "Invalid origin",
      403,
    );
    next();
  },
  express.json({ limit: "32kb" }),
);
const limit = (n: number) =>
  rateLimit({
    limit: n,
    windowMs: 60000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests" },
  });
app.get("/health", async (_, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({
    ok: true,
    gemini: !!(config.GEMINI_MODEL && config.GEMINI_API_KEY),
  });
});
app.post("/api/eval/token", limit(120), async (req, res) => {
  res.json(await create(req.body, true));
});
app.post("/api/register", limit(20), async (req, res) => {
  res.json(await create(req.body));
});
app.post("/api/login", limit(20), async (req, res) => {
  res.json(await login(req.body));
});
app.post("/api/catalog/:name", limit(120), async (q, r) => {
  const name = q.params.name;
  check(
    name === "get_menu" || name === "search_restaurants",
    "Unknown operation",
  );
  const args = specs[name].input.parse(q.body);
  const parsed = z
    .object({
      diet: z.string().optional(),
      allergens: z.array(z.string()).optional(),
      budget: z.number().optional(),
      city: z.string().optional(),
    })
    .parse(args);
  const userId = "public";
  const g = new GuardrailService(
    { userId, diet: "nonveg", budget: null, allergens: [] },
    { userId, version: 0, limit: null, diets: [], allergens: [] },
    parsed,
  );
  r.json(
    await discover(
      db,
      {
        userId,
        city: parsed.city ?? "Bengaluru",
        line: "",
        lat: null,
        lng: null,
      },
      g,
      args,
    ),
  );
});
app.use(["/api", "/mcp"], limit(2400), (req, res, next) => {
  res.locals.uid = identity(req.headers.authorization);
  res.set("Cache-Control", "no-store");
  next();
});
app.post("/mcp", mcp);
app.post("/api/chat", limit(50), chat);
app.all("/mcp", (_, res) => {
  res.sendStatus(405);
});
app.get("/api/profile", async (_, r) => {
  r.json(await me(r.locals.uid));
});
app.put("/api/profile", async (q, r) => {
  await update(r.locals.uid, q.body);
  r.json(await me(r.locals.uid));
});
app.post("/api/dishes", async (q, r) => {
  const result = await execute(
    r.locals.uid,
    "search_restaurants",
    q.body,
    true,
  );
  if ("restaurants" in result)
    r.json({
      dishes: result.restaurants.flatMap((x) =>
        x.dishes.map((d) => ({ ...d, restaurant: x.name, cuisine: x.cuisine })),
      ),
    });
});
app.post("/api/reset", async (_, r) => {
  const where = { userId: r.locals.uid as string };
  await db.$transaction([
    db.cart.update({
      where,
      data: {
        limit: null,
        diets: [],
        allergens: [],
        version: { increment: 1 },
      },
    }),
    db.cartItem.deleteMany({ where }),
    db.message.deleteMany({ where: { conversation: where } }),
  ]);
  r.json({ ok: true });
});
app.get("/api/history", async (_, r) => {
  r.json(
    (
      await db.message.findMany({
        where: { conversation: { userId: r.locals.uid } },
        orderBy: { id: "desc" },
        take: 60,
        select: { role: true, text: true },
      })
    ).reverse(),
  );
});
app.get("/api/orders", async (_, r) => {
  if (process.env.VERCEL === "1")
    await tick(new Date(), undefined, r.locals.uid);
  r.json(
    await db.order.findMany({
      where: { userId: r.locals.uid },
      include,
      orderBy: { created: "desc" },
      take: 100,
    }),
  );
});
app.get("/api/orders/:id/events", async (q, r) => {
  const load = () =>
    execute(r.locals.uid, "track_order", { order_id: q.params.id });
  let order = await load();
  r.set({ "Content-Type": "text/event-stream", "X-Accel-Buffering": "no" });
  while (!r.destroyed && "status" in order) {
    r.write("data: " + JSON.stringify(order) + "\n\n");
    if (["DELIVERED", "CANCELLED"].includes(order.status)) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    order = await load();
  }
  r.end();
});
for (const name of Object.keys(specs) as Action[]) {
  app.post("/api/" + name, async (q, r) => {
    r.json(await execute(r.locals.uid, name, q.body));
  });
}
app.post("/api/tool/:name", async (q, r) => {
  check(Object.hasOwn(specs, q.params.name), "No such tool");
  const c = await connect(q.headers.authorization!);
  try {
    const result = await c.callTool({ name: q.params.name, arguments: q.body });
    const first = result.content as { text: string }[];
    check(!result.isError, first[0]?.text ?? "Tool failed");
    r.json(result.structuredContent);
  } finally {
    await c.close();
  }
});
app.use(express.static("apps/web/dist"));
app.use(errors);
