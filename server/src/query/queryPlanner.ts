import { z } from 'zod';
import Database from 'better-sqlite3';

export type VisualizationType = 'text' | 'kpi' | 'table' | 'bar' | 'line';

export const QueryIntentSchema = z.discriminatedUnion('intent', [
  z.object({
    intent: z.literal('monthly_onboarding_by_segment'),
    dataset: z.literal('onboarding_applications'),
  }),
  z.object({
    intent: z.literal('branch_rejection_rate'),
    dataset: z.literal('onboarding_applications + branches'),
    limit: z.number().int().min(1).max(20).default(10),
  }),
  z.object({
    intent: z.literal('onboarding_volume_by_segment'),
    dataset: z.literal('onboarding_applications'),
  }),
  z.object({
    intent: z.literal('top_customers_by_transaction_value'),
    dataset: z.literal('transactions + customers'),
    limit: z.number().int().min(1).max(20).default(5),
  }),
  z.object({
    intent: z.literal('total_transaction_volume'),
    dataset: z.literal('transactions'),
  }),
]);

export type QueryIntent = z.infer<typeof QueryIntentSchema>;

export interface QueryResultPayload {
  intent: QueryIntent['intent'];
  datasetUsed: string;
  summary: string;
  visualizations: VisualizationType[];
  kpi?: { label: string; value: string; subtext?: string };
  columns: string[];
  rows: Array<Record<string, string | number>>;
  chartConfig?: {
    type: 'bar' | 'line';
    xKey: string;
    yKeys: string[];
  };
}

const BANKING_KEYWORDS = [
  'onboarding',
  'application',
  'applications',
  'segment',
  'retail',
  'sme',
  'branch',
  'branches',
  'reject',
  'rejected',
  'rejection',
  'customer',
  'customers',
  'transaction',
  'transactions',
  'volume',
  'value',
  'top',
  'monthly',
  'month',
];

export function validateQuestion(rawQuestion: string): { valid: boolean; reason?: string } {
  const cleaned = rawQuestion.trim();
  if (!cleaned) {
    return { valid: false, reason: 'Please enter a banking analytics question.' };
  }
  if (cleaned.length > 300) {
    return { valid: false, reason: 'Question is too long (maximum 300 characters).' };
  }

  const lower = cleaned.toLowerCase();
  const hasBankingContext = BANKING_KEYWORDS.some((kw) => lower.includes(kw));
  if (!hasBankingContext) {
    return {
      valid: false,
      reason:
        'This assistant answers questions about banking onboarding applications, branches, customer segments (Retail/SME), and transactions.',
    };
  }

  return { valid: true };
}

export function planIntent(question: string): QueryIntent {
  const q = question.toLowerCase();

  const limitMatch = q.match(/\btop\s+(\d+)\b/);
  const parsedLimit = limitMatch ? Math.min(Math.max(Number(limitMatch[1]), 1), 20) : undefined;

  if ((q.includes('monthly') || q.includes('month')) && (q.includes('onboarding') || q.includes('application'))) {
    return {
      intent: 'monthly_onboarding_by_segment',
      dataset: 'onboarding_applications',
    };
  }

  if (q.includes('reject') || (q.includes('branch') && (q.includes('rate') || q.includes('highest')))) {
    return {
      intent: 'branch_rejection_rate',
      dataset: 'onboarding_applications + branches',
      limit: parsedLimit ?? 10,
    };
  }

  if ((q.includes('retail') && q.includes('sme')) || (q.includes('segment') && q.includes('volume'))) {
    return {
      intent: 'onboarding_volume_by_segment',
      dataset: 'onboarding_applications',
    };
  }

  if (q.includes('top') && (q.includes('customer') || q.includes('transaction') || q.includes('value'))) {
    return {
      intent: 'top_customers_by_transaction_value',
      dataset: 'transactions + customers',
      limit: parsedLimit ?? 5,
    };
  }

  return {
    intent: 'total_transaction_volume',
    dataset: 'transactions',
  };
}

