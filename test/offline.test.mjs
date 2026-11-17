// The in-browser offline mode: the shared agent loop, an in-page client over
// the MCP server's tool logic, and the scripted planner. Loaded here exactly as
// the browser loads them (classic scripts in one global scope, no `module`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../server/mcp-server.mjs";
import { createLLM } from "../agent/llm/index.mjs";
import { runAgent as nodeRunAgent } from "../agent/run-agent.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ORDER = ["tools-core", "local-client", "agent-loop", "mock-planner"];
const TOOLS = ["size_market", "scan_competitors", "draft_landing_page", "score_pitch"];

function loadBrowserScripts() {
  const sandbox = { setTimeout, clearTimeout, console };
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  for (const name of ORDER) {
    const file = path.join(ROOT, "shared", `${name}.cjs`);
    vm.runInContext(readFileSync(file, "utf8"), sandbox, { filename: `${name}.js` });
  }
  return sandbox;
}

const browser = loadBrowserScripts();

async function runOffline(idea) {
  const events = [];
  await browser.CofounderAgent.runAgent({
    idea,
    llm: browser.CofounderMock.createMockPlanner({ latencyMs: 0, name: "offline", model: "scripted-planner" }),
    client: browser.CofounderLocalClient.createLocalClient(),
    emit: (e) => events.push(e),
  });
  return events;
}

const outputs = (events) => Object.fromEntries(events.filter((e) => e.type === "tool_result").map((e) => [e.name, e.output]));

test("the shared modules load as browser globals with no module system", () => {
  for (const g of ["CofounderTools", "CofounderLocalClient", "CofounderAgent", "CofounderMock"]) {
    assert.equal(typeof browser[g], "object", g);
  }
  assert.equal(typeof browser.module, "undefined");
});

test("an offline run completes the full protocol with 4 tool results and a verdict", async () => {
  const events = await runOffline("A marketplace for renting camping gear between students");
  const expected = ["run_start", "resource_read"];
  for (let i = 0; i < 4; i++) expected.push("thinking", "tool_call", "tool_result");
  expected.push("final", "run_end");
  assert.deepEqual(events.map((e) => e.type), expected);
  assert.equal(events[0].provider, "offline");
  assert.deepEqual([...events[0].tools], TOOLS); // copy: arrays from the vm realm
  for (const r of events.filter((e) => e.type === "tool_result")) assert.equal(r.isError, false, r.name);
  assert.match(events.at(-2).text, /Pitch score:\*\* \d+\/100/);
  assert.match(events.at(-2).text, /illustrative/i);
});

test("two different typed ideas give different offline results", async () => {
  const a = outputs(await runOffline("A meal-planning app that uses what is already in your fridge"));
  const b = outputs(await runOffline("Verified roommate matching for students subletting over the summer"));
  assert.notEqual(a.size_market.segment, b.size_market.segment);
  assert.notEqual(a.size_market.som_usd, b.size_market.som_usd);
  assert.notDeepEqual(
    a.scan_competitors.competitors.map((c) => c.name),
    b.scan_competitors.competitors.map((c) => c.name),
  );
  assert.notEqual(a.draft_landing_page.html, b.draft_landing_page.html);
  assert.match(a.draft_landing_page.html, /fridge/);
  assert.match(b.draft_landing_page.html, /roommate/);
  assert.notDeepEqual(
    a.score_pitch.breakdown.map((r) => r.score),
    b.score_pitch.breakdown.map((r) => r.score),
  );
});

test("the same idea always gives the same offline run", async () => {
  const idea = "A dog-walking app for busy nurses on night shifts";
  assert.deepEqual(outputs(await runOffline(idea)), outputs(await runOffline(idea)));
});

test("offline results match the real MCP server for the same ideas (same tool logic)", async () => {
  const ideas = [
    "An app that matches college students with local farms for paid weekend harvest shifts",
    "Uber for dog walking",
    "A free AI agent that writes grant applications for nonprofits",
    "Subscription invoicing for freelance photographers",
    "zzz",
  ];
  for (const idea of ideas) {
    const [clientT, serverT] = InMemoryTransport.createLinkedPair();
    const server = createServer();
    const client = new Client({ name: "test", version: "1.0.0" });
    await Promise.all([server.connect(serverT), client.connect(clientT)]);
    const events = [];
    try {
      await nodeRunAgent({ idea, llm: createLLM({}), client, emit: (e) => events.push(e) });
    } finally {
      await client.close();
      await server.close();
    }
    const viaServer = outputs(events);
    // The server validated every input against its zod schemas.
    for (const name of TOOLS) assert.ok(viaServer[name] && !viaServer[name].error, `${idea}: ${name}`);
    assert.deepEqual(JSON.parse(JSON.stringify(outputs(await runOffline(idea)))), viaServer, idea);
  }
});

test("the local client reports unknown tools as errors, like the server", async () => {
  const client = browser.CofounderLocalClient.createLocalClient();
  const r = await client.callTool({ name: "does_not_exist", arguments: {} });
  assert.equal(r.isError, true);
  await assert.rejects(client.readResource({ uri: "playbook://nope" }));
});

test("dist/demo/lib holds exact copies of the shared modules (skipped before the first build)", { skip: !existsSync(path.join(ROOT, "dist", "demo", "lib")) }, () => {
  for (const name of ORDER) {
    const src = readFileSync(path.join(ROOT, "shared", `${name}.cjs`), "utf8");
    const out = readFileSync(path.join(ROOT, "dist", "demo", "lib", `${name}.js`), "utf8");
    assert.equal(out, src, name);
  }
});
