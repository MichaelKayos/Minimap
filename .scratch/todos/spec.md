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
