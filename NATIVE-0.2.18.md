# SKYNET Life iOS 0.2.18 (build 20)

Paired server release: SKYNET Life V2.0.61. Cumulative from iOS 0.2.17.

- Launch automatically requests Face ID once when the app first becomes active, if the workspace PIN was explicitly enrolled earlier. The existing biometric-protected device-only Keychain, native TLS login, and server session checks are unchanged.
- If cancelled, failed, unavailable, or not enrolled, use the manual Face ID button or PIN. No automatic retry loop on app phase changes or explicit lock. To enable Face ID initially, switch on Set up Face ID and sign in once with your usual PIN.
- Face ID does not unlock the separate password vault or finance PINs.
- Food diary spacing and removal of the meal planner are delivered by the paired server update. Saved meals, recipes, diary history, barcode scanner and torch remain available. Previous planner records are retained invisibly for rollback rather than deleted.

Extract the ZIP over the existing repository, stage all four included files, commit and push. Build/sign via Codemagic and install V0.2.18 (20).

Tests: Python and JS syntax, mocked diary, barcode calculations and corrections, nutrition tile markup and sizing rules, legacy planner state tolerance, existing extension regression, native source static checks. No Xcode compiler or physical iPhone here; verify on a real device (cold launch enrolled, cancel, manual retry, no enrollment, PIN fallback, lock does not immediately unlock, reopen and verify), and check the diary layout on your phone.
