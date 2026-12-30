# SKYNET Life iOS 0.2.10 — mobile polish and biometric setup

Install server 2.0.16 first. Apply this source update over your existing iOS repository, commit and push to the same main branch and rebuild with your existing Codemagic workflow. This is not a signed IPA.

## Changes
- Tasks, Contacts, Bookmarks and Habits: single centered SVG plus (or minus for expanded XP), with a consistent 44-point mobile target and a full-width list toolbar.
- Finances and Vault use a consistent masked numeric keypad on phones, retaining independent PINs and the existing encrypted data and server authorization. A legacy nonnumeric Vault password can still use the keyboard. PIN confirmation and change forms retain their own input fields.
- Server: compact status, two-column resource/service cards, grouped collapsible backup, hardware and inventory sections. Existing controls and links remain available. Desktop layout is retained.
- Footer: hidden during keyboard input, instead of floating above the keyboard; restored on dismissal.
- Face ID: the login screen always offers setup or unlock, including when iOS has not yet allowed biometrics. Enable the toggle, enter your existing login PIN, and confirm the iOS biometric prompt. Failures report an actionable reason. The PIN is stored only after successful server authentication and biometric confirmation, in a device-only Keychain credential bound to current biometric enrollment. PIN fallback, independent Finance and Vault locks and server authorization remain intact.
- Login footer displays V0.2.10 / build 12 to identify the installed binary.

## Verification
Python and JavaScript syntax, native source delimiter and chrome fixture checks, simulated DOM keypad tests, authenticated isolated-server regression and Finance encryption/migration/rotation regression passed. These cover the single-SVG markup, contact creation and birthdays, normal workspace actions, Server sections, separate locks, and extension compatibility. No production data was changed.
Apple SDK compilation, signing, actual iPhone rendering and hardware Face ID remain unverified in this environment. Test these after the Codemagic build. If Face ID setup fails, record the exact displayed error.
