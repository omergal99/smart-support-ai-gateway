import { useEffect, useState } from 'react';
import type { SampleTicket } from '../types';

const SAMPLE_TICKETS: SampleTicket[] = [
  {
    label: 'Password Reset',
    subject: 'Password reset help',
    description: 'I forgot my password and the reset link expired. Can you help?',
    customerId: 'cust-001',
  },
  {
    label: 'Billing Refund ($29)',
    subject: 'Refund for starter plan',
    description: 'I was charged $29 for the starter plan but want a refund. Billing dispute.',
    customerId: 'cust-002',
  },
  {
    label: 'Production Outage',
    subject: 'Production API completely down',
    description: 'Our production API is returning 503 errors. Complete outage affecting all users.',
    customerId: 'cust-001',
  },
  {
    label: 'Suspended Account',
    subject: 'Cannot access my account',
    description: 'My dashboard says account suspended. I need help getting back in.',
    customerId: 'cust-003',
  },
];

interface TicketFormProps {
  onSubmit: (data: { subject: string; description: string; customerId: string }) => void;
  loading: boolean;
  customers: string[];
}

export function TicketForm({ onSubmit, loading, customers }: TicketFormProps) {
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [customerId, setCustomerId] = useState('cust-001');

  useEffect(() => {
    if (customers.length > 0 && !customers.includes(customerId)) {
      setCustomerId(customers[0]);
    }
  }, [customers, customerId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ subject, description, customerId });
  };

  const loadSample = (sample: SampleTicket) => {
    setSubject(sample.subject);
    setDescription(sample.description);
    setCustomerId(sample.customerId);
  };

  return (
    <div className="card p-6">
      <h2 className="mb-1 text-base font-semibold text-slate-900">Submit Support Ticket</h2>
      <p className="mb-5 text-sm text-slate-500">
        The agent will enrich, retrieve context, and decide the resolution path.
      </p>

      <div className="mb-5 flex flex-wrap gap-2">
        {SAMPLE_TICKETS.map((sample) => (
          <button
            key={sample.label}
            type="button"
            onClick={() => loadSample(sample)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
          >
            {sample.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="customerId" className="label">
            Customer ID
          </label>
          <select
            id="customerId"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="input-field"
          >
            {customers.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="subject" className="label">
            Subject
          </label>
          <input
            id="subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Brief summary of the issue"
            className="input-field"
            required
          />
        </div>

        <div>
          <label htmlFor="description" className="label">
            Description
          </label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detailed description of the customer's issue..."
            rows={4}
            className="input-field resize-none"
            required
          />
        </div>

        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? (
            <span className="flex items-center gap-2">
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Running Agent Pipeline…
            </span>
          ) : (
            'Run Agent Pipeline'
          )}
        </button>
      </form>
    </div>
  );
}
