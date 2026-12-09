---
title: "Workflow-Board"
description: "Das Workflow-Board zeigt die Features und Tickets eines Ordners als Kanban-Board und startet aus einer Karte eine Session."
---

# Workflow-Board

Der Bereich sammelt die Tickets mehrerer früherer Features. Jedes Ticket nennt unter **Früher:** seine alte Nummer.

## Spezifikationen

- [Workflow-Board für Markdown-Tickets](specs/ai-workflow.md) (früher `ai-workflow`): Das Workflow-Board zeigt die Features und Tickets eines Ordners als Kanban-Board und startet aus einer Karte eine Session mit dem passenden Auftrag.

Dazu:

- [ai-workflow-map.md](specs/ai-workflow-map.md) (früher `ai-workflow/map.md`)

## Epics (Ticket 48)

Entscheidungen aus dem Grilling zu [48: Features in Epics gruppieren](issues/48-features-in-epics-gruppieren.md), Stand 9. Dezember 2026. Offene Punkte stehen im Ticket unter `## Comments`.

1. **Begriff „Epic“.** Der Begriff ist „Epic“, auf Deutsch und Englisch. `GLOSSARY.md` streicht „Epic“ aus *Avoid* beim Eintrag *Feature* und bekommt einen eigenen Eintrag **Epic**: eine Gruppe von Features, nur als Ansicht, ohne Ordner. In diesem Repo fasst ein Epic Bereiche zusammen; „Vorhaben“ und „Projekt“ bleiben unter *Avoid*.
2. **Zuordnung nur in der `spec.md`.** Ein Feature gehört zu einem Epic durch die Zeile `epic: "<id>"` in der Frontmatter seiner `spec.md`, und nur dort; `workflow.json` führt keine Zuordnung, eine Vorrangregel entfällt. Ein Feature ohne `spec.md` bekommt beim Zuweisen eine (wie heute beim Bearbeiten), das Board ändert nur die Zeile `epic:`. Ein umbenannter oder verschobener Ordner behält sein Epic.
3. **Stammdaten in `workflow.json`.** Titel, Beschreibung und Reihenfolge der Epics stehen unter `epics` in der Workflow-Konfiguration: `[{ "id": "…", "title": "…", "description": "…" }]`, Reihenfolge der Liste = Reihenfolge der Übersicht. Es gelten dieselben Regeln wie für Spalten und Mapping: `.minimap/workflow.json`, wenn es sie gibt, sonst die lokale Konfiguration; ungültige Einträge fallen weg. Lesen und Schreiben (`repoConfigText`, lokale Konfiguration) behalten `epics`. Keine Farbe vorerst. Ein Epic ohne Eintrag zeigt seine ID mit Hinweis.
4. **Unbekannte Schlüssel bleiben.** Beim Schreiben der Workflow-Konfiguration (Repo-Datei und lokal) bleiben Schlüssel, die die App nicht kennt, erhalten: auf oberster Ebene und in den Einträgen von `epics`, hinter den bekannten, in ihrer bisherigen Reihenfolge. Ungültige Werte bekannter Schlüssel fallen weiter auf die Vorgabe zurück.
5. **Epic als Container-Karte.** Die Feature-Übersicht bleibt eine Liste von Karten. Ein Epic ist eine weitere Art von Karte darin; ein Klick öffnet das Epic: dieselbe Übersicht, nur mit seinen Features, oben ein Pfad zurück („Features › <Epic>“). Features ohne Epic bleiben direkt in der Übersicht; ein „Ohne Epic“ gibt es nicht. In der Übersicht lassen sich Epics anlegen, Features einem Epic zuordnen und Features direkt in einem Epic anlegen („Neues Feature“ im geöffneten Epic). Ein Feature muss in keinem Epic liegen. Keine einklappbaren Köpfe.
6. **Reihenfolge.** Oben die Epic-Karten, fest in der Reihenfolge der `epics`-Liste, danach Epics ohne Eintrag (nur über `epic:` bekannt) alphabetisch nach ID mit Hinweis; darunter die Features ohne Epic nach Dringlichkeit wie heute (`byAttention`). Im geöffneten Epic sortieren seine Features ebenso nach Dringlichkeit. Epic-Karten springen nicht nach oben, wenn etwas dich braucht. Gibt es keine Epics, sieht die Übersicht aus wie heute.
7. **Epic-Karte.** Titel, Beschreibung, Zahl der Features und Summen über seine Features, jeweils mit Wort: Chips „n braucht dich“ und „läuft“ wie auf der Feature-Karte, Zähler offen, blockiert, geschlossen; kein Fortschrittsbalken, damit sie sich von der Feature-Karte unterscheidet. Der Chip „braucht dich“ ist kein Sprungziel; im geöffneten Epic steht das Feature dank der Sortierung oben.
8. **Kein Board über ein Epic in 48.** Ein Board über alle Tickets eines Epics ist ein späteres, eigenes Ticket.
9. **Leere Epics.** Ein Eintrag in `epics` ohne zugeordnetes Feature erscheint als Epic-Karte mit „Noch keine Features“, ohne Zähler. Man kann sie öffnen, darin ein Feature anlegen oder Features zuordnen. Sie verschwindet nur, wenn das Epic gelöscht wird.
10. **Epic bearbeiten und löschen.** Im geöffneten Epic ändert „Epic bearbeiten“ Titel und Beschreibung. Die ID entsteht beim Anlegen aus dem Titel (`Farm und Wirtschaft` → `farm-und-wirtschaft`, bei Kollision `-2` …) und bleibt danach fest wie die `id` einer Spalte; Umbenennen fasst keine `spec.md` an. Löschen fragt nach („n Features kommen zurück in die Übersicht, ihre Tickets bleiben unverändert“), entfernt den Eintrag aus `epics` und die Zeile `epic:` aus den `spec.md` seiner Features, sonst nichts. Scheitert eine `spec.md` (inzwischen geändert), nennt das Board das Feature; der Eintrag wird trotzdem entfernt, das Feature erscheint unter seiner ID mit Hinweis.
11. **Zuordnen.** „Feature bearbeiten“ und „Neues Feature“ bekommen ein Feld „Epic“: „Kein Epic“, die Epics in ihrer Reihenfolge, „Neues Epic …“ (Titel, optional Beschreibung, direkt im Dialog). Im geöffneten Epic ist es bei „Neues Feature“ vorbelegt. Das Kontextmenü der Feature-Karte bekommt „Epic …“ (derselbe Auswahldialog), im geöffneten Epic zusätzlich „Aus Epic entfernen“. „Neues Epic“ steht in der Übersicht neben „Neues Feature“. Kein Ziehen und Ablegen in 48.
12. **Suche.** Oben mit Suchbegriff wird die Übersicht flach: passende Epic-Karten (Titel, ID, Beschreibung) und alle passenden Features, auch die in Epics; ein Feature passt auch über den Titel seines Epics. Features in einem Epic tragen dabei die Zeile „in <Epic>“. Im geöffneten Epic filtert die Suche nur seine Features. Ohne Suchbegriff gilt wieder die Container-Darstellung. Die Board/Liste-Umschaltung (`24`) ist nicht betroffen.
13. **Eingestellte Features.** Zahl und Summen der Epic-Karte zählen nur die sichtbaren Features; mit „Eingestellte zeigen“ zählen eingestellte mit. Sind alle Features eines Epics eingestellt, bleibt die Karte und zeigt statt der Zähler „Alle Features eingestellt“. Epics haben keinen eigenen Zustand „eingestellt“ und verschwinden nur durch Löschen. Im geöffneten Epic gilt „Eingestellte zeigen“ ebenso.
14. **Sessions-Reiter unverändert.** Epics gibt es nur im Workflow-Board; der Baum bleibt Feature › Ticket › Session.
15. **Navigation.** Ein aus einem Epic geöffnetes Feature führt mit „zurück“ ins Epic; Pfad „Features › <Epic> › <Feature>“. Das geöffnete Epic wird nicht über Neustart oder Umgebungswechsel gemerkt; man beginnt oben. Verschwindet das geöffnete Epic (gelöscht, von außen entfernt, ohne Features), springt die Ansicht still nach oben.
16. **Zuschnitt.** 48 ist die Grundlage: `epic:` lesen, `epics` lesen und schreiben, unbekannte Schlüssel erhalten (2–4), Doku: `docs/agents/issue-tracker.md`, `GLOSSARY.md`, `src/shared/setup/content/`, Startvorlagen in `src/shared/workflow/builtin-templates.ts` (1). Dazu: 49 Epic-Karten in der Feature-Übersicht (5–9, 12, 13, 15; Test am Muster des Spiel-Repos), 50 Epics anlegen, bearbeiten, löschen und Features zuordnen (10, 11), 51 Oberfläche auf macOS und Windows prüfen (`ready-for-human`), 52 Board über alle Tickets eines Epics (8, `needs-triage`).
17. **Format von ID und Titel.** Nach dem Vorbild der Spalten: die Epic-ID besteht aus Kleinbuchstaben, Ziffern, `-` und `_`, höchstens 40 Zeichen; der Titel hat höchstens 80 Zeichen. Die Beschreibung ist ein Satz ohne Markdown, wie die eines Features.
