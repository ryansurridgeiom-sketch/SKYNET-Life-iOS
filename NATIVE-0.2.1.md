# SKYNET Life native iOS 0.2.1 — update overlay
Overlay this ZIP onto your existing SKYNET-Life-iOS Git checkout. It intentionally leaves your Codemagic YAML, GitHub workflow and original icon untouched. The existing bundle identifier is unchanged. No server update or change to Tailscale, Pi-hole, Docker, SSL or server data is required.

## New in 0.2.1
- Cleaner login with PIN only; gear in bottom-right opens connection settings. Server address remains editable while locked and is remembered on this device, not shown on the home screen.
- Compact dashboard, collapsed daily habit checklist (expand to tick habits), no redundant Overview title or tile labels.
- VPN button on login and workspace header. Create a shortcut in Apple's Shortcuts app named exactly **SKYNET VPN**, add Tailscale's **Toggle** action, save, then manually test it once. The button opens that shortcut; it is not a direct VPN controller or VPN state reader. Return to the app and allow its server connection to refresh. The green dot reports server reachability only. No PIN, server data or clipboard passed to the shortcut.
- HTTPS validation and private Tailscale serving configuration remain unchanged. No new server changes.

## Implemented source
- Native SwiftUI, no WebView. Header online status dot, no home Overview toolbar, light/dark switch (stored on device).
- Revision-checked writes to the existing API, preserving unknown state fields, encrypted vault and server layout data. Rejected conflicts refresh the existing snapshot and require a deliberate retry. No automatic background writes; demo is read-only.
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
This is a substantial beta, not full website parity. Barcode scanning/online lookup, saved meal ingredient editor/import, CSV finance import and visual finance insights/custom widgets, full calendar widgets/countdowns, note formatting beyond plain text, bulk ZIP file export, global search and dashboard/widget customization, all settings/category editors and vault CSV import/initialization are not yet ported. No claim of native compilation or phone testing prior to the Codemagic run. Some appearance details differ from website.

## Build / validate
1. Back up/export your workspace privately from the existing web app before testing any beta edits.
2. Extract into YOUR existing repo (not the user-profile directory). Stage only SKYNETLife, project.yml and this update note. Commit/push. Do not overwrite codemagic.yaml or add server data, PINs or certificates to GitHub.
3. In Codemagic, use the existing SKYNET Life iPhone IPA workflow on main. If compilation fails, send the actual Build physical iPhone app error lines. Do not remove the currently working app.
4. If it compiles, download the new IPA, install via Sideloadly with the same Apple account/bundle ID, and test demo first. Then unlock live, test refresh, create a disposable note, verify it appears on the website, then archive it. Next test each module individually. Avoid editing important financial or vault records until confirmed.
5. Reinstall the original IPA if the new build fails; the server is unchanged. A rollback of the app does not undo edits already saved to the server.

## Verification performed in Linux
- All six Swift source files checked for balanced structural delimiters; this is not Swift syntax/type checking.
- Existing V1.1.7 server test suite passed HTTPS auth, origin enforcement, physical nested folder operations, move/rename/upload/download/delete, historical retention, and server endpoint.
- Temporary authenticated snapshot API test passed: habit edit updates revision, stale write rejected with 409, encrypted/unknown state fields preserved.
- Xcode/Swift are absent on the Linux environment, so actual native compilation, rendering, signing, server login and end-to-end interaction are unverified. Codemagic is the next gate.
