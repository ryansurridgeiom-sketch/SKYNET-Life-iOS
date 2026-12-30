# SKYNET Life iPhone 0.2.8 — Compact workspace
Requires server UI 2.0.3 for the redesigned controls. The server remains authoritative for live data. Upgrade the server first: the compact web layout also works with 0.2.7; 0.2.8 extends the authenticated web surface to the safe-area edges and avoids overwriting server-supplied titles. Login, cookie/session handling, TLS, secure vault, file sharing and logout bridge remain unchanged. No change to credentials or stored records.

## Changes
- One-line utility header with Home emblem, real connection state, compact page title, theme, quick add and lock.
- Safe-area-aware header and tab bar; iPhone status area and home indicator remain protected. Keyboard safe-area handling retained.
- Habits: independent period/date rows, compact week history, readable name and metadata.
- Calendar: segmented Month/Agenda/Year, Today alongside, collapsible filters and shortcuts, compact date grid. Existing tap-to-add and event functions retained.
- Tasks: grouped filters, search and denser cards; left-aligned task titles.
- Consistent mobile controls and spacing for all 13 workspace pages, including finance, food, notes, vault, files, shopping and settings. Desktop layout and server synchronization are unchanged.

## Verification
- Python compilation; JS syntax; temporary authenticated server test covering all 13 pages, independent phone/desktop sessions, habit XP, shopping, calendar, food, conflicts and logout.
- App chrome fixture (DOM simulation) and native source delimiter checks.
- No iOS SDK or working local browser renderer in the test environment. Physical iPhone visual checks, Xcode compilation and signing are pending Codemagic. Not a verified IPA.
