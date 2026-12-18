---
title: "Architecture"
description: "Grenzen, Vertrag zwischen Oberfläche und Hauptprozess, Ports und Adapter, Zusammenbau und die Pläne, die sie ordnen."
epic: "software-design"
sessions: ["9e1d43f7-c6ce-42e6-8b0c-8712178a782b"]
---

# Architecture

Teil des Epics „Software Design“ (bis 18. Dezember 2026 „Cross Cutting Concerns“). Die Tickets kamen am 17. Dezember 2026 aus den aufgelösten Bereichen `technik` und `codebase-quality`; jedes nennt unter **Früher:** seine alte Nummer, die ganze Tabelle steht in [cross-cutting.tsv](../../docs/agents/scratch-migration/cross-cutting.tsv).

Am 18. Dezember 2026 zogen die offenen Tickets, die klar zu einem Baustein gehören, in die Bausteine des Epics „Software Design“; die Zuordnung steht in [software-design.tsv](../../docs/agents/scratch-migration/software-design.tsv), die Karten der Bausteine nennen, was hier bleibt.

## Spezifikationen

- [Architektur](specs/architektur.md) (früher `architektur`): Die Architektur ordnet den Code von Minimap in klare Grenzen, einen Vertrag zwischen Oberfläche und Hauptprozess, Ports mit Adaptern und Tests.
- [Feinschliff: vom funktionierenden Stand zum fertigen Produkt](../quality/specs/feinschliff.md) (früher `feinschliff`): Der Feinschliff räumt Minimap vom funktionierenden Stand zum fertigen Produkt auf: Start, Kacheln, Fehler und Beenden fühlen sich in jedem Zustand fertig an.
- [Nachlauf: was die Abschluss-Review des Feinschliffs fand](../quality/specs/nachlauf.md) (früher `nachlauf`): Der Nachlauf sammelt die kleinen Restbefunde der Abschluss-Review des Feinschliffs: kleine Fehler, Härtung und offene macOS-Fragen.
- [Tauri-Bereitschaft](specs/tauri-readiness.md): Umbauten in der Electron-App, damit ein späterer Wechsel zu Rust und Tauri ein Tausch des Backends ist und kein Neuschreiben.
- [Fundament](specs/fundament.md): Was der Review vom 8. Dezember 2026 fand: Fehler beheben, Leitplanken schließen, Nähte vollenden, Zusammenbau und Oberfläche ordnen.
- [Politur](specs/politur.md): Was der zweite Review vom 9. Dezember 2026 fand: die Prüfschleife sichern, Restfehler beheben, Nähte vollenden und den Aufwand für eine gewöhnliche Änderung senken.
- [E2E-Suite nach Jobs](../testing/specs/e2e-journeys.md): Die E2E-Suite wird von Einzelfällen auf Journeys nach Jobs umgebaut, mit Gerüst, Pilot, elf Jobs, Eigenschaften und Abschluss (testing/41–55).
- [Kern und Client](specs/kern-und-client.md): Der Vertrag geht über jede Verbindung, nicht nur über ein Fenster; zuerst für den Erweiterungs-Host, der Kern bleibt im Hauptprozess (ADR 0024, entschieden am 15. Dezember 2026; Tickets 112 bis 118).
- [12-Factor](specs/twelve-factor.md): Was die Twelve-Factor App für Minimap bedeutet; umgesetzt werden Konfiguration, Wegwerfbarkeit, Parität und Logs (Tickets 119 bis 122).

Dazu:

- [architektur-d0-diagnose-prompt.md](specs/architektur-d0-diagnose-prompt.md) (früher `architektur/d0-diagnose-prompt.md`)
- [feinschliff-abschluss.md](../quality/specs/feinschliff-abschluss.md) (früher `feinschliff/abschluss.md`)
- [feinschliff-pr7-beschreibung.md](../quality/specs/feinschliff-pr7-beschreibung.md) (früher `feinschliff/pr7-beschreibung.md`)
- [feinschliff-review.md](../quality/specs/feinschliff-review.md) (früher `feinschliff/review.md`)

Tickets aus Features, deren Spezifikation in einem anderen Bereich liegt:

- `session-app` ([Spezifikation](../sessions/specs/session-app.md)): 01, 02, 03, 04, 05
