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

export type StreamEvent =
  | { type: 'node_start'; node: string; ticketId: string }
  | { type: 'node_complete'; node: string; logs: AgentState['logs']; partial: Partial<AgentState> }
  | { type: 'complete'; result: AgentState }
  | { type: 'error'; message: string };

export async function* runAgentStream(
  options: RunAgentOptions,
): AsyncGenerator<StreamEvent> {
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

  const nodeOrder = ['enricher', 'rag_lookup', 'decider'];

  try {
    let accumulated: AgentState = { ...initialState } as AgentState;

    for await (const update of await graph.stream(initialState, {
      streamMode: 'updates',
      callbacks: options.callbacks,
    })) {
      for (const node of nodeOrder) {
        if (node in update) {
          const partial = (update as Record<string, Partial<AgentState>>)[node]!;
          yield { type: 'node_start', node, ticketId: options.ticketId };

          accumulated = {
            ...accumulated,
            ...partial,
            logs: [...accumulated.logs, ...(partial.logs ?? [])],
          };

          yield {
            type: 'node_complete',
            node,
            logs: partial.logs ?? [],
            partial,
          };
        }
      }
    }

    yield { type: 'complete', result: accumulated };
  } catch (err) {
    yield {
      type: 'error',
      message: err instanceof Error ? err.message : 'Stream failed',
    };
  }
}
