# 35: Autopilot: Entscheidungen und Rückfragen der Läufe über Operationen

**What to build:** Die Inbox führt heute die Bücher der wartenden Entscheidungen und der Rückfragen der Autopilot-Läufe über zwei Ports des Kerns, die auch der Autopilot liest. Die Ports bleiben beim Kern (E165); die Inbox erreicht sie über Operationen.

**Type:** task

**Blocked by:** 32, erweiterungen/40, agenten-zugriff/48, erweiterungen/95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 98, 165

**Anforderungen:** A10

Lücke L4 in Abschnitt 9 der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Belege am Code: `src/main/ipc/plugins/inbox/autopilot.ts`, `src/main/ipc/plugins/inbox/autopilot-asks.ts`, Ports `src/main/ports/autopilot-decisions.ts` und `src/main/ports/autopilot-profile.ts`. erweiterungen/40 entscheidet vorher, ob der Port `autopilotQuestions` bleibt. Die Kennungen sind Vorschläge nach E146 (Präfix `autopilots`). Es braucht sie erweiterungen/81.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] `autopilots.decisions.list` und `autopilots.questions.list` lesen die Bücher einer Umgebung; Stufe `see`.
  - Prüfung: standard · Test je Operation · manual
- [ ] `autopilots.decisions.record` und `autopilots.questions.record` tragen einen Eintrag ein oder schreiben ihn fort (heute `register` und `update`); ein unbekannter Eintrag antwortet mit einem geschlossenen Grund.
  - Prüfung: critical · Test: eintragen, fortschreiben, unbekannter Eintrag · manual
- [ ] Die Ports `autopilotDecisions` und `autopilotQuestions` bleiben Ports des Kerns: Der Autopilot liest sie weiter direkt (`src/main/autopilot/deciding-sessions.ts`), eine Erweiterung nur über die Operationen (E165).
  - Prüfung: critical · Typecheck; Test: Autopilot und Operation sehen denselben Stand · manual

## Comments
