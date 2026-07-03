import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'node:url';
import { config, getLlmMode } from './config.js';
import { TicketInputSchema } from './agent/schemas.js';
import { runAgent, runAgentStream } from './agent/graph.js';
import { listMockCustomerIds } from './tools/mockDatabase.js';
import {
  buildLangfuseUrls,
  createLangfuseHandler,
  flushLangfuse,
  getTraceIdFromHandler,
} from './infrastructure/langfuse.js';

function buildResponse(
  result: Awaited<ReturnType<typeof runAgent>>,
  ticketId: string,
  traceId?: string,
) {
  const urls = buildLangfuseUrls({ traceId, sessionId: ticketId });

  return {
    ticketId,
    decision: result.decision!,
    logs: result.logs,
    guardrailApplied: result.guardrailApplied,
    traceId,
    traceUrl: urls.traceUrl,
    sessionUrl: urls.sessionUrl,
    langfuseTracesListUrl: urls.tracesListUrl,
    enrichedData: result.enrichedData ?? undefined,
    ragContext: result.ragContext,
  };
}

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req, res) => {
    const urls = buildLangfuseUrls({});
    res.json({
      status: 'ok',
      service: 'smartsupport-ai-gateway',
      langfuse: config.langfuse.enabled,
      llm: getLlmMode(),
      langfuseUrl: config.langfuse.baseUrl,
      langfuseProjectId: config.langfuse.projectId,
      langfuseProjectName: config.langfuse.projectName,
      langfuseTracesListUrl: urls.tracesListUrl,
      langfuseLoginHint: config.langfuse.enabled
        ? `Login at ${config.langfuse.baseUrl} → project "${config.langfuse.projectName}" (${config.langfuse.projectId})`
        : undefined,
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
          await flushLangfuse();
          const traceId = getTraceIdFromHandler(langfuseHandler);

          if (event.result.error && !event.result.decision) {
            send('error', { ticketId, error: event.result.error, logs: event.result.logs });
          } else {
            send('complete', buildResponse(event.result, ticketId, traceId));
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

    const langfuseHandler = createLangfuseHandler({
      sessionId: ticketId,
      userId: customerId,
      traceName: 'ticket-resolution',
    });

    try {
      const result = await runAgent({
        ticketId,
        subject,
        description,
        customerId,
        callbacks: langfuseHandler ? [langfuseHandler] : undefined,
      });

      await flushLangfuse();
      const traceId = getTraceIdFromHandler(langfuseHandler);

      if (result.error && !result.decision) {
        res.status(422).json({
          ticketId,
          error: result.error,
          logs: result.logs,
          traceId,
          ...buildLangfuseUrls({ traceId, sessionId: ticketId }),
        });
        return;
      }

      res.json(buildResponse(result, ticketId, traceId));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal server error';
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
    console.log(`  Decision engine: ${getLlmMode()}`);
    console.log(
      `  Langfuse: ${config.langfuse.enabled ? `${config.langfuse.baseUrl} → project ${config.langfuse.projectName}` : 'disabled'}`,
    );
  });
}
