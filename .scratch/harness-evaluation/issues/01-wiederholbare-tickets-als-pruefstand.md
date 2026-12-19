# 01: Wiederholbare Tickets als Prüfstand

**What to build:** Lassen sich abgeschlossene Tickets aus `.scratch/` so wiederholen, dass zwei Varianten einer Vorlage oder eines Skills vergleichbar gemessen werden?

**Type:** prototype

**Blocked by:** agent-harness/01

**Status:** needs-triage

[Spec](../spec.md) · [B12 der Recherche](../../agent-harness/research/freehand/uebernahme.md#übernahme-je-baustein) · [always-on-agents](../../always-on-agents/spec.md) · [kosten](../../kosten/spec.md)

## Abnahmekriterien

- [ ] Drei bis fünf abgeschlossene Tickets sind als Aufgaben beschrieben: Ausgangscommit, Auftragstext ohne Lösung, Erfolgsprüfung.
  - Prüfung: review · Lösung des Tickets ist im Ausgangsstand nicht enthalten · manual
- [ ] Ein Durchlauf startet jede Aufgabe in einem eigenen Worktree als normale Session und liest danach Ergebnis, Tokens, Zeit und Rückfragen aus.
  - Prüfung: standard · zwei Läufe derselben Aufgabe ergeben eine Tabelle mit allen Messgrößen · manual
- [ ] Die Streuung zwischen zwei gleichen Läufen ist gemessen. Die Empfehlung nennt die nötige Zahl an Wiederholungen.
  - Prüfung: standard · Zahlen und Grenzen im Kommentar · manual
- [ ] Es entsteht keine Änderung an der Konfiguration von Claude Code und kein Hook.
  - Prüfung: critical · Nutzer bestätigt den Aufbau vor dem ersten Lauf · manual

## Comments

18.12.2026 · Recherche ITER-01: später. Erst klären, ob eine abgeschlossene Kopie die spätere Lösung wirklich ausblendet (EXP-14), wie stark drei gleiche Läufe streuen (EXP-15) und ob die Läufe unter die Abo-Bedingungen fallen (EXP-05).
