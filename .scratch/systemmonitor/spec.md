---
title: "Systemmonitor"
description: "Eine Seite zeigt die laufenden Prozesse von Minimap und seinen Terminals mit CPU und Speicher, nur zum Ansehen."
---

# Systemmonitor

Entschieden im Grilling vom 16. Dezember 2026 (Q24–Q31), das mit [ADR 0024](../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md) begann. Grundlage für die Terminals: [Ein Terminal-Modell](../terminal/specs/ein-terminal-modell.md), `tree()` aus terminal/74.

## Entscheidungen

- **Q24 Umfang:** die Prozesse von Electron (Hauptprozess, je Fenster der Renderer, GPU, Hilfsprozesse wie der PTY-Helfer unter Windows, Worker, später der Erweiterungs-Host) und was in den Terminals von Minimap läuft (Shells, `claude attach`, direkte Terminals und ihre Kinder), gruppiert je Ordner und Terminal. Dazu eine Zeile „Claude Code (Hintergrunddienst)“ nur zum Lesen, als nicht von Minimap markiert.
- **Q25 Nur ansehen:** keine Aktion wie „Prozess beenden“; nur „Zeigen“, das zum Terminal oder Fenster springt. Beenden bleibt auf den vorhandenen Wegen (`nextAccess`, ADR 0018).
- **Q26 Ort:** eine app-weite Seite im Hauptbereich (Register `pages.ts`), geöffnet über das Menü „Diagnose“ (app-rahmen/53), die Befehlspalette und ein Kürzel. Keine Anzeige in der Statusleiste. Seit systemmonitor/04 (Wunsch des Nutzers vom 18. Dezember 2026) dazu ein eigener Ribbon-Bereich mit der Seite als Übersicht; der Weg „← Sessions“ im Kopf entfällt.
- **Q27 Werte:** je Prozess CPU in %, Speicher und Art als Wort („Fenster“, „Shell“, „Agent angehängt“, „Agent direkt“, „Hilfsprozess“), oben die Ressourcen: seit systemmonitor/04 RAM gesamt und belegt des Rechners, RAM und CPU von Minimap (vorher eine Summe). Kein Datenträger, kein Netz, keine Warnschwellen, keine Farbe für „hoch“.
- **Q28 Aktualisieren:** alle 2 s über `poll` (`src/shared/util/follow.ts`), nur solange die Seite sichtbar ist; im Tray oder bei geschlossener Seite wird nichts gemessen. Kurzer Verlauf der letzten 60 s im Speicher als Linie je Zeile, nichts auf der Platte.
- **Q30 Windows:** Terminals mit Werten erst mit terminal/75 (Job-Objekt); bis dahin unter Windows nur die Prozesse von Electron und die Terminals ohne Werte.
- **Q31 Claude Code:** nach bestem Bemühen am Namen `claude` außerhalb der Prozessbäume von Minimap erkannt, zusammengezählt, als Schätzung beschriftet („etwa“); nicht gefunden: „nicht gefunden“ als Wort.

## Diagnostik von Plugins und Systemen

Der [Plan für Protokolle, Messungen und Traces](specs/diagnostik.md) ergänzt die bestehende Prozessansicht. Die erste Messspur folgt einem konkreten Durchlauf des Systemmonitors. Die weiteren Quellen werden über den Diagnosezugang angebunden. Q25 und Q28 gelten weiter.

## Tickets

| Nr. | Ticket | Blockiert von |
|---|---|---|
| 01 | [Seite mit den Prozessen von Electron](issues/01-seite-mit-den-prozessen-der-app.md) | – |
| 02 | [Terminals im Monitor](issues/02-terminals-im-monitor.md) | 01, terminal/74 |
| 03 | [Zeile Claude Code](issues/03-zeile-claude-code.md) | 02 |
| 04 | [Eigener Ribbon-Bereich und Ressourcen](issues/04-eigener-ribbon-bereich-und-ressourcen.md) | 01 |
| 05 | [Erste Messspur vom Kern bis zur Anzeige](issues/05-erste-messspur.md) | – |
| 06 | [Strukturierte Diagnose an den Besitzer binden](issues/06-diagnosezugang.md) | 05 |
| 07 | [Diagnose für Erweiterungen an den Host anschließen](issues/07-plugin-host.md) | 06, erweiterungen/48, erweiterungen/51, prozesse-und-zusammenbau/15 |
| 08 | [Workflow- und Systemschritte zusammenhängend verfolgen](issues/08-workflow-ecs.md) | 06, studio-ecs/07, studio-ecs/18 |
| 09 | [Protokoll, Messwerte und Ablauf im Monitor verbinden](issues/09-monitor-details.md) | 06 |
| 10 | [Diagnosegrenzen unter Last und bei Hostwechsel prüfen](issues/10-diagnose-vertrag.md) | 07, 08, 09 |
