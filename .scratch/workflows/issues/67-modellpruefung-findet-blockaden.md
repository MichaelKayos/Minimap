# 67: Modellprüfung findet Schritte, die sicher blockieren

**What to build:** „Prüfen“ meldet drei Fehler, die heute erst beim Start oder im Lauf auffallen: das Recht „Voll“ für einen Auftrag in einer neuen Session (die App gibt höchstens „Bearbeiten“, der Start scheitert), eine parallele Verzweigung mit mehreren Eingängen und mehreren Ausgängen ohne vorherige Aufteilung, und einen Auftrag, der mit `/` oder `!` beginnt und deshalb nie gesendet wird.

**Type:** task

**Status:** needs-triage

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 5 · Einstieg `src/shared/workflows/validation.ts`, `join` in `engine/routing.ts`, `instruction` in `src/main/app/workflow-session-delivery.ts`

Als Autor eines Workflows möchte ich Sackgassen vor dem Veröffentlichen sehen, damit ein Lauf nicht mitten in der Arbeit steht.

## Abnahmekriterien

- [ ] Alternative Wege, die in eine parallele Verzweigung münden, ergeben einen Befund mit Knoten und Abhilfe.
  - Prüfung: standard · Unit-Test der Modellprüfung · manual
- [ ] Ein Auftrag mit `/` oder `!` am Anfang ergibt einen Befund; `.minimap/workflows/autopilot.bpmn` ist entsprechend korrigiert.
  - Prüfung: standard · Unit-Test und Prüfung der Projekt-Workflows · manual
- [ ] Ein Auftrag mit neuer Session und dem Recht „Voll“ ergibt einen Befund; `autopilot.bpmn` startet in der App.
  - Prüfung: standard · Unit-Test gegen dieselbe Regel wie `localAuthority` · manual
- [ ] Gültige Zusammenführungen paralleler Wege bleiben ohne Befund.
  - Prüfung: standard · Unit-Test · manual

## Comments

22.12.2026 · Alle drei Fälle beim Bau des Wertstroms gefunden. `autopilot.bpmn` beginnt zwei Aufträge mit `/`.
