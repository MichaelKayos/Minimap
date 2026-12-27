# 37: Sicherungen für den Node-Kern: Regel für `electron` und Lauf `kern`

**What to build:** Zwei Prüfungen halten den Weg zu einem Kern unter reinem Node offen: Eine Regel lässt `electron` im Hauptprozess nur in `src/main/adapters/electron/` zu, und der Lauf `kern` des Spikes prüft in der CI, dass der Kern ohne Fenster unter Node startet.

**Type:** task

**Status:** needs-triage

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Entscheidungen 15

**Anforderungen:** A1

Hängt an keinem anderen Ticket und nicht an PR #351. Vorarbeit: Spike [Kern unter reinem Node](../../architecture/research/spikes/kern-unter-node/README.md) mit `run.mjs`, `electron-stub.mjs` und `register.mjs`. Der Kern unter Node selbst wird hier nicht gebaut (E15).

## Abnahmekriterien

- [ ] Ein Import von `electron` unter `src/main/` außerhalb von `src/main/adapters/electron/` lässt eine Prüfung scheitern, mit Datei und Regel in der Meldung. Die heutigen Ausnahmen (laut Spike fünf Dateien in `src/main/app` und `src/main/adapters/node-pty/win32/pty.ts`) stehen als Liste bei der Regel; eine neue Datei kommt nur über diese Liste dazu.
  - Prüfung: standard · Test der Regel: neue Datei mit dem Import scheitert, die gelisteten Dateien nicht · manual
- [ ] Der Lauf `kern` läuft in der CI nach dem Build: Er startet den Kern ohne Fenster unter reinem Node bis „bereit“ und baut ihn geordnet ab. Er scheitert, wenn der Kern dabei einen Teil von `electron` berührt, den die Liste des Laufs nicht kennt.
  - Prüfung: standard · Der Lauf ist grün auf dem Stand des Tickets und rot in einem Test mit einem zusätzlichen Zugriff auf `electron` · manual
- [ ] Die Dateien des Laufs liegen bei den Skripten oder Tests des Repos, nicht mehr nur unter `.scratch/`; der Bericht des Spikes verweist auf den neuen Ort.
  - Prüfung: standard · Der Lauf startet von seinem neuen Ort, der Verweis stimmt · manual
- [ ] Der Abschnitt „Zielarchitektur“ in `docs/architecture.md` nennt die Regel mit dem Werkzeug, das sie prüft, statt „niemand“; die Dauer des Laufs in der CI steht im Ticket.
  - Prüfung: standard · Abschnitt mit der Regel verglichen; Dauer aus dem Lauf · manual

## Comments
