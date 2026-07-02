const PIPELINE_NODES = [
  { id: 'enricher', label: 'Enricher', description: 'Mock DB customer lookup' },
  { id: 'rag_lookup', label: 'RAG Lookup', description: 'Vector search knowledge base' },
  { id: 'decider', label: 'Policy Engine', description: 'Decision + guardrails' },
] as const;

interface PipelineFlowProps {
  activeNode: string | null;
  completedNodes: string[];
}

export function PipelineFlow({ activeNode, completedNodes }: PipelineFlowProps) {
  return (
    <div className="card p-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
        LangGraph Pipeline
      </h3>
      <div className="flex items-center justify-between gap-2">
        {PIPELINE_NODES.map((node, index) => {
          const isActive = activeNode === node.id;
          const isComplete = completedNodes.includes(node.id);
          const isPending = !isActive && !isComplete;

          return (
            <div key={node.id} className="flex flex-1 items-center">
              <div className="flex flex-1 flex-col items-center text-center">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all duration-500 ${
                    isActive
                      ? 'border-brand-500 bg-brand-50 ring-4 ring-brand-100 animate-pulse'
                      : isComplete
                        ? 'border-emerald-500 bg-emerald-50'
                        : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  {isComplete ? (
                    <svg className="h-5 w-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : isActive ? (
                    <div className="h-3 w-3 rounded-full bg-brand-500" />
                  ) : (
                    <div className="h-2 w-2 rounded-full bg-slate-300" />
                  )}
                </div>
                <p className={`mt-2 text-xs font-medium ${isPending ? 'text-slate-400' : 'text-slate-700'}`}>
                  {node.label}
                </p>
                <p className="mt-0.5 hidden text-[10px] text-slate-400 sm:block">{node.description}</p>
              </div>
              {index < PIPELINE_NODES.length - 1 && (
                <div
                  className={`mx-1 h-0.5 flex-1 transition-colors duration-500 ${
                    isComplete ? 'bg-emerald-400' : 'bg-slate-200'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
