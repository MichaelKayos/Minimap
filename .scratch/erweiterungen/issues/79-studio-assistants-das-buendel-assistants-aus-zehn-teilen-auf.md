# 79: studio-assistants: das Bündel `assistants` aus zehn Teilen auflösen

**What to build:** `studio-assistants` führt Interviews, Clickdummy, Recherche und Modellvorschläge über Operationen und Host-Dienste statt über ein Bündel aus zehn Teilen des Kerns, das `ipc/routes/all.ts` baut.

**Type:** task

**Blocked by:** agenten-zugriff/48, agent-harness/13, 80, 78, 67, 77, design-studio/32, design-studio/37, design-studio/35, app-rahmen/128, sessions/92, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 140, 161, 162, 183

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (1 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `studio-assistants`: `assistants`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209).

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Die Züge laufen als Läufe mit einem Turn über `sessions.runTurn` (77); Anbieter, Richtlinie und Konto des Ordners liest die Erweiterung über Operationen des Bereichs Anbieter, Prompttexte über die Operation der Prompts.
  - Prüfung: critical · Test: Jeder Zug steht im Register der Läufe; Test je gelesener Operation · manual
- [ ] `registry`, `files`, `dialog` und `scopeOf` aus dem Bündel kommen als Anfragekontext und Host-Dienste.
  - Prüfung: standard · Typecheck; `services` in den Daten der Erweiterung · manual
- [ ] Das Leihen einer Session läuft über `sessions.lease`.
  - Prüfung: standard · Test mit einer Session, an der ein Terminal hängt · manual
- [ ] `ipc/routes/all.ts` baut kein Bündel `assistants` mehr.
  - Prüfung: standard · Typecheck; Suche nach dem Bündel ohne Treffer · manual
- [ ] Der Eintrag aus dem Hinweis steht nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `studio-assistants`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments
