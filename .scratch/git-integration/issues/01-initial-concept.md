---
sessions: ["f5d9d987-6ca3-4421-a542-81ebf6052ecd"]
---

# 01: Initial concept

**What to build:** Clarify the goal, users, scope, limits and open questions of the feature together and record them in the spec. Derive the first tickets from it.

**Type:** grilling

**Status:** resolved

## Acceptance criteria

- [x] The spec describes the goal, scope and limits.
- [x] Open questions are answered or recorded as a ticket.
- [x] The first tickets are created.

## Comments

- 2026-12-13, Grilling begonnen. Frage 1: Verhältnis zu git/06 → baut darauf auf (I1 in der Spec).
- Frage 2: Ziel → Git-Alltag in der App (I2). Folge: neues ADR nötig.
- Frage 3: Aktionen der ersten Stufe → Stage/Commit, Fetch/Pull/Push, Branches, Verwerfen/Stash (I3).
- Frage 4: Aktionen bei laufenden Sessions → warnen, dann erlauben (I4).
- Frage 5: riskante Aktionen → alle erlaubt, mit deutlicher Rückfrage (I5).
- Frage 6: Anmeldung → sichtbares Terminal wie beim Klonen (I6).
- Frage 7: Fetch im Hintergrund → nein, nur auf Klick (I7).
- Frage 8: Pull bei Divergenz → Nutzer wählt Mergen/Rebasen/Abbrechen (I8).
- Frage 9: Konflikte → Abbrechen, „Mit Claude lösen“, Fortsetzen (I9).
- Frage 10: Commit → Amend, Nachricht von Claude, Commit & Push; keine Hunks (I10).
- Frage 11: Wechseln mit offenen Änderungen → Stash anbieten (I11).
- Frage 12: welcher Checkout → nur Hauptordner (I12).
- Frage 13: Nutzer → Entwickler mit Git-Wissen (I13).
- Frage 14: erster Push → `push -u` erlaubt, als Ausnahme im ADR (I14).
- Frage 15: Stash → Abschnitt mit Liste, Anwenden, Pop, Löschen (I15).
- Frage 16: Vorgehen → Clickdummy aus git/06 erweitern (I16).
- Ziel, Nutzer, Umfang, Grenzen und offene Fragen in der Spec zusammengefasst. Ticketvorschlag an den Nutzer.
- Tickets 02–11 nach Zustimmung angelegt.

## Answer

Ziel, Nutzer, Umfang, Grenzen und Entscheidungen I1–I16 stehen in [`../spec.md`](../spec.md); die Tickets 02–11 setzen sie um.
