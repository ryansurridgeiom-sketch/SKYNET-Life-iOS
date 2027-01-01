# SKYNET Life iOS 0.2.17 (build 19)

Paired server release: SKYNET Life V2.0.60. Cumulative from iOS 0.2.16.

- Native barcode camera: manual Torch off/on switch, using the active camera only. Off by default; unsupported hardware disables the switch. On failure, the control reports unavailability and permits retry where supported. The capture queue disables the torch when the scan closes, is cancelled or interrupted.
- The server-hosted food review page is redesigned as a compact SKYNET layout: serving size, servings, meal, live calories and macro breakdown, daily goal contribution, expandable nutrition details and correction/refresh. No advertisements or paid features.
- Existing camera permission, barcode scan bridge, nutrition-label OCR and local corrections remain unchanged.

Extract this ZIP over the existing SKYNET-Life-iOS repository, commit the three updated files, push and build the IPA using Codemagic. Install version 0.2.17 (19) before testing the torch.

## Testing
Python and JS checks and mocked food flows pass, including portion changes and missing values. Actual iOS compilation and camera/light behavior require Codemagic and a physical phone. Verify light toggles, scan/cancel/interruption turn it off, the correct product/meal is retained and the nutrition figures update before saving. Check narrow screens and larger text sizes.
