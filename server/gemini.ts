import { GoogleGenAI } from '@google/genai';
import type { AnalysisReport, ChatMessage, UploadedDocument } from '../src/types/analysis.ts';

const PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const MAX_TOTAL_CONTEXT_CHARS = 360_000;

export class GeminiServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiServiceError(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.',
      503,
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildDocumentContext(documents: Pick<UploadedDocument, 'name' | 'extension' | 'wordCount' | 'extractedText'>[]): string {
  const perDocCap = Math.max(12_000, Math.floor(MAX_TOTAL_CONTEXT_CHARS / Math.max(documents.length, 1)));
  return documents
    .map((doc, idx) => {
      const body =
        doc.extractedText.length > perDocCap
          ? `${doc.extractedText.slice(0, perDocCap)}\n[Truncated for context window]`
          : doc.extractedText;
      return `=== DOCUMENT ${idx + 1}: ${doc.name} (${doc.extension.toUpperCase()}, ${doc.wordCount} words) ===\n${body}`;
    })
    .join('\n\n');
}

function isRateLimitError(err: unknown): boolean {
  const status = (err as { status?: number; statusCode?: number } | null)?.status ??
    (err as { status?: number; statusCode?: number } | null)?.statusCode;
  if (status === 429) return true;
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes('429') ||
    message.includes('RESOURCE_EXHAUSTED') ||
    message.includes('Rate limit') ||
    message.includes('too_many_requests')
  );
}

function mapGeminiApiError(err: unknown): GeminiServiceError {
  const status = (err as { status?: number; statusCode?: number } | null)?.status ??
    (err as { status?: number; statusCode?: number } | null)?.statusCode;
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('PERMISSION_DENIED') || status === 403 || message.includes('403') || message.includes('API_KEY_INVALID')) {
    return new GeminiServiceError(
      'Gemini API authentication failed. Verify your GEMINI_API_KEY in Settings > Secrets.',
      403,
    );
  }
  if (isRateLimitError(err)) {
    return new GeminiServiceError(
      'Gemini API rate limit or quota reached. Please wait briefly and try again.',
      429,
    );
  }
  if (status === 503 || message.includes('503') || message.includes('high demand') || message.includes('UNAVAILABLE')) {
    return new GeminiServiceError(
      'The Gemini service is temporarily experiencing high demand. Please retry in a few seconds.',
      503,
    );
  }
  return new GeminiServiceError(`Gemini analysis failed: ${message}`, 502);
}

async function createFlashInteraction(params: {
  ai: GoogleGenAI;
  input: string;
  systemInstruction: string;
  thinkingLevel: 'low' | 'medium';
  schema: Record<string, unknown>;
}) {
  const requestOptions = {
    retries: { strategy: 'none' as const },
    timeout_ms: 45_000,
  };

  try {
    return await params.ai.interactions.create(
      {
        model: PRIMARY_GEMINI_MODEL,
        input: params.input,
        system_instruction: params.systemInstruction,
        generation_config: { thinking_level: params.thinkingLevel },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: params.schema,
        },
      },
      requestOptions,
    );
  } catch (err) {
    if (!isRateLimitError(err)) {
      throw err;
    }
    // Fall back to gemini-3.5-flash-lite if the primary Flash model hits a rate/quota limit
    return await params.ai.interactions.create(
      {
        model: FALLBACK_GEMINI_MODEL,
        input: params.input,
        system_instruction: params.systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: params.schema,
        },
      },
      requestOptions,
    );
  }
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number; statusCode?: number } | null)?.status ??
        (err as { status?: number; statusCode?: number } | null)?.statusCode;
      const msg = err instanceof Error ? err.message : '';
      const isTransient =
        status === 503 ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('ECONNRESET');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  throw lastError;
}

const ANALYSIS_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reportTitle: { type: 'string', description: 'Concise editorial title grounded in the uploaded documents.' },
    periodCovered: { type: 'string', description: 'Timeframe or year covered by the documents (e.g., FY 2025, Q1-Q4 2025, or Period Not Specified).' },
    executiveSummary: { type: 'string', description: 'Comprehensive 2-3 paragraph synthesis grounded exclusively in the uploaded documents.' },
    keyMetrics: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          value: { type: 'string' },
          change: { type: 'string' },
          unit: { type: 'string' },
          context: { type: 'string' },
          category: { type: 'string' },
        },
        required: ['label', 'value', 'change', 'unit', 'context', 'category'],
      },
    },
    keyFindings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          detail: { type: 'string' },
          impact: { type: 'string', enum: ['high', 'medium', 'low'] },
          sourceDocument: { type: 'string' },
          evidenceQuote: { type: 'string' },
        },
        required: ['title', 'detail', 'impact', 'sourceDocument', 'evidenceQuote'],
      },
    },
    trendsAndPatterns: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          direction: { type: 'string', enum: ['upward', 'downward', 'stable', 'volatile'] },
          description: { type: 'string' },
          dataPoints: { type: 'string' },
        },
        required: ['title', 'direction', 'description', 'dataPoints'],
      },
    },
    chartSeries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          subtitle: { type: 'string' },
          chartType: { type: 'string', enum: ['bar', 'line', 'breakdown'] },
          unit: { type: 'string' },
          primaryLabel: { type: 'string' },
          secondaryLabel: { type: 'string' },
          data: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                value: { type: 'number' },
                secondaryValue: { type: 'number' },
              },
              required: ['label', 'value'],
            },
          },
        },
        required: ['id', 'title', 'subtitle', 'chartType', 'unit', 'primaryLabel', 'data'],
      },
    },
    recommendations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          priority: { type: 'string', enum: ['immediate', 'short-term', 'strategic'] },
          title: { type: 'string' },
          rationale: { type: 'string' },
          ownerArea: { type: 'string' },
        },
        required: ['priority', 'title', 'rationale', 'ownerArea'],
      },
    },
    risksAndGaps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          severity: { type: 'string', enum: ['critical', 'moderate', 'watch'] },
        },
        required: ['title', 'description', 'severity'],
      },
    },
    documentCoverage: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          documentName: { type: 'string' },
          primaryTopic: { type: 'string' },
          keyTakeaway: { type: 'string' },
        },
        required: ['documentName', 'primaryTopic', 'keyTakeaway'],
      },
    },
    suggestedQuestions: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'reportTitle',
    'periodCovered',
    'executiveSummary',
    'keyMetrics',
    'keyFindings',
    'trendsAndPatterns',
    'chartSeries',
    'recommendations',
    'risksAndGaps',
    'documentCoverage',
    'suggestedQuestions',
  ],
};

