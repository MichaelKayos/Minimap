# 44: Ausgaben und Bedingungen als Daten, Endzustände mit Ergebnis

**What to build:** Ausgaben eines Knotens sind typisiert (Datei, Zahl, Urteil, Text) und eindeutig benannt, mit „verwendet von“. Bedingungen an Gateways sind Ausdrücke über Ausgaben und Eingaben mit einem Weg „sonst“; die Prüfung erkennt nicht abgedeckte und ungebundene Bedingungen. Ein Ende trägt einen benannten Ausgang und eine Zusammenfassung.

**Type:** task

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E8 · Befunde F10, F11, F24 · Einstieg `src/shared/workflows/model.ts` (heute `flow.condition` als Freitext, Einstellungen als freier Record), Modellprüfung, `inspector/WorkflowRoutes.vue`

## Abnahmekriterien

- [ ] Ausgaben haben Name und Typ aus einer geschlossenen Menge; gleiche Namen in parallelen Zweigen sind ein Befund.
  - Prüfung: standard · Modellprüfung · manual
- [ ] Eine Bedingung ist ein Ausdruck über erklärte Ausgaben oder Eingaben (Vergleich, und, oder, nicht); ein Verweis auf Unbekanntes ist ein Befund.
  - Prüfung: review · Unit-Test des Parsers mit gültigen und ungültigen Ausdrücken · manual
- [ ] Jedes exklusive Gateway hat genau einen Weg „sonst“ oder Bedingungen, die die Prüfung als vollständig erkennt; sonst Befund.
  - Prüfung: standard · Modellprüfung · manual
- [ ] Freitext-Bedingungen aus älteren Dateien laden, gelten als Beschriftung und sind ein Befund, der Veröffentlichen sperrt.
  - Prüfung: standard · Test mit gespeicherter Fassung · manual
- [ ] Ein Ende hat einen Namen als Ergebnis und optional eine Zusammenfassung aus Ausgaben („12 Befunde, 2 P1“), die Monitor und Verlauf zeigen.
  - Prüfung: standard · Engine- und Komponententest · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E8). Offen vor dem Bau: Ausdruckssprache (eigene kleine Grammatik oder JSON-Logic); Umgang mit Freitext beim BPMN-Import. Prüftiefen sind Vorschläge.
