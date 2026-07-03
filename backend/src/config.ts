import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT ?? '4000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  openai: {
    get apiKey() {
      return process.env.OPENAI_API_KEY;
    },
    /** OpenAI-compatible endpoint — use https://aiapiv2.pekpik.com/v1 for free-llm-api-keys */
    baseUrl: process.env.OPENAI_BASE_URL,
    model: process.env.OPENAI_MODEL ?? 'deepseek-chat',
  },
  langfuse: {
    get publicKey() {
      return process.env.LANGFUSE_PUBLIC_KEY;
    },
    get secretKey() {
      return process.env.LANGFUSE_SECRET_KEY;
    },
    baseUrl: process.env.LANGFUSE_BASE_URL ?? 'http://localhost:3000',
    /** Must match the project your API keys belong to (see Langfuse → Project Settings) */
    projectId: process.env.LANGFUSE_PROJECT_ID ?? 'proj-ai-gateway-local',
    projectName: process.env.LANGFUSE_PROJECT_NAME ?? 'ai-gateway',
    get enabled() {
      return Boolean(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY);
    },
  },
  agent: {
    maxJsonRetries: parseInt(process.env.MAX_JSON_RETRIES ?? '3', 10),
  },
} as const;

export function getLlmMode(): string {
  if (!config.openai.apiKey) return 'policy-engine';
  if (config.openai.baseUrl?.includes('pekpik.com')) return `free-llm (${config.openai.model})`;
  if (config.openai.baseUrl) return `openai-compatible (${config.openai.model})`;
  return `openai (${config.openai.model})`;
}
