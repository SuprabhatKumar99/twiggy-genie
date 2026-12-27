import { db, config } from "../../config/index";
import { normalize, check } from "../guardrails/index";
import { profile } from "@twiggy/shared";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { z } from "zod";
const credentials = z.object({
  email: z.email().max(254).toLowerCase(),
  password: z
    .string()
    .min(10)
    .refine((p) => Buffer.byteLength(p) <= 72, "Maximum 72 bytes"),
});
function token(sub: string) {
  return {
    token: jwt.sign({}, config.JWT_SECRET, {
      subject: sub,
      expiresIn: "12h",
      issuer: "twiggy",
    }),
  };
}
export function identity(header?: string) {
  try {
    const p = jwt.verify(
      header?.match(/^Bearer (\S+)$/i)?.[1] ?? "",
      config.JWT_SECRET,
      { algorithms: ["HS256"], issuer: "twiggy" },
    );
    if (typeof p !== "string" && p.sub) return p.sub;
  } catch {}
  check(false, "Sign in again", 401);
}
export async function create(input: unknown, evaluation = false) {
  const { city, diet, budget, allergens } = profile.parse(
    evaluation ? input : profile.strip().parse(input),
  );
  const auth = evaluation ? null : credentials.parse(input);
  const user = await db.user.create({
    data: {
      email: auth?.email,
      hash: auth ? await bcrypt.hash(auth.password, 12) : null,
      cart: { create: {} },
      profile: { create: { diet, budget, allergens: normalize(allergens) } },
      address: { create: { city } },
      conversation: { create: {} },
    },
  });
  return token(user.id);
}
export async function login(input: unknown) {
  const { email, password } = credentials.parse(input);
  const u = await db.user.findUnique({ where: { email } });
  check(
    u?.hash && (await bcrypt.compare(password, u.hash)),
    "Incorrect credentials",
    401,
  );
  return token(u.id);
}
