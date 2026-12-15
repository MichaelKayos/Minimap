# 05: Private Ablage je Hauptordner

**What to build:** Implementiere den lokalen Speicher hinter einem Port. Trenne Projektidentität und aktiven Checkout.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q02, Q03, Q18, Q19, Q24.

Einstieg über docs/howto/port-mit-adapter.md, src/main/ports/app-data.ts, src/main/agent-inbox/inbox-root.ts als Vorbild.

## Abnahmekriterien

- [ ] Git-Hauptordner und zwei Worktrees teilen die Todo-Daten. Zwei Klone und zwei Ordner ohne Git bleiben getrennt. Unklare Identität überschreibt keine fremden Daten.
- [ ] Versionierte, validierte Ablage unter userData erhält Todos und Einstellungen über Neustarts. Beschädigte Daten und neuere Versionen werden nicht still überschrieben.
- [ ] Tests mit Fake-Port prüfen konkurrierende Änderungen, veraltete Revisionen, Schreibfehler und atomaren Ersatz ohne Verlust anderer Umgebungen.
- [ ] Die Tests weisen nach, dass weder Projektdateien noch Claude-Konfiguration verändert werden.
- [ ] Lese- und Schreibtests verwenden `userData/todos.json` mit getrennten Schlüsseln je Hauptordner. Die Auflösung funktioniert auch bei deaktivierter Inbox. Ohne Erstbestand liefert der Store eine leere Liste und die Vorgaben ohne Beispieldaten.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
