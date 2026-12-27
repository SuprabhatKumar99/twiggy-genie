import { db } from "../../config/index";
import { address } from "@twiggy/shared";
import { normalize } from "../guardrails/index";
export async function update(userId: string, input: unknown) {
  const { diet, budget, allergens, city, line, lat, lng } =
    address.parse(input);
  const where = { userId };
  await db.$transaction([
    db.cart.update({ where, data: { version: { increment: 1 } } }),
    db.userProfile.update({
      where,
      data: { diet, budget: budget ?? null, allergens: normalize(allergens) },
    }),
    db.address.update({
      where,
      data: { city, line: line ?? "", lat: lat ?? null, lng: lng ?? null },
    }),
  ]);
}
export async function me(userId: string) {
  const where = { userId };
  const { userId: _, ...p } = await db.userProfile.findUniqueOrThrow({ where });
  const { userId: __, ...a } = await db.address.findUniqueOrThrow({ where });
  return { ...p, ...a };
}
