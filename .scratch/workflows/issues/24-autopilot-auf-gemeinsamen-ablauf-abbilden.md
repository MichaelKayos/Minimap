# 24: Autopilot auf gemeinsamen Ablauf abbilden

**What to build:** Eine kopierbare Workflow-Vorlage bildet die Strecke des Autopiloten nach, und verwaiste Arbeit fordert einen Abgleich. Ob der Autopilot selbst auf die Workflow-Engine umzieht, ist hier nicht enthalten.

**Type:** task

**Blocked by:** 19, 20, 21, 28, always-on-agents/04, autopilot-dialog/04

**Status:** needs-triage — zurückgestellt bis nach PR #333

[Entscheidungen](../spec.md) · Q43, Q47–49, Q77 · [Lieferplan](../specs/umsetzung.md) · [Freigegebener Entwurf](../prototype/workflows/clickdummy.html)

## Abnahmekriterien

- [ ] Eine kopierbare Vorlage bildet die Strecke des Autopiloten als Workflow ab. Wächter und Workflow beanspruchen ein Ticket über den Anschluss aus [28](28-ein-ticket-anspruch-fuer-autopilot-und-workflow-ausloeser.md), nicht über einen eigenen.
- [ ] Bei deaktivierter Automatik bleiben laufende Sessions erhalten. Verwaiste Arbeit fordert Abgleich.
- [ ] Die Vorlage endet im Review ohne automatischen Merge. Wiederanlauf und konkurrierender Start sind getestet.
- [ ] Automatisierte Tests belegen den Erfolgsfall und mindestens einen Fehler- oder Grenzfall der beschriebenen Funktion.

## Comments

12.12.2026 · Zurückgestellt. Die benötigte Integration always-on-agents/04, always-on-agents/08 ist im Ausgangsstand noch nicht freigegeben.

2026-12-19 · Aus agent-harness/04 ([Ergebnis](../../agent-harness/research/bausteine/ergebnis.md), Baustein E und Abweichung 3), Entscheidung des Nutzers: ein Kommentar hier statt eines neuen Tickets.

- **Zwei Teile:** (1) Die Regel „wer hält das Ticket“ als reine Funktion in `src/shared/workflow`: `ticketClaim` aus `src/shared/autopilot/queue.ts` zieht dorthin. (2) Eine Reservierung je Ticket als gemeinsamer Anschluss im Hauptprozess, den der Zusammenbau (`src/main/app/autopilot-parts.ts`) Autopilot und Workflows einsetzt, nach dem Muster von `claimAutomationFolder`.
- **Warum beides:** Nach `.fallowrc.main.jsonc` importieren sich `autopilot` und `workflows` nicht gegenseitig. Die Ordnerreservierung des Autopiloten (`reserveAutomaticFolder`) schützt den Schreiber, nicht das Ticket; „höchstens einmal“ braucht die Reservierung je Ticket.
- **Zuständig:** dieses Ticket (workflows). Betroffen sind always-on-agents, workflows und der Zusammenbau. Kein neuer Ordner, kein `src/main/harness`.
- ~~**Zu klären beim Bau:** Zwei weitere Dinge heißen „claim“ …~~ Verschoben (Triage vom 2026-12-20): Die Umbenennung von Lease der Inbox und `ledger.claim` steht nur in [agent-inbox/59](../../agent-inbox/issues/59-gemeinsame-funktion-fuer-zustellung-genau-einmal.md), Kriterium 4.
- **Weitere Wege, die einander nicht kennen:** der Workflow-Auslöser auf `ready-for-agent`, `Status: claimed` und #72 (Multiplayer).

- 2026-12-20, Triage: aufgeteilt. Die beiden Teile oben (`ticketClaim` nach `src/shared/workflow`, Reservierung je Ticket im Hauptprozess) baut jetzt [28 · Ein Ticket-Anspruch für Autopilot und Workflow-Auslöser](28-ein-ticket-anspruch-fuer-autopilot-und-workflow-ausloeser.md), mit Vorrang. Dieses Ticket behält den Rest (Ablaufsteuerung, Vorlage, Abgleich, Referenzstrecke) und ist zusätzlich von 28 blockiert. Die Umbenennung der übrigen „claim“ lebt nur in agent-inbox/59, Kriterium 4. Die bisherigen Blocker 19, 20, always-on-agents/04 und 08 sind nicht geschlossen und bleiben darum stehen.
- 2026-12-23, Entscheidung des Nutzers: zurückgestellt und auf Vorlage und Abgleich gekürzt. Ob der Autopilot auf die Workflow-Engine umzieht, wird nach dem offenen PR #333 entschieden. Dessen Entscheidung 13 behält den Ticket-Autopiloten als eigene erste Zeile in der Liste, mit seinen heutigen Einstellungen.
