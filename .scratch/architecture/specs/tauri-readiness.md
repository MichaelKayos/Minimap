---
title: "Tauri-Bereitschaft"
description: "Umbauten in der Electron-App, damit ein späterer Wechsel zu Rust und Tauri ein Tausch des Backends ist und kein Neuschreiben."
---

# Tauri-Bereitschaft

Der Plan entscheidet nicht über einen Wechsel zu Tauri ([ADR 0001](../../../docs/adr/0001-electron-statt-tauri.md) gilt weiter). Er sammelt, was sich heute in der Electron-App lohnt und einen späteren Wechsel zu Rust und Tauri 2 zu einem Tausch des Backends macht: Entscheidungen in TypeScript unter `src/shared`, der Hauptprozess als dünne Schicht für Ein- und Ausgabe hinter Ports mit JSON-Signaturen, und zu jedem Port sprachneutrale Fixtures. Kein Ticket enthält Tauri- oder Rust-Code; jedes verbessert die Electron-App für sich.

Befunde, Entwürfe und Quellen: [Review](../../../docs/review/tauri-readiness.md) (zweite Fassung, 8. Dezember 2026, gegen `f29752e`).

## Tickets

[issues/](../issues/), Nummern 47 bis 91. Die Wellen folgen den Abhängigkeiten; innerhalb einer Welle sind die Gruppen so geschnitten, dass sie nebeneinander gebaut werden können.

### Welle 1: Nähte, die wenig kosten und sich heute lohnen

| Gruppe | Tickets |
|---|---|
| Versteckte Kanäle in den Vertrag | 47 Kopieren im Übernahme-Hinweis, 48 `app.openExternal`, 49 Rückfrage statt `window.confirm`, 50 Lint für die Oberfläche |
| PTY | 53 PTY-Port und Unix-Adapter |
| Reiner Kern | 54 Pfad-Enthaltensein (Sicherheit), 55 fünf reine Module nach shared, 56 reine CLI-Parser |
| Fixtures | 61 SDK-Auflistung gegen ein Fixture-Home, 62 Startregeln und DA1 als JSON |
| Pfade und Speicher | 51 Pfade und App-Angaben, 52 `broadcast`, 73 App-Daten-Speicher |
| Dateien | 57 ein Textschreiber |
| Vertrag | 58 `null` statt `undefined`, 59 jeder Eintrag hat einen Handler, 60 Kanalnamen |

### Welle 2: Transport, Seiten, PTY unter Windows, Datei-Port

| Gruppe | Tickets |
|---|---|
| Transport | 63 Client-Naht `createApi(transport)`, 64 Fehler mit Markierung |
| Seiten | 66 struktureller `Page`-Port, 67 `leave.ts` auf `windowQuestions`, 68 Wächter nehmen `Page`, 65 Lint-Ratsche für `electron` |
| PTY | 69 Windows-Helfer hinter den Port, 70 gemeinsame Ausgabe-Pipeline, 72 eine Quit-Pipeline |
| Dateien | 71 Auflösen und Lesen über den Datei-Port |

### Welle 3: Besitz und der Rest des reinen Kerns

| Gruppe | Tickets |
|---|---|
| Seiten | 74 Besitz nach `page.id`, 75 Fenster-Register und Routen auf `Page` |
| Reiner Kern | 76 reine Ticket-Änderungen, 77 Textform und Hash, 78 `session-list` nach shared |
| Einstellungen und Wächter | 79 Einstellungen von Claude teilen, 80 `FileWatcher`-Port |
| Tests | 81 PTY-Konformitätssuite, 82 `fake-api` teilen |

### Welle 4: Hosts und Browser-Modus

83 E2E-Treiberschicht, 84 Dialog-, Shell- und Zwischenablage-Host, 85 `dev:web`-Rauchtest, 86 Farbwähler ohne Anchor Positioning.

### Nachträge

93 Windows-Startregeln als JSON-Fixtures (aus 62): jederzeit nach 62.

94 E2E: sporadische Verlangsamung der Fake-Stufe (seit Paar 5): offen beobachten, bei jedem E2E-Lauf prüfen.

### Zum Schluss

92 Unit-Tests unter `tests/unit/`: erst wenn 47 bis 86 zusammengeführt sind.

### Blockiert oder für einen Menschen

- 87 Bilder über ein eigenes Schema: wartet auf `dateien/15` und 71.
- 88 CI: alle E2E-Stufen. Lässt sich nur in CI prüfen.
- 89 Entscheidung: Dateien vom System auf das Fenster ziehen.
- 90 Entscheidung: Funktionen, die es nur in Electron gibt.
- 91 PTY-Port unter Windows abnehmen: braucht eine Windows-Maschine.

## Bewusst nicht jetzt

Erst wenn ein Wechsel konkret wird (Begründung im Review): Abbildung der Kanalnamen für Tauri-Ereignisse, das Vertrags-Manifest mit Codeerzeugung, eine Warteschlange für Nachrichten im Tauri-Transport, der Terminal-Renderer je Engine, `MenuHost` und `WindowHost`, das Flachklopfen des Transkript-Index in `ClaudeData` (hängt an `sessions/44`). Verworfen: Terminal-Daten als Bytes statt Text. Flusskontrolle für Terminals bleibt die Entscheidung in `terminal/21`. `@xterm/headless` im Hauptprozess (Spezifikation 7.2) nicht bauen, solange ein Wechsel möglich ist.
