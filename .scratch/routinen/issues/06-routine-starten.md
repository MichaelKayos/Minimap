# 06: Routine starten mit Workflow, Vorlage oder Agent

**What to build:** „Starten“ auf der Seite einer Routine startet mit einem Klick den genannten Workflow oder eine Session mit der genannten Vorlage, bei einem Agenten mit dessen Profil; ein Agent meldet „erledigt“ über die Agenten-API.

Plan: [Routinen](../spec.md), D2, D8, D9. Ersetzt den Teil „Agent als Zuständiger“ aus [agents-actors-and-personas/60](../../agents-actors-and-personas/issues/60-wiederkehrende-aufgaben.md).

**Type:** task

**Blocked by:** 04, agenten-zugriff/14, agenten-zugriff/15

**Status:** needs-info

## Abnahmekriterien

- [ ] Nennt die Routine einen Workflow, startet „Starten“ ihn mit einem Klick; nennt sie eine Vorlage, öffnet sich eine Session mit dieser Vorlage (D2). Ohne beides gibt es keinen Knopf.
  - Prüfung: standard · Komponententest für Workflow, Vorlage und keins · manual
- [ ] Ist ein Agent zuständig, startet die Session mit seinem Agentenprofil (Anbieter, Modell, Rechte aus `.minimap/agents/<id>.md`) und dem Workflow oder der Vorlage (D9). Fehlt das Profil, ist „Starten“ gesperrt und sagt warum.
  - Prüfung: review · Test mit vorhandenem und fehlendem Profil; Review prüft, dass kein zweiter Schreiber in eine laufende Session entsteht · manual
- [ ] Nichts startet ohne Klick: kein Zeitplan, kein Wächter, kein Start beim Öffnen (D9). Was von selbst laufen soll, bleibt bei den Zeitplan-Auslösern der Workflows.
  - Prüfung: review · Review sucht nach Starts ohne Nutzeraktion · manual
- [ ] Ein Agent meldet über die Agenten-API „Routine erledigt“; Minimap schreibt `last_done` und `last_done_by: agent:<id>` mit `expect` (D9). Nur der Agent, der zuständig ist; welche Aufrufer sonst noch dürfen, steht unter „Offene Entscheidungen“.
  - Prüfung: critical · Test über das MCP-Gesicht; Nutzer bestätigt Stufe und Freigabe · manual
- [ ] Alle Texte aus `src/shared/i18n/de/` und `src/shared/i18n/en/`.
  - Prüfung: standard · Katalogtest · manual

## Offene Entscheidungen

- Die Agenten-API ist gegrillt, aber nicht auf `main` (Branch `feature/agenten-zugriff`, ADR 0034, `.scratch/agenten-zugriff/specs/agenten-api.md`). Ihr Grundsatz 7 sagt: Operationen mit Wirkung kommen erst mit eigenem Anwendungsfall und eigener Stufe. „Routine erledigt“ ist eine solche Operation; Anwendungsfall, Name (nach D7 der API etwa `routines_done`), Stufe und Freigabe sind nicht entschieden.
- Ob nur eine Session, die Minimap für diese Routine gestartet hat, „erledigt“ melden darf, oder auch ein fremder Agent mit Client-Token.
- Der Teil ohne Agenten-API (Starten mit Workflow, Vorlage und Profil) braucht diese Antworten nicht; er kann vorab als eigenes Ticket abgespalten werden, wenn der Nutzer das will.

## Comments

- 2026-12-20 · Bleibt `needs-info` (R16): Starten mit Agent und „erledigt“ über die Agenten-API brauchen `agenten-zugriff/14` und `/15`, die nur auf `feature/agenten-zugriff` (PR #280) liegen. Wieder `ready-for-agent`, sobald #280 auf `main` ist.
