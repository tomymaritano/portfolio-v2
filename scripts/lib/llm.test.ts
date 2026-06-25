import { describe, it, expect } from "vitest";
import { buildClaudeRequest } from "./llm";

describe("buildClaudeRequest", () => {
  const req = buildClaudeRequest("claude-haiku-4-5-20251001", "SYS", "USER");

  it("does not send unsupported thinking/output_config params", () => {
    expect("thinking" in req).toBe(false);
    expect("output_config" in req).toBe(false);
  });

  it("sends the model, system prompt, and user content", () => {
    expect(req.model).toBe("claude-haiku-4-5-20251001");
    const systemBlock = Array.isArray(req.system) ? req.system[0] : req.system;
    expect(typeof systemBlock === "object" && "text" in systemBlock ? systemBlock.text : systemBlock).toBe("SYS");
    expect(req.messages[0]?.content).toContain("USER");
    expect(req.max_tokens).toBe(1024);
  });
});
