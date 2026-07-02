import type { AgentState } from './state.js';
import type { DecisionOutput } from './schemas.js';

/**
 * Deterministic policy engine used when no OpenAI key is configured.
 * Uses enriched customer profile + RAG context + ticket text — not generic fallbacks.
 */
export function evaluatePolicies(state: AgentState): DecisionOutput {
  const ticket = `${state.subject} ${state.description}`.toLowerCase();
  const customer = state.enrichedData;
  const ragText = state.ragContext.join('\n').toLowerCase();

  // ── Account suspension (must run before generic access/login rules) ──
  if (customer?.accountStatus === 'suspended') {
    if (isAccessIssue(ticket) || ticket.includes('suspended')) {
      return {
        action: 'request_info',
        confidence: 0.94,
        reasoning: `Account ${customer.customerId} (${customer.name}) is suspended with ${customer.openTickets} open tickets. KB policy requires payment verification before access restoration. Auto-resolve is blocked.`,
        suggestedResponse: `Hi ${customer.name}, your account is currently suspended due to an outstanding invoice on your ${customer.tier} plan. Please visit Settings → Billing to clear the balance ($${customer.recentOrders[0]?.amount ?? 'outstanding'} on your last order). Once payment clears, access restores within 15 minutes. I can verify payment status if you've already paid.`,
        category: 'account_suspension',
      };
    }
  }

  // ── Enterprise production outage → priority escalation ──
  if (isProductionIncident(ticket)) {
    if (customer?.tier === 'enterprise') {
      return {
        action: 'escalate',
        confidence: 0.97,
        reasoning: `Enterprise customer (${customer.name}, LTV $${customer.lifetimeValue.toLocaleString()}) reporting production incident. 4-hour SLA applies per KB Enterprise SLA policy.`,
        suggestedResponse: `Hi ${customer.name}, we've classified this as a P1 production incident and escalated to our Tier-3 engineering team. Your dedicated account manager has been notified. Expected first response within 4 hours per your Enterprise SLA.`,
        category: 'incident',
      };
    }
    return {
      action: 'escalate',
      confidence: 0.92,
      reasoning: 'Production outage detected. Engineering escalation required per escalation guidelines.',
      suggestedResponse:
        'We are treating this as a priority incident. A senior engineer has been notified and will respond shortly.',
      category: 'incident',
    };
  }

  // ── Password / account access ──
  if (/password|reset|forgot|locked out|sign.?in|login/.test(ticket)) {
    const ssoNote =
      customer?.tier === 'enterprise'
        ? ' For SSO-enabled enterprise accounts, contact your organization admin.'
        : '';
    return {
      action: 'resolve',
      confidence: 0.93,
      reasoning: `Self-service password reset covers this case.${ragText.includes('sso') ? ' KB notes SSO restrictions for some accounts.' : ''}`,
      suggestedResponse: `You can reset your password via "Forgot Password" on the login page. Reset links expire after 24 hours.${ssoNote}`,
      category: 'account_access',
    };
  }

  // ── Billing / refund ──
  if (/billing|refund|invoice|charge|payment|subscription/.test(ticket)) {
    const isLowValue =
      customer?.recentOrders.every((o) => o.amount < 50) ?? false;
    const tier = customer?.tier ?? 'standard';

    if (tier === 'standard' && isLowValue) {
      return {
        action: 'resolve',
        confidence: 0.91,
        reasoning: `Standard-tier billing dispute under $50. KB Refund Policy: auto-resolved without escalation. Order amount: $${customer?.recentOrders[0]?.amount ?? 0}.`,
        suggestedResponse: `Per our refund policy, standard accounts are eligible for a full refund within 14 days for plans under $50. Your $${customer?.recentOrders[0]?.amount ?? 29} charge qualifies. Refund processing takes 5–7 business days.`,
        category: 'billing',
      };
    }

    if (tier === 'premium' || tier === 'enterprise') {
      return {
        action: 'resolve',
        confidence: 0.87,
        reasoning: `${tier} tier customer — 30-day satisfaction guarantee with prorated refunds applies.`,
        suggestedResponse: `As a ${tier} customer, you're covered by our 30-day satisfaction guarantee. I've initiated a prorated refund review for your account. You'll receive confirmation within 24 hours.`,
        category: 'billing',
      };
    }

    return {
      action: 'request_info',
      confidence: 0.78,
      reasoning: 'Billing inquiry needs invoice ID and charge date to apply correct policy tier.',
      suggestedResponse:
        'Could you provide the invoice ID and date of the charge? This helps us apply the correct refund policy.',
      category: 'billing',
    };
  }

  // ── API / rate limits ──
  if (/rate limit|429|api key|too many requests/.test(ticket)) {
    const limit =
      customer?.tier === 'enterprise'
        ? 'custom'
        : customer?.tier === 'premium'
          ? '1,000/min'
          : '100/min';
    return {
      action: 'resolve',
      confidence: 0.89,
      reasoning: `Rate limit inquiry for ${customer?.tier ?? 'standard'} tier (limit: ${limit}/min). KB: 429 errors resolve after window reset.`,
      suggestedResponse: `Your ${customer?.tier ?? 'standard'} plan allows ${limit} API requests per minute. HTTP 429 errors resolve automatically when the window resets. If persistent, check webhook retry logic in Settings → Developer.`,
      category: 'api',
    };
  }

  // ── Vague / insufficient detail ──
  if (/not working|broken|bug|issue|help|vague/.test(ticket) && ticket.length < 80) {
    return {
      action: 'request_info',
      confidence: 0.72,
      reasoning: 'Ticket lacks reproduction steps, error messages, or logs required for diagnosis.',
      suggestedResponse:
        'To help you faster, please share: (1) exact error message, (2) steps to reproduce, (3) browser/API client version, and (4) any relevant screenshots or logs.',
      category: 'support',
    };
  }

  // ── RAG-informed fallback (uses retrieved context, not generic platitude) ──
  if (state.ragContext.length > 0) {
    const topChunk = state.ragContext[0];
    const section = extractSectionTitle(topChunk);
    return {
      action: 'resolve',
      confidence: 0.76,
      reasoning: `Best match from knowledge base: "${section}". Retrieved ${state.ragContext.length} relevant chunks via vector search.`,
      suggestedResponse: buildResponseFromChunk(topChunk, customer?.name),
      category: section.toLowerCase().replace(/\s+/g, '_'),
    };
  }

  return {
    action: 'request_info',
    confidence: 0.6,
    reasoning: 'No strong policy match and no knowledge base context retrieved. Human review recommended.',
    suggestedResponse:
      'Thank you for reaching out. Could you provide more details about your issue so we can route it correctly?',
    category: 'general',
  };
}

function isAccessIssue(ticket: string): boolean {
  return /access|login|dashboard|cannot|locked|sign.?in|get.?in|account/.test(ticket);
}

function isProductionIncident(ticket: string): boolean {
  return /outage|production|completely down|503|service.?down|all users/.test(ticket);
}

function extractSectionTitle(chunk: string): string {
  const match = chunk.match(/^##\s*(.+)/m);
  return match?.[1]?.trim() ?? 'General Support';
}

function buildResponseFromChunk(chunk: string, customerName?: string): string {
  const greeting = customerName ? `Hi ${customerName}, ` : '';
  const lines = chunk
    .replace(/^##\s*.+\n/, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3);
  return `${greeting}${lines.join(' ')}`;
}

export function summarizePolicyMatch(state: AgentState, decision: DecisionOutput): Record<string, unknown> {
  return {
    customerTier: state.enrichedData?.tier,
    accountStatus: state.enrichedData?.accountStatus,
    lifetimeValue: state.enrichedData?.lifetimeValue,
    ragChunksUsed: state.ragContext.length,
    topRagSection: state.ragContext[0] ? extractSectionTitle(state.ragContext[0]) : null,
    policyCategory: decision.category,
    engine: 'policy-engine',
  };
}
