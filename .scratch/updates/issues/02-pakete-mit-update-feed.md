# 02: Pakete mit Update-Feed bauen

**What to build:** Die Pakete aus [release-workflow/02](../../release-workflow/issues/02-test-build-fuer-drei-plattformen.md) (Windows NSIS pro Benutzer, macOS `.zip`, Linux AppImage) bekommen die GitHub-Konfiguration für `electron-updater` und eine Kennung, die nur in Release-Builds den Updater einschaltet.

**Type:** task

**Blocked by:** release-workflow/02

**Status:** needs-triage

Bezug: [Spezifikation](../spec.md) Entscheidungen 3, 10, 14, 15; [ADR 0020](../../../docs/adr/0020-selbst-aktualisieren-mit-electron-updater.md); `electron-builder.yml`, `scripts/package/`.

## Abnahmekriterien

- [ ] `electron-builder.yml` nennt GitHub (`MichaelKayos/Minimap`) als Provider; ein Build mit Veröffentlichung legt `latest.yml`, `latest-mac.yml`, `latest-linux.yml` und Blockmaps an.
- [ ] Eine Kennung beim Bauen schaltet den Updater ein; ohne sie (lokale `build:*`, `npm run install-app`, `npm run dev`) ist er aus.
- [ ] `check-win-package.mjs`, `check-mac-package.mjs` und `check-linux-package.mjs` prüfen die Kennung und den Update-Feed.
- [ ] Die Doku zu Paketen und Installation (`README.md`, `docs/`) nennt die neuen Ziele.

## Comments

- 2026-12-15, Grilling [release-workflow/01](../../release-workflow/issues/01-grilling-release-workflow.md): Die Paketziele baut jetzt release-workflow/02; dieses Ticket behält Update-Feed und Kennung und wartet darauf. Der Release-Entwurf (release-workflow/04) wartet auf dieses Ticket.
- 2026-12-15, Befund aus release-workflow/02 (CI-Lauf 49614043035): electron-builder 27 leitet ohne `publish` einen GitHub-Feed aus dem Git-Remote ab und bricht beim NSIS-Bau ab: `app-update.yml` braucht unter Windows ein `publisherName`, das ohne Signaturzertifikat fehlt; electron-updater 7 lehnt sonst jedes Update ab. Außerdem verlangt v27 signierte Update-Manifeste (Ed25519, `electron-builder create-update-key`) oder ausdrücklich `updateManifest: false`. Bis hier steht `publish: null` in `electron-builder.yml`. Dieses Ticket muss entscheiden: Signatur (security/05), `win.sign.publisherName` oder ausdrücklich `win.verifyUpdateCodeSignature: false`, und Schlüssel für die Manifeste. Siehe https://www.electron.build/docs/migration/v27-build-changes
