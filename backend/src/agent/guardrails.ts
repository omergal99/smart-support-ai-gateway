import type { AgentState } from './state.js';
import type { DecisionOutput } from './schemas.js';
import { createLog } from './state.js';

const LOW_VALUE_BILLING_THRESHOLD = 50;

export interface GuardrailResult {
  decision: DecisionOutput;
  applied: boolean;
  reason?: string;
  originalAction?: DecisionOutput['action'];
}

export function applyGuardrails(
  state: AgentState,
  decision: DecisionOutput,
): GuardrailResult {
  if (!state.enrichedData) {
    return { decision, applied: false };
  }

  const { tier, accountStatus, name } = state.enrichedData;
  const ticket = `${state.subject} ${state.description}`.toLowerCase();
  const isBillingTicket = isBillingRelated(state.subject, state.description, decision);
  const isLowValue = state.enrichedData.recentOrders.every(
    (o) => o.amount < LOW_VALUE_BILLING_THRESHOLD,
  );
  const isAccess = isAccessIssue(ticket);

  // Guardrail: suspended account must never be auto-resolved for access issues
  if (
    accountStatus === 'suspended' &&
    (isAccess || ticket.includes('suspended')) &&
    decision.action === 'resolve'
  ) {
    return override(decision, {
      action: 'request_info',
      confidence: 0.95,
      reasoning: `[GUARDRAIL] Auto-resolve blocked: ${name}'s account is suspended. Payment verification required before access restoration.`,
      suggestedResponse: `Hi ${name}, your account is suspended due to an outstanding invoice. Please clear the balance in Settings → Billing to restore access. If you've already paid, share the transaction ID and we'll verify within 1 hour.`,
    }, 'Blocked auto-resolve for suspended account — payment verification required');
  }

  // Guardrail: block escalation for standard-tier low-value billing disputes
  if (decision.action === 'escalate' && tier === 'standard' && isBillingTicket && isLowValue) {
    return override(decision, {
      action: 'resolve',
      confidence: Math.max(decision.confidence, 0.85),
      reasoning: `[GUARDRAIL] Escalation blocked: standard-tier billing dispute under $${LOW_VALUE_BILLING_THRESHOLD}. ${decision.reasoning}`,
      suggestedResponse:
        'Your billing inquiry qualifies for our standard refund policy. We have processed this automatically — no escalation needed. Refunds appear within 5–7 business days.',
    }, `Blocked escalation for standard-tier billing dispute under $${LOW_VALUE_BILLING_THRESHOLD}`);
  }

  // Guardrail: never escalate suspended accounts for non-security issues
  if (
    decision.action === 'escalate' &&
    accountStatus === 'suspended' &&
    !isSecurityRelated(state.subject, state.description)
  ) {
    return override(decision, {
      action: 'request_info',
      confidence: 0.9,
      reasoning: `[GUARDRAIL] Escalation redirected: account is suspended. Payment verification required first. ${decision.reasoning}`,
      suggestedResponse:
        'Your account is currently suspended due to an outstanding invoice. Please clear the balance in Settings → Billing to restore access. We can help verify payment status.',
    }, 'Redirected escalation for suspended account — payment verification required');
  }

  // Guardrail: enterprise customers with production incidents must escalate (never downgraded)
  if (
    tier === 'enterprise' &&
    isProductionIncident(ticket) &&
    decision.action !== 'escalate'
  ) {
    return override(decision, {
      action: 'escalate',
      confidence: 0.96,
      reasoning: `[GUARDRAIL] Enterprise SLA requires escalation for production incidents. ${decision.reasoning}`,
      suggestedResponse:
        'As an Enterprise customer, this production incident has been escalated to Tier-3 engineering with 4-hour SLA. Your account manager has been notified.',
      category: 'incident',
    }, 'Forced escalation for enterprise production incident per SLA');
  }

  return { decision, applied: false };
}

function override(
  original: DecisionOutput,
  updated: Partial<DecisionOutput> & { action: DecisionOutput['action'] },
  reason: string,
): GuardrailResult {
  return {
    decision: { ...original, ...updated },
    applied: true,
    reason,
    originalAction: original.action,
  };
}

function isBillingRelated(subject: string, description: string, decision: DecisionOutput): boolean {
  const text = `${subject} ${description} ${decision.category ?? ''}`.toLowerCase();
  return /billing|refund|invoice|charge|payment|subscription/.test(text);
}

function isSecurityRelated(subject: string, description: string): boolean {
  const text = `${subject} ${description}`.toLowerCase();
  return /security|breach|hack|unauthorized|fraud|data loss/.test(text);
}

function isAccessIssue(ticket: string): boolean {
  return /access|login|dashboard|cannot|locked|sign.?in|get.?in|account/.test(ticket);
}

function isProductionIncident(ticket: string): boolean {
  return /outage|production|completely down|503|service.?down/.test(ticket);
}

export function logGuardrail(state: AgentState, result: GuardrailResult) {
  if (!result.applied) return [];

  return [
    createLog('guardrail', result.reason ?? 'Guardrail applied', {
      originalAction: result.originalAction ?? state.decision?.action,
      newAction: result.decision.action,
      customerId: state.enrichedData?.customerId,
      accountStatus: state.enrichedData?.accountStatus,
    }),
  ];
}
