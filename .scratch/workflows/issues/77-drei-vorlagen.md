---
stage: verify
---
# 77: Vorlagen „Umsetzen“, „Review“ und „Retro“

**What to build:** Drei mitgelieferte Workflows bilden zusammen die Kette von `ready-for-dev` bis zum Entwurf mit Verbesserungen.

**Type:** task

**Blocked by:** 73, 74, 76

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Die Kette von `ready-for-dev` bis `done` läuft im Test mit gestelltem GitHub ohne Klick, nach dem Merge entsteht der Entwurf der Retro. Jeder Teil lief einmal echt.
  - Prüfung: review · Lauf mit gestelltem GitHub, danach einmal echt · manual
- [x] Ein Befund im Review führt zurück in den Entwurf mit Kommentar und „braucht dich“, ohne neuen Start.
  - Prüfung: standard · Unit-Test · manual
- [x] Der Pull Request der Retro löst keine weitere Retro aus.
  - Prüfung: standard · Unit-Test · manual
- [x] Keine Vorlage enthält einen Schritt, der mergt oder Tickets schließt, und jeder Auftrag untersagt beides.
  - Prüfung: review · Unit-Test · manual

## Comments

23.12.2026 · Aus dem Wunsch nach mehreren Autopiloten je Projekt.

24.12.2026 · Gebaut. Vorlagen aus der Erweiterung Pull Requests, mit zwei Klicks an; Lauf nach dem Merge auf neuem Branch vom geholten Zielbranch; `done` zählt nur frisch und auf dem geprüften Commit; kein Start am selbst geöffneten Pull Request; ein `merged` bei geschlossener App startet nach dem Öffnen. Die Kette läuft im Test mit gestelltem GitHub. Offen: der eine echte Lauf gegen GitHub mit dem Nutzer.

24.12.2026 · Echter Lauf im Projekt an Pull Request 349: „Umsetzen“ startete durch `ready-for-dev` und endete durch geprüfte Bedingungen. „Review“ gab ihn einmal in den Entwurf zurück (Kommentar, „braucht dich“, kein neuer Start) und setzte beim nächsten Mal `done` auf dem geprüften Commit. Nach dem Merge startete „Retro“ von selbst und öffnete Pull Request 367 als Entwurf. Offen bleibt das erste Kriterium: Die Teile liefen einzeln, nicht in einem Zug. Vor dem letzten Review lag ein Worktree aus einem früheren Test im Weg, der Schritt wurde von Hand wiederholt.

24.12.2026 · Dass die Retro keine weitere auslöst, belegt nur der Unit-Test: Im echten Lauf hörte „Retro“ allein auf den Branch von Pull Request 349.

25.12.2026 · Zwei Kriterien sind mit dem Nutzer eingegrenzt. Die Kette in einem Zug mit echten Agenten ist nicht belegt: Claude Code ist auf diesem Rechner zurzeit nicht nutzbar, und der Lauf an Pull Request 349 brauchte einen Klick auf „Wiederholen“. Zum Merge gilt dieselbe Grenze wie in [74](74-unbeaufsichtigter-agentenschritt.md).

25.12.2026 · Fertig zur Prüfung. Alle Kriterien in der eingegrenzten Fassung belegt; die Belege stehen oben und in `tests/unit/main/app/pull-request-autopilot/chain.test.ts`. Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.
