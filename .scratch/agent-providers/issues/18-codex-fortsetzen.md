---
stage: build
---

# 18: Gesicherte Codex-Bindung und Fortsetzung umsetzen

**What to build:** Nur die in 03 nachgewiesenen Wege für Bindung, internen Threadwechsel und Resume aktivieren.

**Type:** task

**Blocked by:** 17

**Status:** ready-for-agent

[Grundlage](../specs/codex.md) · [Lieferplan](../specs/lieferplan.md) · Codex-Terminal und Alltag

## Abnahmekriterien

- [ ] Ein Wechsel in der CLI bewahrt alte Ticketbezüge und bindet nur eindeutig identifizierte Gespräche. Unklarer Besitz sperrt Fortsetzen.
- [x] Ein konkurrierender externer Lauf, falsches Konto und unbestätigtes Ende erzeugen keinen zweiten Schreiber. Ohne positiven Nachweis bleibt der Weg experimentell.

## Comments

12. Dezember 2026 · `npm run check` auf 7bec64f1e scheiterte in channels.test.ts mit „AssertionError: expected [ 'shell.startAgent' ] to deeply equal []“. 27bcddf3a verwendet `shell.start-agent` im IPC. Die Aufrufschnittstelle bleibt gleich.

12. Dezember 2026 · Erster gemeinsamer Lauf `npm run check`, Schritt typecheck in `src/main/ipc/routes/shell.ts`. Ausgabe vor Korrektur 3aef60ff4

```text
src/main/ipc/routes/shell.ts(125,28): error TS2304: Cannot find name 'Page'.
src/main/ipc/routes/shell.ts(127,23): error TS2304: Cannot find name 'Page'.
src/main/ipc/routes/shell.ts(139,28): error TS2304: Cannot find name 'Page'.
```

Der Typimport ist ergänzt. Nachlauf der Typprüfung erfolgreich. Tests für Direktstarts in 87eb05794 getrennt.

12. Dezember 2026 · Welle 8, 7e52e6b68. 55 gezielte Tests. Direkte Terminal-IDs sind beim Übernehmen und Fortsetzen gesperrt. Wiederanbindung nur mit dem aktuellen Schlüssel an dieselbe PTY. Externer Threadwechsel und Resume nicht freigegeben. Gemeinsame Prüfung folgt.

13. Dezember 2026 · Welle 8 mit 7e52e6b68, 87eb05794, 27bcddf3a. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Alte Verbindungen und fremde Kennungen bleiben gesperrt. Kein positiver Nachweis für interne CLI-Threadwechsel oder Übergabe in den Chat. Dafür fehlt weiterhin die qualifizierte Bindung aus 03.
