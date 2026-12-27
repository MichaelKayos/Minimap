---
stage: verify
---
# 03: Electron-Fuses setzen und im Paket prüfen

**Früher:** `technik/102`

**What to build:** Das Paket setzt keine Fuses. Ein gepacktes Minimap lässt sich mit `ELECTRON_RUN_AS_NODE` als Node starten, nimmt `NODE_OPTIONS` und `--inspect` an und prüft sein asar-Archiv nicht.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.3. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

## Entwurf

- `electron-builder.yml`: `electronFuses` mit `runAsNode: false`, `enableNodeOptionsEnvironmentVariable: false`, `enableNodeCliInspectArguments: false`, `enableEmbeddedAsarIntegrityValidation: true`, `onlyLoadAppFromAsar: true`.
- Vorher prüfen, ob etwas `ELECTRON_RUN_AS_NODE` braucht: der PTY-Helfer läuft über `utilityProcess.fork` (`adapters/node-pty/win32/pty.ts`), die E2E-Läufer und die Rauchtests starten die App. node-pty liegt entpackt neben dem Archiv (`asar.unpack`); die Prüfung des Archivs darf das nicht brechen.
- Die Skripte `scripts/check-win-package.mjs`, `check-linux-package.mjs` und die Rauchtests lesen die Fuses aus dem gebauten Programm (`@electron/fuses read`) und scheitern bei Abweichung.
- macOS: Die asar-Prüfung hängt an der Signatur. Dort ist das Paket nur ad hoc signiert und wird nicht geprüft (`infrastructure/11`); für macOS unter `## Comments` festhalten, was offen bleibt.

## Abnahmekriterien

- [x] `npm run build:linux` baut ein Paket, dessen Fuses die fünf Werte haben; `check-linux-package.mjs` prüft sie.
- [x] Der Rauchtest des Linux-Pakets startet die App und ein Terminal.
- [x] Windows und macOS: Was nicht geprüft werden konnte, steht unter `## Comments`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.3.
- 2026-12-09, umgesetzt: `electronFuses` in `electron-builder.yml` mit den fünf Werten. Neu `scripts/lib/fuses.mjs` (liest mit `@electron/fuses read` und vergleicht); `check-linux-package.mjs`, `check-win-package.mjs` und beide `smoke-*-package.mjs` nutzen es. `@electron/fuses` 2.1.3 ist schon über `app-builder-lib` (electron-builder 27.0.0-alpha.17) installiert; keine neue Abhängigkeit, das Skript ruft `node_modules/@electron/fuses/dist/bin.js` auf.
- Vorabprüfung: `ELECTRON_RUN_AS_NODE` braucht im Code niemand; die Rauchtests entfernen die Variable sogar aus der Umgebung. `utilityProcess.fork` (win32-PTY-Helfer) ist davon unabhängig. node-pty liegt weiter entpackt, `onlyLoadAppFromAsar` stört das nicht (Rauchtest unter Linux mit Terminal grün).
- Linux, gemessen: `npm run build:linux` baute das Paket; `electron-fuses read` auf `dist/linux-unpacked/minimap`: RunAsNode Disabled, EnableNodeOptionsEnvironmentVariable Disabled, EnableNodeCliInspectArguments Disabled, EnableEmbeddedAsarIntegrityValidation Enabled, OnlyLoadAppFromAsar Enabled (übrige Fuses unverändert). Mit absichtlich falschem Sollwert scheitert `check-linux-package.mjs` (Exit 1). `node scripts/smoke-linux-package.mjs` startete die App, hängte ein Terminal an und endete ohne übrige Prozesse. Dieser Lauf ging vor dem Entfernen eines unnötigen `export`; danach lief `npm run check` erneut grün.
- Nicht geprüft: Windows (`check-win-package.mjs`, `smoke-win-package.mjs` mit Fuse-Prüfung sind geschrieben, nie gelaufen; das Programm heißt dort `Minimap.exe`). Das Kriterium "Windows und macOS" ist deshalb nur insoweit abgehakt, als hier festgehalten ist, was fehlt; kein Wert für Windows oder macOS wurde gemessen. E2E nicht gelaufen.
- macOS offen: Die asar-Prüfung (`enableEmbeddedAsarIntegrityValidation`) hängt an der Signatur und dem Digest im `Info.plist`; das Paket ist nur ad hoc signiert und wird nicht geprüft (`infrastructure/11`). Ob die Fuses dort gesetzt werden und die App mit ihnen startet, ist ungeprüft; auf einem Mac neu bauen und `electron-fuses read` sowie einen Start prüfen. `check-package.mjs` überspringt macOS.
- `npm run check` war beim ersten Versuch durch Speichermangel beendet ("Killed"), der zweite Lauf war grün (fallow berichtet nur).
- 2026-12-09, Review: alle Kriterien halten. `npm run build:linux` neu gebaut; `electron-fuses read` auf `dist/linux-unpacked/minimap` zeigt die fünf Werte, `check-linux-package.mjs` Exit 0, `smoke-linux-package.mjs` startete die App mit Terminal, kein Prozess übrig. `fuseProblems` meldet beim ungesetzten `node_modules/electron/dist/electron` alle fünf Abweichungen und bei fehlender Datei einen Lesefehler. `@electron/fuses` über `app-builder-lib` ist vertretbar: dasselbe Paket setzt die Fuses beim Bau, die Version liegt im Lockfile fest, und fehlt es, scheitert die Prüfung laut. `npm run check` grün auf 14b702b (enthält diesen Commit). Offen bleiben wie notiert Windows (Skripte nie gelaufen) und macOS (`infrastructure/11`).
