# Architekturentwurf für lokale Pull Requests

Dieser Entwurf konkretisiert Q1–Q39 für die Triage. Die Feldnamen und technischen Verfahren sind Vorschläge. Eine verbindliche ADR zum Merge folgt mit Ticket 13.

## Beispiel einer Datei

Pfad im Hauptordner `.minimap/pull-requests/85dc3129-3c22-46d4-ac70-f80e3ebcff13.md`.

```markdown
---
version: 1
id: "85dc3129-3c22-46d4-ac70-f80e3ebcff13"
number: 42
title: "CSV-Export"
source: "minimap/csv-export/feature"
target: "main"
state: "draft"
author: "Luis"
feature: ".scratch/csv-export"
tickets: []
reviewers: []
---

## Beschreibung

Die gefilterten Zeilen sollen als CSV exportiert werden.

## Verlauf

### 2026-12-15T10:14:00+01:00 · Luis · Entwurf erstellt

<!-- event {"id":"db7f7eba-6d3a-41f0-98a8-07a975fc2724","kind":"created","actor":"Luis","at":"2026-12-15T10:14:00+01:00","head":null} -->
```

Der Entwurf braucht keinen eigenen Commit. Feature und Tickets verwenden Projektpfade relativ zur Umgebung mit dem konfigurierten Workflow-Ordner. Die UUID bleibt stabil. Die Nummer wird lokal unter Schreibreservierung vergeben. Bei späterer Teamversionierung sind Nummernkollisionen separat zu lösen.

Diskussionen erhalten eigene Ereignis-IDs. Antworten referenzieren das Elternereignis. Eine Zeilennotiz hält Quell- und Zielcommit, Pfad, Diff-Seite, Zeile und Textausschnitt fest. Ist die Zuordnung später unsicher, zeigt Minimap den alten Ausschnitt. Die letzte gemeinsame GitHub-Fassung und externe IDs dienen dem Abgleich. Nur explizit freigegebene Felder verlassen das Projekt.

## Zustandsregeln

| Ausgang | Aktion | Ergebnis |
| --- | --- | --- |
| draft | Prüfung anfordern | ready |
| ready | Review starten | reviewing |
| reviewing | Änderungen anfordern | changes_requested |
| changes_requested | Überarbeiten | draft |
| reviewing | Mensch gibt den geprüften Stand frei | approved |
| approved | Quellspitze oder Zielbranch wechselt | erneute Prüfung nötig, Vorschlag ready |
| aktiv | Schließen | closed |
| closed | Quelle vorhanden und frei, erneut öffnen | Vorschlag draft |
| aktiv | Integration eindeutig belegt oder extern bestätigt | merged |

Rückkehr in den Entwurf bleibt aus der Prüfung möglich. Ein neuer Zielcommit erfordert eine neue Integrationsprüfung. Der Wechsel des Zielbranches entwertet zusätzlich die Freigabe. Ein bloßes Statuswort oder ein veränderbarer Autorenname beweist keine menschliche Bestätigung. Für verpflichtende Freigaben muss Minimap den bestätigten Stand unabhängig prüfen und bei fehlendem Nachweis erneut fragen.

## Lesen und Schreiben

1. Git liefert Hauptordner, Worktree-Liste und aktuellen Branch. Nur der Hauptordner hält die maßgebliche Datei. Den Ausschlusspfad über Git ermitteln. Die Regel gilt für alle Worktrees des Klons und entfernt keine bereits erfassten Dateien.
2. Valibot validiert Fremddaten. Eine unbekannte Version oder widersprüchliche Identität sperrt nur den betroffenen Eintrag für automatische Änderungen. Freitext, unbekannte Abschnitte und fremde Felder bleiben erhalten.
3. Speichern je Umgebung serialisieren, gelesenen Dateistand vergleichen und über temporäre Datei im selben Ordner ersetzen. Bei Konflikt beide Fassungen zum Vergleich anbieten. Ein Dateiwächter liest externe Änderungen nach. Ein Vergleich allein garantiert keine Sperre gegenüber externen Editoren.
4. Bei Wiederaufnahme Featurepfad, tatsächlich angelegten Branch und vorhandene PR-ID prüfen. Nur eindeutig fehlende Schritte nachholen. Nach einem unklaren Merge-Ergebnis erst Git prüfen.
5. Tests unterscheiden einen leeren Draft, einen belegten Merge und gleiche Inhalte nach möglichem Squash. Bei einem Stapel nach Squash die ursprüngliche Basis sichern und den Folge-Diff vor einem separat bestätigten Rebase anzeigen.

## Anschluss an die Anwendung

| Aufgabe | Ausgangspunkt |
| --- | --- |
| Reine Regeln, Formate und IPC | `src/shared/`, `src/shared/contract/`, geschlossene Fehlergründe |
| Ablage und Beobachtung | eigener Hauptprozessbereich mit Dateiport und Einstieg über `index.ts` |
| Feature und Session | `src/main/workflow/write-feature.ts`, `src/renderer/src/stores/workflow-board.ts` |
| Worktrees | `src/main/git/worktree-memory.ts` für lokale Zuordnung, PR-Identität separat |
| Merge | `src/main/workflows/git/index.ts` und [ADR zu Workflow-Aktionen](../../../docs/adr/0021-git-aktionen-in-workflows.md) als Ausgangspunkt für erneute Prüfung und Reservierung |
| GitHub | `src/main/adapters/git-cli/publish-github.ts` und [ADR zum Veröffentlichen](../../../docs/adr/0021-chat-git-und-github.md) |

Der PR-Merge erweitert die bisherige Befugnis. Vor Umsetzung die Grenzen zu Git-Leiste, Workflow, Autopilot und Ticketabnahme in einer ADR sowie im Glossar festhalten. Der Git-Port braucht definierte Operationen für Squash und Merge-Commit. Ein Vorschauwechsel, ein fremder Schreiber oder eine abweichende Branchspitze stoppt die Aktion.
