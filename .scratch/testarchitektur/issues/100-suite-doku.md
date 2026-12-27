---
stage: verify
---

# 100: Suite für reine Doku

**What to build:** Ein PR, der nur Doku ändert, prüft Format, ADR-Nummern und die Tests, die Doku oder Akten lesen, und sonst nichts.

**Type:** task

**Blocked by:** 99

**Status:** ready-for-agent

Plan: [Teststufen](../specs/teststufen.md)

**Anforderungen:** A3

Heute fährt reine Doku die ganze Schnellprüfung samt Typen und fallow. Mehrere Tests lesen `docs/`, `.scratch/` oder `.claude/`, laufen bei reiner Doku aber nicht. Tote Verweise unter `docs/` fängt der Workflow „Code-Dokumentation“.

## Abnahmekriterien

- [x] Ein PR nur mit Doku startet weder Typprüfung, fallow, Bau noch E2E
  - Prüfung: standard · `ci-workflows`-Test · manual
  - Beleg: test · `tests/unit/scripts/ci-workflows-stufen.test.ts` rechnet die Bedingungen je Auslöser aus · testarchitektur/100
- [x] Die Liste der Tests, die Doku lesen, steht an einer Stelle; ein neuer solcher Test außerhalb der Liste wird rot
  - Prüfung: standard · Test unter `tests/lint/` · manual
  - Beleg: test · `tests/unit/scripts/doc-readers.test.ts`: `docTests` erkennt die Tests an ihrem Text, ein neuer gehört von selbst dazu; `tests/lint/doku-suite.test.ts`: ein Regeltest, der in `DOC_RULES` fehlt, wird rot · testarchitektur/100
- [x] Eine doppelte ADR-Nummer und eine ungültige PR-Akte machen den Lauf rot
  - Prüfung: standard · je ein Verstoß · manual
  - Beleg: test · `tests/lint/adr-nummern.test.ts` und `tests/unit/scripts/pr-akten.test.ts`, je mit einem Verstoß · testarchitektur/100
- [ ] Ein PR nur mit Doku kostet höchstens drei Runner-Minuten, „Code-Dokumentation“ nicht mitgezählt
  - Prüfung: standard · Lauf-ID · manual

## Comments

**Umgesetzt (23.12.2026):**

- „Umfang“ prüft reine Doku gleich selbst: Ein eigener Job kostete eine angefangene Minute mehr. Akten unter `.minimap/pull-requests/` zählen jetzt als Doku; vorher war kein PR mit Akte je reine Doku.
- Quelltext und JSON unter `docs/`, `.claude/` und `.scratch/`, etwa die Skripte der Skills, zählen jetzt als Code: Sonst fielen für sie Typprüfung und oxlint weg.
- 37 Testdateien, 51 s auf dem Entwicklungsrechner bei 60 % Last.
- Offen: die Kosten an einem echten PR nur mit Doku.

**2026-12-23.** Ins Nachprüfen: Offen sind nur die Kosten an einem echten PR mit reiner Doku.
