---
stage: verify
references:
  - .scratch/app-rahmen/specs/einstellungen-neu.md
  - .scratch/app-rahmen/prototype/einstellungen-neu/README.md
---

# 87: Einstellungen: Inbox als Gruppe mit vier Abschnitten

**What to build:** Die Inbox-Einstellungen ziehen auf die Seite: Gruppe Inbox mit Nachrichten (Dichte, Rückkehr, Desktop-Benachrichtigungen, Hintergrundbetrieb als Zeile), Ausführung (Grenzen als Zahlenfelder, gelten beim Verlassen, „Ohne Grenze“ für freie), Kommunikation, Verbindungen und Diagnose. Der Reiter „Einstellungen“ der Inbox führt zu Inbox › Nachrichten. Aufgeräumt: keine doppelten Abschnitte (Zugriffe nur unter Kommunikation), keine Breitenregler, „Unbekannt“ gedämpft statt bernsteinfarben, „Ordner“ statt „Umgebung“, keine Hinweissätze.

**Type:** task

**Blocked by:** 84, 85

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidungen 1, 6, 8, 13, 15. Entwurf: `AbschnittInbox.vue`. Pausieren, Notstopp, Projekt einrichten und Migration verlassen die Einstellungen; ihre neue Stelle baut 88. Die Desktop-Benachrichtigungen bleiben als Ausnahme (PRODUCT.md, Entscheidung 15).

**Gemeinsame Dateien gehören 84:** Register, Filterindex, gemeinsames CSS und Katalog der Seite nur ergänzen, nicht umbauen; die eigene Abschnittskomponente als neue Datei, in der Zuordnung nur die eigene Zeile tauschen. Baut auf 85 auf (Austausch steht dann in Allgemein). Löscht den Reiter Einstellungen in `InboxView.vue` samt `InboxSettings.vue`, sobald nichts mehr sie nutzt.

## Abnahmekriterien

- [x] Gruppe Inbox mit genau vier Unterpunkten in dieser Reihenfolge; jede bisherige Einstellung der Inbox steht in einem davon oder in Allgemein (85) (Unit-Test)
- [x] Grenzen: gültige Werte gelten beim Verlassen, ein leeres freies Feld heißt „Ohne Grenze“ und löscht den Schlüssel, ein ungültiger Wert nennt den Bereich und schreibt nicht (Unit-Test)
- [x] Hintergrundbetrieb als Zeile „Weiter ausführen, wenn der Ordner geschlossen ist“; nicht verfügbar als Wort, Haken gesperrt (Unit-Test)
- [x] Zugriffe stehen nur unter Kommunikation; keine Breitenregler; „Unbekannt“ ohne Bernstein; kein „Umgebung“ in den Texten der Inbox-Einstellungen (Unit-Tests, Katalog)
- [x] Der Reiter „Einstellungen“ der Inbox öffnet die Seite bei Inbox › Nachrichten (Unit-Test)
- [x] Texte aus dem Katalog de und en
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün

## Comments

- 2026-12-19: Gebaut in Welle 2, Prüfung am Ende. Commits c8b40fd0e, 8cdc3f80f, ca22cb3b2, 2be4bd8fd (Merge 23f8b6c6c). Abweichung: Verbindungen und Diagnose zeigt statt `InboxConnections` (steht seit mcp-server/09 unter MCP-Server) einen Verweis dorthin und die Diagnose. Der Dialog der Grenzen samt Anbieterzeile (`probeProvider`) entfiel.

- 2026-12-19: CI grün auf 368087cbf (PR #121, alle Jobs). Review (Spec, Integration, Standards) ohne P0; P1 und P2 behoben. Offen von Hand: nichts außer Sichtprüfung der Seite.
