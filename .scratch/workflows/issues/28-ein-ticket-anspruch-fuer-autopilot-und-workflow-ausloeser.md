---
stage: verify
---

# 28: Ein Ticket-Anspruch für Autopilot und Workflow-Auslöser

**What to build:** Die Regel „wer hält das Ticket“ (`ticketClaim`) zieht nach `src/shared/workflow`, und eine Reservierung je Ticket im Hauptprozess sorgt dafür, dass der Autopilot und ein Workflow-Auslöser auf `ready-for-agent` nie dasselbe Ticket nehmen.

**Type:** task

**Status:** ready-for-agent — Vorrang jetzt

[24](24-autopilot-auf-gemeinsamen-ablauf-abbilden.md) (abgetrennt am 2026-12-20) · [agent-harness/04](../../agent-harness/issues/04-gemeinsame-bausteine.md) ([Ergebnis](../../agent-harness/research/bausteine/ergebnis.md), Baustein E und Abweichung 3) · `src/shared/autopilot/queue.ts` · `src/main/workflows/triggers/sources.ts` · `src/main/app/autopilot-parts.ts`

## Befund

Stand 2026-12-20, Code von PR #115:

- `ticketClaim` steht in `src/shared/autopilot/queue.ts:175` und wird vom Wächter (`src/main/autopilot/watcher.ts:507`), von der Warteschlange (`queue.ts:235`) und vom Zusammenbau (`src/main/app/autopilot-parts.ts`) genutzt.
- Der Workflow-Auslöser liest ein Ticket als `ready`, sobald sein Status `ready-for-agent` ist (`src/main/workflows/triggers/sources.ts:37`), und kennt `ticketClaim` nicht.
- Nach `.fallowrc.main.jsonc` importieren sich `autopilot` und `workflows` nicht gegenseitig. Die Ordnerreservierung des Autopiloten (`reserveAutomaticFolder`) schützt den Schreiber, nicht das Ticket. Beide Wege können dasselbe Ticket also gleichzeitig starten.

## Abnahmekriterien

- [x] `ticketClaim` liegt als reine Funktion in `src/shared/workflow` und ist aus `src/shared/autopilot/queue.ts` entfernt; alle bisherigen Aufrufer nutzen die neue Stelle, ihr Verhalten bleibt gleich (bestehende Tests der Warteschlange und des Wächters grün).
  - Prüfung: standard · bestehende Tests unverändert grün, Unit-Test der Funktion an der neuen Stelle · manual
  - Beleg: test · `tests/unit/shared/workflow/ticket-claim.test.ts`, bestehende Tests von Warteschlange und Wächter; CI grün, Lauf 51337730037 · 126997e51
- [x] Ein gemeinsamer Anschluss im Hauptprozess reserviert ein Ticket je Umgebung, nach dem Muster von `claimAutomationFolder`. Er liefert ein Ergebnis statt einer Ausnahme: reserviert, oder `{ reason }` aus geschlossener Menge (etwa `held`), wenn ein anderer Weg das Ticket schon hält. Eine Reservierung endet, wenn der Start scheitert oder der Lauf endet. Der Zusammenbau (`src/main/app/autopilot-parts.ts` und der der Workflows) setzt denselben Anschluss für beide Wege ein; `autopilot` und `workflows` importieren einander weiter nicht.
  - Prüfung: review · Unit-Test des Anschlusses: reservieren, zweiter Anspruch abgelehnt, Freigabe nach gescheitertem Start und nach Ende · manual
  - Beleg: test · `ticket-claims.test.ts`, `ticket-held-elsewhere.test.ts`: reservieren, ablehnen, freigeben, offene Aufgaben halten; CI grün, Lauf 51337730037 · 126997e51
- [x] Der Autopilot fragt den Anschluss vor jedem Start eines Tickets, der Workflow-Auslöser auf `ready-for-agent` (`src/main/workflows/triggers/sources.ts`) vor dem Start seines Laufs. Ein abgelehnter Anspruch startet nichts und steht als Wort da (Autopilot: Ticket bleibt in der Warteschlange mit Grund; Workflow: Lauf nicht gestartet mit Grund).
  - Prüfung: review · Unit-Test je Weg mit Fake-Anschluss · manual
  - Beleg: test · `watcher-ticket-claim`, `triggers/ticket-claim`, Komponententests von Dialog und Aktivierung; CI grün, Lauf 51337730037 · 126997e51
