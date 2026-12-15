# Phase 3 installation (requires Phase 2)
1. Stop the application (Ctrl+C). Back up project and database while stopped.
2. Copy new files into their matching paths: client/src/ChallanPrint.jsx; server/src/printTemplate.js, printRoutes.js, company-print.json; CHANGELOG.md. If CHANGELOG.md already exists, merge rather than overwrite.
3. For the two existing code files, apply phase3-code.patch using `git apply --check phase3-code.patch` then `git apply phase3-code.patch` from project root, OR replace only client/src/ChallanForm.jsx and server/src/index.js with the provided updated files. Do not do both. If patch fails because you customized the code, review the diff and merge manually. Replace PROJECT_CONTEXT.md or merge custom notes.
4. Fill company-print.json with verified company details, using valid JSON. No fake GSTIN/address. Settings override nonblank keys. Restart server after editing.
5. From project root in PowerShell:
   $env:ComSpec = "$env:SystemRoot\System32\cmd.exe"
   $env:Path = "$env:SystemRoot\System32;$env:SystemRoot;$env:Path"
   npm install --prefix server --save-exact puppeteer@24
   npm run dev
   Internet required for package and Chrome download, not routine use. If browser download skipped: cd server; npx puppeteer browsers install chrome; cd ..
6. Open New Challan, use fictional data, click Save & Print. Preview defaults to all three copies. Select copy/paper and click Apply. Print selected copies opens Chrome print dialog; Download PDF generates a file via Puppeteer. Use A4, 100% scale, headers/footers off, background graphics on. Pre-coloured paper mode keeps white page backgrounds (maroon title remains). Printer cannot auto-select different coloured stock unless configured separately.
7. Check three pages for a short challan, one for individual copy, same number/details, no monetary fields, history reprint without new records, and multi-page long challans with no missing rows. Long records may require multiple pages per copy. Confirm actual printing alignment.

No database schema changes. No need to replace App.jsx, style.css, database.js or challans.js. Do not overwrite node_modules or database. Direct PDF needs Puppeteer; browser print remains available if PDF generation fails. Company header uses current settings/config; historical company header snapshot not yet implemented. Normal dispatch-only format not a confirmed statutory GST challan; taxable value and applicable tax details may be legally required.
