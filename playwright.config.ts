import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  timeout: 90000,
  workers: 1,
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:4180" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1320, height: 880 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 840 } } },
  ],
});
