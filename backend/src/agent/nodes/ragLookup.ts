import type { AgentState } from '../state.js';
import { createLog } from '../state.js';
import { searchKnowledgeBase } from '../../infrastructure/vectorStore.js';

function buildSearchQuery(state: AgentState): string {
  let query = `${state.subject}. ${state.description}`;

  // Expand query when enrichment reveals account context the ticket text omits
  if (state.enrichedData?.accountStatus === 'suspended') {
    query += '. account suspension payment invoice reactivation';
  }
  if (state.enrichedData?.tier === 'enterprise') {
    query += '. enterprise SLA priority escalation';
  }

  return query;
}

export async function ragLookupNode(state: AgentState): Promise<Partial<AgentState>> {
  const start = Date.now();
  const query = buildSearchQuery(state);

  const results = await searchKnowledgeBase(query, 3);
  const ragContext = results.map((r) => r.content);

  return {
    ragContext,
    logs: [
      createLog('rag_lookup', `Retrieved ${results.length} knowledge base chunks (query expanded: ${query !== `${state.subject}. ${state.description}`})`, {
        query,
        queryExpanded: query !== `${state.subject}. ${state.description}`,
        accountStatus: state.enrichedData?.accountStatus,
        chunks: results.map((r, i) => ({
          index: i,
          preview: r.content.slice(0, 120) + (r.content.length > 120 ? '…' : ''),
          score: Math.round(r.score * 1000) / 1000,
        })),
        durationMs: Date.now() - start,
      }),
    ],
  };
}
