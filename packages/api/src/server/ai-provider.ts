import { CircuitBreaker, withRetry } from "./resilience";

export type AiProviderKind = "anthropic" | "openai" | "openrouter" | "ollama";

export type AiCompletionRequest = {
  system?: string;
  prompt: string;
  maxTokens?: number;
  /** Optional model override (e.g. `CHAT_AI_MODEL`). */
  model?: string;
};

export type AiCompletionResult = {
  provider: AiProviderKind;
  model: string;
  text: string;
};

const AI_TIMEOUT_MS = 30_000;

const breakers = new Map<AiProviderKind, CircuitBreaker>();

function breakerFor(provider: AiProviderKind): CircuitBreaker {
  let breaker = breakers.get(provider);

  if (!breaker) {
    breaker = new CircuitBreaker(`ai:${provider}`, {
      failureThreshold: 5,
      resetTimeoutMs: 30_000,
    });
    breakers.set(provider, breaker);
  }

  return breaker;
}

class RetryableAiHttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function isRetryableAiError(error: unknown): boolean {
  if (error instanceof RetryableAiHttpError) {
    return error.status === 429 || error.status >= 500;
  }

  return error instanceof Error && error.name !== "AbortError";
}

/**
 * Provider-agnostic AI completion adapter supporting Anthropic, OpenAI,
 * OpenRouter, and self-hosted Ollama via `AI_PROVIDER` / `AI_API_KEY` /
 * `AI_BASE_URL` / `AI_MODEL` (falling back to `ANTHROPIC_API_KEY`).
 */
export function resolveAiConfig() {
  const rawProvider = (process.env.AI_PROVIDER ?? "").toLowerCase();
  const provider: AiProviderKind =
    rawProvider === "openai" ||
    rawProvider === "openrouter" ||
    rawProvider === "ollama"
      ? rawProvider
      : "anthropic";

  const apiKey =
    process.env.AI_API_KEY ??
    (provider === "anthropic" ? process.env.ANTHROPIC_API_KEY : undefined);

  const model =
    process.env.AI_MODEL ??
    (provider === "anthropic"
      ? "claude-3-5-sonnet-latest"
      : provider === "ollama"
        ? "llama3.1"
        : "gpt-4o-mini");

  const baseUrl =
    process.env.AI_BASE_URL ??
    (provider === "anthropic"
      ? "https://api.anthropic.com/v1"
      : provider === "openrouter"
        ? "https://openrouter.ai/api/v1"
        : provider === "ollama"
          ? "http://localhost:11434/v1"
          : "https://api.openai.com/v1");

  const configured =
    provider === "ollama" ? Boolean(process.env.AI_PROVIDER) : Boolean(apiKey);

  return { provider, apiKey, model, baseUrl, configured };
}

export async function completeWithAi(
  request: AiCompletionRequest,
): Promise<AiCompletionResult | null> {
  const cfg = resolveAiConfig();

  if (!cfg.configured) {
    return null;
  }

  const model = request.model ?? cfg.model;

  return breakerFor(cfg.provider).execute(() =>
    withRetry(
      async () => {
        if (cfg.provider === "anthropic") {
          const res = await fetch(`${cfg.baseUrl}/messages`, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "x-api-key": cfg.apiKey ?? "",
              "anthropic-version": "2023-06-01",
            },
            body: JSON.stringify({
              model,
              max_tokens: request.maxTokens ?? 1024,
              ...(request.system ? { system: request.system } : {}),
              messages: [{ role: "user", content: request.prompt }],
            }),
            signal: AbortSignal.timeout(AI_TIMEOUT_MS),
          });

          if (!res.ok) {
            if (res.status === 429 || res.status >= 500) {
              throw new RetryableAiHttpError(
                res.status,
                `Anthropic API error: ${res.status}`,
              );
            }
            throw new Error(`Anthropic API error: ${res.status}`);
          }

          const json = (await res.json()) as {
            content?: Array<{ type: string; text?: string }>;
          };

          return {
            provider: cfg.provider,
            model,
            text: json.content?.find((c) => c.type === "text")?.text ?? "",
          };
        }

        const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...(cfg.apiKey ? { authorization: `Bearer ${cfg.apiKey}` } : {}),
          },
          body: JSON.stringify({
            model,
            max_tokens: request.maxTokens ?? 1024,
            messages: [
              ...(request.system
                ? [{ role: "system", content: request.system }]
                : []),
              { role: "user", content: request.prompt },
            ],
          }),
          signal: AbortSignal.timeout(AI_TIMEOUT_MS),
        });

        if (!res.ok) {
          if (res.status === 429 || res.status >= 500) {
            throw new RetryableAiHttpError(
              res.status,
              `AI provider (${cfg.provider}) error: ${res.status}`,
            );
          }
          throw new Error(`AI provider (${cfg.provider}) error: ${res.status}`);
        }

        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };

        return {
          provider: cfg.provider,
          model,
          text: json.choices?.[0]?.message?.content ?? "",
        };
      },
      {
        maxAttempts: 3,
        baseDelayMs: 300,
        maxDelayMs: 4_000,
        shouldRetry: isRetryableAiError,
      },
    ),
  );
}
