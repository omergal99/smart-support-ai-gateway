import { Annotation } from '@langchain/langgraph';
import type { DecisionOutput, ExecutionLog } from './schemas.js';

export interface EnrichedCustomerData {
  customerId: string;
  name: string;
  email: string;
  tier: 'standard' | 'premium' | 'enterprise';
  accountStatus: 'active' | 'suspended' | 'trial';
  openTickets: number;
  lifetimeValue: number;
  recentOrders: Array<{ id: string; product: string; amount: number }>;
}

export const AgentStateAnnotation = Annotation.Root({
  ticketId: Annotation<string>,
  subject: Annotation<string>,
  description: Annotation<string>,
  customerId: Annotation<string>,
  enrichedData: Annotation<EnrichedCustomerData | null>({
    reducer: (_, next) => next,
    default: () => null,
  }),
  ragContext: Annotation<string[]>({
    reducer: (_, next) => next,
    default: () => [],
  }),
  decision: Annotation<DecisionOutput | null>({
    reducer: (_, next) => next,
    default: () => null,
  }),
  logs: Annotation<ExecutionLog[]>({
    reducer: (current, next) => [...current, ...next],
    default: () => [],
  }),
  retryCount: Annotation<number>({
    reducer: (_, next) => next,
    default: () => 0,
  }),
  guardrailApplied: Annotation<boolean>({
    reducer: (_, next) => next,
    default: () => false,
  }),
  error: Annotation<string | null>({
    reducer: (_, next) => next,
    default: () => null,
  }),
});

export type AgentState = typeof AgentStateAnnotation.State;

export function createLog(
  node: string,
  message: string,
  data?: Record<string, unknown>,
): ExecutionLog {
  return {
    node,
    timestamp: new Date().toISOString(),
    message,
    data,
  };
}
