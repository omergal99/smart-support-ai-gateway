import { StateGraph, START, END } from '@langchain/langgraph';
import type { BaseCallbackHandler } from '@langchain/core/callbacks/base';
import { AgentStateAnnotation, type AgentState } from './state.js';
import { enricherNode } from './nodes/enricher.js';
import { ragLookupNode } from './nodes/ragLookup.js';
import { decisionNode } from './nodes/decision.js';

function routeAfterEnricher(state: AgentState): 'rag_lookup' | typeof END {
  if (state.error) return END;
  return 'rag_lookup';
}

export function buildAgentGraph() {
  const graph = new StateGraph(AgentStateAnnotation)
    .addNode('enricher', enricherNode)
    .addNode('rag_lookup', ragLookupNode)
    .addNode('decider', decisionNode)
    .addEdge(START, 'enricher')
    .addConditionalEdges('enricher', routeAfterEnricher, {
      rag_lookup: 'rag_lookup',
      [END]: END,
    })
    .addEdge('rag_lookup', 'decider')
    .addEdge('decider', END);

  return graph.compile();
}

let compiledGraph: ReturnType<typeof buildAgentGraph> | null = null;

export function getAgentGraph() {
  if (!compiledGraph) {
    compiledGraph = buildAgentGraph();
  }
  return compiledGraph;
}

export function resetAgentGraph(): void {
  compiledGraph = null;
}

export interface RunAgentOptions {
  ticketId: string;
  subject: string;
  description: string;
  customerId: string;
  callbacks?: BaseCallbackHandler[];
}

export async function runAgent(options: RunAgentOptions): Promise<AgentState> {
  const graph = getAgentGraph();

  const initialState: Partial<AgentState> = {
    ticketId: options.ticketId,
    subject: options.subject,
    description: options.description,
    customerId: options.customerId,
    enrichedData: null,
    ragContext: [],
    decision: null,
    logs: [],
    retryCount: 0,
    guardrailApplied: false,
    error: null,
  };

  const result = await graph.invoke(initialState, {
    callbacks: options.callbacks,
  });

  return result as AgentState;
}
