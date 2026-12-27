import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const password = randomBytes(24).toString("hex");
writeFileSync(
  ".env",
  [
    "DATABASE_URL=postgresql://twiggy:" + password + "@127.0.0.1:5432/twiggy",
    "POSTGRES_PASSWORD=" + password,
    "JWT_SECRET=" + randomBytes(48).toString("hex"),
    "GEMINI_MODEL=gemini-3.5-flash-lite",
    "GEMINI_API_KEY=",
    "ORIGIN=http://localhost:4180",
    "",
  ].join("\n"),
  { flag: "wx", mode: 0o600 },
);
console.log("Created local .env. Add Gemini settings before starting Compose.");
