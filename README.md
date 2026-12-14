# Sujal Play Industries – Delivery Challan System

**Phase 1 foundation only.** The dashboard is connected to a real SQLite database. The challan form, save actions, PDF and printing are NOT built yet.

## Requirements (Windows 10/11)
- Node.js **26 LTS** (64-bit), includes npm: https://nodejs.org/en/download
- Visual Studio Code: https://code.visualstudio.com/
- Git (optional): https://git-scm.com/downloads/win

## Install using VS Code terminal (PowerShell)
Extract this ZIP to `C:\Projects\sujal-delivery-challan` (any directory is fine).

```powershell
cd C:\Projects\sujal-delivery-challan
node --version
npm --version
npm install
npm run install:all
npm run dev
```

On first install you need internet to retrieve npm packages. Thereafter the dev app can run offline. To open the UI visit `http://127.0.0.1:5173`. The API health check is `http://127.0.0.1:4000/api/health`. Stop with `Ctrl+C`.

> Do not use this starter for live dispatch records yet; Phase 2 will implement and test durable saving, numbered finalization and validation.

## Build client
```powershell
npm run build
```

This compiles the frontend, but production single-command serving/desktop launcher is planned for deployment phase.

## Directories
- `client/src/App.jsx` – dashboard and navigation.
- `client/src/style.css` – desktop-first maroon UI.
- `client/vite.config.js` – development proxy to API.
- `server/src/index.js` – Express API.
- `server/src/database.js` – SQLite initialization and schema.
- `server/data/challans.sqlite` – database, created on startup; do not commit or delete.
- `PROJECT_CONTEXT.md` – canonical roadmap, schema and decisions.

## Important
Initial company name is the only prefilled company identity. Add verified logo, address, GSTIN and contacts later. Do not expose this unauthenticated API to other computers or the internet. SQLite is not a substitute for independent backups.
