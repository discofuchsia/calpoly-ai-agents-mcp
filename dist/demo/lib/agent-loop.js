/* The agent loop: model + tools + loop + context.
 * Shared by the Node agent (agent/run-agent.mjs, real MCP client over stdio)
 * and the in-browser offline mode (an in-page client over the same tool logic).
 * Emits the agent event protocol ({ t, type, ... }) through `emit`; errors
 * become `error` events and `run_end` is always emitted. Never throws.
 * UMD: CommonJS in Node, `CofounderAgent` global in the browser.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CofounderAgent = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var RUBRIC_URI = "playbook://pitch-rubric";
  var TOOL_TIMEOUT_MS = 20000;

  function buildSystemPrompt(rubric) {
    return [
      "You are a sharp, encouraging startup co-founder helping a student founder pressure-test an idea.",
      "Use the tools from the startup-cofounder MCP server. Call each of these four tools exactly once, in this order:",
      "1. size_market  2. scan_competitors  3. draft_landing_page  4. score_pitch.",
      "Before each tool call, say in one short sentence what you are doing and why.",
      "Give realistic assumptions and label them clearly as assumptions; do not present them as researched facts.",
      "Name competitors as categories of alternatives (for example \"spreadsheets + group chats\") unless a company is very well known.",
      "Score the pitch with the rubric below.",
      "After the last tool, finish with a short verdict: a bold one-line headline, 3-4 \"- \" bullets, and one next step. No tables, no headings.",
      "",
      "Pitch rubric:",
      rubric,
    ].join("\n");
  }

  // Removes the top-level "$schema" key that the MCP SDK adds to JSON Schemas;
  // model providers reject or ignore it.
  function stripSchema(schema) {
    if (!schema || typeof schema !== "object") return { type: "object", properties: {} };
    var rest = Object.assign({}, schema);
    delete rest.$schema;
    return rest;
  }

  // Converts MCP tools (from client.listTools()) to the provider-neutral shape.
  function toLlmTools(mcpTools) {
    return mcpTools.map(function (t) {
      return {
        name: t.name,
        description: t.description || t.title || t.name,
        input_schema: stripSchema(t.inputSchema),
      };
    });
  }

  function textOf(result) {
    return ((result && result.content) || [])
      .filter(function (c) { return c.type === "text"; })
      .map(function (c) { return c.text; })
      .join("\n");
  }

  function parseToolText(result) {
    var text = textOf(result);
    try {
      return JSON.parse(text);
    } catch (e) {
      return text ? { message: text } : {};
    }
  }

  async function runAgent(opts) {
    var idea = opts.idea;
    var llm = opts.llm;
    var client = opts.client;
    var emit = opts.emit;
    var maxSteps = opts.maxSteps == null ? 8 : opts.maxSteps;
    var signal = opts.signal;
    var started = Date.now();
    var send = function (type, data) {
      try {
        emit(Object.assign({ t: Date.now() - started, type: type }, data || {}));
      } catch (e) {
        // A broken listener must not break the run.
      }
    };
    var aborted = function () { return Boolean(signal && signal.aborted); };
    var steps = 0;

    try {
      var listed = await client.listTools();
      var mcpTools = listed.tools;
      send("run_start", { idea: idea, provider: llm.name, model: llm.model, tools: mcpTools.map(function (t) { return t.name; }) });

      if (!llm.ready) throw new Error(llm.reason || "LLM provider \"" + llm.name + "\" is not ready");

      var resources = (await client.listResources()).resources || [];
      var rubricMeta = resources.find(function (r) { return r.uri === RUBRIC_URI; });
      var rubricRes = await client.readResource({ uri: RUBRIC_URI });
      var rubric = rubricRes.contents ? rubricRes.contents.map(function (c) { return c.text || ""; }).join("\n") : "";
      send("resource_read", {
        uri: RUBRIC_URI,
        title: (rubricMeta && (rubricMeta.title || rubricMeta.name)) || "Pitch rubric",
      });

      var system = buildSystemPrompt(rubric);
      var tools = toLlmTools(mcpTools);
      var messages = [{ role: "user", content: [{ type: "text", text: "Startup idea: " + idea }] }];
      var finished = false;

      while (steps < maxSteps) {
        if (aborted()) throw new Error("Run cancelled");
        steps += 1;
        var res = await llm.chat({ system: system, messages: messages, tools: tools, signal: signal });
        var toolCalls = res.toolCalls || [];
        var text = (res.text || "").trim();

        if (toolCalls.length === 0) {
          send("final", { text: text });
          finished = true;
          break;
        }
        if (text) send("thinking", { text: text });

        var assistant = [];
        if (text) assistant.push({ type: "text", text: text });
        toolCalls.forEach(function (call) {
          assistant.push({ type: "tool_use", id: call.id, name: call.name, input: call.input || {} });
        });
        messages.push({ role: "assistant", content: assistant });

        var results = [];
        for (var i = 0; i < toolCalls.length; i++) {
          var call = toolCalls[i];
          if (aborted()) throw new Error("Run cancelled");
          send("tool_call", { id: call.id, name: call.name, input: call.input || {} });
          var callStart = Date.now();
          var output;
          var isError;
          var resultText;
          try {
            var r = await client.callTool({ name: call.name, arguments: call.input || {} }, undefined, {
              timeout: TOOL_TIMEOUT_MS,
              signal: signal,
            });
            isError = Boolean(r.isError);
            output = r.structuredContent || parseToolText(r);
            resultText = textOf(r) || JSON.stringify(output);
          } catch (err) {
            if (aborted()) throw new Error("Run cancelled");
            isError = true;
            output = { error: err.message };
            resultText = "Error: " + err.message;
          }
          send("tool_result", { id: call.id, name: call.name, output: output, isError: isError, ms: Date.now() - callStart });
          results.push({ type: "tool_result", tool_use_id: call.id, content: resultText, is_error: isError });
        }
        messages.push({ role: "user", content: results });
      }

      if (!finished) send("error", { message: "Stopped after " + maxSteps + " steps without a final answer" });
    } catch (err) {
      send("error", { message: (err && err.message) || String(err) });
    } finally {
      send("run_end", { steps: steps, ms: Date.now() - started });
    }
  }

  return {
    RUBRIC_URI: RUBRIC_URI,
    TOOL_TIMEOUT_MS: TOOL_TIMEOUT_MS,
    buildSystemPrompt: buildSystemPrompt,
    stripSchema: stripSchema,
    toLlmTools: toLlmTools,
    runAgent: runAgent,
  };
});
