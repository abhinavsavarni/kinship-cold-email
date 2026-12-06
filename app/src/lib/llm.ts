/**
 * Thin client for a local open-source LLM served by Ollama (https://ollama.com).
 * No API keys. If Ollama isn't reachable (e.g. on the hosted demo), callers fall back to
 * deterministic rule-based logic, so every feature still works without a model.
 */
const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434";
export const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5:3b";

let cached: { ok: boolean; at: number } | null = null;

export async function llmAvailable(): Promise<boolean> {
  if (process.env.DISABLE_LLM === "1") return false;
  if (cached && Date.now() - cached.at < 30_000) return cached.ok;
  try {
    const r = await fetch(`${OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(1500) });
    const j = (await r.json()) as { models?: { name: string }[] };
    const ok = r.ok && !!j.models?.some((m) => m.name.startsWith(OLLAMA_MODEL.split(":")[0]));
    cached = { ok, at: Date.now() };
  } catch {
    cached = { ok: false, at: Date.now() };
  }
  return cached.ok;
}

/** Ask the model for a JSON object. Returns null on any failure so callers can fall back. */
export async function llmJson<T>(system: string, user: string, timeoutMs = 45_000): Promise<T | null> {
  if (!(await llmAvailable())) return null;
  try {
    const r = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: false,
        format: "json",
        options: { temperature: 0.3, num_ctx: 4096 },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { message?: { content?: string } };
    return JSON.parse(j.message?.content ?? "null") as T;
  } catch {
    return null;
  }
}
