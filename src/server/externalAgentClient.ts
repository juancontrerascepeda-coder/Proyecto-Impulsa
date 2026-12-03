import type { ExternalAgentContribution } from '../types/impulsa.ts';

const PRIVATE_OR_LOCAL_HOST_REGEX =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.0\.0\.0|\[?::1\]?|.*\.local$|.*\.internal$)/i;

/**
 * Validates an external AI agent base URL strictly for server-side outbound calls (HTTPS only, no SSRF targets).
 */
export function validateExternalAgentUrl(rawUrl: string | undefined): URL | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (PRIVATE_OR_LOCAL_HOST_REGEX.test(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface ExternalAgentEnvConfig {
  apiKey: string;
  baseUrl: URL;
  textModel: string;
  imageModel?: string;
}

/**
 * Reads optional secondary external AI agent credentials strictly from server environment variables.
 */
export function getExternalAgentConfig(): ExternalAgentEnvConfig | null {
  const apiKey = (process.env.EXTERNAL_AGENT_API_KEY || '').trim();
  if (!apiKey) return null;

  const baseUrl =
    validateExternalAgentUrl(process.env.EXTERNAL_AGENT_BASE_URL || 'https://api.openai.com/v1');
  if (!baseUrl) return null;

  return {
    apiKey,
    baseUrl,
    textModel: (process.env.EXTERNAL_AGENT_TEXT_MODEL || 'gpt-4o-mini').trim(),
    imageModel: (process.env.EXTERNAL_AGENT_IMAGE_MODEL || '').trim() || undefined
  };
}

/**
 * Consults a secondary OpenAI-compatible external AI agent on the server to provide
 * a concise complementary tip or verification note for the student.
 */
export async function consultExternalAgent(params: {
  studentPrompt: string;
  primarySummary: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}): Promise<ExternalAgentContribution | null> {
  const cfg = getExternalAgentConfig();
  if (!cfg) return null;

  const endpoint = `${cfg.baseUrl.toString().replace(/\/+$/, '')}/chat/completions`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 6000);
  const fetchImpl = params.fetchFn || fetch;

  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`
      },
      body: JSON.stringify({
        model: cfg.textModel,
        max_tokens: 180,
        messages: [
          {
            role: 'system',
            content:
              'Eres un segundo agente pedagógico colaborador en español claro (Lectura Fácil). Da exactamente 1 consejo práctico breve o ejemplo de verificación (máximo 45 palabras) que complemente la explicación principal.'
          },
          {
            role: 'user',
            content: `Consulta del estudiante: ${params.studentPrompt.slice(0, 600)}\nResumen del tutor principal: ${params.primarySummary.slice(0, 400)}`
          }
        ]
      })
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) return null;

    return {
      agente: `Agente Externo (${cfg.textModel})`,
      resumen: text.slice(0, 420)
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Generates an image via a configured external OpenAI-compatible image API on the server when enabled.
 */
export async function generateExternalAgentImage(params: {
  prompt: string;
  size?: '1024x1024' | '1536x1024' | '1024x1536';
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}): Promise<{ imageUrl: string; modelUsed: string } | null> {
  const cfg = getExternalAgentConfig();
  if (!cfg || !cfg.imageModel) return null;

  const endpoint = `${cfg.baseUrl.toString().replace(/\/+$/, '')}/images/generations`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 25000);
  const fetchImpl = params.fetchFn || fetch;

  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`
      },
      body: JSON.stringify({
        model: cfg.imageModel,
        prompt: `Ilustración educativa clara, accesible, alto contraste y sin texto recargado: ${params.prompt.slice(0, 800)}`,
        n: 1,
        size: params.size || '1024x1024',
        response_format: 'b64_json'
      })
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      data?: { b64_json?: string; url?: string }[];
    };
    const first = data.data?.[0];
    if (first?.b64_json) {
      return {
        imageUrl: `data:image/png;base64,${first.b64_json}`,
        modelUsed: cfg.imageModel
      };
    }
    if (first?.url && /^https:\/\//i.test(first.url)) {
      return {
        imageUrl: first.url,
        modelUsed: cfg.imageModel
      };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
