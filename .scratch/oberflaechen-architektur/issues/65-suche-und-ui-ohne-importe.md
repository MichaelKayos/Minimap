# 65: Suche und `ui` ohne Importe aus Bereichen

**What to build:** Suche und `ui/` importieren keinen Bereich mehr: Dateisymbol, Namensregel und Faltregel ziehen zu den Bausteinen.

**Type:** task

**Blocked by:** 13, 31, 33, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · ohne Stufe · Entscheidungen 28, 60, 86, 87

**Anforderungen:** A1, A21

**Weg** (Entscheidungen 86 und 87):

- `explorer/FileGlyph.vue` und `explorer/file-icon.ts` ziehen nach `ui/` und `util/`; Explorer und Vorschau importieren sie von dort.
- `visibleName` zieht aus `terminal/mention.ts` nach `util/`; fünf Dateien der Suche nutzen es.
- `DiffBody.vue`, `DiffTable.vue` und `GitDiffNumbers.vue` bleiben in `ui/`. `git-bar/diff-fold` zieht zu ihnen, der Typ `ReviewLine` nach `shared/git/diff-lines`.
- `shared/git/diff-lines` kommt in `neutralShared`; vorher zieht der Typ `GitPatch` aus `shared/git/git-bar` dorthin.

Nach der Nachzählung: `search` → `explorer/FileGlyph.vue` (3), `terminal/mention` (1); `ui/DiffBody.vue` → `git-bar/diff-fold`, `ui/DiffTable.vue` und `ui/GitDiffNumbers.vue` → `git-bar/review-files`, dazu 2 Importe aus `shared/git/diff-lines`. `ui/` gehört zum Rahmen (Entscheidung 9) und darf keinen Bereich importieren.

## Abnahmekriterien

- [x] Für `FileGlyph`, `mention` und die drei Diff-Komponenten steht fest, ob sie gemeinsam werden oder in ihren Bereich ziehen; die Entscheidung ist im Plan nummeriert.
  - Prüfung: review · Verweis auf Ticket 13 · manual
  - Beleg: manuell · Entscheidungen 86 und 87 im Plan · ba5baa30f
- [ ] `shared/git/diff-lines` importiert kein Modul eines Bereichs, auch keinen Typ.
  - Prüfung: standard · Importe der Datei · manual
- [ ] `components/search` und `components/ui` importieren keinen Bereich.
  - Prüfung: standard · Erlaubnisliste ohne diese Zeilen · test
- [ ] Dateisuche und Diff-Ansichten sehen aus und verhalten sich wie vorher.
  - Prüfung: standard · Bestehende Tests grün · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, Weg nach den Entscheidungen 86 und 87 nachgetragen, `needs-info` aufgehoben (Ticket 13).
