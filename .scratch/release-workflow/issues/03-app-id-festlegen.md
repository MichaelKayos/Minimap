---
stage: verify
---
# 03: appId dauerhaft festlegen

**What to build:** Die Kennung `local.minimap` wird vor der ersten Beta durch `io.github.michaelkayos.minimap` ersetzt, und die GUID des Windows-Installers steht fest in `nsis.guid`, damit Installer und Updates nie wieder an der `appId` hängen.

**Type:** task

**Status:** ready-for-agent

Bezug: [Spezifikation](../spec.md) Entscheidungen 9 und 25; `electron-builder.yml` (`appId`, `nsis`), `src/main/app/compose.ts` (`APP_USER_MODEL_ID`), `tests/unit/main/app/compose.test.ts`, `scripts/lib/ci-verify-win.mjs`, `scripts/lib/win-install.mjs`.

## Abnahmekriterien

- [x] `appId` in `electron-builder.yml` und `APP_USER_MODEL_ID` in `compose.ts` sind `io.github.michaelkayos.minimap`.
- [x] Ein Unit-Test prüft, dass `appId` in `electron-builder.yml` und `APP_USER_MODEL_ID` gleich sind.
- [x] `nsis.guid` enthält eine einmal fest erzeugte GUID mit deutschem Kommentar, warum sie sich nie ändern darf.
- [x] Die Windows-Prüfung im Workflow stellt fest, dass der Uninstall-Eintrag unter dieser GUID liegt.
- [x] Ein Test-Build-Lauf ist auf allen drei Systemen grün.

## Comments

- 2026-12-15, angelegt aus dem Grilling [01](01-grilling-release-workflow.md) (D1). Test-Builds behalten bis dahin `local.minimap`.
- 2026-12-16, Runde 2: Kennung `io.github.michaelkayos.minimap` und feste GUID entschieden. Korrektur: Die Benutzerdaten hängen am Produktnamen `Minimap`, nicht an der `appId`; sie bleiben bei einem Wechsel. Unter Windows entstünde ohne feste GUID ein zweiter Eintrag in „Apps & Features“.
- 2026-12-16, Test-Build-Lauf 49773385039 auf `c6a0f0d9d` grün (Windows, macOS, Linux, Sammeln). Windows-Log: „Eintrag HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Uninstall\5e167e24-beed-4df1-9fdd-b21e08121f7b“. Prüfungen und Beta-Entwurf korrekt übersprungen. Vorübergehender Push-Trigger danach entfernt.
- 2026-12-16, `npm run check` grün (1396 Testdateien, 14082 Tests, Budget, fallow ohne Befund), `quality:change` ohne Befund. In die Prüfspalte.
