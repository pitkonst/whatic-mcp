#!/usr/bin/env node
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const url = process.env.WHATIC_MCP_URL?.trim() || "https://whatic.io/mcp";

async function main() {
  console.log(`smoke: connecting to ${url}`);
  const client = new Client({ name: "whatic-mcp-smoke", version: "0.1.0" });
  const transport = new StreamableHTTPClientTransport(new URL(url));
  await client.connect(transport);

  const { tools } = await client.listTools();
  console.log(`smoke: listTools returned ${tools.length} tool(s): ${tools.map((t) => t.name).join(", ")}`);
  if (tools.length === 0) {
    throw new Error("smoke: expected at least one tool from the remote server");
  }

  const findParts = tools.find((t) => t.name === "find_parts");
  if (!findParts) {
    throw new Error("smoke: expected a 'find_parts' tool on the remote server");
  }

  const result = await client.callTool({
    name: "find_parts",
    arguments: {
      constraints: [{ canonical: "supply_voltage_range", op: "gte", value: 3.3 }],
      top_k: 5,
    },
  });
  console.log(`smoke: callTool(find_parts) returned isError=${Boolean(result.isError)}`);
  if (result.isError) {
    throw new Error(`smoke: find_parts call returned an error result: ${JSON.stringify(result.content)}`);
  }

  console.log("smoke: OK");
  await client.close();
}

main().catch((err) => {
  console.error(`smoke: FAILED: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
