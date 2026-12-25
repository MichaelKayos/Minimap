# 14: Workflows auflisten ohne Port

**What to build:** Das Lesen einer Workflow-Datei samt Prüfung der eingefrorenen Fassung wird eine reine Funktion in `src/shared/workflows/`.

**Type:** task

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 12 · Entscheidungen 68, 141

**Anforderungen:** A13

[Erhebung](../../architecture/research/einordnung/g-projekt-kit.md), Folgeticket F3.

## Abnahmekriterien

- [ ] Eine reine Funktion nimmt Dateiname, Text und Prüfsumme und gibt das Dokument oder einen Grund (`xml`, `unsupported`, `invalid`, `integrity`); `createWorkflowLibrary` ruft sie.
  - Prüfung: standard · Unit-Test ohne Port · manual
- [ ] Der Test deckt Entwurf, veröffentlichte Fassung und eine veröffentlichte Datei mit falschem Namen.
  - Prüfung: standard · Drei Fälle im Test · manual
- [ ] Ein Bündel nur aus dieser Funktion und `readBpmn` bleibt unter 80 KB minifiziert.
  - Prüfung: review · Messung im Test, Wert im Kommentar des Tickets · manual

## Comments

### 2026-12-25 · Umsetzung

- Neuer Ort: `src/shared/workflows/file.ts` (`readWorkflowFile`, `workflowSummary`, `frozenName`, `archived`, `publicationFile`). `boundDefinition` und `uniqueVersion` bleiben in `src/main/workflows/publications.ts`.
- Die Prüfsumme ist der SHA-256 des Textes in UTF-8, hex; der Aufrufer rechnet sie. Die Bibliothek rechnet sie jetzt auch für Entwürfe, dort entscheidet sie nichts.
- Bündel nur aus `readWorkflowFile` und `readBpmn`: 78.402 Bytes minifiziert (15 Module), Grenze im Test 80.000 Bytes. Davon `readBpmn` allein 78.053 Bytes (die Erhebung maß 72,5 KB); der Abstand zur Grenze ist klein.
