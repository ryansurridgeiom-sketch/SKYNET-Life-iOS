# SKYNET Life native iOS 0.2.3 — consolidated update overlay
Overlay this ZIP onto your existing SKYNET-Life-iOS Git checkout. It intentionally leaves your Codemagic YAML, GitHub workflow and original icon untouched. The existing bundle identifier is unchanged. No server update or change to Tailscale, Pi-hole, Docker, SSL or server data is required.

## New in 0.2.3
- Includes every 0.2.2 change below; install directly over 0.2.1. No intermediate build.
- Compared native workspace fields and API calls with web V1.1.7. The phone checks server revision while active and on foregrounding; if another device changes data, refresh before writing. An open form is never silently rebased onto a new revision. If a write returns a conflict, close it, refresh and reopen.
- Native finance uses the website's monthly day clamp, confirmed payment date and amount, manual unpaid state and automatic paid eligibility. Verify complex finance history against the web before using it for decisions.
- Habit and calendar archive/restore; archived habit XP retained. Restore rejects duplicates. File upload honors the remote individual-file limit. A successful file mutation is not reported as failed just because list refresh failed.
- Added native domain checks for finance, date handling, XP, archive/restore and data preservation. The supplied PowerShell helper inserts the check into existing Codemagic generate scripts without replacing your workflows. It checks on the same Mac as the IPA build. The helper and Swift checks have not been run on PowerShell/macOS within this Linux workspace.
- Full website link in More and links from advanced settings let you use remaining website-only functions without a new native build.

## Included from 0.2.2
- Live-only unlock: removed tagline and demo button/entry point. Large numeric keypad, masked dots, clear and backspace, explicit unlock. Existing 8–64 digit server PIN remains unchanged. PIN stays in memory only and clears on backgrounding; no auto-login.
- Server CPU/load precision, human-readable decimal GB/TB capacities, used percentages and storage progress bars.
- Settings list mirrors the 16 web sections, plus Connection settings. Shared profile/start page, task/project/note/calendar/habit/finance defaults, category editing/reordering/removal (unused categories only), calendar quick entry, meal sections, personal goal, saved-meal ingredient editing, countdown CRUD, layout rename, appearance/accent/navigation, history length, adventure reset behind typed confirmation. Native home tiles saved on this device. Connection, VPN setup, file browsing and server monitoring remain connected to existing server APIs.
- Advanced website widget/layout creation/deletion/selection, workspace export/reset, vault setup/categories/CSV import remain in the web workspace; explicit links to the existing private website are provided. Sign in there and open Settings. No server-side changes.

## Retained from 0.2.1
- Cleaner login with PIN only; gear in bottom-right opens connection settings. Server address remains editable while locked and is remembered on this device, not shown on the home screen.
- Compact dashboard, collapsed daily habit checklist (expand to tick habits), no redundant Overview title or tile labels.
- VPN button on login and workspace header. Create a shortcut in Apple's Shortcuts app named exactly **SKYNET VPN**, add Tailscale's **Toggle** action, save, then manually test it once. The button opens that shortcut; it is not a direct VPN controller or VPN state reader. Return to the app and allow its server connection to refresh. The green dot reports server reachability only. No PIN, server data or clipboard passed to the shortcut.
- HTTPS validation and private Tailscale serving configuration remain unchanged. No new server changes.

