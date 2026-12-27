---
stage: verify
---

# 39: Code-Dokumentation aus Doc-Kommentaren

**What to build:** Eine erzeugte, durchsuchbare Code-Dokumentation aus TSDoc-Kommentaren und docs/, dazu eine Suche im Terminal für Agenten.

**Type:** task

**Status:** claimed

## Abnahmekriterien

- [x] `npm run code-doku` erzeugt aus `src/` und `docs/` eine Website in `dist/code-doku/` und endet mit Exit 1 bei einem Link ins Leere.
  - Beleg: befehl · npm run code-doku: 3456 Module, Exit 0; Link ins Leere im Test tests/unit/scripts/code-doku.test.ts · dd228d910
- [x] Die Website zeigt Module, Komponenten, Bereiche, Rezepte und Entscheidungen, hell und dunkel, auch in schmalen Fenstern.
  - Beleg: test · tests/unit/scripts/code-doku.test.ts 9 bestanden; Seiten bei 1440 und 390 px, hell und dunkel, in Edge angesehen · dd228d910
- [x] Erzeugte Seiten sind nicht im Repository; Quelle ist nur der Kommentar oder das Dokument.
  - Beleg: commit · dist/ ist in .gitignore, build.mjs schreibt nur dorthin · dd228d910
- [x] `npm run code-doku:suche` findet Symbol, Datei und Ordner ohne Bau.
  - Beleg: test · tests/unit/scripts/code-doku-suche.test.ts 7 bestanden · dd228d910
- [x] ESLint prüft die TSDoc-Syntax unter `src/` ohne Ausnahmen.
  - Beleg: befehl · tsdoc/syntax über src: 0 Befunde; tests/lint/doc-kommentare.test.ts bestanden · dd228d910
- [x] Ports, Verträge und Einstiege der Funktionen ohne Kommentar stehen in einer Liste, die nur schrumpfen darf.
  - Beleg: test · tests/lint/doc-kommentare.test.ts 4 bestanden (45 Einträge) · dd228d910
- [x] Rezept, ADR und `AGENTS.md` beschreiben Standard und Befehle.
  - Beleg: commit · docs/howto/code-dokumentieren.md, docs/adr/0051, AGENTS.md · dd228d910
- [x] Ein Workflow baut die Seiten und legt sie als Artefakt ab.
  - Beleg: befehl · Workflow „Code-Dokumentation“ grün, Lauf 51318102149 · dbc3e83f0

## Comments

### 23.12.2026: gebaut

- `npm run check:fast` vor dem Merge von main: 29.840 Tests bestanden, 11 gescheitert (Fristen und ENOTEMPTY bei voll ausgelastetem Rechner). Einzeln wiederholt bestehen alle bis auf `tests/unit/main/adapters/node-files/outside-scan.test.ts` („liefert vor dem Ende eine Seite und lässt sich abbrechen“, Frist 5 s). Der Test und sein Adapter sind hier nicht geändert; maßgeblich ist der CI-Lauf.
- 69 Verstöße gegen TSDoc in 28 Dateien sind korrigiert, nur Kommentartext.

### 23.12.2026: zur Prüfung

- CI auf dbc3e83f0: Unit-Tests, ESLint, Coverage und fallow, E2E (Linux) und Workflow „Code-Dokumentation“ bestanden, auch `outside-scan.test.ts`. Der erste Lauf auf ee4997122 war rot: `doc-kommentare.test.ts` fand zwei Verträge aus main ohne Kopfkommentar; sie sind ergänzt.
- `npm run quality:change` auf dbc3e83f0: Exit 0.
- Entscheidung des Nutzers: Die Seiten werden vorerst nicht veröffentlicht, sie bleiben Artefakt der CI.
