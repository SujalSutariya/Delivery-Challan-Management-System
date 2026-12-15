# SPI changelog

## v0.6.0 — Backup and restore
- Online verified SQLite backup, manual and daily automatic backups, folder preferences, backup history and opt-in automatic retention.
- Offline restore with pre-restore safety copy and preserved numbering high-water marks. No migration or dependencies.
- Restore must be tested on disposable copies; actual Windows/native SQLite runtime pending.

## v0.5.1 — Company settings
- Editable company identity, PNG/JPEG logo, numbering floor/prefix and copy colours/default print mode.
- Existing JSON company config used as fallback; SQLite settings saved atomically with audit event.
- Next-number preview aligned with final numbering logic. No migration or dependencies.
- A4 and April–March fixed; historical company snapshots and PDF archive/storage deferred. Windows end-to-end tests pending.

## v0.5.0 — Reports and Excel export
- Dispatch, customer, product, material and status reports; date/status/search filters; paginated results.
- XLSX export of all filtered rows, report and summary sheets; 50,000-row limit. No monetary fields.
- Fixed duplicate History component/icon import name in supplied baseline. No schema changes.
- New dependency exceljs@4.4.0 (separate install). SQL and source checks passed; real workbook/Windows runtime unverified.


## v0.4.1 — Advanced history
- Pending-only edits, delivery acknowledgement and cancellation, transactional before-change snapshots and optimistic revision checks.
- History search, financial-year/status filters and 25-record pagination. Cancelled dispatches excluded from daily/monthly dispatch counts.
- No new dependencies or database migration. Existing number sequences preserved.
- JSX/backend syntax and SQLite adapter smoke tests passed; Windows integration unverified.

## v0.4.0 — Master data
- Customer and product add/edit/search, multiple delivery sites, autofill, master links and duplicate as new.
- No database migration or dependencies. No monetary fields. Windows runtime testing pending.


## v0.3.0 — Printing and PDF
- Added A4 dispatch-only print template, original/duplicate/triplicate, colour and pre-coloured paper modes.
- Added saved-record preview and PDF routes, and Save & Print/Print Preview form actions.
- Added company print configuration; no invented company identifiers.
- No database migrations; existing challan data retained.
- New dependency: Puppeteer 24.x (install with npm --save-exact).
- Source/template checks passed; Windows printing and PDF runtime pending.

## v0.2.0 — Core challan
- Draft, save, financial-year numbering, Save & Next, history and dynamic items without monetary fields.

## v0.1.0 — Foundation
- React dashboard, Express API, SQLite schema and navigation.
