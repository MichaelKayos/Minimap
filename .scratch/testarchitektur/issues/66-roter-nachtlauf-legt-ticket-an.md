---
stage: verify
---

# 66: Roter Nachtlauf legt ein Ticket an

**What to build:** Scheitert ein nächtlicher Lauf auf `main` (Prüfungen, Electron E2E, Flakes), entsteht ein Ticket unter `.scratch/testing/issues/` oder ein offenes wird ergänzt, mit Fall, System, erster Meldung und Link zum Lauf.

**Type:** task

**Status:** ready-for-agent

Aus dem [Review der Testsuite](../../../docs/review/testsuite-review-2026-12-18.md), Befund 2. Am 17. Dezember waren die nächtliche E2E (macOS) und der Flake-Lauf (Linux, macOS) rot, ohne dass daraus Arbeit wurde.

## Abnahmekriterien

- [x] Ein roter Nachtlauf erzeugt je gescheitertem Fall höchstens ein offenes Ticket; ein zweiter roter Lauf ergänzt es unter `## Comments`, statt ein neues anzulegen.
  - Prüfung: standard · zwei rote Läufe hintereinander ergeben ein Ticket mit zwei Einträgen · manual
- [x] Das Ticket hat das Format aus `docs/agents/issue-tracker.md` (Typ `bug`, `## Was passiert`, Status `needs-triage`) und erscheint im Board.
  - Prüfung: standard · Board zeigt die Karte im Eingang · manual
- [x] Der Weg ins Repository ist entschieden und beschrieben (etwa ein Bot-Pull-Request mit den Tickets, oder ein GitHub-Issue, das ein lokaler Befehl in ein Ticket übernimmt), samt nötiger Rechte.
  - Prüfung: review · keine Schreibrechte auf `main` ohne Review · manual
- [x] Die Flake-Liste unterscheidet „scheitert immer“ von „wackelt“; ein Fall mit allen Durchgängen rot wird als Fehler gemeldet, nicht als Flake.
  - Prüfung: standard · Zusammenfassung des Laufs trennt beide · manual

## Comments

- 2026-12-18, Entscheidung des Nutzers: Weg über ein GitHub-Issue (nur issues: write), das ein lokaler Befehl als Ticket nach .scratch/testing/ übernimmt; kein Bot-Pull-Request.

- 2026-12-18, Umsetzung (Welle 3, PR #108): Workflow `nachtlauf-melden.yml` (`workflow_run` auf Prüfungen, Electron E2E, Flake-Lauf; nur Zeitplan auf `main` und rot; Rechte `issues: write`, `actions: read`, `contents: read`) legt je Fall höchstens ein Issue mit Label `nachtlauf` an und kommentiert ein vorhandenes; `npm run nachtlauf:tickets` übernimmt Issues als Bug-Tickets (`needs-triage`) nach `.scratch/testing/issues/` und ergänzt Kommentare. Die Flake-Liste trennt `failing` von `flaky` (`::error`/`::warning`).
  - Nach dem Gesamtreview: Teilnummer `(Linux, 2/3)` zählt nicht zum Schlüssel; `cancelled`/`timed_out` zählen als rot; ein abgebrochener Teil meldet sich auch, wenn ein anderer Teil Fälle nennt; gh-JSON, Urteil und Flake-Liste über Valibot (kein Abbruch bei unlesbarem Eintrag); Issues und Kommentare nur von OWNER/MEMBER/COLLABORATOR/Bot (Schutz vor fremdem Text in Tickets).
  - Trockenlauf gegen den echten Lauf 50242597957: ein Issue „Electron E2E › macOS / Electron“ für die Teile 2/3 und 3/3. Der erste echte Nachtlauf steht aus; er wird für in 106/107 schon behandelte Fälle Issues anlegen.
- 2026-12-18, abgehakt: Kriterien 1, 2, 3, 4 von 4. CI grün: Lauf 50280265155 auf 28b79e4b6 (Linux-Prüfungen und Linux-E2E im Entwurf). Alle Kriterien erfüllt, in die Prüfspalte.
