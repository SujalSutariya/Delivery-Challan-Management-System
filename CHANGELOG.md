# SPI changelog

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
