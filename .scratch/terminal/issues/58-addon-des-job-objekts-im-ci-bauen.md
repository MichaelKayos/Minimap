# 58: Addon des Job-Objekts im CI bauen statt als Datei im Repository

**What to build:** Das Addon `native/job-object/` entsteht im Windows-Lauf des CI aus dem Quelltext und kommt von dort ins Paket, statt als gebaute Datei im Repository zu liegen, die niemand gegen den Quelltext prüfen kann.

**Type:** task

**Blocked by:** 25

**Status:** needs-triage

ADR: [0018](../../../docs/adr/0018-der-prozessbaum-eines-terminals-endet-ganz.md).

## Abnahmekriterien

- [ ] Der Windows-Lauf in `.github/workflows/checks.yml` baut das Addon mit `npm run native:job-object` und führt `npm run test:pty` gegen den frischen Bau aus.
- [ ] Der Paketweg nimmt den Bau aus dem CI; `native/job-object/prebuilds/` liegt nicht mehr im Repository, oder ein Lauf prüft, dass der Prebuild aus dem aktuellen Quelltext stammt.
- [ ] `node-gyp` steht als ausdrückliche Entwicklungsabhängigkeit in `package.json` (heute kommt es nur über andere Pakete).

## Comments

- 2026-12-10, angelegt aus `terminal/25`: Der Prebuild für win32-x64 entstand dort mit den Build Tools von Visual Studio 2019 und node-gyp 12 gegen die Header von Node 24 (Node-API 8; lädt unverändert in Electron 45.5.0).
