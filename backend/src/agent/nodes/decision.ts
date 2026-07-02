import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import type { AgentState } from '../state.js';
import { createLog } from '../state.js';
import { parseDecisionOutput, type DecisionOutput } from '../schemas.js';
import { applyGuardrails, logGuardrail } from '../guardrails.js';
import { evaluatePolicies, summarizePolicyMatch } from '../policyEngine.js';
import { getChatModel } from '../../infrastructure/llm.js';
import { config } from '../../config.js';

const SYSTEM_PROMPT = `You are SmartSupport AI, an expert customer support agent.
Analyze the ticket context and knowledge base excerpts, then decide the best action.

Respond with ONLY valid JSON matching this schema:
{
  "action": "resolve" | "escalate" | "request_info",
  "confidence": number between 0 and 1,
  "reasoning": "brief explanation",
  "suggestedResponse": "customer-facing reply",
  "category": "optional category label"
}

Actions:
- resolve: issue can be handled with available information
- escalate: requires human specialist or engineering
- request_info: need more details from the customer

IMPORTANT: If customer accountStatus is "suspended", do NOT auto-resolve access issues — request payment verification.`;

function buildUserPrompt(state: AgentState, retryHint?: string): string {
  const customerInfo = state.enrichedData
    ? `Customer: ${state.enrichedData.name} (${state.enrichedData.tier} tier, ${state.enrichedData.accountStatus})
Open tickets: ${state.enrichedData.openTickets}, LTV: $${state.enrichedData.lifetimeValue}`
    : 'Customer: unknown';

  const ragSection =
    state.ragContext.length > 0
      ? state.ragContext.map((c, i) => `[KB ${i + 1}] ${c}`).join('\n\n')
      : 'No knowledge base matches found.';

  return `TICKET
Subject: ${state.subject}
Description: ${state.description}

${customerInfo}

KNOWLEDGE BASE CONTEXT:
${ragSection}
${retryHint ? `\nIMPORTANT: ${retryHint}` : ''}`;
}

async function invokeLLM(state: AgentState, retryHint?: string): Promise<string> {
  const model = getChatModel();
  const response = await model.invoke([
    new SystemMessage(SYSTEM_PROMPT),
    new HumanMessage(buildUserPrompt(state, retryHint)),
  ]);

  return typeof response.content === 'string'
    ? response.content
    : JSON.stringify(response.content);
}

async function getDraftDecision(
  state: AgentState,
  retryHint?: string,
): Promise<{ decision: DecisionOutput; engine: 'openai' | 'policy-engine' }> {
  if (!config.openai.apiKey) {
    const decision = evaluatePolicies(state);
    return { decision, engine: 'policy-engine' };
  }

  const rawResponse = await invokeLLM(state, retryHint);
  const decision = parseDecisionOutput(rawResponse);
  return { decision, engine: 'openai' };
}

export async function decisionNode(state: AgentState): Promise<Partial<AgentState>> {
  const start = Date.now();
  let retryCount = state.retryCount;
  let decision: DecisionOutput | null = null;
  let lastError: string | null = null;
  let engine: 'openai' | 'policy-engine' = 'policy-engine';
  const nodeLogs = [];

  while (retryCount <= config.agent.maxJsonRetries && !decision) {
    try {
      const retryHint =
        retryCount > 0
          ? `Previous response was invalid JSON (attempt ${retryCount}). Return ONLY valid JSON, no markdown fences.`
          : undefined;

      const result = await getDraftDecision(state, retryHint);
      decision = result.decision;
      engine = result.engine;

      if (retryCount > 0) {
        nodeLogs.push(
          createLog('decision', `Self-healing retry succeeded on attempt ${retryCount + 1}`, {
            retryCount,
          }),
        );
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      retryCount += 1;

      nodeLogs.push(
        createLog('decision', `JSON parse failed — retry ${retryCount}/${config.agent.maxJsonRetries}`, {
          error: lastError,
        }),
      );
    }
  }

  if (!decision) {
    decision = {
      action: 'request_info',
      confidence: 0.5,
      reasoning: `Fallback after ${config.agent.maxJsonRetries} failed JSON parse attempts: ${lastError}`,
      suggestedResponse:
        'We need a bit more information to assist you. Could you provide additional details about your issue?',
      category: 'fallback',
    };
    nodeLogs.push(
      createLog('decision', 'Fallback decision applied after max retries', { retryCount }),
    );
  }

  const guardrailResult = applyGuardrails(state, decision);
  const finalDecision = guardrailResult.decision;

  nodeLogs.push(
    createLog('decision', `Decision: ${finalDecision.action} (${Math.round(finalDecision.confidence * 100)}% confidence) via ${engine}`, {
      action: finalDecision.action,
      confidence: finalDecision.confidence,
      category: finalDecision.category,
      engine,
      policyMatch: summarizePolicyMatch(state, finalDecision),
      guardrailApplied: guardrailResult.applied,
      durationMs: Date.now() - start,
    }),
  );

  if (guardrailResult.applied) {
    nodeLogs.push(...logGuardrail(state, guardrailResult));
  }

  return {
    decision: finalDecision,
    retryCount,
    guardrailApplied: guardrailResult.applied,
    logs: nodeLogs,
  };
}

export { buildUserPrompt, SYSTEM_PROMPT };
