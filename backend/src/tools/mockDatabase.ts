import type { EnrichedCustomerData } from '../agent/state.js';

export interface CustomerRecord {
  customerId: string;
  name: string;
  email: string;
  tier: 'standard' | 'premium' | 'enterprise';
  accountStatus: 'active' | 'suspended' | 'trial';
  openTickets: number;
  lifetimeValue: number;
  recentOrders: Array<{ id: string; product: string; amount: number }>;
}

const MOCK_CUSTOMERS: Record<string, CustomerRecord> = {
  'cust-001': {
    customerId: 'cust-001',
    name: 'Alice Johnson',
    email: 'alice@acmecorp.com',
    tier: 'enterprise',
    accountStatus: 'active',
    openTickets: 1,
    lifetimeValue: 125000,
    recentOrders: [
      { id: 'ord-101', product: 'Enterprise Plan', amount: 4999 },
      { id: 'ord-102', product: 'Add-on Seats (50)', amount: 1500 },
    ],
  },
  'cust-002': {
    customerId: 'cust-002',
    name: 'Bob Martinez',
    email: 'bob@startup.io',
    tier: 'standard',
    accountStatus: 'active',
    openTickets: 0,
    lifetimeValue: 1200,
    recentOrders: [{ id: 'ord-201', product: 'Starter Plan', amount: 29 }],
  },
  'cust-003': {
    customerId: 'cust-003',
    name: 'Carol Chen',
    email: 'carol@design.co',
    tier: 'premium',
    accountStatus: 'suspended',
    openTickets: 3,
    lifetimeValue: 8500,
    recentOrders: [{ id: 'ord-301', product: 'Pro Plan', amount: 99 }],
  },
  'cust-004': {
    customerId: 'cust-004',
    name: 'David Park',
    email: 'david@freelance.dev',
    tier: 'standard',
    accountStatus: 'trial',
    openTickets: 0,
    lifetimeValue: 0,
    recentOrders: [],
  },
};

export async function lookupCustomer(customerId: string): Promise<EnrichedCustomerData | null> {
  await simulateLatency(50, 150);
  const record = MOCK_CUSTOMERS[customerId];
  if (!record) return null;
  return { ...record };
}

export async function lookupCustomerByEmail(email: string): Promise<EnrichedCustomerData | null> {
  await simulateLatency(50, 150);
  const record = Object.values(MOCK_CUSTOMERS).find(
    (c) => c.email.toLowerCase() === email.toLowerCase(),
  );
  return record ? { ...record } : null;
}

export function listMockCustomerIds(): string[] {
  return Object.keys(MOCK_CUSTOMERS);
}

function simulateLatency(minMs: number, maxMs: number): Promise<void> {
  const delay = minMs + Math.random() * (maxMs - minMs);
  return new Promise((resolve) => setTimeout(resolve, delay));
}
