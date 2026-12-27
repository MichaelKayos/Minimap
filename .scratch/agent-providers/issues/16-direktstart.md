---
stage: verify
---

# 16: Codex im eigenen PTY starten

**What to build:** Den experimentellen Direktstart mit Plattformauflösung, echtem Ordner und gewohnter CLI-Konfiguration anbinden.

**Type:** task

**Blocked by:** 03, 10, 13

**Status:** ready-for-agent

[Grundlage](../specs/codex.md) · [Lieferplan](../specs/lieferplan.md) · Codex-Terminal und Alltag

## Abnahmekriterien

- [x] Fake-PTY prüft leere Nachricht, Unicode, Leerzeichen, führende Bindestriche und Shell-Sonderzeichen ohne Interpolation oder Claude-Schalter.
- [x] Fehlende CLI, Startfehler, Reload und Prozessende sind geprüft. Ohne Beleg nur Terminalstatus anzeigen. Neues Terminal bleibt eine Shell.

## Comments

12. Dezember 2026 · Erster Electron-Durchlauf mit Ersatz-CLI, 188 bestanden, 18 fehlgeschlagen und 6 nicht ausgeführt. „Ereignis new-session.terminal-exit passt nicht zum Vertrag: exit.code: erwartet number“. ee29e755d wartet bei der betroffenen Windows-Bibliothek kurz auf den belegten Exit-Code derselben PTY. Sonst bleibt der Zugriff gesperrt. 90 gezielte Tests grün. Der zusätzliche Electron-Test 70 scheiterte zuerst bei „.shell-pane“ (10 s). 5374fe248 prüft den Hauptordner mit `kind` statt `resolve`. Unveränderter Test 70 mit Ersatz-CLI bestanden, einschließlich Sonderzeichen, Eingabe, unveränderter Prozess-ID nach Neuladen und Schließen. Keine echte Anmeldung oder Modellanfrage.

12. Dezember 2026 · Welle 6, 22e24c698. 63 gezielte Tests. Nur Windows x64, experimenteller Direktstart standardmäßig aus. Lokale Kennung für die PTY, keine Zuordnung zu einem externen Thread. Gemeinsame Prüfung folgt.

13. Dezember 2026 · Welle 6 mit 22e24c698, e008f7007, 5374fe248, ee29e755d. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Windows x64, experimentell und standardmäßig aus. Test 70 prüft Argumente, PID und Eingabe nach Reload mit einem Ersatzprozess. Mit eigener Installation manuell prüfen.
