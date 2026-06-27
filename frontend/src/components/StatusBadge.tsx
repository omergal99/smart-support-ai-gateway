import type { DecisionAction } from '../types';

const actionStyles: Record<DecisionAction, string> = {
  resolve: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  escalate: 'bg-amber-100 text-amber-800 ring-amber-200',
  request_info: 'bg-sky-100 text-sky-800 ring-sky-200',
};

const actionLabels: Record<DecisionAction, string> = {
  resolve: 'Auto-Resolve',
  escalate: 'Escalate',
  request_info: 'Request Info',
};

interface StatusBadgeProps {
  action: DecisionAction;
  confidence?: number;
}

export function StatusBadge({ action, confidence }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${actionStyles[action]}`}
    >
      {actionLabels[action]}
      {confidence !== undefined && (
        <span className="opacity-70">{Math.round(confidence * 100)}%</span>
      )}
    </span>
  );
}

interface NodeBadgeProps {
  node: string;
}

const nodeColors: Record<string, string> = {
  enricher: 'bg-violet-100 text-violet-700',
  rag_lookup: 'bg-blue-100 text-blue-700',
  decision: 'bg-orange-100 text-orange-700',
  guardrail: 'bg-rose-100 text-rose-700',
};

export function NodeBadge({ node }: NodeBadgeProps) {
  return (
    <span
      className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${nodeColors[node] ?? 'bg-slate-100 text-slate-600'}`}
    >
      {node}
    </span>
  );
}
