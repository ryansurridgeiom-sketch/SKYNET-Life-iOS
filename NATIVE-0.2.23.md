# SKYNET Life iOS 0.2.23 (build 25)
Server V2.0.64 unchanged. Install over the existing IPA to retain device preferences and Face ID credentials.

- Vault and Finance page lock/unlock controls: show one glyph rather than both the website SVG and native pseudo-element mask. No change to security or unlock functionality.
- For an enrolled Face ID user whose offline preference has never been explicitly set, automatically enable the protected offline snapshot after successful online authentication. An explicitly disabled preference remains disabled.
- Both online login paths prepare and refresh the offline snapshot. Automatic Face ID login still falls back only for eligible connection errors, never for rejected credentials or invalid TLS. The sign-in screen exposes "Open offline copy" for enrolled devices; that path checks Face ID and the original device-only Keychain item without contacting the server.
- If the snapshot is missing, disabled, expired or invalid, display the actual reason and how to prepare it instead of just displaying the network failure. Settings → iPhone sync & offline shows readiness, timestamp, record count, refresh button and opt-out control.
- Offline copy remains restricted to the existing allowlist, seven days, same server and iOS complete file protection. Vault, Finance, photo/file originals and server monitoring remain online-only. Existing offline queued edits are not replaced if the saved cache cannot be read.
- Verification: source checks for login/opt-out/expiry/cache boundaries; JavaScript syntax; existing UI markup and WebCrypto Vault tests; existing authenticated server regression suite including summary API, conflicts and idempotent offline changes; ZIP/YAML check. Xcode build, app rendering and real offline Face ID require device validation.

## Device smoke test
1. Install 0.2.23 over 0.2.22.
2. Connect to server and sign in. Settings → iPhone sync & offline: enable protected copy if off; wait for Ready.
3. Force-close app, enable airplane mode with Wi-Fi also off, relaunch and approve Face ID. Allow time for failed server attempt; alternatively choose Open offline copy.
4. Add a disposable offline note, reconnect and return to sign-in, sign in again; verify note appears once. Check single padlock in both private sections.
