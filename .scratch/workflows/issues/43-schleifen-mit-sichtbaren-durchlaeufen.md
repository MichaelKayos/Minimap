# 43: Schleifen mit Höchstzahl und sichtbaren Durchläufen

**What to build:** Ein Rücksprung hat eine Höchstzahl an Durchläufen und danach einen festen Weg (etwa zu einer Mensch-Aufgabe). Der Lauf zeigt die Durchlaufnummer am Knoten und in der Leiste, hebt die genommene Kante hervor und gibt den Kommentar der Rückgabe an den neuen Durchlauf weiter.

**Type:** task

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E7 · Befunde F8 · Einstieg `src/main/workflows/engine/routing.ts` (Durchlaufgruppen gibt es), `model.ts`, `monitor/RunInspector.vue`

## Abnahmekriterien

- [ ] Eine Rückkante kann `maxIterations` und ein Ziel bei Überschreitung tragen; die Prüfung verlangt beides oder keines.
  - Prüfung: standard · Modellprüfung · manual
- [ ] Die Engine nimmt nach der Höchstzahl das Ersatzziel und vermerkt das im Verlauf.
  - Prüfung: standard · Engine-Test mit Grenze 2 · manual
- [ ] Der Knoten im Lauf zeigt „Durchlauf n“, die genommene Kante ist hervorgehoben.
  - Prüfung: standard · Komponententest · manual
- [ ] Der Kommentar der Rückgabe steht der ersten Aufgabe des neuen Durchlaufs als Eingabe bereit.
  - Prüfung: standard · Engine-Test · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E7). Offen vor dem Bau: Vorgabe der Höchstzahl (keine, 3?). Prüftiefen sind Vorschläge.
