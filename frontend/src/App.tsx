import { useCallback, useEffect, useState } from 'react';
import { fetchCustomers, fetchHealth, submitTicketStream } from './api';
import { Header } from './components/Header';
import { TicketForm } from './components/TicketForm';
import { ExecutionLogPanel } from './components/ExecutionLog';
import { PipelineFlow } from './components/PipelineFlow';
import type { ExecutionLog, TicketResponse } from './types';

export default function App() {
  const [result, setResult] = useState<TicketResponse | null>(null);
  const [streamingLogs, setStreamingLogs] = useState<ExecutionLog[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeNode, setActiveNode] = useState<string | null>(null);
  const [completedNodes, setCompletedNodes] = useState<string[]>([]);
  const [customers, setCustomers] = useState<string[]>(['cust-001', 'cust-002', 'cust-003', 'cust-004']);
  const [health, setHealth] = useState<{
    llm: string;
    langfuse: boolean;
    langfuseUrl?: string;
    langfuseProjectName?: string;
    langfuseTracesListUrl?: string;
  } | null>(null);

  useEffect(() => {
    fetchHealth()
      .then((h) =>
        setHealth({
          llm: h.llm,
          langfuse: h.langfuse,
          langfuseUrl: h.langfuseUrl,
          langfuseProjectName: h.langfuseProjectName,
          langfuseTracesListUrl: h.langfuseTracesListUrl,
        }),
      )
      .catch(() => setHealth(null));

    fetchCustomers()
      .then(setCustomers)
      .catch(() => {});
  }, []);

  const handleSubmit = useCallback(
    async (data: { subject: string; description: string; customerId: string }) => {
      setLoading(true);
      setError(null);
      setResult(null);
      setStreamingLogs([]);
      setActiveNode(null);
      setCompletedNodes([]);

      try {
        await submitTicketStream(data, {
          onStarted: () => {},
          onNodeStart: ({ node }) => setActiveNode(node),
          onNodeComplete: ({ node, logs }) => {
            setCompletedNodes((prev) => [...prev, node]);
            setStreamingLogs((prev) => [...prev, ...logs]);
            setActiveNode(null);
          },
          onComplete: (response) => {
            setResult(response);
            setActiveNode(null);
          },
          onError: (msg) => setError(msg),
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An unexpected error occurred');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const displayResult = result
    ? { ...result, logs: result.logs.length > 0 ? result.logs : streamingLogs }
    : streamingLogs.length > 0
      ? ({
          ticketId: 'processing…',
          decision: {
            action: 'request_info' as const,
            confidence: 0,
            reasoning: 'Pipeline running…',
            suggestedResponse: '',
          },
          logs: streamingLogs,
          guardrailApplied: false,
        } satisfies TicketResponse)
      : null;

  return (
    <div className="min-h-screen bg-slate-50">
      <Header
        llmMode={health?.llm}
        langfuseEnabled={health?.langfuse}
        langfuseTracesListUrl={health?.langfuseTracesListUrl}
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            AI-Powered Support Ticket Resolution
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Live LangGraph pipeline — customer enrichment, RAG retrieval, policy-based decisions,
            and deterministic guardrails. Watch each node execute in real time.
          </p>
        </div>

        <div className="mb-6">
          <PipelineFlow activeNode={loading ? activeNode : null} completedNodes={completedNodes} />
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <TicketForm onSubmit={handleSubmit} loading={loading} customers={customers} />
          </div>
          <div className="lg:col-span-3">
            <ExecutionLogPanel
              result={displayResult}
              error={error}
              langfuseProjectName={health?.langfuseProjectName}
              isStreaming={loading}
            />
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-400">
        SmartSupport-AI Gateway &mdash; LangGraph.js + Policy Engine + Langfuse
      </footer>
    </div>
  );
}
