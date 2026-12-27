# 15: Abzweigung einer Abzweigung zieht den direkten Ursprung ab

**What to build:** Prüfen und sicherstellen, dass bei einer Abzweigung einer Abzweigung der `cost-state` der direkten Ursprungs-Session abgezogen wird, nicht der der ältesten.

**Type:** bug

**Blocked by:** 02

**Status:** ready-for-agent

## Was passiert

`forkOf` (`src/shared/claude-data/usage-line.ts`) nimmt den ersten Eintrag mit `via: "fork"` aus `derived-from.sessions`. Wächst die Liste in zeitlicher Reihenfolge, zeigt eine Abzweigung einer Abzweigung auf die älteste Session und zieht deren `cost-state` (Betrag, Zeilen, Werkzeugzeit) ab. Ungeprüft: Ein solches Transkript gab es bisher nicht.

## Schritte zum Nachstellen

1. Session A beginnen, B mit `--fork-session` von A abzweigen, C mit `--fork-session` von B abzweigen.
2. Den Aufbau von `derived-from` in C ansehen (nur Struktur) und die Kostenseite von C prüfen.

## Abnahmekriterien

- [ ] Das Transkript ist mit drei Sessions `claude -p --model haiku` in einem leeren Ordner im Scratchpad erzeugt (A; B von A und C von B je mit `--fork-session`).
- [ ] Der Aufbau von `derived-from` bei einer Abzweigung zweiter Stufe ist an einem echten Transkript geprüft und in `.scratch/kosten/research/verbrauch-quellen.md` vermerkt.
- [ ] Eine Fixture im echten Format stellt den Fall nach; ein Test belegt, dass C nur den Stand von B zum Zeitpunkt der Abzweigung abzieht.

## Comments

- 2026-12-19: Aus dem erneuten Review von kosten/12 (Risiko für kosten/02).
- 2026-12-19, Triage: bereit für einen Agenten. Entscheidung: Der Agent darf das Transkript selbst erzeugen, mit drei kurzen Sessions `claude -p --model haiku` in einem leeren Ordner im Scratchpad (A, B mit `--fork-session` von A, C mit `--fork-session` von B), wie die Recherche zu 01; kein echtes Projekt, keine Sitzung der Nutzerin oder des Nutzers. Den entstandenen Projektordner unter `~/.claude/projects` nennt er in den Comments.
