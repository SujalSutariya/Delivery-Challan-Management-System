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


## Phase 4B (v0.4.1) — Advanced history
User reports Phase 4 startup fixed; full master and print tests not independently confirmed. Pending finalized records editable with required reason and same-FY date; number unchanged. Completion requires receiver and received date; cancellation requires reason; both terminal/read-only. Before-change JSON snapshots and audit events are written atomically; revision version guards stale writes. Records containing monetary item data cannot be revised using dispatch-only editor. History has 25-row pagination and status/FY/search filters. Existing print template already marks cancelled copies; dashboard daily/monthly dispatch counts exclude cancelled records, total issued count includes cancelled numbers. No schema migration or dependencies. Backend syntax, JSX transpile and SQLite adapter smoke tests passed; actual better-sqlite3/Express/browser Windows runtime pending. No Git patch required. Next: reports, Excel export, settings and backup.

## Phase 5A (v0.5.0) — Reports and Excel export
User reported Phase 4B done; Windows runtime not independently verified. Added dispatch register, customer, product, material detail and status reports with date/status/search filters, today/month/Apr–Mar FY/custom ranges, 50-row pagination, summary cards, and Excel download of all filtered rows (50,000 row limit). Drafts excluded; cancelled records only count as issued/status, not active quantities. Product grouping by saved description/HSN/unit; customer grouping by saved exact name. No monetary columns, no schema change. Added Reports.jsx, reports.css and reportRoutes.js; small App.jsx and index.js changes, including duplicate History import fix if needed. New dependency exceljs@4.4.0 installed separately, lazily loaded for export. SQL smoke tests via node:sqlite adapter and source checks passed; registry DNS unavailable, so real Excel generation and Windows integration unverified. Review npm audit and validate export. No Git patch required; exact manual edits in PHASE5A_UPDATE.md. Next: editable company/settings, backup/restore and deployment.


## Phase 5B (v0.5.1) — Company Settings
User reports Phase 5A done; runtime not independently verified. Editable company identity, logo, prefix/minimum sequence, default print mode, duplicate/triplicate colours. Settings stored in existing SQLite key/value table with atomic write and audit changed-key list. Legacy company-print.json preserved and used for absent keys; saved blanks override legacy values. Logo PNG/JPEG ≤500,000 bytes, printed only. Prefix 1–5 uppercase alphanumeric, floor 1–9999 applied to all FYs without rewinding issued sequences. Preview now matches allocator. A4 and Apr–Mar fixed; no monetary fields. Existing reprints use current identity, historical company snapshot and PDF storage/archive deferred. No dependency or schema changes; syntax, JSX and SQLite adapter smoke checks passed, Windows/PDF end-to-end pending. Next: backup/restore, startup and deployment, production verification. No Git patch required.

## Phase 6 (v0.6.0) — Backup & Restore
User reports Phase 5B done; local code and runtime not independently inspected. New Backup sidebar, verified SQLite online backups, automatic once per local day while running, configurable absolute folder, optional retention for automatic backups only (default keep all), history and error feedback. Offline explicit-path restore CLI validates both files, makes safety backup, preserves known sequence floors, reports missing issued records and attempts rollback on failure. Restore is destructive point-in-time recovery, not a merge; requires healthy current database and all other processes stopped. No schema migration or new dependencies. Back up legacy company JSON and external documents separately. Exact manual edits in PHASE6_UPDATE.md. Next: production startup, deployment and full functional tests. Statutory value-free dispatch format still requires accountant review.
