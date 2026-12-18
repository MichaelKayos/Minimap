# Rezepte für häufige Änderungen

Je Rezept die Dateien in der Reihenfolge, in der man sie ändert, mit einem Beispiel aus dem Repo. Zuerst [docs/architecture.md](../architecture.md) lesen. Stand: 9. Dezember 2026; die Rezepte werden nach jeder Welle des Plans `.scratch/architecture/specs/politur.md` nachgeführt.

| Rezept | Dateien ohne Tests (gezählt) |
|---|---|
| [Anfrage oder Ereignis hinzufügen](anfrage-oder-ereignis.md) | Anfrage 3 bis 5, Ereignis 3 (auch je Session) |
| [Port mit Adapter](port-mit-adapter.md) | 5 bis 8 |
| [Agentenanbieter ergänzen](agent-provider.md) | Zielrezept nach ADR 0020, abhängig von den Fähigkeiten |
| [Ansicht im Hauptbereich](ansicht-im-hauptbereich.md) | 3 bis 6, mit „Gehe zu“ 7 bis 8 |
| [Kürzel in der Übersicht](kuerzel-in-der-uebersicht.md) | Befehl 1 (mit Ort 3) zusätzlich, ortsgebunden 3 |
| [Neue Kern-Erweiterung](neue-kern-erweiterung.md) | 3 Listen (shared, Haupt, Renderer), dazu die eigenen Dateien des Bereichs |
| [Gespeicherte Einstellung](gespeicherte-einstellung.md) | 2 bis 3 (vor app-rahmen/50: 8 bis 9) |
| [Menübefehl mit Kürzel](menuebefehl-mit-kuerzel.md) | 4, dazu 1 Test mit fester Liste (vor app-rahmen/49: 8 bis 9) |
| [Dialog](dialog.md) | 4 bis 6, mit Menü und Kürzel 8 (vor app-rahmen/49: 12) |
| [E2E-Journey](e2e-journey.md) ([Strategie](../e2e-teststrategie.md)) | 2 bis 6 |
| [Feld am Ticket](feld-am-ticket.md) | 6 bis 10, dazu bis zu 17 mit Testdaten |
| [Clickdummy mit der Werkbank](clickdummy.md) | keine: Einstieg `main.ts` und Entwürfe als `.vue` unter `.scratch/`, nichts in `src/` |
| [Neues beobachtetes Ding](beobachtetes-ding.md) | 3 bis 5, meist 4 |
| [Fixtures für eine neue Version von Claude Code](fixtures-neue-claude-version.md) | 1 Skript, dazu `expected/<version>.json` |
| [Neue Art von Terminal](neue-art-von-terminal.md) | 6 bis 8, dazu die Komponente; Programm ohne Lebenszyklus 1 bis 2 |
| [Live-Prüfung der echten App](live-pruefung.md) | keine: prüft eine Änderung in der laufenden Dev-App |
| [Beta-Release anlegen](beta-release.md) | keine: startet den Workflow „Pakete“ und veröffentlicht den Entwurf |

Vor dem Commit: `npm run format`, `npm run lint`, `npm run typecheck`, gezielte Tests mit `npx vitest run <pfad>`; vor der Prüfspalte `npm run check` und `npm run quality:change` (siehe `CLAUDE.md`).