## Implemented source
- Native SwiftUI, no WebView. Header online status dot, no home Overview toolbar, light/dark switch (stored on device).
- Revision-checked writes to the existing API, preserving unknown state fields, encrypted vault and server layout data. Rejected conflicts require a deliberate refresh and retry. No automatic background writes; no demo entry point in 0.2.2.
- XP including reset exclusions, archived habits, historical frequencies, streak bonuses and food-day XP; matching levels, gear rewards, equipping and guardian battle rules.
- Daily/weekly/monthly/selected-day habit editing and history checks.
- Tasks/projects: add/edit/complete/archive/restore, checklist and substeps, instructions; project-specific notes; physical folder explorer inside projects and in Files. Folder create/rename/delete-empty, file upload/download/share/rename/move/delete use existing authenticated endpoints.
- Food entries and macros/date, goal and existing saved meals, create saved meal from a logged meal.
- Finance privacy, schedules, monthly totals, create/edit and payment-status controls. The website remains the authoritative ledger; validate totals for complex recurring schedules.
- Calendar month/date selection, type/category filters, annual birthdays and quick events, edit/archive.
- Notes: search/category, create/edit/archive/restore.
- Native existing-vault unlock via CommonCrypto PBKDF2-SHA256 600000 iterations and CryptoKit AES-GCM matching website format, view/reveal/copy and edit/add/delete encrypted items. Separate passphrase; no plaintext vault or workspace PIN stored to disk; clears decrypted data when leaving or backgrounding. Initialize/migrate on the web. Clipboard local-only, expires after 30s.
- Server status, monitoring, host inventory and storage data from existing read-only APIs.
- Workspace profile, navigation order/visibility, default start page, week start, XP visibility, server refresh.

## Known remaining parity gaps
This is a substantial beta, not full website parity. Barcode scanning/online lookup, saved meal import, CSV finance import and visual finance insights/custom widgets, full calendar widgets/countdowns, note formatting beyond plain text, bulk ZIP file export, global search and dashboard/widget customization, advanced settings/layout controls and vault CSV import/initialization are not yet ported. No claim of native compilation or phone testing prior to the Codemagic run. Some appearance details differ from website.

## Build / validate
1. Back up/export your workspace privately from the existing web app before testing any beta edits.
2. Extract into YOUR existing repo (not the user-profile directory). Run Enable-Native-Checks.ps1 from the repo to add rule checks to the existing Codemagic workflow. Stage SKYNETLife, project.yml, NATIVE-0.2.3.md, Tests, scripts, Enable-Native-Checks.ps1 and codemagic.yaml. Commit/push. Do not add server data, PINs or certificates to GitHub.
3. In Codemagic, use the existing SKYNET Life iPhone IPA workflow on main. If compilation fails, send the actual Build physical iPhone app error lines. Do not remove the currently working app.
4. If it compiles, download the new IPA, install via Sideloadly with the same Apple account/bundle ID, and unlock live, test refresh, create a disposable note, verify it appears on the website, then archive it. Next test each module individually. Avoid editing important financial or vault records until confirmed.
5. Reinstall the original IPA if the new build fails; the server is unchanged. A rollback of the app does not undo edits already saved to the server.

## Verification performed in Linux
- Re-ran the V1.1.7 Python authenticated API contract and physical-folder regression suites. Both passed.
- Re-ran three website JavaScript regression suites: navigation, every page render, mobile/desktop, project notes and shared explorer, theme changes. All passed.
- Exercised actual website finance functions for the monthly end-of-month clamp, confirmed receipts, manually unpaid state, insurance bills and weekly end date; validated actual website snapshot collection types.
- All eight Swift files structurally checked for balanced delimiters, shell test script passes bash syntax check. This is not Swift parsing or typechecking.
- Xcode/Swift and PowerShell are unavailable in this Linux environment. The native unit checks, full compilation, rendering, signing and live iPhone tests remain to be done. Do not treat this as verified production parity.

## First live smoke test
Keep the current working IPA and export an encrypted/private workspace backup via the website. Unlock using Tailscale and your existing PIN. On the phone create a temporary note; on the website confirm it appears, edit its title and refresh the phone. Archive it. Check a disposable task and habit toggle/undo, compare XP, browse projects and create/move a disposable file inside a folder, compare calendar and finance totals, read the server dashboard and verify vault unlock without changing important entries. Verify theme and settings. Test on Wi-Fi and cellular with Tailscale enabled. A successful build is not sufficient evidence of these tests.
