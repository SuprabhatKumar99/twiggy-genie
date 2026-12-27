import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Request, Response } from "express";
import { execute } from "../cart/index";
import { specs, type Action } from "./spec";
import { Problem } from "../guardrails/index";
import { db, config } from "../../config/index";
export async function mcp(req: Request, res: Response) {
  const userId: string = res.locals.uid;
  const server = new McpServer({ name: "twiggy-genie", version: "1.0.0" });
  for (const [name, s] of Object.entries(specs)) {
    server.registerTool(
      name,
      {
        description: s.description,
        inputSchema: s.input,
        outputSchema: s.output,
      },
      async (args: unknown) => {
        let ok = false;
        try {
          const result = await execute(userId, name as Action, args);
          const structuredContent = JSON.parse(JSON.stringify(result));
          ok = true;
          return {
            structuredContent,
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(structuredContent),
              },
            ],
          };
        } catch (e) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: e instanceof Problem ? e.message : "Request failed",
              },
            ],
          };
        } finally {
          await db.toolInvocation
            .create({ data: { userId, tool: name, ok } })
            .catch(() => console.error("audit write failed"));
        }
      },
    );
  }
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  res.on("close", () => void server.close());
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
}
export async function connect(
  Authorization: string,
  base = process.env.VERCEL === "1"
    ? config.ORIGIN
    : "http://127.0.0.1:" + config.PORT,
) {
  const client = new Client({ name: "genie", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL("/mcp", base), {
      requestInit: { headers: { Authorization } },
    }),
  );
  return client;
}
