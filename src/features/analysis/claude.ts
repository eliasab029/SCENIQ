import Anthropic from '@anthropic-ai/sdk';

import type { EffectId } from '@/features/effects/effects';

import { buildUserText, SYSTEM_PROMPT } from './prompt';
import { ANALYSIS_JSON_SCHEMA, normalizeAnalysis } from './schema';
import type { ImageAnalysis } from './types';

/**
 * Image analysis with Claude, called directly from the browser with the user's own API key.
 *
 * The key never leaves the device except in the request to api.anthropic.com. It is not part of
 * the code or the repository. `dangerouslyAllowBrowser` is required for direct browser calls; it
 * is acceptable here because the only key in play is the user's own, entered on their own device.
 */

export type ClaudeModelId = 'claude-opus-5-6' | 'claude-sonnet-5-6' | 'claude-haiku-5-5';

export interface ClaudeModelOption {
  id: ClaudeModelId;
  label: string;
  tagline: string;
  /** Rough cost per analysis, from list prices */
  costHint: string;
  /** USD per 1M tokens (Anthropic list price, Dec 2026) */
  inputPerMTok: number;
  outputPerMTok: number;
  /** Server-side refusal fallback is available for this model */
  serverFallback: boolean;
}

export const CLAUDE_MODELS: ClaudeModelOption[] = [
  {
    id: 'claude-opus-5-6',
    label: 'Opus 5.6',
    tagline: 'Beste Qualität',
    costHint: 'ca. 3 Cent pro Foto',
    inputPerMTok: 4,
    outputPerMTok: 20,
    serverFallback: true,
  },
  {
    id: 'claude-sonnet-5-6',
    label: 'Sonnet 5.6',
    tagline: 'Ausgewogen',
    costHint: 'ca. 1,5 Cent pro Foto',
    inputPerMTok: 2,
    outputPerMTok: 10,
    serverFallback: true,
  },
  {
    id: 'claude-haiku-5-5',
    label: 'Haiku 5.5',
    tagline: 'Am günstigsten',
    costHint: 'ca. 0,1 Cent pro Foto',
    inputPerMTok: 0.1,
    outputPerMTok: 0.5,
    serverFallback: false,
  },
];

export const DEFAULT_CLAUDE_MODEL: ClaudeModelId = 'claude-opus-5-6';

export function getClaudeModel(id: string | undefined): ClaudeModelOption {
  return CLAUDE_MODELS.find((m) => m.id === id) ?? CLAUDE_MODELS[0];
}

/** Display name for any model id the API reports (fallbacks can answer with another model). */
export function modelDisplayName(id: string): string {
  const known = CLAUDE_MODELS.find((m) => id.startsWith(m.id));
  if (known) return `Claude ${known.label}`;
  return id.replace(/^claude-/, 'Claude ').replace(/-(\d+)-(\d+)$/, ' $1.$2');
}

export interface AnalysisUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  /** Estimated cost in USD from list prices. Undefined for a model without known prices. */
  costUsd?: number;
}

export interface ClaudeAnalyzeInput {
  apiKey: string;
  model: ClaudeModelId;
  imageBase64: string;
  mediaType: 'image/jpeg' | 'image/png';
  effect: EffectId | null;
  context: string;
}

export interface ClaudeAnalyzeResult {
  analysis: ImageAnalysis;
  usage: AnalysisUsage;
}

/** User-facing error with a German message. */
export class AnalysisError extends Error {
  constructor(
    message: string,
    readonly kind: 'key' | 'credit' | 'rate' | 'network' | 'refused' | 'aborted' | 'server' | 'output' | 'other',
  ) {
    super(message);
  }
}

function createClient(apiKey: string): Anthropic {
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 120_000 });
}

function estimateCost(modelId: string, usage: Anthropic.Beta.BetaUsage): number | undefined {
  const m = CLAUDE_MODELS.find((x) => modelId.startsWith(x.id));
  if (!m) return undefined;
  const input =
    usage.input_tokens +
    (usage.cache_creation_input_tokens ?? 0) * 1.25 +
    (usage.cache_read_input_tokens ?? 0) * 0.1;
  return (input * m.inputPerMTok + usage.output_tokens * m.outputPerMTok) / 1_000_000;
}

function toAnalysisError(e: unknown): AnalysisError {
  if (e instanceof AnalysisError) return e;
  if (e instanceof Anthropic.APIUserAbortError) return new AnalysisError('Abgebrochen.', 'aborted');
  if (e instanceof Anthropic.AuthenticationError)
    return new AnalysisError('Der API-Key ist ungültig oder wurde gelöscht. Prüfe ihn in den Einstellungen.', 'key');
  if (e instanceof Anthropic.PermissionDeniedError)
    return new AnalysisError('Dieser API-Key darf das gewählte Modell nicht nutzen.', 'key');
  if (e instanceof Anthropic.NotFoundError)
    return new AnalysisError('Das gewählte Modell ist für deinen Key nicht verfügbar. Wähle ein anderes in den Einstellungen.', 'key');
  if (e instanceof Anthropic.RateLimitError)
    return new AnalysisError('Zu viele Anfragen in kurzer Zeit. Warte einen Moment und versuche es erneut.', 'rate');
  if (e instanceof Anthropic.BadRequestError)
    // Most common cause for a direct user: no credit left. The API message says which case it is.
    return new AnalysisError(
      `Claude hat die Anfrage abgelehnt. Häufigster Grund: kein Guthaben mehr. Details: ${e.message}`,
      'credit',
    );
  if (e instanceof Anthropic.APIConnectionError)
    return new AnalysisError('Keine Verbindung zu Claude. Prüfe deine Internetverbindung.', 'network');
  if (e instanceof Anthropic.InternalServerError)
    return new AnalysisError('Claude ist gerade überlastet. Versuche es gleich noch einmal.', 'server');
  if (e instanceof Anthropic.APIError) return new AnalysisError(`Fehler von Claude (${e.status}): ${e.message}`, 'other');
  return new AnalysisError(e instanceof Error ? e.message : String(e), 'other');
}

