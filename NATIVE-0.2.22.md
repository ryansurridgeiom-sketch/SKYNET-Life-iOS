# SKYNET Life iOS 0.2.22 (build 24) / server 2.0.64

Install both updates. Existing server data, encrypted vault and finance PINs, photo backups and offline records are retained.

- Remove the native header lock button, including the injected fallback that recreated it beneath the header. Remove the redundant More-menu lock entry on iPhone. Emergency recovery and server idle-session security remain available.
- Face ID automatically attempts once at cold launch, not whenever switching apps. In-memory workspace and offline sessions survive ordinary background/foreground transitions; the app switcher receives a privacy cover. Vault and finances retain their separate lock controls and privacy rules.
- Habits/Insights use two equal-width controls; Month/Agenda/Year/Plan use four equal-width controls without a reserved Today column.
- Notes, Tasks, Projects and Contacts have full-width two-column actions with clean text labels; existing New/Edit/Done actions and filters are retained. Settings titles and captions are left-aligned beside their icons.
- Vault supports either Face ID or its existing PIN/passphrase. First use: choose Use vault PIN, check Enable Face ID after PIN unlock, enter your correct PIN, then approve Face ID enrollment. Future use: choose Unlock with Face ID; the device-only current-biometry Keychain supplies the existing secret to the same encrypted vault unlock path. No second manual PIN entry and no encryption bypass. Remove saved Face ID is available in the PIN form. A changed vault PIN invalidates the saved credential on this iPhone; enroll again as needed. Finance remains separate.
- No server data schema changes, no changes to existing PINs, browser extensions or the desktop interface.

## Verification
Python compilation, JavaScript syntax including the native injected toolbar, native markup/older website behavior checks, WebCrypto tests for valid/invalid manual and native Vault unlock, opt-in enrollment and hidden/non-native rejection, and existing authenticated HTTPS regression suite passed. Xcode, a local browser renderer and an iPhone are not available in this environment, so native compilation, physical Face ID and final pixel layout still require Codemagic and on-device validation.
