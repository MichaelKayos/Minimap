---
title: "Architecture"
description: "Grenzen, Vertrag zwischen Oberfläche und Hauptprozess, Ports und Adapter, Zusammenbau und die Pläne, die sie ordnen."
epic: "software-design"
sessions: ["9e1d43f7-c6ce-42e6-8b0c-8712178a782b","30fa093a-2656-43cc-9ae2-ccc42314dbe5","fc04edc7-ae51-482d-8718-b7a33884a3c3","ffbe8b7e-a090-4b74-bc25-5c9fd52d740b","99cc20ae-6fc2-44e2-b41d-d37e909f796d"]
---

# Architecture

Teil des Epics „Software Design“ (bis 18. Dezember 2026 „Cross Cutting Concerns“). Die Tickets kamen am 17. Dezember 2026 aus den aufgelösten Bereichen `technik` und `codebase-quality`; jedes nennt unter **Früher:** seine alte Nummer, die ganze Tabelle steht in [cross-cutting.tsv](../../docs/agents/scratch-migration/cross-cutting.tsv).

Am 18. Dezember 2026 zogen die offenen Tickets, die klar zu einem Baustein gehören, in die Bausteine des Epics „Software Design“; die Zuordnung steht in [software-design.tsv](../../docs/agents/scratch-migration/software-design.tsv), die Karten der Bausteine nennen, was hier bleibt.

## Offene Architekturfragen

- [Minimap als erstes Bestandsprojekt](research/minimap-bestand.html) zeigt fünf Fälle aus dem Design-Studio. Der [Anschluss an die Projektkarte aus PR #268](research/ecs-studio.md#bestehende-projekte-erschließen) beschreibt die agentische Erstanalyse.
- [Vom Entwurf zur überprüfbaren Änderung](research/ecs-studio.md) verbindet Studio-Methoden, Whiteboards, Agenten, Ereignisse und Autopilot mit der ECS-Bibliothek und dem geplanten Marktplatz.
- [Ein erweiterbares Entity Component System für Minimap](research/ecs.md) untersucht, wie Minimap seine eigene Bibliothek nutzt und Nutzer eingebaute Funktionen im Studio einsehen, kopieren und anpassen können.

## Spezifikationen

- [EnvironmentService](specs/environment-service.md) verbindet die Lebensdauer einer Umgebung mit den bestehenden Tickets.

- [PluginService je Profil](specs/plugin-service.md) ordnet die Aktivierung und den Zustand der Erweiterungen.

- [App, Kern und Erweiterungen integrieren](specs/plugin-app-core.md) ordnet die Korrekturen und die gemeinsamen Prüfungen aus dem [Review](research/plugin-app-core/README.md) vor der produktiven Studio-Anbindung ein.
- [Persistenz hinter fachlichen Ports](specs/persistenz.md) mit [Inventar](specs/persistenz-inventar.md).

- [Architektur](specs/architektur.md) (früher `architektur`): Die Architektur ordnet den Code von Minimap in klare Grenzen, einen Vertrag zwischen Oberfläche und Hauptprozess, Ports mit Adaptern und Tests.
- [Feinschliff: vom funktionierenden Stand zum fertigen Produkt](../quality/specs/feinschliff.md) (früher `feinschliff`): Der Feinschliff räumt Minimap vom funktionierenden Stand zum fertigen Produkt auf: Start, Kacheln, Fehler und Beenden fühlen sich in jedem Zustand fertig an.
- [Nachlauf: was die Abschluss-Review des Feinschliffs fand](../quality/specs/nachlauf.md) (früher `nachlauf`): Der Nachlauf sammelt die kleinen Restbefunde der Abschluss-Review des Feinschliffs: kleine Fehler, Härtung und offene macOS-Fragen.
- [Tauri-Bereitschaft](specs/tauri-readiness.md): Umbauten in der Electron-App, damit ein späterer Wechsel zu Rust und Tauri ein Tausch des Backends ist und kein Neuschreiben.
- [Fundament](specs/fundament.md): Was der Review vom 8. Dezember 2026 fand: Fehler beheben, Leitplanken schließen, Nähte vollenden, Zusammenbau und Oberfläche ordnen.
- [Politur](specs/politur.md): Was der zweite Review vom 9. Dezember 2026 fand: die Prüfschleife sichern, Restfehler beheben, Nähte vollenden und den Aufwand für eine gewöhnliche Änderung senken.
- [E2E-Suite nach Jobs](../testing/specs/e2e-journeys.md): Die E2E-Suite wird von Einzelfällen auf Journeys nach Jobs umgebaut, mit Gerüst, Pilot, elf Jobs, Eigenschaften und Abschluss (testing/41–55).
- [Kern und Client](specs/kern-und-client.md): Der Vertrag geht über jede Verbindung, nicht nur über ein Fenster; zuerst für den Erweiterungs-Host, der Kern bleibt im Hauptprozess (ADR 0024, entschieden am 15. Dezember 2026; Tickets 112 bis 118).
- [12-Factor](specs/twelve-factor.md): Was die Twelve-Factor App für Minimap bedeutet; umgesetzt werden Konfiguration, Wegwerfbarkeit, Parität und Logs (Tickets 119 bis 122).
- [Ereignisse je Erweiterung, Workflows und Git](specs/ereignisse-workflows-git.md): Kern-Erweiterungen erklären ihre Ereignisse selbst, Workflows starten auf Ereignisse und melden ihre Läufe, Git wird eine feste Kern-Erweiterung mit `git.*` (ADR 0033, entschieden am 19. Dezember 2026; Tickets 123 bis 133).

Dazu:

- [architektur-d0-diagnose-prompt.md](specs/architektur-d0-diagnose-prompt.md) (früher `architektur/d0-diagnose-prompt.md`)
- [feinschliff-abschluss.md](../quality/specs/feinschliff-abschluss.md) (früher `feinschliff/abschluss.md`)
- [feinschliff-pr7-beschreibung.md](../quality/specs/feinschliff-pr7-beschreibung.md) (früher `feinschliff/pr7-beschreibung.md`)
- [feinschliff-review.md](../quality/specs/feinschliff-review.md) (früher `feinschliff/review.md`)

Tickets aus Features, deren Spezifikation in einem anderen Bereich liegt:

- `session-app` ([Spezifikation](../sessions/specs/session-app.md)): 01, 02, 03, 04, 05
