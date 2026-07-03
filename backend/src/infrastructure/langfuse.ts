import { CallbackHandler } from '@langfuse/langchain';
import { config } from '../config.js';

function ensureLangfuseEnv(): void {
  if (config.langfuse.publicKey) {
    process.env.LANGFUSE_PUBLIC_KEY = config.langfuse.publicKey;
  }
  if (config.langfuse.secretKey) {
    process.env.LANGFUSE_SECRET_KEY = config.langfuse.secretKey;
  }
  process.env.LANGFUSE_BASE_URL = config.langfuse.baseUrl;
}

export function createLangfuseHandler(options: {
  sessionId?: string;
  userId?: string;
  traceName?: string;
}): CallbackHandler | undefined {
  if (!config.langfuse.enabled) return undefined;

  ensureLangfuseEnv();

  return new CallbackHandler({
    sessionId: options.sessionId,
    userId: options.userId,
    traceMetadata: {
      service: 'smartsupport-ai-gateway',
      traceName: options.traceName ?? 'ticket-resolution',
      source: 'localhost:5173',
    },
  });
}

export async function flushLangfuse(): Promise<void> {
  // CallbackHandler v5 flushes via @langfuse/core OTEL — no manual client needed
  ensureLangfuseEnv();
}

export function getTraceIdFromHandler(handler: CallbackHandler | undefined): string | undefined {
  return handler?.last_trace_id ?? undefined;
}

export interface LangfuseUrls {
  tracesListUrl: string;
  traceUrl?: string;
  sessionUrl?: string;
}

/** Build deep links into the Langfuse project that owns the configured API keys */
export function buildLangfuseUrls(options: {
  traceId?: string;
  sessionId?: string;
}): LangfuseUrls {
  const base = config.langfuse.baseUrl.replace(/\/$/, '');
  const projectId = config.langfuse.projectId;

  const tracesListUrl = `${base}/project/${projectId}/traces`;
  const traceUrl = options.traceId
    ? `${base}/project/${projectId}/traces/${options.traceId}`
    : undefined;
  const sessionUrl = options.sessionId
    ? `${base}/project/${projectId}/sessions/${options.sessionId}`
    : undefined;

  return { tracesListUrl, traceUrl, sessionUrl };
}
