import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const dbPath = resolve(process.env.SPI_DB_PATH || './server/data/challans.sqlite');
mkdirSync(dirname(dbPath), { recursive: true });
export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');
db.exec(`
 CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, gstin TEXT, billing_address TEXT,
  contact_person TEXT, phone TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
 );
 CREATE TABLE IF NOT EXISTS customer_addresses (
  id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id),
  address TEXT NOT NULL, label TEXT
 );
 CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, sku TEXT UNIQUE, name TEXT NOT NULL, category TEXT,
  description TEXT, hsn TEXT, default_unit TEXT, price_paise INTEGER,
  tax_rate REAL, is_active INTEGER NOT NULL DEFAULT 1
 );
 CREATE TABLE IF NOT EXISTS number_sequences (
  financial_year TEXT PRIMARY KEY, last_number INTEGER NOT NULL DEFAULT 0
 );
 CREATE TABLE IF NOT EXISTS challans (
  id INTEGER PRIMARY KEY,
  challan_number TEXT UNIQUE,
  financial_year TEXT,
  serial_number INTEGER,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending','completed','cancelled')),
  customer_id INTEGER REFERENCES customers(id),
  customer_name TEXT NOT NULL DEFAULT '',
  billing_address TEXT, delivery_address TEXT, customer_gstin TEXT,
  contact_person TEXT, contact_number TEXT,
  po_number TEXT, po_date TEXT, invoice_number TEXT, invoice_date TEXT,
  purpose TEXT, place_of_supply TEXT,
  transporter TEXT, vehicle_number TEXT, lr_number TEXT, eway_bill_number TEXT,
  total_packages INTEGER, remarks TEXT,
  receiver_name TEXT, received_date TEXT,
  cancellation_reason TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK((status = 'draft' AND challan_number IS NULL) OR (status <> 'draft' AND challan_number IS NOT NULL))
 );
 CREATE UNIQUE INDEX IF NOT EXISTS idx_challan_fy_serial ON challans(financial_year, serial_number);
 CREATE INDEX IF NOT EXISTS idx_challan_date ON challans(date);
 CREATE INDEX IF NOT EXISTS idx_challan_customer ON challans(customer_name);
 CREATE TABLE IF NOT EXISTS challan_items (
  id INTEGER PRIMARY KEY, challan_id INTEGER NOT NULL REFERENCES challans(id) ON DELETE CASCADE,
  line_number INTEGER NOT NULL,
  product_id INTEGER REFERENCES products(id),
  description TEXT NOT NULL, hsn TEXT, qty REAL NOT NULL CHECK(qty > 0),
  unit TEXT NOT NULL, taxable_value_paise INTEGER, tax_rate REAL, tax_amount_paise INTEGER,
  UNIQUE(challan_id,line_number)
 );
 CREATE TABLE IF NOT EXISTS challan_revisions (
  id INTEGER PRIMARY KEY, challan_id INTEGER NOT NULL REFERENCES challans(id),
  revision_number INTEGER NOT NULL, snapshot_json TEXT NOT NULL,
  reason TEXT, changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(challan_id,revision_number)
 );
 CREATE TABLE IF NOT EXISTS audit_events (
  id INTEGER PRIMARY KEY, entity_type TEXT NOT NULL, entity_id INTEGER,
  event_type TEXT NOT NULL, details_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
 );
`);
const defaults = {
 company_name:'Sujal Play Industries', prefix:'SPI', financial_year_start_month:'4',
 starting_challan_number:'1', print_mode:'coloured-background', paper_size:'A4'
};
const insertSetting = db.prepare('INSERT OR IGNORE INTO settings(key, value) VALUES (?, ?)');
for (const [key,value] of Object.entries(defaults)) insertSetting.run(key,value);
export function getSettings() {
 return Object.fromEntries(db.prepare('SELECT key,value FROM settings ORDER BY key').all().map(x=>[x.key,x.value]));
}
export function financialYear(date = new Date(), startMonth = 4) {
 const year = date.getFullYear();
 const fyStart = date.getMonth() + 1 >= startMonth ? year : year - 1;
 return `${String(fyStart).slice(-2)}-${String(fyStart+1).slice(-2)}`;
}
export function nextPreview(date = new Date()) {
 const settings = getSettings();
 const fy = financialYear(date,Number(settings.financial_year_start_month || 4));
 const row = db.prepare('SELECT last_number FROM number_sequences WHERE financial_year = ?').get(fy);
 const max = db.prepare('SELECT MAX(serial_number) AS n FROM challans WHERE financial_year=?').get(fy).n ?? 0;
 const seq = Math.max((row?.last_number ?? 0) + 1, max + 1, Number(settings.starting_challan_number || 1));
 return {financialYear:fy, candidate:`${settings.prefix}/${fy}/${String(seq).padStart(4,'0')}`, provisional:true};
}
