import type { AgentState } from '../state.js';
import { createLog } from '../state.js';
import { lookupCustomer } from '../../tools/mockDatabase.js';

export async function enricherNode(state: AgentState): Promise<Partial<AgentState>> {
  const start = Date.now();

  const customer = await lookupCustomer(state.customerId);

  if (!customer) {
    return {
      enrichedData: null,
      error: `Customer not found: ${state.customerId}`,
      logs: [
        createLog('enricher', `Customer lookup failed for ID: ${state.customerId}`, {
          customerId: state.customerId,
          durationMs: Date.now() - start,
        }),
      ],
    };
  }

  return {
    enrichedData: customer,
    logs: [
      createLog('enricher', `Enriched ticket with customer profile: ${customer.name}`, {
        customerId: customer.customerId,
        tier: customer.tier,
        accountStatus: customer.accountStatus,
        openTickets: customer.openTickets,
        lifetimeValue: customer.lifetimeValue,
        durationMs: Date.now() - start,
      }),
    ],
  };
}
