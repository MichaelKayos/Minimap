---
stage: verify
---

# 30: Skill vor dem Schreiben prüfen

**What to build:** Eine reine Prüfung liefert zu einem erzeugten Skill sperrende Formfehler und nicht sperrende Hinweise (S17).

**Type:** task

**Blocked by:** 29

**Status:** ready-for-agent

Plan: [workflows-als-skills](../specs/workflows-als-skills.md) · S17 · Einstieg `src/shared/workflows/skill/check.ts`

## Abnahmekriterien

- [x] Formfehler aus geschlossener Menge sperren: Name ungültig oder ungleich dem Ordner, `description` leer oder über 1024 Zeichen, Schlüssel der Frontmatter außerhalb der erlaubten Menge des Ziels (überall `name`, `description`, `metadata`; im Ziel `claude` zusätzlich `disable-model-invocation`), `SKILL.md` über 500 Zeilen, Verweis tiefer als eine Ebene.
  - Prüfung: standard · je Fehler ein Fall, der genau diesen Grund liefert · manual
- [x] Hinweise sperren nicht: fehlende verlinkte Datei im Projekt, fehlender Skill eines aufgerufenen Workflows oder eines `skill:`-Verweises, weggelassenes `model` oder `effort`, Schleife ohne Grenze.
  - Prüfung: standard · Hinweis erscheint, Schreiben bleibt erlaubt · manual
- [x] Ein Skill, den 29 erzeugt, besteht die Prüfung ohne Formfehler für alle Fixtures und beide Ziele, auch mit `disable-model-invocation` im Ziel `claude`.
  - Prüfung: standard · Eigenschaftstest über die Fixtures aus 29 · manual

## Comments

20.12.2026 · Gebaut in Welle 2 (`2b84a5d55`, `b84cd19ca`, `834fb6881`), Prüfung am Ende. `notes` und `lookup` sind optional; ohne Lookup erscheinen nur die Hinweise der Notizen. In einem handgebauten Skill zählt ein Link auf einen Projektpfad wie `docs/a/b.md` als `reference-too-deep`; Projektdateien dort als Code oder mit `../`.

20.12.2026 · Übergabe an den Autopilot.

20.12.2026 · Prüfung am Ende (Reviews, Feinschliff). Beleg: `tests/unit/shared/workflows/skill/check.test.ts`, `check-fixtures.test.ts` (alle Fixtures, beide Ziele, ohne Formfehler). Keine Befunde. CI: grün auf `44275edc5` ([Lauf 50672176149](https://github.com/MichaelKayos/Minimap/actions/runs/50672176149)).

21.12.2026 · Politur nach der Impeccable-Kritik (23/40, `.impeccable/critique/`, lokal) und den offenen P2: Hinweise nennen Namen statt IDs (F1), gleiche Hinweise einmal über den Zielen (F12), ein Diff je Inhalt (F5), gefaltete gleiche Läufe und keine leere Nummernspalte (F7, F16, opt-in in `DiffBody`), Kontrast der Zeilennummern 6,9:1. Geprüft: Unit-Tests der Bereiche (823), Typprüfung, oxlint, oxfmt, E2E `jobs/14-ablaeufe-fuer-agenten-entwerfen` lokal 3/3. CI: grün auf `bfc50cdf7` ([Lauf 50776838875](https://github.com/MichaelKayos/Minimap/actions/runs/50776838875)). Von Hand: Skill-Dialog bei 1030 px mit beiden Zielen und Diff, Einrichtungsdialog mit Skill-Gruppe.
