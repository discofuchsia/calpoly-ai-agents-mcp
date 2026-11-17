// The agent loop lives in shared/agent-loop.cjs so the in-browser offline
// mode runs the same code. This module keeps the Node import path stable.
import loop from "../shared/agent-loop.cjs";

export const { RUBRIC_URI, TOOL_TIMEOUT_MS, buildSystemPrompt, runAgent } = loop;