export async function analyzeDocumentsWithGemini(
  documents: UploadedDocument[],
  focus?: string,
): Promise<AnalysisReport> {
  const ai = getGeminiClient();
  const context = buildDocumentContext(documents);

  const systemInstruction = `You are the Year-in-Review Analyst, an authoritative executive research analyst.
Analyze ONLY the uploaded documents provided below. Follow these strict rules:
1. Ground every metric, finding, trend, quote, and recommendation strictly in the uploaded document text and tabular data.
2. NEVER fabricate statistics, dates, or chart data. If the documents contain quantitative time-series, financial figures, operational counts, or categorical totals, extract 2 to 3 accurate chartSeries using exact numbers from the documents. If a quantitative change percentage is not present in the source, write "N/A" or state the comparison basis explicitly. If the documents contain minimal quantitative data, return only the genuine quantitative series present (or an empty chartSeries array if none exist).
3. Include up to 6 keyMetrics, 4-6 keyFindings (with exact sourceDocument filename and a short verbatim or closely grounded evidenceQuote), 3-5 trendsAndPatterns, 3-5 recommendations, and 2-4 risksAndGaps.
4. Provide documentCoverage for every uploaded document by exact filename, and 4 suggestedQuestions tailored specifically to these documents.`;

  const userPrompt = [
    focus?.trim() ? `Analysis Focus Requested by User: ${focus.trim()}` : 'Perform a complete Year-in-Review executive analysis across all uploaded documents.',
    '',
    'Uploaded Document Contents:',
    context,
  ].join('\n');

  try {
    const interaction = await withRetry(() =>
      createFlashInteraction({
        ai,
        input: userPrompt,
        systemInstruction,
        thinkingLevel: 'medium',
        schema: ANALYSIS_RESPONSE_SCHEMA,
      }),
    );

    const raw = interaction.output_text?.trim();
    if (!raw) {
      throw new GeminiServiceError('Gemini returned an empty response during analysis.', 502);
    }

    const parsed = JSON.parse(raw) as Omit<AnalysisReport, 'generatedAt'>;
    return {
      ...parsed,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    if (err instanceof GeminiServiceError) throw err;
    throw mapGeminiApiError(err);
  }
}

const CHAT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    answer: {
      type: 'string',
      description: 'Direct, well-structured answer grounded solely in the uploaded documents.',
    },
    citations: {
      type: 'array',
      items: { type: 'string' },
      description: 'Exact filenames of the uploaded documents referenced in the answer.',
    },
    hasSufficientEvidence: {
      type: 'boolean',
      description: 'True if the documents contain sufficient facts to answer; false if key information is missing.',
    },
  },
  required: ['answer', 'citations', 'hasSufficientEvidence'],
};

export async function chatWithDocumentsUsingGemini(params: {
  documents: UploadedDocument[];
  messages: Array<Pick<ChatMessage, 'role' | 'content'>>;
  question: string;
}): Promise<{ answer: string; citations: string[]; hasSufficientEvidence: boolean }> {
  const ai = getGeminiClient();
  const context = buildDocumentContext(params.documents);

  const systemInstruction = `You are the Ask Your Documents assistant for Year-in-Review Analyst.
Rules:
1. Answer the user's question strictly using the provided uploaded document contents.
2. Cite the exact uploaded document filenames in your explanation and in the citations array.
3. If the uploaded documents do NOT contain the requested information—or only partially cover it—explicitly state what is missing, set hasSufficientEvidence to false, and NEVER invent, assume, or extrapolate facts beyond the documents.
4. Keep responses crisp, analytical, and directly helpful.`;

  const historyText = params.messages
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'User' : 'Analyst'}: ${m.content}`)
    .join('\n\n');

  const inputPrompt = [
    'UPLOADED DOCUMENTS:',
    context,
    '',
    historyText ? `CONVERSATION HISTORY:\n${historyText}\n` : '',
    `CURRENT QUESTION:\n${params.question}`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const interaction = await withRetry(() =>
      createFlashInteraction({
        ai,
        input: inputPrompt,
        systemInstruction,
        thinkingLevel: 'low',
        schema: CHAT_RESPONSE_SCHEMA,
      }),
    );

    const raw = interaction.output_text?.trim();
    if (!raw) {
      throw new GeminiServiceError('Gemini returned an empty response.', 502);
    }

    return JSON.parse(raw) as {
      answer: string;
      citations: string[];
      hasSufficientEvidence: boolean;
    };
  } catch (err) {
    if (err instanceof GeminiServiceError) throw err;
    throw mapGeminiApiError(err);
  }
}
