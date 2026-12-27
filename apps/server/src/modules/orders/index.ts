import type { Prisma } from "@prisma/client";
import { check } from "../guardrails/index";
export const include = {
  items: { include: { dish: true } },
  events: { orderBy: { id: "asc" as const } },
};
export async function track(
  t: Prisma.TransactionClient,
  userId: string,
  id: string,
  cancel = false,
) {
  const where = { userId, id };
  if (cancel) {
    const changed = await t.order.updateMany({
      where: { ...where, status: { in: ["PLACED", "ACCEPTED"] } },
      data: { status: "CANCELLED", changed: new Date() },
    });
    check(changed.count, "Order unavailable for cancellation", 409);
    await t.orderStatusEvent.create({
      data: { orderId: id, status: "CANCELLED" },
    });
  }
  const order = await t.order.findFirst({ where, include });
  check(order, "Order not found", 404);
  return order;
}