export function executePlannedQuery(db: Database.Database, rawIntent: unknown): QueryResultPayload {
  const plan = QueryIntentSchema.parse(rawIntent);

  switch (plan.intent) {
    case 'monthly_onboarding_by_segment': {
      const sql = `
        SELECT
          strftime('%Y-%m', submitted_at) AS month,
          SUM(CASE WHEN segment = 'Retail' THEN 1 ELSE 0 END) AS retail,
          SUM(CASE WHEN segment = 'SME' THEN 1 ELSE 0 END) AS sme,
          COUNT(*) AS total
        FROM onboarding_applications
        GROUP BY strftime('%Y-%m', submitted_at)
        ORDER BY month ASC
      `;
      const rows = db.prepare(sql).all() as Array<Record<string, string | number>>;
      return {
        intent: plan.intent,
        datasetUsed: plan.dataset,
        summary: `Found monthly onboarding applications across ${rows.length} month(s) broken down by Retail and SME segments.`,
        visualizations: ['text', 'line', 'table'],
        columns: ['month', 'retail', 'sme', 'total'],
        rows,
        chartConfig: { type: 'line', xKey: 'month', yKeys: ['retail', 'sme'] },
      };
    }

    case 'branch_rejection_rate': {
      const sql = `
        SELECT
          b.name AS branch,
          b.region AS region,
          COUNT(a.id) AS total_applications,
          SUM(CASE WHEN a.status = 'Rejected' THEN 1 ELSE 0 END) AS rejected_count,
          ROUND(
            CAST(SUM(CASE WHEN a.status = 'Rejected' THEN 1 ELSE 0 END) AS REAL) * 100.0 / NULLIF(COUNT(a.id), 0),
            1
          ) AS rejection_rate_pct
        FROM branches b
        LEFT JOIN onboarding_applications a ON a.branch_id = b.id
        GROUP BY b.id, b.name, b.region
        ORDER BY rejection_rate_pct DESC, rejected_count DESC
        LIMIT ?
      `;
      const rows = db.prepare(sql).all(plan.limit) as Array<Record<string, string | number>>;
      const topBranch = rows[0];
      return {
        intent: plan.intent,
        datasetUsed: plan.dataset,
        summary: topBranch
          ? `${topBranch.branch} has the highest rejection rate at ${topBranch.rejection_rate_pct}% (${topBranch.rejected_count} of ${topBranch.total_applications} applications).`
          : 'No branch application data found.',
        visualizations: ['text', 'kpi', 'bar', 'table'],
        kpi: topBranch
          ? {
              label: `Highest Rejection Rate (${topBranch.branch})`,
              value: `${topBranch.rejection_rate_pct}%`,
              subtext: `${topBranch.rejected_count}/${topBranch.total_applications} rejected`,
            }
          : undefined,
        columns: ['branch', 'region', 'total_applications', 'rejected_count', 'rejection_rate_pct'],
        rows,
        chartConfig: { type: 'bar', xKey: 'branch', yKeys: ['rejection_rate_pct'] },
      };
    }

    case 'onboarding_volume_by_segment': {
      const sql = `
        SELECT
          segment,
          COUNT(*) AS application_count,
          SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) AS approved_count
        FROM onboarding_applications
        GROUP BY segment
        ORDER BY application_count DESC
      `;
      const rows = db.prepare(sql).all() as Array<Record<string, string | number>>;
      const retail = rows.find((r) => r.segment === 'Retail');
      const sme = rows.find((r) => r.segment === 'SME');
      return {
        intent: plan.intent,
        datasetUsed: plan.dataset,
        summary: `Retail has ${retail?.application_count ?? 0} onboarding applications and SME has ${sme?.application_count ?? 0}.`,
        visualizations: ['text', 'bar', 'table'],
        columns: ['segment', 'application_count', 'approved_count'],
        rows,
        chartConfig: { type: 'bar', xKey: 'segment', yKeys: ['application_count', 'approved_count'] },
      };
    }

    case 'top_customers_by_transaction_value': {
      const sql = `
        SELECT
          c.full_name AS customer,
          c.segment AS segment,
          COUNT(t.id) AS transaction_count,
          ROUND(SUM(t.amount), 2) AS total_transaction_value
        FROM customers c
        JOIN transactions t ON t.customer_id = c.id
        GROUP BY c.id, c.full_name, c.segment
        ORDER BY total_transaction_value DESC
        LIMIT ?
      `;
      const rows = db.prepare(sql).all(plan.limit) as Array<Record<string, string | number>>;
      const leader = rows[0];
      return {
        intent: plan.intent,
        datasetUsed: plan.dataset,
        summary: leader
          ? `Top customer by transaction value is ${leader.customer} (${leader.segment}) with $${Number(leader.total_transaction_value).toLocaleString()}.`
          : 'No transaction records found.',
        visualizations: ['text', 'kpi', 'bar', 'table'],
        kpi: leader
          ? {
              label: `Top Customer: ${leader.customer}`,
              value: `$${Number(leader.total_transaction_value).toLocaleString()}`,
              subtext: `${leader.segment} segment`,
            }
          : undefined,
        columns: ['customer', 'segment', 'transaction_count', 'total_transaction_value'],
        rows,
        chartConfig: { type: 'bar', xKey: 'customer', yKeys: ['total_transaction_value'] },
      };
    }

    case 'total_transaction_volume': {
      const sql = `
        SELECT
          COUNT(*) AS total_transactions,
          ROUND(COALESCE(SUM(amount), 0), 2) AS total_value
        FROM transactions
      `;
      const row = db.prepare(sql).get() as { total_transactions: number; total_value: number };
      return {
        intent: plan.intent,
        datasetUsed: plan.dataset,
        summary: `Total transaction volume across ${row.total_transactions} transactions is $${row.total_value.toLocaleString()}.`,
        visualizations: ['text', 'kpi', 'table'],
        kpi: {
          label: 'Total Transaction Value',
          value: `$${row.total_value.toLocaleString()}`,
          subtext: `${row.total_transactions} completed transactions`,
        },
        columns: ['total_transactions', 'total_value'],
        rows: [row],
      };
    }
  }
}