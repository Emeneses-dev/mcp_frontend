// Validación funcional: arranca un HTTP local con el handler y prueba MCP via JSON-RPC.
// Uso: node validate.mjs
import http from "node:http";
import handler from "./dist/api/mcp.js";

const INIT = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "validator", version: "0.0.1" },
  },
};

const TOOLS_LIST = { jsonrpc: "2.0", id: 2, method: "tools/list" };

const server = http.createServer((req, res) => handler(req, res));

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const url = `http://127.0.0.1:${port}/mcp`;

const rpc = async (message) => {
  const r = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify(message),
  });
  const text = await r.text();
  return { status: r.status, body: text };
};

const checkResult = (label, expectedSubstring, result) => {
  const ok = result.status === 200 && result.body.includes(expectedSubstring);
  const tag = ok ? "✓" : "✗";
  console.log(`${tag} ${label} [${result.status}]`);
  if (!ok) console.log(`  body: ${result.body.slice(0, 500)}`);
  return ok;
};

try {
  console.log("=== HTTP MCP validation ===");

  const init = await rpc(INIT);
  const initOk = checkResult("initialize", "edmachina-components", init);

  const list = await rpc(TOOLS_LIST);
  const listOk = checkResult(
    "tools/list contains get_documentation",
    "get_documentation",
    list,
  );
  const listOk2 = checkResult(
    "tools/list contains get_doc_by_name",
    "get_doc_by_name",
    list,
  );

  console.log("=== Auth check (con MCP_SHARED_SECRET) ===");
  process.env.MCP_SHARED_SECRET = "test-secret";

  const unauthorized = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify(INIT),
  });
  const authOk = unauthorized.status === 401;
  console.log(`${authOk ? "✓" : "✗"} sin header → 401 [${unauthorized.status}]`);

  const authorized = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: "Bearer test-secret",
    },
    body: JSON.stringify(INIT),
  });
  const headerOk = authorized.status === 200;
  console.log(
    `${headerOk ? "✓" : "✗"} con header correcto → 200 [${authorized.status}]`,
  );

  delete process.env.MCP_SHARED_SECRET;

  const allOk = initOk && listOk && listOk2 && authOk && headerOk;
  console.log(allOk ? "\n✓ TODO OK" : "\n✗ Hubo fallas");
  process.exitCode = allOk ? 0 : 1;
} finally {
  server.close();
}
