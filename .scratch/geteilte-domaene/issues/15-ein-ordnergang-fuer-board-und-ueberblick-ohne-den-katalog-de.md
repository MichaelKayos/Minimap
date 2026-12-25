# 15: Ein Ordnergang für Board und Überblick, ohne den Katalog der Texte

**What to build:** Die Lesehelfer des Boards ziehen aus `write-plan.ts` in ein Modul ohne Import des Katalogs; eine reine Funktion bestimmt aus Auflistungen Bereiche und Ticketdateien.

**Type:** task

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 12 · Entscheidungen 68, 141

**Anforderungen:** A13

[Erhebung](../../architecture/research/einordnung/g-projekt-kit.md), Folgeticket F4.

## Abnahmekriterien

- [ ] Ein Bündel, das nur diese Helfer nimmt, enthält kein Modul aus `src/shared/i18n/`.
  - Prüfung: standard · Test über die Modulliste des Bündels · manual
- [ ] `src/main/workflow/read.ts` und `scripts/ueberblick/lesen.ts` nutzen dieselbe Regel; ein Ordner mit `issues/`, aber ohne `spec.md`, zählt in beiden als Bereich.
  - Prüfung: standard · Test mit einem solchen Ordner unter `fixtures/` · manual
- [ ] `npm run ueberblick` nennt für dieses Repository dieselben Bereiche wie das Board.
  - Prüfung: review · Vergleich im Kommentar des Tickets · manual

## Comments

### 2026-12-25 · Umsetzung

- Neuer Ort der Lesehelfer: `src/shared/workflow/board-folders.ts` (`ticketTarget`, `isFolderName`, `visibleEntries`, `areaFolders`, `featureShape`, `ticketFiles`). `areaFolders` nimmt den Ordner `ideen` aus, `ticketFiles` wählt `NN-slug.md`; beides stand vorher in `read.ts`.
- Ein Bündel nur aus diesem Modul: 11 Module, 1,6 KB minifiziert, keines aus `src/shared/i18n/`.
- Vergleich für dieses Repository (Basisordner `.scratch`, `leseBereiche` gegen `createWorkflowReader`): beide 74 Bereiche mit gleicher ID, gleichem Titel und Epic in gleicher Reihenfolge, beide 2337 Tickets mit gleichen Pfaden. Heute hat jeder Bereich eine `spec.md`; die Ausgabe von `npm run ueberblick -- --json` ist darum vor und nach der Änderung gleich (ohne GitHub gelesen).
- Nur das Board begrenzt die Mengen (500 Bereiche, 2000 Tickets je Bereich) und weist Verweise ab, die aus der Umgebung führen; der Überblick tut beides wie bisher nicht.
