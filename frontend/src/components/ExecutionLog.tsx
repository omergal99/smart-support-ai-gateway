import type { TicketResponse } from '../types';
import { NodeBadge, StatusBadge } from './StatusBadge';

interface ExecutionLogProps {
  result: TicketResponse | null;
  error: string | null;
}

export function ExecutionLogPanel({ result, error }: ExecutionLogProps) {
  if (error) {
    return (
      <div className="card p-6">
        <h2 className="mb-4 text-base font-semibold text-slate-900">Execution Result</h2>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="card flex min-h-[400px] flex-col items-center justify-center p-6 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100">
          <svg
            className="h-8 w-8 text-slate-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
            />
          </svg>
        </div>
        <h3 className="text-sm font-medium text-slate-700">No ticket processed yet</h3>
        <p className="mt-1 max-w-xs text-xs text-slate-500">
          Submit a ticket or pick a sample scenario to see the agent&apos;s step-by-step resolution
          logs.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Decision Summary */}
      <div className="card p-6">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Agent Decision</h2>
            <p className="mt-0.5 font-mono text-xs text-slate-400">{result.ticketId}</p>
          </div>
          <StatusBadge action={result.decision.action} confidence={result.decision.confidence} />
        </div>

        {result.guardrailApplied && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            Deterministic guardrail applied — decision was overridden for policy compliance.
          </div>
        )}

        <div className="space-y-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Reasoning</p>
            <p className="mt-1 text-sm text-slate-700">{result.decision.reasoning}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Suggested Response
            </p>
            <p className="mt-1 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
              {result.decision.suggestedResponse}
            </p>
          </div>
        </div>

        {result.traceId && (
          <p className="mt-4 text-xs text-slate-400">
            Langfuse trace:{' '}
            <span className="font-mono text-slate-500">{result.traceId}</span>
          </p>
        )}
      </div>

      {/* Pipeline Timeline */}
      <div className="card p-6">
        <h3 className="mb-4 text-sm font-semibold text-slate-900">Pipeline Execution Log</h3>
        <div className="relative space-y-0">
          {result.logs.map((log, index) => (
            <div key={`${log.node}-${log.timestamp}-${index}`} className="relative flex gap-4 pb-6">
              {index < result.logs.length - 1 && (
                <div className="absolute left-[11px] top-6 h-full w-px bg-slate-200" />
              )}
              <div className="relative z-10 mt-1 h-[22px] w-[22px] shrink-0 rounded-full border-2 border-white bg-brand-100 ring-2 ring-brand-200">
                <div className="flex h-full w-full items-center justify-center">
                  <div className="h-2 w-2 rounded-full bg-brand-500" />
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <NodeBadge node={log.node} />
                  <time className="text-xs text-slate-400">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </time>
                </div>
                <p className="mt-1 text-sm text-slate-700">{log.message}</p>
                {log.data && Object.keys(log.data).length > 0 && (
                  <pre className="mt-2 max-h-32 overflow-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-300">
                    {JSON.stringify(log.data, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Enriched Data & RAG Context */}
      {(result.enrichedData || (result.ragContext && result.ragContext.length > 0)) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {result.enrichedData && (
            <div className="card p-4">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Enriched Customer Data
              </h4>
              <pre className="max-h-48 overflow-auto font-mono text-xs text-slate-600">
                {JSON.stringify(result.enrichedData, null, 2)}
              </pre>
            </div>
          )}
          {result.ragContext && result.ragContext.length > 0 && (
            <div className="card p-4">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                RAG Context ({result.ragContext.length} chunks)
              </h4>
              <div className="max-h-48 space-y-2 overflow-auto">
                {result.ragContext.map((chunk, i) => (
                  <p key={i} className="rounded bg-slate-50 p-2 text-xs text-slate-600">
                    {chunk.slice(0, 200)}
                    {chunk.length > 200 ? '…' : ''}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
