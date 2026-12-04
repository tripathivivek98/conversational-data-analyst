import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import dotenv from 'dotenv';
import { initializeSchema } from './schema';

export function seedDatabase(dbPath: string): Database.Database {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  try {
    initializeSchema(db);
    db.transaction(() => {
      const countRow = db.prepare('SELECT COUNT(*) as cnt FROM branches').get() as { cnt: number };
      if (countRow.cnt > 0) {
        return;
      }

      const insertBranch = db.prepare('INSERT INTO branches (name, region) VALUES (?, ?)');
      const branches = [
        ['Connaught Place', 'North'],
        ['Bandra West', 'West'],
        ['MG Road', 'South'],
        ['Park Street', 'East'],
      ];
      for (const [name, region] of branches) {
        insertBranch.run(name, region);
      }

      const insertCustomer = db.prepare(
        'INSERT INTO customers (full_name, segment, branch_id, created_at) VALUES (?, ?, ?, ?)'
      );
      const customers = [
        ['Aarav Mehta', 'Retail', 1, '2026-01-10'],
        ['Priya Nair', 'Retail', 2, '2026-01-14'],
        ['Zenith Logistics Pvt Ltd', 'SME', 2, '2026-01-20'],
        ['Rohan Kulkarni', 'Retail', 3, '2026-02-05'],
        ['Harbor Foods & Co', 'SME', 1, '2026-02-12'],
        ['Ananya Verma', 'Retail', 4, '2026-02-18'],
        ['Apex Precision Tools', 'SME', 3, '2026-03-03'],
        ['Vikramaditya Rao', 'Retail', 1, '2026-03-15'],
        ['BlueWave Textiles', 'SME', 4, '2026-03-22'],
        ['Neha Kapoor', 'Retail', 2, '2026-04-04'],
      ];
      for (const c of customers) {
        insertCustomer.run(...c);
      }

      const insertApp = db.prepare(
        'INSERT INTO onboarding_applications (customer_id, branch_id, segment, status, submitted_at) VALUES (?, ?, ?, ?, ?)'
      );
      const apps: Array<[number, number, 'Retail' | 'SME', 'Approved' | 'Rejected' | 'Pending', string]> = [
        [1, 1, 'Retail', 'Approved', '2026-01-10'],
        [2, 2, 'Retail', 'Approved', '2026-01-14'],
        [3, 2, 'SME', 'Approved', '2026-01-20'],
        [3, 2, 'SME', 'Rejected', '2026-01-25'],
        [4, 3, 'Retail', 'Rejected', '2026-02-05'],
        [5, 1, 'SME', 'Approved', '2026-02-12'],
        [5, 1, 'SME', 'Rejected', '2026-02-16'],
        [6, 4, 'Retail', 'Rejected', '2026-02-18'],
        [6, 4, 'Retail', 'Rejected', '2026-02-22'],
        [7, 3, 'SME', 'Approved', '2026-03-03'],
        [8, 1, 'Retail', 'Approved', '2026-03-15'],
        [9, 4, 'SME', 'Rejected', '2026-03-22'],
        [9, 4, 'SME', 'Approved', '2026-03-28'],
        [10, 2, 'Retail', 'Approved', '2026-04-04'],
        [10, 2, 'Retail', 'Pending', '2026-04-09'],
      ];
      for (const a of apps) {
        insertApp.run(...a);
      }

      const insertTxn = db.prepare(
        'INSERT INTO transactions (customer_id, amount, currency, category, occurred_at) VALUES (?, ?, ?, ?, ?)'
      );
      const txns: Array<[number, number, string, string, string]> = [
        [3, 85000, 'USD', 'Supplier Settlement', '2026-02-01'],
        [3, 64000, 'USD', 'Trade Finance', '2026-03-11'],
        [5, 92000, 'USD', 'Inventory Payment', '2026-02-19'],
        [5, 41000, 'USD', 'Vendor Payout', '2026-03-25'],
        [7, 55000, 'USD', 'Equipment Purchase', '2026-03-08'],
        [9, 48000, 'USD', 'Export Invoice', '2026-03-29'],
        [1, 3200, 'USD', 'Transfer', '2026-01-15'],
        [2, 5400, 'USD', 'Card Spend', '2026-02-02'],
        [4, 1900, 'USD', 'Transfer', '2026-02-10'],
        [8, 7600, 'USD', 'Bill Pay', '2026-03-18'],
        [10, 4200, 'USD', 'Transfer', '2026-04-06'],
      ];
      for (const t of txns) {
        insertTxn.run(...t);
      }
    }).immediate();
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

if (require.main === module) {
  dotenv.config();
  const dbPath = path.resolve(process.env.DB_PATH || 'data/banking.sqlite');
  seedDatabase(dbPath).close();
  console.log(`Database seeded at ${dbPath}`);
}
