import { z } from "zod";
import type { ErrorRequestHandler } from "express";
import { Problem } from "../modules/guardrails/index";
export const errors: ErrorRequestHandler = (e, q, r, next) => {
  if (r.headersSent) {
    r.end();
    return;
  }
  const err =
    e instanceof Problem
      ? e
      : e instanceof z.ZodError
        ? new Problem(
            e.issues.map((i) => i.path.join(".") + " " + i.message).join(", "),
          )
        : e.code === "P2002"
          ? new Problem("Already registered", 409)
          : e.status === 400
            ? new Problem("Invalid JSON")
            : e.status === 413
              ? new Problem("Payload too large", 413)
              : new Problem("Request failed", 500);
  if (err.status === 500)
    console.error(
      JSON.stringify({
        id: r.getHeader("X-Request-ID"),
        name: e.name,
        code: e.code,
      }),
    );
  r.status(err.status).json({ error: err.message });
};
