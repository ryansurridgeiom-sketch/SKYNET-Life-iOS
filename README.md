# SKYNET Life iOS 0.1.0 — native foundation
A real SwiftUI iPhone application, **not** a web view or browser shortcut. Target: iOS 17 or newer. This is the initial read-only connection and native interface milestone, not the finished app.

## What works in this source
- PIN login using the existing SKYNET Life HTTPS API and in-memory session cookies.
- Native Overview, Habits, Tasks, Projects, Notes, Calendar and Food Diary with list/detail navigation.
- Reads shared server tab ordering and hidden tab preferences.
- Demo mode contains fictional data and makes no server request.
- No server-side changes or data writes. Finance, file transfers, native vault, XP and edit controls are not implemented in this milestone.
- Requires valid system-trusted HTTPS on your private Tailscale hostname. Certificate validation is never bypassed. The workspace PIN is never saved. No project includes a PIN, session token, or real workspace records.

## Build on Windows via a private GitHub repository
1. Create a private GitHub repository, upload this directory's contents (including the hidden .github directory) to its main branch.
2. In GitHub Actions, run **Native iOS simulator build**. This macOS job installs XcodeGen, generates the Xcode project and compiles a simulator-only app. Check the build log. It does not sign or install on an iPhone.
3. On a rented/available Mac, install XcodeGen, run `xcodegen generate`, open SKYNETLife.xcodeproj and choose the app target.
4. To install a signed physical-device build without a local Mac, enroll in Apple's Developer Program and arrange signing and TestFlight distribution through the cloud build system. This requires your own Apple developer account; don't put signing credentials in the repository. TestFlight builds expire after 90 days.
5. Configure private Tailscale Serve with trusted HTTPS first, then use the exact server origin accepted by SKYNET Life. The default address can be changed on the login screen to another valid Tailscale HTTPS hostname.

## Verification status
The source and project packaging were checked on Linux. Xcode and the Swift compiler were unavailable, so this is **not yet compiled or visually tested**. Use the simulator workflow first. Do not treat the ZIP or simulator build as an installable device IPA.
