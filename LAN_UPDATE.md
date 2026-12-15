# SPI v0.7.1 — LAN production release candidate

Do not replace your current project or database. No new npm dependencies. No new user activity tracking. Do not apply the previous single-PC production deployment as well. If already applied, remove its productionGuard/registerProductionFrontend/openProductionBrowser integration and imports (only those), before adding the LAN integration.

## 1. Existing files: exact manual edits

### server/src/index.js
Add import:
```js
import { lanGuard, registerLanFrontend, startSpiServer } from './lanProduction.js';
```
Immediately after `app.disable('x-powered-by');` add `app.use(lanGuard);`.
Keep the existing CORS development origins (5175) and auth registration before business routes. Immediately before the error handler `app.use((err,_req,res,_next)=>{` add `registerLanFrontend(app);`.
Replace the bottom `app.listen(...)` statement with `startSpiServer(app, PORT);` (keep the PORT declaration).

### server/src/authRoutes.js
Immediately after the existing `const allowedOrigins=new Set(...)` declaration (whatever formatting), add:
```js
if (process.env.SPI_LAN === '1') {
  allowedOrigins.clear();
  allowedOrigins.add(`https://${process.env.SPI_LAN_IP}:4000`);
}
```
Find `function issue(res,u)` and change to `function issue(req,res,u)`. Replace BOTH calls `issue(res,u)` with `issue(req,res,u)` (setup and login). In the function's `res.cookie(...)` options add `secure:req.secure,` before `httpOnly:true`. In the logout `res.clearCookie(...)` options also add `secure:req.secure,` before `httpOnly:true`. Do not remove sameSite strict, httpOnly, session validation or admin route guards. Existing local development port stays 5175.

### server/src/challans.js — protect shared drafts
Find this statement in `saveChallan` transaction:
```js
if(existing.status!=='draft')fail('Finalized challans cannot be changed in this version',409);
```
Immediately after it, inside the same `if(id!=null)` block, insert:
```js
if (!Number.isSafeInteger(body.version) || body.version !== existing.version)
  fail('Draft changed on another computer; reopen it and try again',409);
```
Find `if(existing){db.prepare(` (the update block near the bottom) and insert directly after `if(existing){`:
```js
 db.prepare('INSERT INTO challan_revisions(challan_id,revision_number,snapshot_json,reason) VALUES (?,?,?,?)').run(existing.id,existing.version+1,JSON.stringify(existing),'Draft updated');
```
Do not change the save request ID handling or sequence transaction. This uses existing revision records, not user activity logs. The form already sends version on resumed drafts. Existing finalized edits already check revision versions. Simultaneous changes to customer/product master records still use last-write-wins; avoid editing the same master entry concurrently.

## 2. Install on the main PC
1. In the current application, create a verified backup and copy the exact database path on the Backup page. Keep an independent copy. Stop all SPI development/production processes. Do not install a second database.
2. Add the new files from this ZIP to the same project root. The install creates a production build and desktop shortcut.
3. In PowerShell run `ipconfig` and find the IPv4 address of the office Ethernet/Wi-Fi adapter. Reserve that IP for the main PC in your router DHCP settings. Use a trusted private office network, not guest/public Wi-Fi. Do not forward port 4000 on the router. Do not change a public network to Private unless it is actually trusted.
4. Double-click Install-SPI-LAN.cmd as the Windows account that will run SPI. Enter the main PC IP, exact database path and confirmations. The installer verifies record counts and an existing active admin, builds the frontend, creates a local TLS certificate and trusts its public certificate for the current Windows user. Private key/password stay in that Windows user's LocalAppData/SPI-LAN directory; do not share it. Certificate valid for two years; IP must remain stable. If installation fails after certificate creation, do not delete secret files indiscriminately; inspect the error. The certificate creation/Windows shortcut are not tested in this environment.
5. In elevated PowerShell (Run as administrator), substitute the actual main PC IP for 192.168.1.100:
```powershell
New-NetFirewallRule -DisplayName 'SPI LAN HTTPS' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 4000 -LocalAddress 192.168.1.100 -RemoteAddress LocalSubnet -Profile Private
```
Review existing broader allow rules for Node or port 4000; remove/disable only unneeded SPI-specific broad rules. Keep router port forwarding off. If PCs are on different subnets, use a carefully scoped rule rather than Any.
6. Double-click SPI Delivery Challan LAN shortcut or Start-SPI-LAN.cmd. Keep the server window open and main PC awake. Browser opens the HTTPS address. Do not start npm run dev at the same time.

## 3. Other computers (one-time setup)
Copy ONLY `deployment/SPI-LAN-public.cer` from the main PC using a trusted transfer method. Verify its SHA256 against the installer output directly with the admin, using `Get-FileHash .\SPI-LAN-public.cer -Algorithm SHA256`. Never install an unknown certificate. Import into the current Windows user's trusted root store with `Import-Certificate -FilePath .\SPI-LAN-public.cer -CertStoreLocation Cert:\CurrentUser\Root` (follow organizational policy). Restart Chrome/Edge. Open `https://ACTUAL-IP:4000`. Do not proceed through a certificate warning. Create a desktop URL shortcut or browser bookmark. Login using an authorized account. No Node, npm or local database installation on clients.

## 4. Acceptance tests (use a disposable copy of the database, with its own authorized accounts, before live operation)
- Sign in as admin on the host and authorized user on a second PC. Verify existing records match and secure HTTPS without a browser warning.
- From both PCs prepare separate test challans and click Save at the same time. Both saves should succeed and have distinct consecutive numbers in the same financial year. Refresh history on both.
- Resume the same draft on both PCs. Save on A, then save on B; B should receive a conflict. Reopen before retrying. Repeat with a finalized pending challan edit (reason required).
- Verify PDF and Excel on both, admin-only settings/backups, and revoked account denial including direct API access.
- Disconnect internet without disconnecting LAN. Verify operations still work. Restart host application; verify records and next sequence persist. Test restore separately using a disposable copy.
- No real record creation during testing unless intended; do not reset the production number sequence. If testing in a disposable deployment, select its database explicitly and then reconfigure the private config databasePath only while the server is stopped and after verification.

The package preserves current print header, all frontend source, numbering and business modules. No new user tracking. Existing authentication audit records and historical revisions remain. Code syntax checks are not Windows runtime or multi-PC acceptance tests. No cloud or internet access is provided. Certificate renewal and changing the reserved IP require administrator reconfiguration. The user accounts are shared across computers, not bound to hardware. If the server is off no client can save. Never place the SQLite file on a network share; all writes go through one server. Back up the database and local assets separately.
