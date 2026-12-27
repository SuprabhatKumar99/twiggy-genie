import { app } from "./app";
import { db, config } from "./config/index";
import { tick } from "./modules/simulator/index";
const server = app.listen(config.PORT, () =>
  console.log("Twiggy " + config.PORT),
);
const timer = setInterval(
  () => tick().catch(() => console.error("Simulator failed")),
  Math.min(1000, config.STEP_MS),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    clearInterval(timer);
    server.close(() => void db.$disconnect());
    setTimeout(() => server.closeAllConnections(), 5000).unref();
  });
