/* Pure tool logic for the "startup-cofounder" MCP server.
 * Shared by the MCP server (server/tools.mjs adds the zod schemas) and the
 * in-browser offline mode (copied to dist/demo/lib/ by the build).
 * Every tool computes only from assumptions the caller supplies. No network,
 * no external data: results are labeled as assumption-based.
 * UMD: CommonJS in Node, `CofounderTools` global in the browser.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CofounderTools = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ---------- helpers ----------

  var HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) { return HTML_ESCAPES[ch]; });
  }

  var STOPWORDS = new Set([
    "about", "after", "also", "and", "are", "but", "can", "for", "from", "have", "into", "just",
    "more", "most", "not", "our", "than", "that", "the", "their", "them", "then", "they", "this",
    "too", "very", "was", "were", "what", "when", "with", "without", "you", "your",
  ]);

  function keywords(text) {
    return new Set(
      String(text)
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(function (w) { return w.length >= 3 && !STOPWORDS.has(w); })
        .map(function (w) { return w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w; }),
    );
  }

  function usd(n) {
    return "$" + Math.round(n).toLocaleString("en-US");
  }

  // ---------- size_market ----------

  function sizeMarket(input) {
    var tam = input.customer_count * input.annual_price_usd;
    var sam = tam * input.serviceable_share;
    var som = sam * input.obtainable_share;
    return {
      segment: input.segment,
      tam_usd: Math.round(tam),
      sam_usd: Math.round(sam),
      som_usd: Math.round(som),
      formula:
        "TAM = " + input.customer_count.toLocaleString("en-US") + " customers x " + usd(input.annual_price_usd) + "/yr = " + usd(tam) + "; " +
        "SAM = TAM x " + input.serviceable_share + " = " + usd(sam) + "; SOM = SAM x " + input.obtainable_share + " = " + usd(som),
      assumptions: input.assumptions.slice(),
    };
  }

  // ---------- scan_competitors ----------

  function threatLevel(c) {
    if (c.kind === "direct") return "high";
    if (c.kind === "indirect") return "medium";
    return c.strengths.length >= 2 ? "medium" : "low";
  }

  function scanCompetitors(input) {
    var idea = input.idea;
    var ourEdge = input.our_edge;
    var rated = input.competitors.map(function (c) { return Object.assign({}, c, { threat: threatLevel(c) }); });
    var edge = keywords(ourEdge);
    var allWeaknesses = Array.from(new Set(rated.flatMap(function (c) { return c.weaknesses; })));
    var addressed = allWeaknesses.filter(function (w) {
      return Array.from(keywords(w)).some(function (k) { return edge.has(k); });
    });
    var whiteSpace = addressed.length > 0 ? addressed : allWeaknesses;
    var count = function (level) { return rated.filter(function (c) { return c.threat === level; }).length; };
    var summary =
      rated.length + " alternative" + (rated.length === 1 ? "" : "s") + " assessed for \"" + idea + "\": " +
      count("high") + " high, " + count("medium") + " medium, " + count("low") + " low threat. " +
      (addressed.length > 0
        ? "Our edge (\"" + ourEdge + "\") addresses " + addressed.length + " known weakness" + (addressed.length === 1 ? "" : "es") + "."
        : "Our edge (\"" + ourEdge + "\") does not clearly address a listed weakness yet.") +
      " Based on the supplied assumptions, not market research.";
    return { competitors: rated, white_space: whiteSpace, summary: summary };
  }

  // ---------- draft_landing_page ----------

  function draftLandingPage(input) {
    var e = escapeHtml;
    var accent = e(input.accent_hex);
    var featureHtml = input.features
      .map(function (f) { return "<div class=\"card\"><h3>" + e(f.title) + "</h3><p>" + e(f.body) + "</p></div>"; })
      .join("");
    var html =
      "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">" +
      "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">" +
      "<title>" + e(input.product_name) + "</title><style>" +
      "*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#0d0d14;color:#f4f4f8;line-height:1.5}" +
      "header{padding:20px 32px;font-weight:700;letter-spacing:.02em;color:" + accent + "}" +
      ".hero{padding:48px 32px 32px;max-width:880px}" +
      "h1{font-size:44px;line-height:1.1;margin:0 0 16px}" +
      ".sub{font-size:20px;color:#b9b9c9;margin:0 0 28px}" +
      ".cta{display:inline-block;background:" + accent + ";color:#0d0d14;font-weight:700;padding:14px 26px;border-radius:999px}" +
      ".grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;padding:16px 32px 48px}" +
      ".card{background:#17172a;border:1px solid #2a2a44;border-top:3px solid " + accent + ";border-radius:14px;padding:20px}" +
      ".card h3{margin:0 0 8px;font-size:18px}.card p{margin:0;color:#b9b9c9}" +
      "</style></head><body>" +
      "<header>" + e(input.product_name) + "</header>" +
      "<main><section class=\"hero\"><h1>" + e(input.headline) + "</h1><p class=\"sub\">" + e(input.subheadline) + "</p>" +
      "<span class=\"cta\">" + e(input.cta) + "</span></section>" +
      "<section class=\"grid\">" + featureHtml + "</section></main></body></html>";
    var text = [input.product_name, input.headline, input.subheadline, input.cta]
      .concat(input.features.flatMap(function (f) { return [f.title, f.body]; }))
      .join(" ");
    var wordCount = text.split(/\s+/).filter(Boolean).length;
    return { html: html, word_count: wordCount };
  }

  // ---------- score_pitch ----------

  var CRITERIA = [
    { key: "problem", label: "Problem", weight: 25, next_step: "Interview target customers this week and write down their exact words about the pain." },
    { key: "market", label: "Market", weight: 20, next_step: "Test the market assumptions with a small real signal, such as a landing page with a waitlist or pre-order." },
    { key: "differentiation", label: "Differentiation", weight: 25, next_step: "Name one thing you do that alternatives cannot copy quickly, and test it with users." },
    { key: "feasibility", label: "Feasibility", weight: 15, next_step: "Build the smallest version that delivers the core value, by hand if needed, and run it with a few users." },
    { key: "business_model", label: "Business model", weight: 15, next_step: "Ask early users to pay, even a small amount, to test willingness to pay." },
  ];

  function gradeFor(total) {
    if (total >= 85) return "A";
    if (total >= 70) return "B";
    if (total >= 55) return "C";
    return "D";
  }

  function scorePitch(input) {
    var breakdown = CRITERIA.map(function (c) {
      var entry = input[c.key];
      return {
        criterion: c.key,
        label: c.label,
        score: entry.score,
        weight: c.weight,
        points: Math.round(entry.score * c.weight) / 10,
        rationale: entry.rationale,
      };
    });
    var total = Math.round(breakdown.reduce(function (sum, b) { return sum + (b.score * b.weight) / 10; }, 0));
    // Lowest score wins; ties go to the higher-weighted criterion (it costs more points).
    var weakest = breakdown.reduce(function (low, b) {
      return b.score < low.score || (b.score === low.score && b.weight > low.weight) ? b : low;
    });
    return {
      total: total,
      grade: gradeFor(total),
      breakdown: breakdown,
      top_risk: weakest.rationale,
      next_step: CRITERIA.find(function (c) { return c.key === weakest.criterion; }).next_step,
    };
  }

  // ---------- resource ----------

  var RUBRIC_URI = "playbook://pitch-rubric";
  var RUBRIC_NAME = "pitch-rubric";
  var RUBRIC_TITLE = "Pitch rubric";
  var RUBRIC_DESCRIPTION = "How the co-founder agent scores a pitch: criteria, weights and grade bands.";

  var RUBRIC_MARKDOWN = [
    "# Pitch rubric",
    "",
    "Score each criterion from 1 (weak) to 10 (strong) and give a one-sentence rationale.",
    "",
    "| Criterion | Weight | What a 10 looks like |",
    "|---|---|---|",
    "| Problem | 25% | A painful, frequent problem that a specific group of people clearly has |",
    "| Market | 20% | A reachable customer segment that is large enough to matter |",
    "| Differentiation | 25% | A clear reason to choose this over today's alternatives |",
    "| Feasibility | 15% | A small team can build and deliver a first version quickly |",
    "| Business model | 15% | Someone pays, and the unit economics can work |",
    "",
    "Total = sum of (score x weight / 10), from 10 to 100.",
    "Grades: A >= 85, B >= 70, C >= 55, D below 55.",
    "The lowest-scoring criterion is the top risk.",
    "",
  ].join("\n");

  // ---------- registry (schemas are added by server/tools.mjs) ----------

  var TOOLS = [
    {
      name: "size_market",
      title: "Size the market",
      description:
        "Estimate TAM, SAM and SOM from supplied assumptions (TAM = customers x annual price; SAM = TAM x serviceable share; SOM = SAM x obtainable share). Results are assumption-based, not market research.",
      handler: sizeMarket,
    },
    {
      name: "scan_competitors",
      title: "Scan competitors",
      description:
        "Rate supplied alternatives by threat (direct = high, indirect = medium, status quo = medium or low) and find white space: the weaknesses our edge addresses.",
      handler: scanCompetitors,
    },
    {
      name: "draft_landing_page",
      title: "Draft a landing page",
      description:
        "Render a self-contained landing page (inline CSS, no scripts) from a product name, headline, subheadline, exactly three features, a call to action and an accent color.",
      handler: draftLandingPage,
    },
    {
      name: "score_pitch",
      title: "Score the pitch",
      description:
        "Score the idea with the pitch rubric (problem 25%, market 20%, differentiation 25%, feasibility 15%, business model 15%). Returns total, grade, breakdown, top risk and a next step.",
      handler: scorePitch,
    },
  ];

  return {
    escapeHtml: escapeHtml,
    keywords: keywords,
    sizeMarket: sizeMarket,
    threatLevel: threatLevel,
    scanCompetitors: scanCompetitors,
    draftLandingPage: draftLandingPage,
    CRITERIA: CRITERIA,
    gradeFor: gradeFor,
    scorePitch: scorePitch,
    RUBRIC_URI: RUBRIC_URI,
    RUBRIC_NAME: RUBRIC_NAME,
    RUBRIC_TITLE: RUBRIC_TITLE,
    RUBRIC_DESCRIPTION: RUBRIC_DESCRIPTION,
    RUBRIC_MARKDOWN: RUBRIC_MARKDOWN,
    TOOLS: TOOLS,
  };
});
