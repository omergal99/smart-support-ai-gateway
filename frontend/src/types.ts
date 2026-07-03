export type DecisionAction = 'resolve' | 'escalate' | 'request_info';

export interface DecisionOutput {
  action: DecisionAction;
  confidence: number;
  reasoning: string;
  suggestedResponse: string;
  category?: string;
}

export interface ExecutionLog {
  node: string;
  timestamp: string;
  message: string;
  data?: Record<string, unknown>;
}

export interface TicketRequest {
  subject: string;
  description: string;
  customerId: string;
}

export interface TicketResponse {
  ticketId: string;
  decision: DecisionOutput;
  logs: ExecutionLog[];
  guardrailApplied: boolean;
  traceId?: string;
  traceUrl?: string;
  sessionUrl?: string;
  langfuseTracesListUrl?: string;
  enrichedData?: Record<string, unknown>;
  ragContext?: string[];
  error?: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  langfuse: boolean;
  llm: string;
  langfuseUrl?: string;
  langfuseProjectId?: string;
  langfuseProjectName?: string;
  langfuseTracesListUrl?: string;
  langfuseLoginHint?: string;
}

export interface SampleTicket {
  label: string;
  subject: string;
  description: string;
  customerId: string;
}
