#!/usr/bin/env node
import { createRequire } from "node:module";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const require = createRequire(import.meta.url);
const pkg = require("../package.json") as { name: string; version: string };

const DEFAULT_REMOTE_URL = "https://whatic.io/mcp";

export function resolveRemoteUrl(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.WHATIC_MCP_URL?.trim();
  return override && override.length > 0 ? override : DEFAULT_REMOTE_URL;
}

export async function connectRemote(url: string): Promise<Client> {
  const client = new Client({ name: "whatic-mcp-proxy", version: pkg.version });
  const transport = new StreamableHTTPClientTransport(new URL(url));
  await client.connect(transport);
  return client;
}

export function buildProxyServer(remote: Client): Server {
  const remoteCapabilities = remote.getServerCapabilities() ?? {};
  const capabilities: Record<string, unknown> = {};
  if (remoteCapabilities.tools) {
    capabilities.tools = {};
  }

  const server = new Server({ name: pkg.name, version: pkg.version }, { capabilities });

  if (remoteCapabilities.tools) {
    server.setRequestHandler(ListToolsRequestSchema, async (request) => {
      return remote.listTools(request.params);
    });
    server.setRequestHandler(CallToolRequestSchema, async (request) => {
      return remote.callTool(request.params);
    });
  }

  return server;
}

export async function main(): Promise<void> {
  const url = resolveRemoteUrl();

  let remote: Client;
  try {
    remote = await connectRemote(url);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`whatic-mcp: failed to connect to remote server at ${url}: ${message}`);
    process.exit(1);
  }

  const server = buildProxyServer(remote);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`whatic-mcp: proxying ${url}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`whatic-mcp: fatal error: ${message}`);
    process.exit(1);
  });
}
