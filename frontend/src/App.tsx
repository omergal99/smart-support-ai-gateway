import { useCallback, useEffect, useState } from 'react';
import { fetchCustomers, fetchHealth, submitTicket } from './api';
import { Header } from './components/Header';
import { TicketForm } from './components/TicketForm';
import { ExecutionLogPanel } from './components/ExecutionLog';
import type { TicketResponse } from './types';

export default function App() {
  const [result, setResult] = useState<TicketResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<string[]>(['cust-001', 'cust-002', 'cust-003', 'cust-004']);
  const [health, setHealth] = useState<{ llm: string; langfuse: boolean } | null>(null);

  useEffect(() => {
    fetchHealth()
      .then((h) => setHealth({ llm: h.llm, langfuse: h.langfuse }))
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

      try {
        const response = await submitTicket(data);
        setResult(response);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An unexpected error occurred');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <Header llmMode={health?.llm} langfuseEnabled={health?.langfuse} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Hero */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            AI-Powered Support Ticket Resolution
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            A production-grade LangGraph agent pipeline with customer enrichment, RAG-powered
            knowledge lookup, structured LLM decisions, deterministic guardrails, and full Langfuse
            observability.
          </p>
        </div>

        {/* Architecture pills */}
        <div className="mb-8 flex flex-wrap gap-2">
          {['LangGraph.js', 'LangChain', 'Zod Validation', 'Self-Healing Retry', 'Langfuse Traces'].map(
            (tech) => (
              <span
                key={tech}
                className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200"
              >
                {tech}
              </span>
            ),
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <TicketForm onSubmit={handleSubmit} loading={loading} customers={customers} />
          </div>
          <div className="lg:col-span-3">
            <ExecutionLogPanel result={result} error={error} />
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-400">
        SmartSupport-AI Gateway &mdash; Built with LangGraph.js, LangChain &amp; Langfuse
      </footer>
    </div>
  );
}
