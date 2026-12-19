# 24: Autopilot auf gemeinsamen Ablauf abbilden

**What to build:** Die einfache Aktivierung nutzt die gemeinsame Ablaufsteuerung und eine kopierbare Vorlage. Der Wächter und der Workflow beanspruchen ein Ticket höchstens einmal.

**Type:** task

**Blocked by:** 19, 20, 21, always-on-agents/04, always-on-agents/08

**Status:** needs-triage

[Entscheidungen](../spec.md) · Q43, Q47–49, Q77 · [Lieferplan](../specs/umsetzung.md) · [Freigegebener Entwurf](../prototype/workflows/clickdummy.html)

## Abnahmekriterien

- [ ] Die einfache Aktivierung nutzt die gemeinsame Ablaufsteuerung und eine kopierbare Vorlage. Der Wächter und der Workflow beanspruchen ein Ticket höchstens einmal.
- [ ] Bei deaktivierter Automatik bleiben laufende Sessions erhalten. Verwaiste Arbeit fordert Abgleich.
- [ ] Die Referenzstrecke endet im Review ohne automatischen Merge. Wiederanlauf und konkurrierender Start sind getestet.
- [ ] Automatisierte Tests belegen den Erfolgsfall und mindestens einen Fehler- oder Grenzfall der beschriebenen Funktion.

## Comments

12.12.2026 · Zurückgestellt. Die benötigte Integration always-on-agents/04, always-on-agents/08 ist im Ausgangsstand noch nicht freigegeben.

2026-12-19 · Aus agent-harness/04 ([Ergebnis](../../agent-harness/research/bausteine/ergebnis.md), Baustein E und Abweichung 3), Entscheidung des Nutzers: ein Kommentar hier statt eines neuen Tickets.

- **Zwei Teile:** (1) Die Regel „wer hält das Ticket“ als reine Funktion in `src/shared/workflow`: `ticketClaim` aus `src/shared/autopilot/queue.ts` zieht dorthin. (2) Eine Reservierung je Ticket als gemeinsamer Anschluss im Hauptprozess, den der Zusammenbau (`src/main/app/autopilot-parts.ts`) Autopilot und Workflows einsetzt, nach dem Muster von `claimAutomationFolder`.
- **Warum beides:** Nach `.fallowrc.main.jsonc` importieren sich `autopilot` und `workflows` nicht gegenseitig. Die Ordnerreservierung des Autopiloten (`reserveAutomaticFolder`) schützt den Schreiber, nicht das Ticket; „höchstens einmal“ braucht die Reservierung je Ticket.
- **Zuständig:** dieses Ticket (workflows). Betroffen sind always-on-agents, workflows und der Zusammenbau. Kein neuer Ordner, kein `src/main/harness`.
- **Zu klären beim Bau:** Zwei weitere Dinge heißen „claim“: die Lease einer Zustellung in der Inbox und `ledger.claim` der Workflows für das Budget; sie sollten umbenannt werden ([agent-inbox/50](../../agent-inbox/issues/50-gemeinsame-funktion-fuer-zustellung-genau-einmal.md)).
- **Weitere Wege, die einander nicht kennen:** der Workflow-Auslöser auf `ready-for-agent`, `Status: claimed` und #72 (Multiplayer).

