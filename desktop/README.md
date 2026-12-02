# Material Seeds for Windows

The portable x64 edition bundles the same catalog snapshot, search and growing guide as the website. Double-click the executable; no installer or separate Electron installation is needed. Product photographs require an internet connection. Official merchant links open in your default browser; the desktop app does not take payments or load merchant pages into Electron. The unsigned build may show a Windows reputation warning.

From this directory, run `npm ci`, `npm test` and `npm start` to use the local app. On Windows, run `npm run package:win` to create `dist/Material-seeds-Windows-x64.exe`. The GitHub Actions Windows workflow bundles and smoke-tests the portable executable before uploading it.
