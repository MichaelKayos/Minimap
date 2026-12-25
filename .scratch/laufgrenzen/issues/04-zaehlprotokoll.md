---
stage: verify
---

# 04: Zählprotokoll der Autopilot-Läufe

**What to build:** Ein Protokoll hält je Umgebung und Woche Summen der Autopilot-Läufe nach Ergebnis und Dauer über der Schwelle, damit das Erfolgsmaß aus [03](03-laufende-zaehlen.md) über mehr als die 50 Läufe des Verlaufs messbar ist.

**Type:** task

**Blocked by:** 03, 05

**Status:** ready-for-agent

[Spec](../spec.md) · [03](03-laufende-zaehlen.md) · `src/main/autopilot/runs-store.ts`

## Abnahmekriterien

- [x] Je Umgebung und Kalenderwoche stehen Summen je Ergebniswort und die Zahl der Läufe über der Schwelle (60 Minuten) in den Nutzerdaten, ohne Inhalte, Tickets oder Session-IDs.
  - Prüfung: standard · Unit-Test des Schreibens und Lesens mit Valibot-Schema · manual
  - Beleg: test · `run-counts.test.ts`, `run-counts-store.test.ts`; CI grün, Lauf 51337730037 · 126997e51
- [x] Ein Lauf zählt genau einmal, auch wenn sein Ende später überschrieben wird (`lateReview`). Ein Lauf mit `limit` zählt als Grenzstopp, auch wenn `lateReview` ihn danach zu *in Prüfung* macht ([05](05-zeitgrenze-fuer-autopilot-laeufe.md)).
  - Prüfung: review · Unit-Test mit nachträglicher Prüfung · manual
  - Beleg: test · `run-counts.test.ts` mit nachträglicher Prüfung; CI grün, Lauf 51337730037 · 126997e51
- [x] Das Protokoll hält höchstens 52 Wochen.
  - Prüfung: standard · Unit-Test · manual
  - Beleg: test · `run-counts.test.ts`: 54 Wochen werden 52; CI grün, Lauf 51337730037 · 126997e51

## Comments

- 2026-12-20, Triage: `ready-for-agent`, blockiert von [05](05-zeitgrenze-fuer-autopilot-laeufe.md), weil das Protokoll `limit-stopped` und das Feld `limit` zählt. Das Ticket übernimmt das Messen der Laufdauern, das in [01](01-grenzen-je-ebene.md) als Zählung EXP-01 vorgesehen war (Kriterium 3 dort entfällt). `lateReview` gilt nach 05 auch für `limit-stopped`; Kriterium 2 hält fest, dass der Grenzstopp über `limit` gezählt bleibt.
- 2026-12-23: Gebaut in Welle 3, Prüfung am Ende. Commits 74ea1f90e, 79cf5c7e1. Datei `autopilot-run-counts.json`: je Ordner und ISO-Woche (UTC, nach dem Start) Summen je Ergebniswort und die Läufe über 60 Minuten je Wort. Manuelle Starts zählen mit und sind nicht getrennt. Stürzt die App zwischen beiden Schreibvorgängen ab, fehlt diese eine Änderung; doppelt gezählt wird nie.
- 2026-12-23, nach dem Review: Die Schwelle von 60 Minuten misst Arbeitszeit statt der Zeit von Start bis Ende. Festgelegt vom Koordinator, abgeleitet aus der Entscheidung des Nutzers in [05](05-zeitgrenze-fuer-autopilot-laeufe.md), dass Wartezeit nicht zählt; keine eigene Entscheidung des Nutzers. Grund: Das Protokoll prüft, ob die 120 Minuten passen, und die Grenze zählt jetzt Arbeitszeit. [03](03-laufende-zaehlen.md) nennt `start` bis `end` nur als Startwert und die enthaltene Wartezeit als Lücke. Läufe ohne gespeicherte Arbeitszeit zählen weiter von Start bis Ende.
- 2026-12-23, Prüfstand: CI grün, Lauf 51337730037 und `npm run quality:change` (Exit 0) auf 126997e51; bereit zur Prüfung.
