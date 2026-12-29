# SKYNET Life iPhone V0.2.7 — native-style live workspace

Install this final source overlay over V0.2.4 (commit 2e3c96b), or over the V0.2.5/V0.2.6 review overlays. It replaces the same presentation/source files and supersedes those review copies. No server deployment, Docker restart, database change, new PIN or change to Tailscale is required. The existing iOS bundle identifier remains net.skynetlife.ios, version 0.2.7 build 9. The login view is unchanged.

## Changes
- Restored SKYNET LIFE branding, a small connection-status dot, a centered page title, line icons, and the lock/logout control. The header scrolls with the page as previously requested. No VPN button after login. The existing website save/confirmation/logout path is used, rather than blindly destroying a live editor session.
- Green means a recent authenticated session check succeeded and the workspace reports saved; amber indicates pending/other status, red indicates a failed connection/save check. Existing explicit save/conflict warnings remain. The app checks connectivity every 30 seconds and on foregrounding.
- The previous live web editor, forms, file operations, settings, PIN entry, encrypted vault and desktop/phone syncing remain in place. The appearance changes are scoped to the in-app presentation script; the desktop website is not altered. The app retains the user's current widget choices, layouts and data.
- Restyled cards, XP summary, bottom tabs, toolbar, menus and vault numeric buttons to resemble the earlier iPhone layout. Local vector control icons no longer depend on fallback text glyphs or a network icon service. Dark and light mode remain available. The earlier app's visual styling is approximated while still rendering the real web controls; this is not a return to a second editor.
- Quick add sheet: override the website's button hover style on its backdrop so the real page remains visible beneath a translucent shade; add a direct Add widgets option on Home. It uses the existing Customise / Add widgets controls and their normal save path.
- Habits and finance: explicit shrinkable date/month input tracks; date and Today controls in a separate row, finance This month below the month selector. Native date/month inputs remain fully interactive. XP card controls, finance entries and small-screen layouts receive overflow guards.
- Shared dashboard and original private server service links now explicitly hand off to the device's browser. Only the known local service URLs can pass the new bridge; the main workspace remains restricted to its original authenticated HTTPS origin. No credentials, cookies or authentication headers are passed with that handoff. These LAN addresses require home Wi-Fi or an appropriately configured VPN subnet route. There is no automatic new remote network exposure.

## Checks completed
- Website/API/folder/explorer/theme regression tests passed against test data (no production data touched).
- The isolated HTTPS two-client test passed again: habit check and XP synced to desktop, desktop undo synced to phone, an outdated concurrent write was rejected, and the phone logout revoked only its own session.
- App-specific Node fixture passed: injected JS parity, logo/title/dot state, logout delegates to the website, direct widget picker actions, private service handoff, repeated render, and layout guard declarations.
- JavaScript syntax and Swift structural checks passed. These are not the same as the Apple compiler or a real iPhone visual test. The local Chromium binary and Xcode are unavailable, so actual WKWebView sizing, iOS Safari handoff and full build/device tests remain unverified.

## Install and validate
Keep the previous working IPA until this version is validated, and save pending changes. Extract the ZIP into the existing SKYNET-Life-iOS repository, commit the changed files and push main. Run only the SKYNET Life iPhone IPA workflow, download its IPA and use Sideloadly with the same Apple account and application identifier. No need to delete the existing app first.

On the phone: check logout/relogin, green status, dark/light mode, Home > + > Add widgets (add one, Done, verify after re-login), habit date and history controls, finance month selector and filters, and shared dashboard on home Wi-Fi. Check a disposable habit or note in both directions with the website and undo/delete the test record. Keep the same server.
