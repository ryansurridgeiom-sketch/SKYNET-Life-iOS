# SKYNET Life iOS 0.2.15 — Food Diary camera

Install alongside SKYNET Life server V2.0.50. This is a source update for the existing iOS 0.2.14 Git repository (not a signed IPA).

- Replaced VisionKit's availability-dependent scanner with an AVFoundation camera preview and direct retail-barcode recognition. Camera frames stay on the phone; only the recognized digits are passed to the trusted SKYNET page. Supports EAN-8, EAN-13, UPC-E, ITF-14 and numeric Code 128, depending on device capabilities.
- Explicit permission handling, camera setup/interruption errors, cancel and single-result delivery. The website receives request acknowledgement and error feedback. Uses the existing camera usage permission string and authenticated-origin bridge.
- Food Diary and saved-meal ingredients use the same scanner, database search, recent entries and portion preview on server V2.0.50. Only the requested barcode or search terms are sent to Open Food Facts by SKYNET. Verify product nutrition against the packaging.
- Marketing version 0.2.15; build 17. No data migration or changes to connection credentials or photo backup.
- Python and JavaScript syntax and mocked server/UI tests passed; native Swift structure checked. A macOS/Xcode build and real iPhone camera test are still required.

After installing the new iOS build: open Food Diary, tap a meal's barcode control, allow camera if requested, scan a product, choose grams, review and save. If denied, enable Camera in iPhone Settings > Apps > SKYNET Life. Repeat in a saved meal ingredient and test name search.
