# SKYNET Life iOS 0.2.21 (build 23) / server 2.0.63

Install both updates. Existing server backups and all current diary records are preserved.

## Page improvements
- Native-only page-local New and Edit controls in Notes, My Tasks, Projects and Contacts.
- Remove header lock button (manual emergency lock remains in More; returning from background covers workspace and requires Face ID or fresh PIN sign-in).
- Habits: no Challenges tab or daily completion panel summary; retain week/month controls and habit records.
- Calendar: remove Today bar on phone; calendar widget editing and category colours in Calendar settings.
- Settings labels and captions right aligned. Notifications and iPhone sync accessible directly.
- Compact photo selection overlay and no full grid rebuild for each selected item. Existing unsupported/missing server previews remain placeholders.

## Device settings
- Notifications: toggle task/calendar/four habit time groups, choose times, control badge; local schedules for seven days. Notification text contains no record titles.
- Finance: enter existing finance PIN, check Enable Face ID after PIN unlock, authenticate. Subsequent use of Unlock with Face ID retrieves the separate PIN from device-only, current-biometry Keychain. Forget Face ID removes local credential only. PIN remains unchanged; if PIN changes, re-enrol.
- Contacts: opt-in one-way iPhone-to-SKYNET import (first phone, email and address; birthday with year when available). Full access required. Checks while app open, every 30 seconds; missing imported records reported and retained. Manual server changes and ambiguous duplicates not overwritten or auto-linked. No writes to Apple contacts.
- Photos: opt-in ordinary Wi-Fi backup while unlocked/active, automatic checks on opening and camera roll changes; previously acknowledged missing asset count with full access. Server copies retained. iCloud originals require explicit run. Server quota and available space still apply.
- Offline: enable protected copy with enrolled Face ID and refresh online. If connection fails during Face ID sign-in, eligible cached data opens; manual Open offline copy also available. Seven-day cache of recent tasks, notes, projects, events, habits, contacts, food, shopping and bookmarks. Queue new tasks/notes and edits to titles of tasks/notes/projects/contacts/shopping, note text and task/shopping completion; server compares record hash and retains rejected changes. Other advanced records, private finance/vault, live barcode searches, photos/files and server tools require connection. This is not the entire live website offline. Queued edits can be removed manually if conflicts arise; never overwrite newer server records.

## QA
Python compile, JavaScript syntax, mobile markup/old web behavior, HTTPS regression and contact/offline conflict tests passed. No Xcode/iOS device runtime is available here; Codemagic and physical device validation are required. iOS suspends ordinary app tasks when closed; background locking does not imply uninterrupted photo transfer. The user should review storage (screenshot shows 9.9 of 10 GiB).
