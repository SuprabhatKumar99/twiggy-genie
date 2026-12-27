import dotenv from "dotenv";
import { z } from "zod";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
dotenv.config({ path: [".env", ".env.gemini"], quiet: true });
export const config = z
  .object({
    DATABASE_URL: z.url(),
    JWT_SECRET: z.string().min(32),
    PORT: z.coerce.number().int().positive().default(4180),
    ORIGIN: z.url().default("http://localhost:4180"),
    SPEED: z.coerce.number().positive().default(25),
    STEP_MS: z.coerce.number().int().min(250).default(30000),
    GEMINI_MODEL: z.string().optional(),
    GEMINI_API_KEY: z.string().optional(),
  })
  .parse(process.env);
export const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: config.DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 15000,
  }),
  transactionOptions: { maxWait: 20000, timeout: 15000 },
});
