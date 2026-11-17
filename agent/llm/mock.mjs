// Scripted mock LLM with the same interface as the real providers. The planner
// lives in shared/mock-planner.cjs so the in-browser offline mode runs the
// same script. It needs no key or network; all numbers it supplies are
// labeled illustrative assumptions.
import planner from "../../shared/mock-planner.cjs";

export function createMockLLM(env = process.env) {
  return planner.createMockPlanner({ latencyMs: env.MOCK_LATENCY_MS });
}
