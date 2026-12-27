---
id: STORY-01
type: story-proposal
title: Drei Leisten im Klick-Dummy nebeneinander vergleichen
status: proposal
priority: must
size: unknown
opportunities:
  - O-01
  - O-02
  - O-04
evidence:
  - E-001
  - E-002
  - E-151
  - E-152
  - E-168
  - E-161
  - E-221
iteration: ITER-01
requires_po_review: true
relation: refines
depends_on: []
tags: []
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-01: Drei Leisten im Klick-Dummy nebeneinander vergleichen

## User story

Als Produktverantwortlicher von Minimap möchte ich die heutige Seitenleiste, Variante A „Zwei Zonen“ und Variante B „Orte oben, Inhalt folgt dem Ort“ als klickbaren Prototyp mit denselben Daten haben, damit Tree Test, erster Klick und Tastaturtest (EXP-03, EXP-04) dieselben Aufgaben auf allen drei Leisten messen. [recommendation] (E-168, E-210, E-213)

## Context

Dient O-01 und O-02 (verdeckte Aufmerksamkeit, Reiterwechsel) und O-04 (Wachstum je Bereich). Der Klick-Dummy ist das Mittel der Experimente, nicht der erste Schnitt eines Baus: Das Problem selbst ist für Minimap-Nutzer ungetestet [hypothesis] (A-01, tested by EXP-01). Die Varianten folgen dem Abschnitt „Informationsarchitektur-Vorschlag für den Klick-Dummy“ im Dossier; Anforderungen aus F-124 und F-127, Zustände aus F-078 [inference] (E-161, E-152, E-173). Gebaut mit dem Skill ui-clickdummy unter `.scratch/app-rahmen/prototype/`.

## Acceptance criteria

1. Given der Klick-Dummy, when ein Tester zwischen „heute“, „A“ und „B“ umschaltet, then zeigen alle drei dieselbe Umgebung mit 30 Sessions in 6 Features, 4 Worktrees, 2 laufenden Workflows, 3 Inbox-Einträgen und 2 Sessions mit „braucht dich“; eine Stufe mit 10 und eine mit 60 Sessions ist wählbar.
2. Given Variante A oder B, when ein beliebiger Inhalt offen ist, then stehen alle Orte mit ihren Zählern als Wort („2 braucht dich“, „läuft“) sichtbar über dem Inhalt.
3. Given jede der acht Referenzaufgaben aus EXP-03, when sie in einer der drei Leisten ausgeführt wird, then ist das Ziel klickbar erreichbar und der Klick-Dummy hält ersten Klick und Weg in einer Liste fest, die sich als Text kopieren lässt.
4. Given eine Fensterbreite unter 760 px oder eine eingeklappte Leiste, when ein Tester einen Ort wählt, then gilt dieselbe Reihenfolge der Orte, und die Antwort auf „Was braucht dich?“ bleibt ohne Hover sichtbar (Titelzeile oder Schublade).
5. Given jeder Ort, when er leer ist, lädt oder einen Fehler zeigt, then zeigt der Klick-Dummy den Zustand wie in F-127 beschrieben, ohne erklärende Hinweissätze.
6. Given die Baumzeile einer Session, when der Tester zwischen „Statuswort sichtbar“ und „nur Punkt“ umschaltet, then zeigt der Klick-Dummy beide Fassungen (A-16).

## Non-functional criteria

- Given die Beschriftungen, when der Klick-Dummy sie zeigt, then stammen sie aus den Wörtern von GLOSSARY.md und dem Katalog („Ordner“, „Workspace“, „Alle Sessions“, „Feature Backlog“, „Inbox“, „Workflows“, „Worktrees“, „Dateien“, „Studio“, Statuswörter); from F-043, F-144 (E-090, E-221).
- Given Tastatur, when ein Tester ohne Maus arbeitet, then erreicht er jeden Ort; Orte sind Links in einem `nav` mit `aria-current`, Objektumschalter folgen dem Tabs-Muster der APG; from F-077, F-134 (E-079, E-173). Prüfung mit Vorleser: [unknown], nicht Teil des Klick-Dummys.

## Priority

must — ohne Klick-Dummy laufen EXP-03, EXP-04 und EXP-07 nicht.

## Size

unknown — es gibt keinen vergleichbaren Klick-Dummy mit drei Varianten im Repository als Maßstab.

## Dependencies

- Benennung je Ort vom Produktverantwortlichen (Open question im Dossier, F-076).

## Evidence

- (E-001, E-002, E-221) heutiger Aufbau und Wörter der Leiste
- (E-151, E-152) Ortszeilen und Aufmerksamkeit nur im Reiter Work
- (E-168) Trennung globaler und lokaler Navigation (NN/g)
- (E-161) Zustände der heutigen Leiste

## Linked opportunities

- O-01 „Was mich braucht, sehe ich nicht, solange ein anderer Reiter offen ist“ in [opportunity-tree.md](../opportunity-tree.md)
- O-02 „Ich muss mir merken, welcher Ort in welchem Reiter steht“ in [opportunity-tree.md](../opportunity-tree.md)
- O-04 „Jeder neue Bereich macht die Leiste voller“ in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to chat:2026-12-13-seitenleiste-links: refines — macht den im Auftrag genannten Klick-Dummy konkret und richtet ihn auf die Experimente aus.
