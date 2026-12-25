# 70: design-studio ohne technische Einträge, Host-Dienst `guests`

**What to build:** `design-studio` bezieht Dateien, Wächter, Fenster, Protokoll, Plattform und Dialoge über Host-Dienste. Für die Gast-Ansichten kommt der Dienst `guests` dazu, den nur Kern-Erweiterungen bekommen.

**Type:** task

**Blocked by:** 65, 66, 67, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 138, 163

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (9 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `design-studio`: `appFiles`, `files`, `watcher`, `registry`, `log`, `platform`, `scopes`, `system`, `guests`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209).

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] `guests` meldet Quellen und Ablage bei den Gästen an und steuert den Prüftab. Der Dienst reicht genau die zehn Methoden aus Abschnitt 3 der Einordnung (`register`, `isChat` und acht des Prüftabs), nicht das ganze `GuestTabs`.
  - Prüfung: standard · Typtest; Test mit dem Fake der Gäste · manual
- [ ] Die Wächter des Studios laufen über `files.watch` und enden mit dem Bereich des Fensters.
  - Prüfung: standard · Test: Fenster schließen, kein Wächter bleibt · manual
- [ ] Die Datei aus dem Dateidialog (Import eines Designsystems) liest `files` an beiden Stellen (`studio-design-systems.ts:135,214`) über die Wurzel `chosen`, die der Dialog liefert; der Bereich des Fensters merkt sich die Wurzel statt des Pfads. Ein Lesen mit freiem Pfad (`readTextAt`) gibt es nicht mehr.
  - Prüfung: critical · Test mit gewählter Datei, mit freiem Pfad und nach dem Schließen des Fensters · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `design-studio`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments
