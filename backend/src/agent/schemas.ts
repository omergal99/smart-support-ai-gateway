import { z } from 'zod';

export const DecisionActionSchema = z.enum(['resolve', 'escalate', 'request_info']);

export const DecisionOutputSchema = z.object({
  action: DecisionActionSchema,
  confidence: z.number().min(0).max(1),
  reasoning: z.string().min(1),
  suggestedResponse: z.string().min(1),
  category: z.string().optional(),
});

export type DecisionOutput = z.infer<typeof DecisionOutputSchema>;

export const TicketInputSchema = z.object({
  subject: z.string().min(1, 'Subject is required'),
  description: z.string().min(1, 'Description is required'),
  customerId: z.string().min(1, 'Customer ID is required'),
});

export type TicketInput = z.infer<typeof TicketInputSchema>;

export const ExecutionLogSchema = z.object({
  node: z.string(),
  timestamp: z.string(),
  message: z.string(),
  data: z.record(z.unknown()).optional(),
});

export type ExecutionLog = z.infer<typeof ExecutionLogSchema>;

export const TicketResponseSchema = z.object({
  ticketId: z.string(),
  decision: DecisionOutputSchema,
  logs: z.array(ExecutionLogSchema),
  guardrailApplied: z.boolean(),
  traceId: z.string().optional(),
  traceUrl: z.string().optional(),
  sessionUrl: z.string().optional(),
  langfuseTracesListUrl: z.string().optional(),
  enrichedData: z.record(z.unknown()).optional(),
  ragContext: z.array(z.string()).optional(),
});

export type TicketResponse = z.infer<typeof TicketResponseSchema>;

export function parseDecisionOutput(raw: string): DecisionOutput {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '');

  const parsed: unknown = JSON.parse(cleaned);
  return DecisionOutputSchema.parse(parsed);
}
