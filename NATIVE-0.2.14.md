# SKYNET Life iOS 0.2.14
Requires website V2.0.47 for barcode lookup and the refreshed page controls.

- Adds a native VisionKit barcode scanner, using the camera only after an explicit Scan barcode action. Only digits return to the authenticated website; camera frames aren't uploaded.
- Supports product lookup from food diary and saved-meal ingredient editors, including manual barcode entry if scanning is unavailable.
- Keeps the existing private HTTPS connection, photo backup, Face ID/PIN, safe area and theme behaviour.
- Tighter uniform phone header/action sizing.
- The server contacts Open Food Facts with the barcode only. Product data may be incomplete or incorrect; check the label and choose the amount in grams. Manual entry remains available.
- Swift source must be compiled by the usual Codemagic workflow; native camera scanning is not device-tested here.
