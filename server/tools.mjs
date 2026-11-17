// Tool registry for the "startup-cofounder" MCP server: the pure tool logic
// from shared/tools-core.cjs (also used by the in-browser offline mode) plus
// the zod input and output schemas the MCP server validates against.
import { z } from "zod";
import core from "../shared/tools-core.cjs";

export const {
  escapeHtml,
  sizeMarket,
  threatLevel,
  scanCompetitors,
  draftLandingPage,
  CRITERIA,
  gradeFor,
  scorePitch,
  RUBRIC_URI,
  RUBRIC_NAME,
  RUBRIC_TITLE,
  RUBRIC_DESCRIPTION,
  RUBRIC_MARKDOWN,
} = core;

// ---------- size_market ----------

export const sizeMarketInput = {
  segment: z.string().min(1).max(200).describe("Who the customers are"),
  customer_count: z.number().int().positive().describe("Number of potential customers in the segment"),
  annual_price_usd: z.number().positive().describe("Expected annual revenue per customer, in USD"),
  serviceable_share: z.number().min(0).max(1).describe("Share of the market you can serve (0..1)"),
  obtainable_share: z.number().min(0).max(1).describe("Share of the serviceable market you can win (0..1)"),
  assumptions: z.array(z.string().max(300)).max(10).describe("The assumptions behind these numbers"),
};

export const sizeMarketOutput = {
  segment: z.string(),
  tam_usd: z.number(),
  sam_usd: z.number(),
  som_usd: z.number(),
  formula: z.string(),
  assumptions: z.array(z.string()),
};

// ---------- scan_competitors ----------

const competitorShape = z.object({
  name: z.string().min(1).max(120),
  kind: z.enum(["direct", "indirect", "status_quo"]),
  strengths: z.array(z.string().max(200)).max(8),
  weaknesses: z.array(z.string().max(200)).max(8),
});

export const scanCompetitorsInput = {
  idea: z.string().min(1).max(500),
  competitors: z.array(competitorShape).min(1).max(6).describe("Alternatives customers use today"),
  our_edge: z.string().min(1).max(300).describe("What this idea does better"),
};

export const scanCompetitorsOutput = {
  competitors: z.array(
    competitorShape.extend({ threat: z.enum(["high", "medium", "low"]) }),
  ),
  white_space: z.array(z.string()),
  summary: z.string(),
};

// ---------- draft_landing_page ----------

export const draftLandingPageInput = {
  product_name: z.string().min(1).max(60),
  headline: z.string().min(1).max(120),
  subheadline: z.string().min(1).max(240),
  features: z
    .array(z.object({ title: z.string().min(1).max(60), body: z.string().min(1).max(240) }))
    .length(3)
    .describe("Exactly three features"),
  cta: z.string().min(1).max(40).describe("Call-to-action button text"),
  accent_hex: z.string().regex(/^#[0-9a-fA-F]{6}$/).describe("Accent color, e.g. #7c5cff"),
};

export const draftLandingPageOutput = {
  html: z.string(),
  word_count: z.number().int(),
};

// ---------- score_pitch ----------

const criterionInput = z.object({
  score: z.number().int().min(1).max(10),
  rationale: z.string().min(1).max(400),
});

export const scorePitchInput = Object.fromEntries(
  CRITERIA.map((c) => [c.key, criterionInput.describe(`${c.label} (weight ${c.weight}%)`)]),
);

export const scorePitchOutput = {
  total: z.number(),
  grade: z.enum(["A", "B", "C", "D"]),
  breakdown: z.array(
    z.object({
      criterion: z.string(),
      label: z.string(),
      score: z.number(),
      weight: z.number(),
      points: z.number(),
      rationale: z.string(),
    }),
  ),
  top_risk: z.string(),
  next_step: z.string(),
};

// ---------- registry ----------

const SCHEMAS = {
  size_market: [sizeMarketInput, sizeMarketOutput],
  scan_competitors: [scanCompetitorsInput, scanCompetitorsOutput],
  draft_landing_page: [draftLandingPageInput, draftLandingPageOutput],
  score_pitch: [scorePitchInput, scorePitchOutput],
};

export const toolDefs = core.TOOLS.map((t) => ({
  name: t.name,
  title: t.title,
  description: t.description,
  inputSchema: SCHEMAS[t.name][0],
  outputSchema: SCHEMAS[t.name][1],
  handler: t.handler,
}));
