---
title: "Todos"
description: "Eine eigene Todo-Liste des Nutzers mit Unteraufgaben, die sich mit Epics, Features und Tickets verknüpfen lässt."
---

# Todos

## Ziel

Arbeitstitel „User Tasks“. Der Nutzer bekommt eine eigene Todo-Liste, um sich selbst zu organisieren. Todos können Subtasks in einer Parent-Child-Beziehung haben und mit Epics, Features und Tickets verknüpft werden. Der Unterschied zum Feature Backlog: Dort wird maßgeblich Arbeit für Agenten geplant und vorbereitet, der Nutzer hat hier seine eigenen Todos.

## Vorgaben aus dem Gespräch (2026-12-14)

- Speicherort: lokal, je Umgebung (im Nutzerdatenordner, nicht im Repo, nicht geteilt).
- Begriff in der Oberfläche: „Todo“ / „Todos“ („Aufgabe“ ist im Glossar für Ticket zu vermeiden, `task` ist ein Ticket-Typ).
- Der Clickdummy soll zeigen: eigene Listen-Seite, Verknüpfen mit Epic/Feature/Ticket, Todos an Board, Epic und Ticket, Schnellerfassung.

## Entwurf der Informationsarchitektur (Discovery 2026-12-14, noch nicht entschieden)

Herleitung im [Dossier](../../docs/research/feature-research/todos/dossier.md). Empfehlung der Discovery: `research-more`. Die Punkte sind Hypothesen für den Clickdummy ([01](issues/01-clickdummy-todos.md)) und die Experimente EXP-02 und EXP-05; nummerierte Entscheidungen erst danach.

- **Objekt:** Todo mit Titel, erledigt, Reihenfolge, optional einem Eltern-Todo (eine Ebene, „Unter-Todo“) und höchstens einer Verknüpfung auf ein Epic, ein Feature oder ein Ticket. Keine Fälligkeit, keine Priorität, kein Zustand „wartet“.
- **Ablage:** lokal im Nutzerdatenordner, Schlüssel ist der Hauptordner der Umgebung, damit Worktree-Fenster dieselbe Liste sehen (Vorbild `inbox-root.ts`). Agenten lesen und schreiben Todos nicht.
- **Verknüpfung:** gespeichert mit Ziel und letztem Titel, beim Anzeigen aufgelöst; Zustandswörter archiviert, eingestellt, fehlt. Nie still entfernt.
- **Ort:** Ansichtszeile „Todos“ im Reiter Work mit neutraler Zahl; Abschnitt „Todos“ in den Ticket-Details; neutrale Zahl im Board-Kopf. Nichts zählt in „braucht dich“, kein Amber.
- **Reshape-Kandidat:** Die Seite zeigt neben eigenen Todos die Tickets, die auf dich warten (`ready-for-human`), nur lesend.
- **Erfassen:** Befehl „Neues Todo …“ im Register (damit in der App-Suche), Kürzel, Plus der Ansichtszeile, Kontextmenü an Ticket, Feature und Epic; Verknüpfung aus dem Kontext vorbelegt.
- **Später/nicht:** Todos an der Epic-Karte, mehr Ebenen, „In Ticket umwandeln“ später; Fälligkeiten, Erinnerungen, Benachrichtigungen nicht.

## Pläne

- Discovery-Research: [docs/research/feature-research/todos/](../../docs/research/feature-research/todos/dossier.md)

## Tickets

[issues/](issues/)

<!-- feature-discovery-research:start ITER-01 -->
## Discovery research (ITER-01, 2026-12-14)

**Recommendation:** research-more — **confidence:** medium

Belegt sind bisher nur Übergaben von Agenten an den Menschen (`ready-for-human`), verstreut über viele Tickets und von Hand in Sammeltickets gebündelt, bei einem Nutzer in einem Repository. Für eigene Folgeaufgaben ohne Ticketbezug, das Kernproblem der Todo-Liste, gibt es keinen Beleg, und ob Folgeaufgaben verloren gehen, ist unbekannt. Eine Woche Tagebuch mit Interviews und ein Clickdummy-Vergleich entscheiden, ob eine kombinierte Seite (eigene Todos plus wartende Tickets), eine reine Sicht „Bei dir“ oder nichts davon gebaut wird.

**Key findings** (three to five)
- [inference] Die 42 `ready-for-human`-Tickets sind Übergaben des Agenten-Ablaufs, kein selbst gewählter Umweg des Nutzers (F-096)
- [unknown] Eigene Merkposten ohne Ticketbezug sind weder öffentlich noch im Projekt belegt (F-005)
- [inference] Die Schritte standen über zehn Tickets verteilt und wurden je Plattform in Sammeltickets gebündelt; das deutet auf fehlenden Überblick (F-089)
- [observation] Der Backlog ist mit einem zweiten Mitwirkenden geteilt, Schritte sind namentlich zugewiesen (F-097)
- [inference] Verknüpfungen auf Tickets und Features brechen bei Umbenennen außerhalb der App; ein Worktree braucht den Schlüssel des Hauptordners (F-040, F-075)

**Riskiest assumptions and proposed experiments**
- Eigene Folgeaufgaben ohne Ticketbezug entstehen beim Nutzer selbst (A-12, A-29) → EXP-01: Tagebuch und Interviews, mindestens 5 solche Einträge in einer Woche, ein berichteter Verlust, 3 von 5 Externen
- Ticketbezogene Schritte brauchen eine Sammelsicht (A-02, A-11) → EXP-02: Clickdummy, mindestens 3 von 5 ziehen eine Sammelsicht dem Ticketkommentar vor
- Verknüpfungen überstehen Umbenennen (A-28) → EXP-03: Spike, 9 von 10 echten Umbenennungen richtig, keine falsch

**Proposed first slice:** keine; bedingte Form (kombinierte Seite „Todos“) siehe Dossier

Story proposals and experiments are proposals and require product-owner review.

Full dossier: docs/research/feature-research/todos/dossier.md
<!-- feature-discovery-research:end -->
