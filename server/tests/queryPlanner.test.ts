import { describe, it, expect, beforeAll } from 'vitest';
import Database from 'better-sqlite3';
import { seedDatabase } from '../src/db/seed';
import { validateQuestion, planIntent, executePlannedQuery } from '../src/query/queryPlanner';

describe('Conversational Data Analyst Query Engine', () => {
  let db: Database.Database;

  beforeAll(() => {
    db = seedDatabase(':memory:');
  });

  it('rejects empty or off-topic questions', () => {
    expect(validateQuestion('').valid).toBe(false);
    expect(validateQuestion('What is the weather in Tokyo?').valid).toBe(false);
    expect(validateQuestion('Show top 5 customers by transaction value.').valid).toBe(true);
  });

  it('returns top customers ordered by total transaction value', () => {
    const q = 'Show the top five customers by transaction value.';
    const intent = planIntent(q);
    const output = executePlannedQuery(db, intent);

    expect(output.intent).toBe('top_customers_by_transaction_value');
    expect(output.rows.length).toBeLessThanOrEqual(5);
    expect(output.rows[0].customer).toBe('Zenith Logistics Pvt Ltd');
  });
});