# 40: Menschliche Aufgaben mit Arten und benannten Ausgängen

**What to build:** Eine menschliche Aufgabe hat eine Art (Fragen, Freigabe, Wahl) und benannte Ausgänge, die direkt als Wege abgehen („Freigeben“, „Überarbeiten“, „Parken“), statt eines nachgestellten Gateways mit Ja/Nein. Die Entscheidungsgrundlage sammelt die Ausgaben aller eingehenden Zweige.

**Type:** task

**Blocked by:** 44

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E4 · Befunde F6, F7, F9 · Einstieg `src/shared/workflows/model.ts`, `inspector/WorkflowTask.vue`, `decisions/WorkflowDecision.vue`, `monitor/PendingDecisions.vue`

## Abnahmekriterien

- [ ] Art „Fragen“ zeigt ein Formular mit den modellierten Feldern; Art „Freigabe“ und „Wahl“ zeigen die benannten Ausgänge als Antworten, keiner vorausgewählt.
  - Prüfung: standard · Komponententest je Art · manual
- [ ] Jeder Ausgang ist eine ausgehende Kante mit Namen; ein Ausgang ohne Ziel ist ein Befund der Prüfung und wird in der Entscheidung nicht angeboten.
  - Prüfung: standard · Modellprüfung und Komponententest · manual
- [ ] Die Entscheidungsgrundlage zeigt die Ausgaben aller Zweige, die in die Aufgabe münden, mit Links auf Artefakte.
  - Prüfung: review · Engine- und Komponententest mit parallelem Zulauf · manual
- [ ] Ein Kommentar zur Antwort steht dem Ziel des gewählten Ausgangs als Eingabe zur Verfügung.
  - Prüfung: standard · Engine-Test · manual
- [ ] Bestehende Workflows mit Mensch-Aufgabe plus Gateway laden unverändert und laufen wie bisher.
  - Prüfung: standard · Test mit gespeicherter Fassung · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E4). Offen vor dem Bau: Ob BPMN-Export die Ausgänge als Gateway ausschreibt (Austauschformat); Erinnerung bei Frist ja oder nein (ruhig, nur Inbox). Prüftiefen sind Vorschläge.
