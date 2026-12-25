# Produktlücken

Was Minimap fehlte oder fehlt, damit der Wertstrom ohne Reibung läuft. Nichts davon ist im Workflow nachgebaut.

## Geschlossen

Die Nummern bleiben, weil andere Dokumente auf sie zeigen. Umgesetzt heißt: gebaut und getestet. Die Abnahme durch einen Menschen steht im Ticket.

| # | Lücke | Heute | Was bleibt | Ticket |
| --- | --- | --- | --- | --- |
| 1 | Der Startdialog verschwieg die Rechte aufgerufener Workflows | Er zeigt sie je Workflow und Version, über alle Ebenen, und gibt sie mit dem Start frei | Eine neue Version braucht eine neue Freigabe | [workflows/64](../../.scratch/workflows/issues/64-rechte-aufgerufener-workflows-freigeben.md) |
| 2 | Der Hauptlauf löste sich nach Neustart oder Fehlschlag von seiner Phase | Er wartet weiter und übernimmt das Ergebnis samt Rückgabewerten; ohne Frist wartet er unbegrenzt | Wird die Phase nach einem Neustart abgebrochen, verlangt der Hauptlauf einen Abgleich | [workflows/66](../../.scratch/workflows/issues/66-aufruf-uebersteht-neustart.md) |
| 3 | Ergebnisse eines Agenten tippte ein Mensch ab | Nennt der Agent sie am Ende seiner Antwort, stehen sie als „Vorschlag des Agenten“ im Dialog | Promptschritte starten mit jedem angemeldeten Anbieter ([82](../../.scratch/workflows/issues/82-auftraege-mit-jedem-anbieter.md)). Das Terminal von Codex steht nicht zur Wahl, sein Chat schon | [workflows/63](../../.scratch/workflows/issues/63-werte-des-agenten-vorschlagen.md) |
| 4 | Gründe blieben nicht im Journal | Journal und Bericht zeigen Wahl, Werte, Grund und Zeitpunkt; eine Dateiaufgabe kann die Entscheidung als Tabellenzeile eintragen | Nur eine angenommene Entscheidung lässt sich eintragen. Die Phasen nutzen dafür weiter einen Agentenschritt. Gates kennen weiter nur Freitextwerte ([40](../../.scratch/workflows/issues/40-menschliche-aufgaben-mit-arten-und-ausgaengen.md)) | [workflows/65](../../.scratch/workflows/issues/65-gruende-im-journal-behalten.md) |
| 5 | „Prüfen“ übersah Blockaden | Es meldet unerfüllbare Zusammenführungen, Aufträge mit `/` oder `!` am Anfang und Rechte, die eine Session nicht bekommt | – | [workflows/67](../../.scratch/workflows/issues/67-modellpruefung-findet-blockaden.md) |
| 6 | Keine Kennzahlen aus Läufen | Median von Arbeit und Warten, Wiederholungen und Kosten je Schritt, ab fünf Läufen; Export ohne Inhalte | Nur Läufe dieses Rechners | [workflows/68](../../.scratch/workflows/issues/68-flusskennzahlen-aus-laeufen.md) |
| 7 | Skills mit Doppelpunkt in der Beschreibung fehlten im nativen Chat | Eine einzeilige Beschreibung mit Doppelpunkt wird gelesen; ein unlesbarer Skill steht mit Grund in der Auswahl | – | [workflows/69](../../.scratch/workflows/issues/69-skills-mit-doppelpunkt-fehlen.md) |
| 8 | Anforderungen und Wirkung fehlten auf der Projektkarte | Die Details eines Features zeigen Anforderungen, Gates und Wirkung aus seinem Plan | Der Sprung öffnet die Datei, nicht die Zeile | [projektkarte/09](../../.scratch/projektkarte/issues/09-anforderungen-und-wirkung.md) |

`autopilot.bpmn` verlangte „Voll“ für neue Sessions und begann Aufträge mit `/`. Beides ist mit workflows/67 korrigiert.

## Offen

| # | Priorität | Lücke | Folge heute | Ticket |
| --- | --- | --- | --- | --- |
| 9 | niedrig | Eingaben aus dem Backlog wählen, Kinder im Monitor sehen, Rollen als Bahnen, Skillverweis prüfen | Pfad von Hand eingeben; Bahnen nur zur Übersicht | [workflows](../../.scratch/workflows/spec.md) 41, 42, 46, 47 |
| 10 | niedrig | Ein Lauf bleibt auf seinem Rechner | Übergabe über Plan, Tickets und Pull Request mit `run-value-stream` | [workflows](../../.scratch/workflows/spec.md) 26 |

Keine Lücke, sondern Absicht: keine Telemetrie, keine Hooks, kein automatischer Merge und kein automatisches Release.
