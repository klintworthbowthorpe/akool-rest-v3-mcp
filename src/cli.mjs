#!/usr/bin/env node
import readline from "node:readline";
import { AkoolClient } from "./akool_client.mjs";
import { AkoolMcpServer } from "./mcp_server.mjs";

const client = new AkoolClient({
  apiKey: process.env.AKOOL_API_KEY,
  bearerToken: process.env.AKOOL_BEARER_TOKEN,
  baseUrl: process.env.AKOOL_BASE_URL || undefined,
});
const server = new AkoolMcpServer(client);

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try {
    req = JSON.parse(trimmed);
  } catch {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n");
    return;
  }
  const resp = await server.handleMessage(req);
  if (resp !== null) process.stdout.write(JSON.stringify(resp) + "\n");
});
