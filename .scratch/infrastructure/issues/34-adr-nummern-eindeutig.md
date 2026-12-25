---
stage: verify
---

# 34: ADR-Nummern eindeutig halten

**What to build:** Eine Prüfung meldet neue doppelte ADR-Nummern, und eine Regel legt fest, wann ein Zweig seine Nummer bekommt.

**Type:** task

**Status:** ready-for-agent

Anlass: [Retro zu PR #278](../../../docs/retros/pr-claude-sandbox-projekt-9ca4c4-ef5e7c0.md). Die ADR des PRs hieß nacheinander 0039, 0045 und 0048.

## Abnahmekriterien

- [x] Eine neue doppelte Nummer unter `docs/adr/` macht die Prüfung rot; die heute doppelten (0018, 0020 bis 0030) stehen als Ausnahmen
  - Prüfung: standard · Test mit neuer und mit bekannter Dopplung · manual
  - Beleg: test · `tests/lint/adr-nummern.test.ts`, 11 grün; läuft auch in `schnellpruefung.yml` · d496e375f
- [x] `docs/agents/domain.md` sagt, wann die Nummer vergeben wird, etwa kurz vor dem Merge
  - Prüfung: review · Regel gelesen · manual
  - Beleg: manuell · Abschnitt „ADR numbers“ in `docs/agents/domain.md` gelesen
- [x] Verweise auf eine umbenannte ADR werden mitgezogen oder gemeldet
  - Prüfung: standard · Umbenennung mit Verweis in Code und Ticket · manual
  - Beleg: test · tote Dateiverweise, auch zwischen ADRs, werden gemeldet; bloße Erwähnungen der alten Nummer nicht, dafür nennt die Regel den Suchbefehl · d496e375f

## Comments

- Umsetzung: `tests/lint/adr-nummern.ts` (reine Funktionen) und `tests/lint/adr-nummern.test.ts` (Muster mit neuer und bekannter Dopplung, dritter Datei, fehlender Ausnahme, toter Verweis in allen Pfadformen, unbekannte Nummer; dazu das Repository). Die 33 Dateien der heutigen Dopplungen (0018, 0020 bis 0030) stehen einzeln als Ausnahmen. Regel in `docs/agents/domain.md` (Abschnitt „ADR numbers“).
- Von Hand: eine echte zweite Datei mit Nummer 0049 und ein Verweis auf eine nicht vorhandene ADR-Datei in einem Ticket machten den Test rot (beide Meldungen mit Datei und Zeile); beides wieder entfernt, Test grün.
- Tote Verweise gefunden: einer echt (Ticket dateien/19 nannte 0009 statt 0018, korrigiert), fünf Beispieldaten in Tests und ein Beispielpfad im Skill `continuous-product-intelligence` stehen als Ausnahmen mit Grund. Erwähnungen „ADR NNNN“ ohne Datei: keine unbekannte Nummer.
- Lokal: lint-Test (11 grün), oxlint, eslint, `format:check` sauber; Typecheck siehe Commit.
- 2026-12-23: Der erste CI-Lauf im PR war rot (Unit-Tests Linux 3/3): „Nummer 0045 ist doppelt vergeben“. Beide Dateien kamen mit `main`, bevor es die Prüfung gab, und stehen jetzt als bekannte Dopplung in der Liste. `check:push` fährt diesen Test seitdem mit. Unit-Tests prüft er nicht mehr auf Verweise: Alle sechs Treffer dort waren Beispieldaten.
