# 44: Port `ModelApi`: die Schleife von Minimap für jedes Modell-Backend

**What to build:** Die Schleife `runLoop` hängt nicht mehr an `OllamaApi`, sondern an einem Port `ModelApi`; Ollama ist sein erster Adapter.

**Type:** task

**Blocked by:** agent-harness/10

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 25, 46

**Anforderungen:** A6, A7

Naht: `runLoop` und `src/main/local-agent/registry.ts`.

## Abnahmekriterien

- [ ] Ollama läuft über den Port; das Verhalten der Ollama-Sessions ist unverändert.
  - Prüfung: standard · Bestehende Tests des lokalen Agenten laufen · manual
- [ ] Der Port nennt Fähigkeiten als Daten (Werkzeugaufrufe, Streaming, System-Prompt); ein Konformitätstest gilt für jeden Adapter.
  - Prüfung: standard · Konformitätstest unter `tests/unit/`, Fake unter `tests/fakes/` · manual
- [ ] Vor jedem Modellaufruf läuft der Eingriffspunkt des Harness.
  - Prüfung: standard · Test: Zähler je Aufruf · manual
- [ ] Nachträge zu ADR `0019-ein-vertrag-fuer-agent-provider` (Modell-Backends mit Schlüssel) und `0029-ollama-als-eigener-anbieter` (die eigene Schleife gilt für jedes Modell-Backend) sind geschrieben.
  - Prüfung: review · ADRs im Diff; Regeltest der ADR-Nummern · manual

## Comments
