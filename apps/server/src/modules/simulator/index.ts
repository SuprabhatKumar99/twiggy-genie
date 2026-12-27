import { db, config } from "../../config/index";
import { states } from "@twiggy/shared";
export async function tick(now = new Date(), id?: string, userId?: string) {
  const due = await db.order.findMany({
    where: {
      id,
      userId,
      status: { in: states.slice(0, -1) },
      changed: { lte: new Date(+now - config.STEP_MS) },
    },
    take: 100,
    orderBy: { changed: "asc" },
  });
  for (const o of due)
    await db.$transaction(async (t) => {
      // Serverless instances can sleep between requests. Persist every missed
      // transition in order, using the original schedule, even after cold starts.
      let previous = o.status;
      let nextTime = +o.changed + config.STEP_MS;
      while (nextTime <= +now && previous !== states.at(-1)) {
        const status = states[states.indexOf(previous) + 1];
        const at = new Date(nextTime);
        const updated = await t.order.updateMany({
          where: { id: o.id, userId: o.userId, status: previous },
          data: { status, changed: at },
        });
        if (!updated.count) break;
        await t.orderStatusEvent.create({
          data: { orderId: o.id, status, at },
        });
        previous = status;
        nextTime += config.STEP_MS;
      }
    });
}
