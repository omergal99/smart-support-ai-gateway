import type { TicketRequest, TicketResponse } from './types';

const API_BASE = '';

export async function submitTicket(payload: TicketRequest): Promise<TicketResponse> {
  const res = await fetch(`${API_BASE}/api/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }

  return data as TicketResponse;
}

export interface StreamCallbacks {
  onStarted?: (data: { ticketId: string }) => void;
  onNodeStart?: (data: { node: string }) => void;
  onNodeComplete?: (data: { node: string; logs: TicketResponse['logs'] }) => void;
  onComplete?: (data: TicketResponse) => void;
  onError?: (error: string) => void;
}

export async function submitTicketStream(
  payload: TicketRequest,
  callbacks: StreamCallbacks,
): Promise<TicketResponse | null> {
  const res = await fetch(`${API_BASE}/api/tickets/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `Stream failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: TicketResponse | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      if (!part.trim()) continue;

      const eventLine = part.match(/^event: (.+)/m);
      const dataLine = part.match(/^data: (.+)/m);
      if (!dataLine) continue;

      const event = eventLine?.[1] ?? 'message';
      const data = JSON.parse(dataLine[1]) as Record<string, unknown>;

      switch (event) {
        case 'started':
          callbacks.onStarted?.(data as { ticketId: string });
          break;
        case 'node_start':
          callbacks.onNodeStart?.(data as { node: string });
          break;
        case 'node_complete':
          callbacks.onNodeComplete?.(data as { node: string; logs: TicketResponse['logs'] });
          break;
        case 'complete':
          finalResult = data as unknown as TicketResponse;
          callbacks.onComplete?.(finalResult);
          break;
        case 'error':
          callbacks.onError?.((data.error as string) ?? 'Unknown error');
          break;
      }
    }
  }

  return finalResult;
}

export async function fetchHealth(): Promise<{
  status: string;
  service: string;
  langfuse: boolean;
  llm: string;
  langfuseUrl?: string;
}> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error('Health check failed');
  return res.json();
}

export async function fetchCustomers(): Promise<string[]> {
  const res = await fetch(`${API_BASE}/api/customers`);
  if (!res.ok) throw new Error('Failed to fetch customers');
  const data = await res.json();
  return data.customers as string[];
}
