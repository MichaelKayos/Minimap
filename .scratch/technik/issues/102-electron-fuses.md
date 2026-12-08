# 102: Electron-Fuses setzen und im Paket prüfen

**What to build:** Das Paket setzt keine Fuses. Ein gepacktes Minimap lässt sich mit `ELECTRON_RUN_AS_NODE` als Node starten, nimmt `NODE_OPTIONS` und `--inspect` an und prüft sein asar-Archiv nicht.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.3. Plan: [Fundament](../specs/fundament.md), Welle 1.

## Entwurf

- `electron-builder.yml`: `electronFuses` mit `runAsNode: false`, `enableNodeOptionsEnvironmentVariable: false`, `enableNodeCliInspectArguments: false`, `enableEmbeddedAsarIntegrityValidation: true`, `onlyLoadAppFromAsar: true`.
- Vorher prüfen, ob etwas `ELECTRON_RUN_AS_NODE` braucht: der PTY-Helfer läuft über `utilityProcess.fork` (`adapters/node-pty/win32/pty.ts`), die E2E-Läufer und die Rauchtests starten die App. node-pty liegt entpackt neben dem Archiv (`asar.unpack`); die Prüfung des Archivs darf das nicht brechen.
- Die Skripte `scripts/check-win-package.mjs`, `check-linux-package.mjs` und die Rauchtests lesen die Fuses aus dem gebauten Programm (`@electron/fuses read`) und scheitern bei Abweichung.
- macOS: Die asar-Prüfung hängt an der Signatur. Dort ist das Paket nur ad hoc signiert und wird nicht geprüft (`technik/45`); für macOS unter `## Comments` festhalten, was offen bleibt.

## Abnahmekriterien

- [ ] `npm run build:linux` baut ein Paket, dessen Fuses die fünf Werte haben; `check-linux-package.mjs` prüft sie.
- [ ] Der Rauchtest des Linux-Pakets startet die App und ein Terminal.
- [ ] Windows und macOS: Was nicht geprüft werden konnte, steht unter `## Comments`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.3.
