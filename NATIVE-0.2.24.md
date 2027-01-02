# SKYNET Life iOS 0.2.24 (build 26)

iPhone-only incremental update based on 0.2.23 build 25, compatible with the current SKYNET Life website V2.0.66. Install over the existing IPA; do not uninstall it.

- Native Settings list: target the actual #sky-content settings tiles instead of #sky-page (which contains the heading). Both title and subtitle align left immediately beside the existing icon. Preserve layout, navigation, card styling and touch targets.
- Online sign-in keeps HTTPS, the validated secure cookie, /api/session and queued offline changes before opening the web editor. Remove duplicate login-driven native refresh: one maintenance loop starts after the authenticated website has populated its first page and has had a rendering opportunity.
- Camera-roll backup starts after the first page, with a two-second grace period for automatic scans, not manual sync. Wi-Fi-only rules, photo history, checksums, quota, and the existing cancellation rules are unchanged.
- Enumerate and serialize iPhone contacts on a utility task instead of blocking the main actor. Check cancellation, session generation, address and user preference again before publishing results.
- Delay the initial nonessential connection indicator probe until after the first page. Keep periodic checks and foreground refresh; no persistent web cache, changed TLS, or authentication bypass.
- Existing Face ID login, seven-day protected offline copy, encrypted Vault/Finance controls, notification permissions, and the website's own data/editor are unchanged.
- Build 26 for both app and share extension. Only the three updated Swift files and project.yml need replacing.

## Device validation
1. Install over 0.2.23 via the existing Codemagic/Sideloadly process.
2. On Wi-Fi/VPN, time cold launch from app icon through Face ID to populated Home across several runs. Compare with 0.2.23; no timing improvement is claimed until measured.
3. Verify Settings titles/subtitles in dark and light appearances; open and return from each Settings category.
4. With auto camera-roll backup enabled, verify the page loads first, then automatic scanning starts. Check manual sync, Contacts, notification badges and offline readiness.
5. Force close; airplane mode; Face ID automatic or Open offline copy; verify previously cached data. Create a test offline note, reconnect and sign in; verify it appears once.
6. Open a Spotlight result and verify routing; lock/reopen Vault and Finance; ensure the login/authentication flow remains unchanged.
7. Retry a failed web load and background/resume; ensure normal maintenance and backup resume only once per active session.

Validation in this environment: actual shared HTML selector and DOM structure inspected, native JavaScript syntax and mocked first-render timing checks, project YAML/version assertions, source-level checks of login order, task gates and protected offline paths, ZIP integrity. Xcode compile, iOS visual rendering, biometric hardware and cold-launch timing require Codemagic and the device.
