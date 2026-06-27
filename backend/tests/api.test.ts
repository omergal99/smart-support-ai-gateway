import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { resetAgentGraph } from '../src/agent/graph.js';
import { resetVectorStore } from '../src/infrastructure/vectorStore.js';
import { resetChatModel } from '../src/infrastructure/llm.js';

describe('POST /api/tickets', () => {
  const app = createApp();

  beforeEach(() => {
    delete process.env.OPENAI_API_KEY;
    resetAgentGraph();
    resetVectorStore();
    resetChatModel();
  });

  it('returns 400 for invalid input', async () => {
    const res = await request(app).post('/api/tickets').send({ subject: '' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it('processes a valid ticket request', async () => {
    const res = await request(app).post('/api/tickets').send({
      subject: 'Password reset',
      description: 'I need help resetting my password.',
      customerId: 'cust-001',
    });

    expect(res.status).toBe(200);
    expect(res.body.ticketId).toBeDefined();
    expect(res.body.decision.action).toBeDefined();
    expect(res.body.logs.length).toBeGreaterThan(0);
  });

  it('returns 422 for unknown customer', async () => {
    const res = await request(app).post('/api/tickets').send({
      subject: 'Help',
      description: 'General help needed',
      customerId: 'nonexistent',
    });

    expect(res.status).toBe(422);
    expect(res.body.error).toContain('Customer not found');
  });
});

describe('GET /health', () => {
  it('returns service health', async () => {
    const app = createApp();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
