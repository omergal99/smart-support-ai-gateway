import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT ?? '4000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  openai: {
    get apiKey() {
      return process.env.OPENAI_API_KEY;
    },
    model: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
  },
  langfuse: {
    get publicKey() {
      return process.env.LANGFUSE_PUBLIC_KEY;
    },
    get secretKey() {
      return process.env.LANGFUSE_SECRET_KEY;
    },
    baseUrl: process.env.LANGFUSE_BASE_URL ?? 'http://localhost:3000',
    get enabled() {
      return Boolean(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY);
    },
  },
  agent: {
    maxJsonRetries: parseInt(process.env.MAX_JSON_RETRIES ?? '3', 10),
  },
} as const;