- [x] Ein Test lässt beide Wege um dasselbe Ticket wetteifern, in beiden Reihenfolgen und gleichzeitig: Genau einer startet, der andere bekommt den Grund. Der Test ist vor dem Bau rot.
  - Prüfung: standard · Unit-Test zuerst rot, dann grün · manual
  - Beleg: test · `ticket-claims-race.test.ts`: beide Reihenfolgen und gleichzeitig, genau ein Start; CI grün, Lauf 51337730037 · 126997e51
- [x] `npm run quality:change` meldet keinen neuen Fund (keine Grenzverletzung zwischen `autopilot` und `workflows`, kein toter Code an der alten Stelle).
  - Prüfung: standard · Befehl · manual
  - Beleg: befehl · `npm run quality:change` Exit 0, kein neuer Befund, keine Grenzverletzung · 126997e51

## Comments

- 2026-12-20, Triage: aus [24](24-autopilot-auf-gemeinsamen-ablauf-abbilden.md) abgetrennt, `ready-for-agent`, Vorrang jetzt. Der Teil „höchstens einmal“ von 24 steht hier; 24 behält die gemeinsame Ablaufsteuerung, die Vorlage, Abgleich und Referenzstrecke und ist von diesem Ticket blockiert. Die Umbenennung der übrigen „claim“ (Lease der Inbox, `ledger.claim`) gehört nicht hierher, sondern nur zu [agent-inbox/59](../../agent-inbox/issues/59-gemeinsame-funktion-fuer-zustellung-genau-einmal.md), Kriterium 4. `Status: claimed` und #72 (Multiplayer) sind weitere Wege, die dieses Ticket nicht abdeckt.
- 2026-12-23: Gebaut in Welle 1, Prüfung am Ende. Commits b1ab85e74, 26fc244c1, dd0ce47ee. Wettlauf-Test vorher rot (4 von 4), danach grün. Bekannte Grenzen: allgemeine Ereignis-Auslöser (etwa `ticket.moved`) beanspruchen kein Ticket; ein Autopilot ohne Fenster ist ein eigener Prozess und sieht nur das Laufjournal, nicht die Reservierung im Speicher.
- 2026-12-23, nach dem Review: Ein Lauf hält sein Ticket, solange eine seiner Aufgaben arbeitet, wartet oder ungeklärt ist, auch wenn er gescheitert oder gestoppt ist. Ist der Stand der Sessions noch unbekannt, wartet das Ereignis, statt verbraucht zu werden. Ein unlesbares Laufjournal sperrt den Autopiloten nur dort, wo ein Workflow einen Ticket-Auslöser hat, mit eigenem Wort. Commits 6ae381b7f, 561416dfb.
- 2026-12-23, Abgleich mit main: Der Workflow-Anspruch achtet jetzt auf den Remote-Branch eines anderen Rechners (ADR 0029, dieselbe Regel `remoteClaimOn` wie der Autopilot, ohne eigenes Holen) und auf einen Autopiloten in einem anderen Prozess (ADR 0030): Er wartet nur, wenn dieser das Ticket abholen würde, höchstens etwa 1 Minute, bei neuem Worktree höchstens 20 Minuten. Grenzen: Ansprüche sind nur bekannt, wenn der Autopilot in diesem Fenster an ist und geholt hat; beginnt der andere Prozess erst nach der Frist, können beide starten. Tests vorher rot (10), danach grün. Commit aab4e2d65.
- 2026-12-23, letzte Befunde des Reviews: Die Gründe des Anspruchs kommen aus `NOT_STARTED_REASONS`, die Frist der Vorbereitung steht einmal (`SETUP_TIMEOUT_MS` in `src/shared/git/worktree-setup.ts`) und gilt je Befehl, Kommentare berichtigt. Verhalten unverändert. Commit 2e3a94799.
- 2026-12-23, Prüfstand: CI grün, Lauf 51337730037 und `npm run quality:change` (Exit 0) auf 126997e51; bereit zur Prüfung.
