# Sujal Play Industries – Delivery Challan Management System

## Status
Phase 1 and Phase 2 user-confirmed working. Phase 3 print source delivered; browser/PDF and Windows printer testing pending. Not production-ready.

## Fixed scope
Offline-first Windows office application. React + Vite + Tailwind frontend; Node + Express API; SQLite database (better-sqlite3); Puppeteer PDF generation in Phase 3. Maroon/white/grey desktop-first UI. Three A4 copies: original consignee white, duplicate transporter pink, triplicate consignor yellow; coloured and pre-coloured paper modes.

## Phase roadmap
1. Foundation: architecture, schema, dashboard, navigation, local startup – source delivered; user testing pending.
2. Challan CRUD: validation, draft saving, permanent numbering inside database transaction, save & next, history, revision log, cancellation reason.
3. PDF: compliant layout, Puppeteer, three-copy printing, individual copies, coloured/pre-coloured mode.
4. Masters: customer/product CRUD, autofill and immutable snapshots; duplicate challan.
5. Reporting: date/status/customer/product reports, XLSX export, settings and backups.
6. Tests/deployment: concurrency/duplicate-number tests, print tests, restore tests, Windows startup process.

## Data model (implemented)
settings(key PK,value); customers(id PK,...); customer_addresses(customer_id FK); products(id PK,sku UNIQUE,...); number_sequences(financial_year PK,last_number); challans(id PK,challan_number UNIQUE nullable for drafts, financial_year,serial_number,...,customer snapshot,transport,receipt,status); challan_items(challan_id FK, line_number UNIQUE per challan,...); challan_revisions(challan_id FK, revision_number UNIQUE per challan, snapshot_json); audit_events.

## Technical decisions
- All monetary storage as integer paise, converted at UI boundaries; quantity as REAL with validation.
- FY April–March; for Dec 2026 candidate FY is 26-27; format SPI/26-27/0001.
- Drafts get NULL challan_number; preview is advisory, NOT reserved.
- Number assignment in a single SQLite IMMEDIATE transaction on finalization; never reuse a cancelled number.
- Customer/address/product values are copied into challan snapshot fields, not inferred dynamically after creation.
- Database uses foreign keys, WAL, unique constraints, and a busy timeout.
- JSON revisions and audit log are prepared for later editing.
- Backend binds to 127.0.0.1 by default. Authentication required before LAN/public hosting.
- Avoid inventing GSTIN, company address, logo, phone, tax data.
- CGST Rule 55 and current applicable GST/e-way bill requirements require review when finalizing printed template.

## Existing routes
GET /api/health; GET /api/settings; GET /api/dashboard; GET /api/challans; GET /api/challans/next-preview.
Phase 2 adds GET /api/challans/:id and POST /api/challans. Phase 3 adds GET /api/challans/:id/print and /pdf.

## Repository layout
server/src/database.js contains SQL schema and settings, server/src/index.js contains API. client/src/App.jsx contains dashboard/navigation; client/src/style.css contains styles.

## Testing to perform on Windows
npm install; npm run install:all; npm run dev; visit http://127.0.0.1:5173; confirm API health at http://127.0.0.1:4000/api/health; confirm database file created under server/data; test dashboard and search. Follow Phase 2 before entering live business challans.

## Critical production follow-ups
- Confirm tax applicability and Rule 55 details; validate fiscal-year numbering behavior around March 31 / April 1.
- Atomic save, idempotency keys, revision tracking and strict edit controls.
- SQLite backup via online backup API; safe restore while server stopped.
- Pagination and search improvements for large data; authorization before network exposure.

## Phase 2 core update
User confirmed Phase 1 runs on Windows. Normal dispatch form excludes price, taxable value and tax amounts; nullable database columns retained for potential statutory use. Rule 55 requires taxable value and applicable tax particulars for statutory challans; value-free dispatch format requires accountant approval before use as such. Implemented create, draft resume, transactional finalization, date-based FY numbering, request idempotency, Save & Next, history detail view and dashboard refresh. Finalized records read-only pending revision/cancellation workflow. Printing, master data, reports, backups and full runtime testing remain pending. Existing DB path intentionally unchanged to preserve Phase 1 records.

## Phase 3 printing (v0.3.0)
Approved simple maroon reference; normal print excludes all monetary fields. New printTemplate.js, printRoutes.js, company-print.json and ChallanPrint.jsx. Existing index.js and ChallanForm.jsx receive small integrations. Puppeteer 24.x installed separately with npm --save-exact. Print preview uses saved records only, supports all/individual copies and colour/pre-coloured paper. Company identity fields are blank until verified; current settings override config, and company identity is not snapshotted yet. Multi-page copies may exceed three total pages for long records. No DB schema changes. Template tests and backend syntax checks passed; headless Chromium PDF test timed out, Windows runtime and pagination unverified. Next: test print then customer/product masters; revisions/cancellation remain pending. Statutory GST print requires taxable value and applicable tax particulars; confirm dispatch-only format with accountant.

## Phase 4 masters (v0.4.0)
User reports Phase 3 setup done; actual print tests not independently verified. Added customer/product add/edit/search, multiple customer sites, manual entry and autofill, stored nullable master IDs with copied snapshot values, and Duplicate as New for saved records (fresh date, cleared PO/invoice/transport/receipt/number). Existing schema reused, no new dependencies. Search returns up to 100 matches. No delete/archive controls yet. Updated source targets delivered Phase 3 files; local custom edits not inspected. Backend syntax, JSX transpile and SQLite schema/link/snapshot smoke checks passed; full app runtime on Windows pending. Finalized edit/revision/cancellation, reports/settings/backup remain pending. Future updates: no Git patch required, exact changed files and manual instructions, preserve database and unrelated files.
