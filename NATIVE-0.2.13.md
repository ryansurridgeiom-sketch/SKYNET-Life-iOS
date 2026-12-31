# SKYNET Life iOS 0.2.13 (build 15)

Requires SKYNET Life website V2.0.26 or later for verified camera-roll sync.
Overlay these four files on the existing V0.2.12 Git checkout, commit and push.
Build with the existing Codemagic iPhone IPA workflow, then install over the previous app with Sideloadly (same identity).

## Usage
Photos > + > Sync camera roll. Choose local originals or explicitly include iCloud.
Grant Full Photos Access for a complete accessible-library scan, remain unlocked and active on ordinary Wi-Fi. iCloud retrieval is optional and controlled by Apple; disable cellular data first if needed. Automatic backup remains opt-in and local-only. Manual sync works independently of that preference.

Server preflight matches SHA-256 plus size and verifies the stored original. Existing exact matches are reused, not uploaded again. New synced photos/videos and matching originals already on the server receive the automatic iPhone tag without removing custom categories or album membership. Manual upload does not auto-tag items; if an identical original is later synced it acquires the automatic tag. Prior phone acknowledgements are rechecked once under the new history format. No deletions propagate from the phone. Different encodings or edits can have different hashes and are not exact duplicates.

Status reports newly saved, already verified, prior acknowledgements, unavailable, skipped, rejected and upload errors. Check the status before relying on the backup. Limits remain 1 GiB per original, 10 GiB photo library, 15 GiB disk reserve. Unsupported and unavailable items may remain unbacked-up; iCloud retrieval is not guaranteed.

## Validation
Web/API exact duplicate, authentication, category, quota, corruption and UI mock regressions passed locally. Native source reviewed; Apple SDK unavailable here. Codemagic build and device verification pending. Run two full syncs without changing the roll; second should add zero new exact originals if first completely succeeded. Manual upload a new distinct test file and confirm it stays outside iPhone. Check the downloaded server content before deleting any phone originals.
