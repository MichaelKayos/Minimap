# 03: Clickdummy: Aktionen in der Git-Leiste

**What to build:** Der Clickdummy aus git/06 bekommt die Aktionen dieses Features: Commit-Feld, Fetch/Pull/Push, Branch-Liste, Stashes, Verwerfen, Rückfragen und Konflikt nach einem Pull.

**Type:** prototype

**Status:** resolved

## Abnahmekriterien

- [x] Der Clickdummy unter `.scratch/git/prototype/git-leiste/` (oder eine Kopie unter `.scratch/git-integration/prototype/`) zeigt alle Aktionen aus I3–I15 mit Hash-Einstiegen und README.
- [x] Die Rückfragen für laufende Sessions (I4), riskante Aktionen (I5), Stash beim Wechsel (I11), Divergenz beim Pull (I8) und Konflikte (I9) sind durchklickbar.
- [x] Das aufklappende Terminal bei einer Anmeldeabfrage (I6) und „Stand: vor …“ (I7) sind zu sehen.
- [x] Die offenen Fragen der Spec (Diff- und Branch-Farben, Ort der Knöpfe) sind entschieden und in der Spec festgehalten.

Entscheidungen in [`../spec.md`](../spec.md).

## Answer

Der [Clickdummy](../prototype/git-aktionen/clickdummy.html) ist am 2026-12-13 abgenommen (Kopie unter `.scratch/git-integration/prototype/git-aktionen/`, [README](../prototype/git-aktionen/README.md)). Entschieden in der Spec: Anordnung C (I17), Branches als Mischung (I18), Löschen (I19), Diff-Farben Grün/Rot (I20), Branch-Linien als Stufentöne (I21), „Force Push“ (I22), Konflikte nach dem Pull (I23), „Stashen & wechseln“ (I24); die übrigen Rückfragen bleiben wie gebaut. Offen für das ADR (Ticket 02): `switch --track` beim Auschecken eines Remote-Branches.

## Comments

- 2026-12-13, Runde 1: [Clickdummy](../prototype/git-aktionen/clickdummy.html), [README](../prototype/git-aktionen/README.md). Kopie der Git-Leiste aus git/06 mit drei Anordnungen der Aktionen zum Vergleichen: A am Ort (`#a`), B Knopfzeile (`#b`), C Commit-Feld unten (`#c`); dazu `#stress`. Gezeigt: I4–I8, I10–I15. Noch nicht: Konflikte nach dem Pull (I9). Nur in Screenshots (Electron, 1280 und 1030 px) geprüft, nicht im Browser durchgeklickt.
- 2026-12-13: Anordnung C gewählt (I17 in der Spec); C ist jetzt Standard im Clickdummy, A und B bleiben in der Prototyp-Leiste zum Vergleich.
- 2026-12-13, Runde 2: Konflikte nach dem Pull (I9) mit Abbrechen, „Mit Claude lösen“, Fortsetzen; Branch löschen in zwei Varianten (Menü, Rechtsklick); Diff-Farben (Blau/Rot, Grün/Rot, nur Schrift) und Branch-Linien (Stufentöne, eigene Töne, grau) zum Vergleichen. Nur in Screenshots geprüft.
- 2026-12-13, Runde 3: Übersicht der lokalen Branches und der Branches auf origin in drei Varianten (Abschnitt in der Leiste, größere Branch-Auswahl, Ansicht im Feld), auf Wunsch des Nutzers vor der Frage nach dem Löschen. Offen: `git switch --track` schreibt den Upstream in die Konfiguration (wie I14).
- 2026-12-13, Runde 3b: Mischung nach Wunsch des Nutzers gebaut und als Standard gesetzt: lokale Branches direkt im Menü unter dem Branch-Namen (mit ↑↓), „Remote-Branches“ öffnet die Tabelle der Branches auf origin im Feld.
- 2026-12-13, Runde 3c: Mischung entschieden (I18). Löschen: Mülleimer vor lokalen Branches im Menü, „Löschen“ neben „Auschecken“ bei Remote-Branches (I19). Tickets 02 und 11 ergänzt.
- 2026-12-13, Runde 3d: Diff-Farben Grün/Rot entschieden (I20), jetzt Standard im Clickdummy; Kriterium in git/06 ergänzt. Branch-Linien bleiben Stufentöne wie in git/06 (I21). Knopf „Force Push“ statt „Mit --force-with-lease pushen“ (I22). Konflikte nach dem Pull wie gebaut (I23). Knopf „Stashen & wechseln“ (I24).
- 2026-12-13: Vom Nutzer abgenommen; Rückfragen für Verwerfen und Löschen auf origin bleiben wie gebaut. Nur in Screenshots geprüft, nicht live durchgeklickt.
