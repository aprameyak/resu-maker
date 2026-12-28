import { Agent } from "@strands-agents/sdk";
import type { Model } from "@strands-agents/sdk";
import { ENV_VARS } from "../constants";

async function buildModel(): Promise<Model> {
  const provider = (process.env.LLM_PROVIDER || "gemini").toLowerCase();
  const modelId = process.env.LLM_MODEL || "gemini-3.8-flash";
  if (provider === "openai") {
    const { OpenAIModel } = await import("@strands-agents/sdk/models/openai");
    return new OpenAIModel({ api: "chat", apiKey: process.env.LLM_API_KEY, clientConfig: process.env.LLM_BASE_URL ? { baseURL: process.env.LLM_BASE_URL } : undefined, modelId });
  }
  if (provider === "anthropic") {
    const { AnthropicModel } = await import("@strands-agents/sdk/models/anthropic");
    return new AnthropicModel({ apiKey: process.env.LLM_API_KEY, modelId });
  }
  const { GoogleModel } = await import("@strands-agents/sdk/models/google");
  return new GoogleModel({ apiKey: ENV_VARS.GOOGLE_AI_API_KEY || process.env.LLM_API_KEY, modelId });
}

let model: Promise<Model> | null = null;

export async function complete(prompt: string): Promise<string> {
  model ??= buildModel();
  const agent = new Agent({ model: await model });
  const result = await agent.invoke(prompt);
  return result.lastMessage.content
    .filter((b): b is Extract<typeof b, { type: "textBlock" }> => b.type === "textBlock")
    .map((b) => b.text)
    .join("");
}
