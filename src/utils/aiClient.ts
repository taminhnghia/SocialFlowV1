// Shared AI Engine Preference (Default: "local" — Standalone 0-cost mode without requiring Gemini API)

export type AiEngineMode = "local" | "gemini";

const STORAGE_KEY = "socialflow_ai_engine_mode";
const EVENT_NAME = "socialflow-ai-engine-change";

export function getAiEngineMode(): AiEngineMode {
  if (typeof window === "undefined") return "local";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === "gemini" ? "gemini" : "local";
  } catch {
    return "local";
  }
}

export function setAiEngineMode(mode: AiEngineMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota / private mode errors
  }
  window.dispatchEvent(new CustomEvent<AiEngineMode>(EVENT_NAME, { detail: mode }));
}

export function subscribeAiEngineMode(listener: (mode: AiEngineMode) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<AiEngineMode>;
    listener(custom.detail === "gemini" ? "gemini" : "local");
  };
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

export function aiPost(url: string, body: Record<string, unknown>): Promise<Response> {
  const mode = getAiEngineMode();
  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-AI-Engine": mode,
    },
    body: JSON.stringify({ ...body, engineMode: mode }),
  });
}
