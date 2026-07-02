import { describe, it, expect, beforeEach } from 'vitest';
import { buildAgentGraph, resetAgentGraph, runAgent } from '../src/agent/graph.js';
import { resetVectorStore } from '../src/infrastructure/vectorStore.js';
import { resetChatModel } from '../src/infrastructure/llm.js';
import { parseDecisionOutput } from '../src/agent/schemas.js';
import { applyGuardrails } from '../src/agent/guardrails.js';
import type { AgentState } from '../src/agent/state.js';

describe('Agent Graph', () => {
  beforeEach(() => {
    delete process.env.OPENAI_API_KEY;
    resetAgentGraph();
    resetVectorStore();
    resetChatModel();
  });

  it('builds and compiles the graph', () => {
    const graph = buildAgentGraph();
    expect(graph).toBeDefined();
    expect(typeof graph.invoke).toBe('function');
  });

  it('processes a password reset ticket end-to-end', async () => {
    const result = await runAgent({
      ticketId: 'test-001',
      subject: 'Password reset help',
      description: 'I forgot my password and need to reset it.',
      customerId: 'cust-001',
    });

    expect(result.error).toBeNull();
    expect(result.enrichedData?.name).toBe('Alice Johnson');
    expect(result.ragContext.length).toBeGreaterThan(0);
    expect(result.decision).not.toBeNull();
    expect(result.decision!.action).toBe('resolve');
    expect(result.logs.length).toBeGreaterThanOrEqual(3);

    const nodeNames = result.logs.map((l) => l.node);
    expect(nodeNames).toContain('enricher');
    expect(nodeNames).toContain('rag_lookup');
    expect(nodeNames).toContain('decision');
  });

  it('returns error for unknown customer', async () => {
    const result = await runAgent({
      ticketId: 'test-002',
      subject: 'Help',
      description: 'Need assistance',
      customerId: 'unknown-customer',
    });

    expect(result.error).toContain('Customer not found');
    expect(result.decision).toBeNull();
  });

  it('escalates production outage tickets', async () => {
    const result = await runAgent({
      ticketId: 'test-003',
      subject: 'Production outage',
      description: 'Our production API is completely down.',
      customerId: 'cust-001',
    });

    expect(result.decision?.action).toBe('escalate');
  });

  it('routes suspended account access issues to payment verification', async () => {
    const result = await runAgent({
      ticketId: 'test-004',
      subject: 'Cannot access my account',
      description: 'My dashboard says account suspended. I need help getting back in.',
      customerId: 'cust-003',
    });

    expect(result.enrichedData?.accountStatus).toBe('suspended');
    expect(result.decision?.action).toBe('request_info');
    expect(result.decision?.reasoning).toMatch(/suspended/i);
    expect(result.decision?.suggestedResponse).toMatch(/invoice|billing|payment/i);
  });

  it('auto-resolves standard-tier low-value billing via policy engine', async () => {
    const result = await runAgent({
      ticketId: 'test-005',
      subject: 'Refund for starter plan',
      description: 'I was charged $29 and want a refund. Billing dispute.',
      customerId: 'cust-002',
    });

    expect(result.decision?.action).toBe('resolve');
    expect(result.decision?.reasoning).toMatch(/under \$50/i);
  });
});

describe('Zod Schema Validation', () => {
  it('parses valid JSON decision output', () => {
    const raw = JSON.stringify({
      action: 'resolve',
      confidence: 0.9,
      reasoning: 'Test reasoning',
      suggestedResponse: 'Test response',
    });

    const result = parseDecisionOutput(raw);
    expect(result.action).toBe('resolve');
    expect(result.confidence).toBe(0.9);
  });

  it('parses JSON wrapped in markdown fences', () => {
    const raw = '```json\n{"action":"escalate","confidence":0.95,"reasoning":"Critical","suggestedResponse":"Escalating"}\n```';
    const result = parseDecisionOutput(raw);
    expect(result.action).toBe('escalate');
  });

  it('rejects invalid action enum', () => {
    const raw = JSON.stringify({
      action: 'invalid_action',
      confidence: 0.5,
      reasoning: 'Test',
      suggestedResponse: 'Test',
    });

    expect(() => parseDecisionOutput(raw)).toThrow();
  });
});

describe('Guardrails', () => {
  const baseState: AgentState = {
    ticketId: 'g-001',
    subject: 'Billing refund request',
    description: 'I want a refund for my $29 subscription charge.',
    customerId: 'cust-002',
    enrichedData: {
      customerId: 'cust-002',
      name: 'Bob Martinez',
      email: 'bob@startup.io',
      tier: 'standard',
      accountStatus: 'active',
      openTickets: 0,
      lifetimeValue: 1200,
      recentOrders: [{ id: 'ord-201', product: 'Starter Plan', amount: 29 }],
    },
    ragContext: [],
    decision: null,
    logs: [],
    retryCount: 0,
    guardrailApplied: false,
    error: null,
  };

  it('blocks escalation for standard-tier low-value billing disputes', () => {
    const decision = {
      action: 'escalate' as const,
      confidence: 0.8,
      reasoning: 'Billing issue needs review',
      suggestedResponse: 'Escalating to billing team',
      category: 'billing',
    };

    const result = applyGuardrails(baseState, decision);
    expect(result.applied).toBe(true);
    expect(result.decision.action).toBe('resolve');
    expect(result.decision.reasoning).toContain('[GUARDRAIL]');
  });

  it('blocks auto-resolve for suspended account access issues', () => {
    const suspendedState: AgentState = {
      ...baseState,
      subject: 'Cannot access my account',
      description: 'My dashboard says account suspended.',
      enrichedData: {
        ...baseState.enrichedData!,
        accountStatus: 'suspended',
        name: 'Carol Chen',
      },
    };

    const decision = {
      action: 'resolve' as const,
      confidence: 0.8,
      reasoning: 'Generic KB match',
      suggestedResponse: 'Clear your browser cache.',
    };

    const result = applyGuardrails(suspendedState, decision);
    expect(result.applied).toBe(true);
    expect(result.decision.action).toBe('request_info');
  });

  it('redirects escalation for suspended accounts', () => {
    const suspendedState: AgentState = {
      ...baseState,
      subject: 'Cannot access dashboard',
      description: 'My account is not working',
      enrichedData: {
        ...baseState.enrichedData!,
        accountStatus: 'suspended',
      },
    };

    const decision = {
      action: 'escalate' as const,
      confidence: 0.85,
      reasoning: 'Access issue',
      suggestedResponse: 'Escalating',
    };

    const result = applyGuardrails(suspendedState, decision);
    expect(result.applied).toBe(true);
    expect(result.decision.action).toBe('request_info');
  });

  it('allows escalation for enterprise production outages', () => {
    const enterpriseState: AgentState = {
      ...baseState,
      subject: 'Production outage',
      description: 'Complete service failure in production',
      enrichedData: {
        ...baseState.enrichedData!,
        tier: 'enterprise',
      },
    };

    const decision = {
      action: 'escalate' as const,
      confidence: 0.95,
      reasoning: 'Production outage',
      suggestedResponse: 'Escalating to engineering',
      category: 'incident',
    };

    const result = applyGuardrails(enterpriseState, decision);
    expect(result.applied).toBe(false);
    expect(result.decision.action).toBe('escalate');
  });
});
