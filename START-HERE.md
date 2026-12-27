# AVALON offline reader

1. Compare the ZIP's SHA-256 with the published checksum before extraction. On Windows use `Get-FileHash .\AVALON-0.12.0.zip`. On macOS use `shasum -a 256 AVALON-0.12.0.zip`. On Linux use `sha256sum -c AVALON-0.12.0.zip.sha256`.
2. Extract the whole folder. With Node.js 22 or later installed, open a terminal beside this file and run `node scripts/offline.mjs`. No package installation is needed.
3. Open http://127.0.0.1:49149/ in your browser. Keep the terminal open. Press Ctrl+C to stop.

The reader serves verified local files and blocks remote artwork and feeds. Use the public site for online updates. The same browser profile and local address reuse local records across versions. Other profiles and the public site have separate storage. Export account records before changing environments. Review the import preview and keep the original backup private. Saved fleets, preferences and loadouts stay in the original browser. Island and Academy plans reset on reload.
