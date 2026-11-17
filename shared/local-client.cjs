/* An in-page stand-in for an MCP client, used by the offline mode when no
 * MCP server is reachable (public site, file://, no backend). It exposes the
 * same calls the agent loop makes on a real MCP client (listTools,
 * listResources, readResource, callTool) and answers them with the same tool
 * handlers and rubric the MCP server registers (shared/tools-core.cjs).
 * Result shapes match the server's: text content plus structuredContent,
 * and isError for unknown tools or a handler that throws.
 * UMD: CommonJS in Node, `CofounderLocalClient` global in the browser.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./tools-core.cjs"));
  else root.CofounderLocalClient = factory(root.CofounderTools);
})(typeof self !== "undefined" ? self : this, function (core) {
  "use strict";

  function createLocalClient() {
    var byName = {};
    core.TOOLS.forEach(function (t) { byName[t.name] = t; });

    return {
      listTools: async function () {
        return {
          tools: core.TOOLS.map(function (t) {
            return { name: t.name, title: t.title, description: t.description, inputSchema: { type: "object" } };
          }),
        };
      },
      listResources: async function () {
        return {
          resources: [{
            uri: core.RUBRIC_URI,
            name: core.RUBRIC_NAME,
            title: core.RUBRIC_TITLE,
            description: core.RUBRIC_DESCRIPTION,
            mimeType: "text/markdown",
          }],
        };
      },
      readResource: async function (params) {
        if (!params || params.uri !== core.RUBRIC_URI) throw new Error("Resource " + (params && params.uri) + " not found");
        return { contents: [{ uri: core.RUBRIC_URI, mimeType: "text/markdown", text: core.RUBRIC_MARKDOWN }] };
      },
      callTool: async function (params) {
        var tool = byName[params && params.name];
        if (!tool) {
          return { isError: true, content: [{ type: "text", text: "Tool " + (params && params.name) + " not found" }] };
        }
        try {
          var out = tool.handler(params.arguments || {});
          return { content: [{ type: "text", text: JSON.stringify(out) }], structuredContent: out };
        } catch (err) {
          return { isError: true, content: [{ type: "text", text: "Tool " + tool.name + " failed: " + err.message }] };
        }
      },
      close: async function () {},
    };
  }

  return { createLocalClient: createLocalClient };
});
