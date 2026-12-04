import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedDatabase } from '../src/db/seed';
import { createApp } from '../src/index';
import { executePlannedQuery } from '../src/query/queryPlanner';

describe('Banking analytics API', () => {
  const db = seedDatabase(':memory:');
  let server: Server;
  let askUrl: string;

  beforeAll(async () => {
    server = createApp(db).listen(0, '127.0.0.1');
    await once(server, 'listening');
    askUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/ask`;
  });

  afterAll(async () => {
    if (server?.listening) {
      server.close();
      await once(server, 'close');
    }
    db.close();
  });

  function post(body: string) {
    return fetch(askUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  }

  it.each([
    ['Show monthly onboarding applications by customer segment.', 'monthly_onboarding_by_segment', { month: '2026-01', retail: 2, sme: 2, total: 4 }],
    ['Which branches have the highest rejection rate?', 'branch_rejection_rate', { branch: 'Park Street', rejected_count: 3, rejection_rate_pct: 75 }],
    ['Compare retail and SME onboarding volumes.', 'onboarding_volume_by_segment', { segment: 'Retail', application_count: 8 }],
    ['Show the top five customers by transaction value.', 'top_customers_by_transaction_value', { customer: 'Zenith Logistics Pvt Ltd', total_transaction_value: 149000 }],
    ['सबसे अधिक अस्वीकृति दर', 'branch_rejection_rate', { branch: 'Park Street' }],
    ['शीर्ष पाँच ग्राहक दिखाएँ।', 'top_customers_by_transaction_value', { customer: 'Zenith Logistics Pvt Ltd' }],
    ['टॉप ३ ग्राहक', 'top_customers_by_transaction_value', { customer: 'Zenith Logistics Pvt Ltd' }, 3],
    ['kul transaction batao', 'total_transaction_volume', { total_transactions: 11 }],
    ['कुल लेन-देन की राशि बताओ', 'total_transaction_volume', { total_value: 407300 }],
    ['ग्राहकों की सूची दिखाएं', 'customer_directory', { customer: 'Aarav Mehta' }],
    ['रिटेल और एसएमई ऑनबोर्डिंग की तुलना', 'onboarding_volume_by_segment', { segment: 'Retail' }],
    ['ग्राहक वर्ग के अनुसार मासिक ऑनबोर्डिंग आवेदन', 'monthly_onboarding_by_segment', { month: '2026-01' }],
    ['highest rejection rate', 'branch_rejection_rate', { branch: 'Park Street', rejection_rate_pct: 75 }],
    ['top five customers', 'top_customers_by_transaction_value', { customer: 'Zenith Logistics Pvt Ltd' }],
    ['total transaction', 'total_transaction_volume', { total_transactions: 11 }],
    ['How many transactions are there?', 'total_transaction_volume', { total_transactions: 11 }],
    ['SHOW  CUSTOMERS!', 'customer_directory', { customer: 'Aarav Mehta', segment: 'Retail', branch: 'Connaught Place' }],
    ['What is the total transaction volume?', 'total_transaction_volume', { total_transactions: 11, total_value: 407300 }],
  ])('answers “%s” using the seeded data', async (question, intent, expectedRow, expectedLimit = 5) => {
    const response = await post(JSON.stringify({ question }));
    expect(response.status).toBe(200);
    const { result } = await response.json();
    expect(result.intent).toBe(intent);
    expect(result.rows[0]).toMatchObject(expectedRow);
    if (intent === 'top_customers_by_transaction_value') expect(result.rows).toHaveLength(expectedLimit);
  });

  it.each([
    ['{}', 400, 'INVALID_QUESTION'],
    ['{"question":42}', 400, 'INVALID_QUESTION'],
    ['{"question":"What is the weather in Tokyo?"}', 400, 'UNSUPPORTED_QUESTION'],
    ['{"question":"Which customers opened accounts last quarter?"}', 400, 'UNSUPPORTED_QUESTION'],
    ['{"question":', 400, 'INVALID_JSON'],
    [JSON.stringify({ question: 'a'.repeat(301) }), 400, 'INVALID_QUESTION'],
    [JSON.stringify({ question: 'a'.repeat(17000) }), 413, 'BODY_TOO_LARGE'],
  ])('returns structured validation errors (%#)', async (body, status, code) => {
    const response = await post(body);
    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ error: { code, message: expect.any(String) } });
  });

  it.each([
    ['How many customers signed up last quarter?', 'Show customers.'],
    ['Transactions by weekday', 'What is the total transaction volume?'],
    ['पिछले महीने की अस्वीकृति दर', 'Which branches have the highest rejection rate?'],
    ['Rejection rate last month', 'Which branches have the highest rejection rate?'],
    ['Weather forecast', 'Show monthly onboarding applications by customer segment.'],
  ])('offers a usable suggestion for "%s"', async (question, suggestion) => {
    const response = await post(JSON.stringify({ question }));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: 'UNSUPPORTED_QUESTION', suggestedQuestion: suggestion },
    });
    expect((await post(JSON.stringify({ question: suggestion }))).status).toBe(200);
  });

  it('binds the requested rank size and rejects out-of-bounds plans', async () => {
    const response = await post(JSON.stringify({ question: 'Show the top three customers by transaction value.' }));
    const { result, plannedIntent } = await response.json();
    expect(result.rows).toHaveLength(3);
    expect(() => executePlannedQuery(db, { ...plannedIntent, limit: 21 })).toThrow();
  });
});
