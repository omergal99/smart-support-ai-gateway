import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { TicketInputSchema } from './agent/schemas.js';
import { runAgent, runAgentStream } from './agent/graph.js';
import { listMockCustomerIds } from './tools/mockDatabase.js';
import {
  createLangfuseHandler,
  createTrace,
  flushLangfuse,
  getTraceIdFromHandler,
} from './infrastructure/langfuse.js';

function buildResponse(result: Awaited<ReturnType<typeof runAgent>>, ticketId: string, traceId?: string) {
  return {
    ticketId,
    decision: result.decision!,
    logs: result.logs,
    guardrailApplied: result.guardrailApplied,
    traceId,
    enrichedData: result.enrichedData ?? undefined,
    ragContext: result.ragContext,
  };
}

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'smartsupport-ai-gateway',
      langfuse: config.langfuse.enabled,
      llm: config.openai.apiKey ? 'openai' : 'policy-engine',
      langfuseUrl: config.langfuse.baseUrl,
    });
  });

  app.get('/api/customers', (_req, res) => {
    res.json({ customers: listMockCustomerIds() });
  });

  app.post('/api/tickets/stream', async (req, res) => {
    const parsed = TicketInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors });
      return;
    }

    const ticketId = uuidv4();
    const { subject, description, customerId } = parsed.data;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const trace = createTrace({
      name: 'ticket-resolution',
      sessionId: ticketId,
      userId: customerId,
      input: { subject, description, customerId },
    });

    const langfuseHandler = createLangfuseHandler({
      sessionId: ticketId,
      userId: customerId,
      traceName: 'ticket-resolution',
    });

    const send = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      send('started', { ticketId, subject, customerId });

      for await (const event of runAgentStream({
        ticketId,
        subject,
        description,
        customerId,
        callbacks: langfuseHandler ? [langfuseHandler] : undefined,
      })) {
        if (event.type === 'complete') {
          const traceId = trace?.id ?? getTraceIdFromHandler(langfuseHandler);

          if (event.result.error && !event.result.decision) {
            trace?.update({ output: { error: event.result.error } });
            send('error', { ticketId, error: event.result.error, logs: event.result.logs });
          } else {
            const response = buildResponse(event.result, ticketId, traceId);
            trace?.update({ output: response });
            send('complete', response);
          }
        } else {
          send(event.type, event);
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Stream failed';
      send('error', { ticketId, error: message });
    } finally {
      await flushLangfuse();
      res.end();
    }
  });

  app.post('/api/tickets', async (req, res) => {
    const parsed = TicketInputSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const ticketId = uuidv4();
    const { subject, description, customerId } = parsed.data;

    const trace = createTrace({
      name: 'ticket-resolution',
      sessionId: ticketId,
      userId: customerId,
      input: { subject, description, customerId },
    });

    const langfuseHandler = createLangfuseHandler({
      sessionId: ticketId,
      userId: customerId,
      traceName: 'ticket-resolution',
    });

    const span = trace?.span({
      name: 'langgraph-execution',
      input: { subject, description, customerId },
    });

    try {
      const result = await runAgent({
        ticketId,
        subject,
        description,
        customerId,
        callbacks: langfuseHandler ? [langfuseHandler] : undefined,
      });

      const traceId = trace?.id ?? getTraceIdFromHandler(langfuseHandler);

      if (result.error && !result.decision) {
        span?.end({ level: 'ERROR', output: { error: result.error } });
        trace?.update({ output: { error: result.error } });
        res.status(422).json({
          ticketId,
          error: result.error,
          logs: result.logs,
          traceId,
        });
        return;
      }

      const response = buildResponse(result, ticketId, traceId);

      span?.end({ output: response });
      trace?.update({ output: response });

      res.json(response);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal server error';
      span?.end({ level: 'ERROR', output: { error: message } });
      trace?.update({ output: { error: message } });
      res.status(500).json({ error: message, ticketId });
    } finally {
      await flushLangfuse();
    }
  });

  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const app = createApp();
  app.listen(config.port, () => {
    console.log(`SmartSupport-AI Gateway running on http://localhost:${config.port}`);
    console.log(`  Decision engine: ${config.openai.apiKey ? 'OpenAI' : 'Policy Engine (local)'}`);
    console.log(`  Langfuse: ${config.langfuse.enabled ? config.langfuse.baseUrl : 'disabled'}`);
  });
}
