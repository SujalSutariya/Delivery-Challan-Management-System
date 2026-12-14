# Sujal Play Industries – Delivery Challan Management System

## Status
Phase 1 foundation CREATED (source provided). Installation and runtime testing on the user's Windows computer PENDING. This is not a production-ready system.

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
No create/update endpoints exist yet; "New Challan" is intentionally a Phase 2 placeholder.

## Repository layout
server/src/database.js contains SQL schema and settings, server/src/index.js contains API. client/src/App.jsx contains dashboard/navigation; client/src/style.css contains styles.

## Testing to perform on Windows
npm install; npm run install:all; npm run dev; visit http://127.0.0.1:5173; confirm API health at http://127.0.0.1:4000/api/health; confirm database file created under server/data; test dashboard and search. Follow Phase 2 before entering live business challans.

## Critical production follow-ups
- Confirm tax applicability and Rule 55 details; validate fiscal-year numbering behavior around March 31 / April 1.
- Atomic save, idempotency keys, revision tracking and strict edit controls.
- SQLite backup via online backup API; safe restore while server stopped.
- Pagination and search improvements for large data; authorization before network exposure.