/** Checks that the key works and may use the model. Costs nothing (no tokens). */
export async function verifyApiKey(apiKey: string, model: ClaudeModelId, signal?: AbortSignal): Promise<void> {
  try {
    await createClient(apiKey).models.retrieve(model, {}, { signal });
  } catch (e) {
    throw toAnalysisError(e);
  }
}

export interface StructuredCallInput {
  apiKey: string;
  model: ClaudeModelId;
  system: string;
  content: Anthropic.Beta.BetaContentBlockParam[];
  schema: Record<string, unknown>;
  maxTokens?: number;
  /** German noun for error texts, e.g. "Analyse" */
  what: string;
  /** If set, the answer is streamed and this gets the JSON text received so far. */
  onText?: (snapshot: string) => void;
  /** Called for every billed response (also a discarded retry), for the cost log. */
  onUsage?: (usage: AnalysisUsage) => void;
}

function toUsage(model: string, u: Anthropic.Beta.BetaUsage): AnalysisUsage {
  return {
    model,
    inputTokens: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
    outputTokens: u.output_tokens,
    costUsd: estimateCost(model, u),
  };
}

export function addUsage(a: AnalysisUsage | null, b: AnalysisUsage): AnalysisUsage {
  if (!a) return b;
  return {
    model: b.model,
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    costUsd: a.costUsd !== undefined && b.costUsd !== undefined ? a.costUsd + b.costUsd : undefined,
  };
}

/**
 * One Claude request with structured JSON output. Shared by the image analysis and the
 * song suggestions. Returns the parsed (not yet validated) JSON and the usage.
 */
export async function callClaudeStructured(
  input: StructuredCallInput,
  signal?: AbortSignal,
): Promise<{ raw: unknown; usage: AnalysisUsage; model: string }> {
  const client = createClient(input.apiKey);
  const option = getClaudeModel(input.model);

  const body: Anthropic.Beta.MessageCreateParamsNonStreaming = {
        model: option.id,
        max_tokens: input.maxTokens ?? 8000,
        // Refusal fallback: if a safety check declines, the API retries on a suitable model.
        ...(option.serverFallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
        output_config: {
          effort: 'medium',
          format: { type: 'json_schema', schema: input.schema },
        },
        system: input.system,
        messages: [{ role: 'user' as const, content: input.content }],
      };

  let total: AnalysisUsage | null = null;
  const request = async () => {
    let response: Anthropic.Beta.BetaMessage;
    if (input.onText) {
      const onText = input.onText;
      const stream = client.beta.messages.stream(body, { signal });
      stream.on('text', (_delta, snapshot) => onText(snapshot));
      response = await stream.finalMessage();
    } else {
      response = await client.beta.messages.create(body, { signal });
    }
    const usage = toUsage(response.model, response.usage);
    total = addUsage(total, usage);
    input.onUsage?.(usage);
    return response;
  };

  try {
    let response = await request();
    // Output that never matched the schema: discard it and try once more.
    if (response.stop_reason === 'schema_enforcement_failed') response = await request();

    switch (response.stop_reason) {
      case 'end_turn':
        break;
      case 'refusal':
        throw new AnalysisError(`Claude hat die ${input.what} abgelehnt. Versuche es mit einem anderen Foto.`, 'refused');
      case 'max_tokens':
        throw new AnalysisError('Die Antwort war zu lang und wurde abgeschnitten. Bitte versuche es erneut.', 'output');
      default:
        throw new AnalysisError(`Unerwartete Antwort von Claude (${response.stop_reason ?? 'unbekannt'}).`, 'output');
    }

    const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      throw new AnalysisError(`Claude hat keine lesbare ${input.what} geliefert. Bitte versuche es erneut.`, 'output');
    }

    return { raw, model: response.model, usage: total! };
  } catch (e) {
    throw toAnalysisError(e);
  }
}

export async function analyzeWithClaude(
  input: ClaudeAnalyzeInput,
  signal?: AbortSignal,
  onUsage?: (usage: AnalysisUsage) => void,
): Promise<ClaudeAnalyzeResult> {
  const { raw, model, usage } = await callClaudeStructured(
    {
      onUsage,
      apiKey: input.apiKey,
      model: input.model,
      system: SYSTEM_PROMPT,
      schema: ANALYSIS_JSON_SCHEMA,
      what: 'Analyse',
      content: [
        { type: 'image', source: { type: 'base64', media_type: input.mediaType, data: input.imageBase64 } },
        { type: 'text', text: buildUserText(input.effect, input.context) },
      ],
    },
    signal,
  );
  return { analysis: normalizeAnalysis(raw, model), usage };
}

/** "0,03 $" style formatting for the UI. */
export function formatUsd(value: number | undefined): string {
  if (value === undefined) return 'unbekannt';
  if (value < 0.01) return '< 0,01\u00a0$';
  return `${value.toFixed(2).replace('.', ',')}\u00a0$`;
}
