# 87: `askAutopilotQuestion` wird eine Fähigkeit des Hauptprozesses

**What to build:** Der Autopilot stellt seine Rückfrage über eine Fähigkeit des Hauptprozesses, die die Inbox anbietet (E139), statt über den Platz `askAutopilotQuestion` in `contributions.ts`.

**Type:** task

**Blocked by:** 56, workflow-board/68, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 97, 139, 166

**Anforderungen:** A10

Kein Eintrag der Erlaubnisliste. Die Einordnung schlägt den Namen `autopilot-questions` vor. Er steht im Namensraum des Kerns: Nur Kern-Erweiterungen erklären Fähigkeiten im eigenen Namensraum (E166).

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Die Fähigkeit hat die Regel „einer“; `ask(question)` antwortet mit dem Wert oder einem Grund aus einer geschlossenen Menge, mindestens `unavailable`.
  - Prüfung: standard · Test mit und ohne Anbieter · manual
- [ ] Ist die Inbox aus, antwortet `ask` mit `unavailable`, und der Lauf des Autopiloten verhält sich wie heute ohne Inbox.
  - Prüfung: critical · Test mit dem Schalter der Inbox · manual
- [ ] `src/main/ipc/plugins/contributions.ts` nennt `askAutopilotQuestion` nicht mehr.
  - Prüfung: standard · Typecheck; Suche ohne Treffer · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments
