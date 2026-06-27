import { Langfuse } from 'langfuse';
import { CallbackHandler } from '@langfuse/langchain';
import { config } from '../config.js';

let langfuseClient: Langfuse | null = null;

function ensureLangfuseEnv(): void {
  if (config.langfuse.publicKey) {
    process.env.LANGFUSE_PUBLIC_KEY = config.langfuse.publicKey;
  }
  if (config.langfuse.secretKey) {
    process.env.LANGFUSE_SECRET_KEY = config.langfuse.secretKey;
  }
  process.env.LANGFUSE_BASE_URL = config.langfuse.baseUrl;
}

export function getLangfuseClient(): Langfuse | null {
  if (!config.langfuse.enabled) return null;

  if (!langfuseClient) {
    langfuseClient = new Langfuse({
      publicKey: config.langfuse.publicKey!,
      secretKey: config.langfuse.secretKey!,
      baseUrl: config.langfuse.baseUrl,
    });
  }

  return langfuseClient;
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
    },
  });
}

export async function flushLangfuse(): Promise<void> {
  const client = getLangfuseClient();
  if (client) {
    await client.flushAsync();
  }
}

export function createTrace(options: {
  name: string;
  sessionId?: string;
  userId?: string;
  input?: Record<string, unknown>;
}) {
  const client = getLangfuseClient();
  if (!client) return null;

  return client.trace({
    name: options.name,
    sessionId: options.sessionId,
    userId: options.userId,
    input: options.input,
  });
}

export function getTraceIdFromHandler(handler: CallbackHandler | undefined): string | undefined {
  return handler?.last_trace_id ?? undefined;
}
