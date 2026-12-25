# 01: Wiederholbare Tickets als Prüfstand

**What to build:** Lassen sich abgeschlossene Tickets aus `.scratch/` so wiederholen, dass zwei Varianten einer Vorlage oder eines Skills vergleichbar gemessen werden?

**Type:** prototype

**Blocked by:** agent-harness/01

**Status:** ready-for-agent — später

[Spec](../spec.md) · [B12 der Recherche](../../agent-harness/research/freehand/uebernahme.md#übernahme-je-baustein) · [always-on-agents](../../always-on-agents/spec.md) · [kosten](../../kosten/spec.md)

## Abnahmekriterien

- [ ] Drei bis fünf abgeschlossene Tickets sind als Aufgaben beschrieben: Ausgangscommit, Auftragstext ohne Lösung, Erfolgsprüfung.
  - Prüfung: review · Lösung des Tickets ist im Ausgangsstand nicht enthalten · manual
- [ ] Ein Durchlauf startet jede Aufgabe in einem eigenen Worktree als normale Session und liest danach Ergebnis, Tokens, Zeit und Rückfragen aus. Ziel der Mechanik ist Ollama (lokal, ohne Kosten und Abo-Bedingungen); dazu kommen wenige Läufe mit dem Claude-Abo, jeder vorher vom Nutzer freigegeben.
  - Prüfung: standard · zwei Läufe derselben Aufgabe ergeben eine Tabelle mit allen Messgrößen · manual
- [ ] Die Streuung zwischen zwei gleichen Läufen ist gemessen. Die Empfehlung nennt die nötige Zahl an Wiederholungen.
  - Prüfung: standard · Zahlen und Grenzen im Kommentar · manual
- [ ] Es entsteht keine Änderung an der Konfiguration von Claude Code und kein Hook.
  - Prüfung: critical · Nutzer bestätigt den Aufbau vor dem ersten Lauf · manual

## Comments

18.12.2026 · Recherche ITER-01: später. Erst klären, ob eine abgeschlossene Kopie die spätere Lösung wirklich ausblendet (EXP-14), wie stark drei gleiche Läufe streuen (EXP-15) und ob die Läufe unter die Abo-Bedingungen fallen (EXP-05).

- 2026-12-20, Triage: `ready-for-agent`, später. Entschieden: Die Mechanik des Prüfstands wird gegen Ollama gebaut und gemessen; dazu einige Läufe mit dem Claude-Abo, die der Nutzer vorher freigibt (Kriterium 2 angepasst). Damit ist EXP-05 (Abo-Bedingungen) für die Masse der Läufe umgangen. [02](02-vorlage-je-modellstufe.md) bleibt von diesem Ticket blockiert.
- 2026-12-23: Bleibt für später. Tokens, Kosten und Zeiten liest der Prüfstand aus [kosten](../../kosten/spec.md) (Vergleich: [kosten/19](../../kosten/issues/19-lauf-regressionen.md)) und aus dem Verlauf je Session (#324), statt sie selbst zu definieren. Eigen bleiben Ergebnis und Rückfragen.
