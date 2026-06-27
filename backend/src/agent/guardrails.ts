import type { AgentState } from './state.js';
import type { DecisionOutput } from './schemas.js';
import { createLog } from './state.js';

const LOW_VALUE_BILLING_THRESHOLD = 50;

export interface GuardrailResult {
  decision: DecisionOutput;
  applied: boolean;
  reason?: string;
}

export function applyGuardrails(
  state: AgentState,
  decision: DecisionOutput,
): GuardrailResult {
  if (!state.enrichedData) {
    return { decision, applied: false };
  }

  const { tier, accountStatus } = state.enrichedData;
  const isBillingTicket = isBillingRelated(state.subject, state.description, decision);
  const isLowValue = state.enrichedData.recentOrders.every((o) => o.amount < LOW_VALUE_BILLING_THRESHOLD);

  // Guardrail: block escalation for standard-tier low-value billing disputes
  if (
    decision.action === 'escalate' &&
    tier === 'standard' &&
    isBillingTicket &&
    isLowValue
  ) {
    const overridden: DecisionOutput = {
      ...decision,
      action: 'resolve',
      confidence: Math.max(decision.confidence, 0.85),
      reasoning: `[GUARDRAIL] Escalation blocked: standard-tier billing dispute under $${LOW_VALUE_BILLING_THRESHOLD}. ${decision.reasoning}`,
      suggestedResponse:
        'Your billing inquiry qualifies for our standard refund policy. We have processed this automatically — no escalation needed. Refunds appear within 5–7 business days.',
    };

    return {
      decision: overridden,
      applied: true,
      reason: `Blocked escalation for standard-tier billing dispute under $${LOW_VALUE_BILLING_THRESHOLD}`,
    };
  }

  // Guardrail: never escalate suspended accounts for non-security issues
  if (
    decision.action === 'escalate' &&
    accountStatus === 'suspended' &&
    !isSecurityRelated(state.subject, state.description)
  ) {
    const overridden: DecisionOutput = {
      ...decision,
      action: 'request_info',
      confidence: 0.9,
      reasoning: `[GUARDRAIL] Escalation redirected: account is suspended. Payment verification required first. ${decision.reasoning}`,
      suggestedResponse:
        'Your account is currently suspended due to an outstanding invoice. Please clear the balance in Settings > Billing to restore access. We can help verify payment status.',
    };

    return {
      decision: overridden,
      applied: true,
      reason: 'Redirected escalation for suspended account — payment verification required',
    };
  }

  return { decision, applied: false };
}

function isBillingRelated(subject: string, description: string, decision: DecisionOutput): boolean {
  const text = `${subject} ${description} ${decision.category ?? ''}`.toLowerCase();
  return /billing|refund|invoice|charge|payment|subscription/.test(text);
}

function isSecurityRelated(subject: string, description: string): boolean {
  const text = `${subject} ${description}`.toLowerCase();
  return /security|breach|hack|unauthorized|fraud|data loss/.test(text);
}

export function logGuardrail(state: AgentState, result: GuardrailResult) {
  if (!result.applied) return state.logs;

  return [
    createLog('guardrail', result.reason ?? 'Guardrail applied', {
      originalAction: state.decision?.action,
      newAction: result.decision.action,
    }),
  ];
}
