# Rezepte für häufige Änderungen

[Einstieg über eine Änderung](architektur-einstieg.md) zeigt den vollständigen Weg am Systemmonitor, die Zuständigkeit jeder Schicht und wo die zugehörigen Prüfungen liegen.

Je Rezept die Dateien in der Reihenfolge, in der man sie ändert, mit einem Beispiel aus dem Repo. Zuerst [docs/architecture.md](../architecture.md) lesen. Stand: 9. Dezember 2026; die Rezepte werden nach jeder Welle des Plans `.scratch/architecture/specs/politur.md` nachgeführt.

| Rezept | Dateien ohne Tests (gezählt) |
|---|---|
| [Nutzer-Erweiterung messen](erweiterung-messen.md) | Manifest und Haupt-Teil |
| [ECS über CLI und MCP](ecs-cli-mcp.md) | Ein Katalog für beide Zugänge |
| [Aktivität einer Kern-Erweiterung anzeigen](plugin-aktivitaet.md) | 1 bis 2 bei vorhandener Art |
| [Architekturänderung prüfen](architektur-pruefen.md) | Änderungskosten am zweiten Verbraucher messen |
| [Anfrage oder Ereignis hinzufügen](anfrage-oder-ereignis.md) | Anfrage 3 bis 5, Ereignis 3 (auch je Session) |
| [Profilspeicher wechseln](profilspeicher.md) | Je nach bestehendem Port und Adapter |
| [Port mit Adapter](port-mit-adapter.md) | 5 bis 8 |
| [Agentenanbieter ergänzen](agent-provider.md) | Zielrezept nach ADR 0020, abhängig von den Fähigkeiten |
| [Eingabe eines Anbieters im Terminal](eingabe-eines-anbieters.md) | 1 Eintrag, dazu drei Aufnahmen |
| [Prompttext oder Weg zum Modell](prompttext.md) | Text 3 (Kennung, de, en), dazu wörtlicher Test; Weg mit Kodierer 1 bis 2 mehr |
| [Vorlagenvariable](vorlagenvariable.md) | 3 (Eintrag, Text in de und en), dazu Beispielwert in `kontext.json` |
| [Ansicht im Hauptbereich](ansicht-im-hauptbereich.md) | 3 bis 6, mit „Gehe zu“ 7 bis 8 |
| [Kürzel in der Übersicht](kuerzel-in-der-uebersicht.md) | Befehl 1 (mit Ort 3) zusätzlich, ortsgebunden 3 |
| [Neue Kern-Erweiterung](neue-kern-erweiterung.md) | 3 Listen (shared, Haupt, Renderer), dazu die eigenen Dateien des Bereichs |
| [Gespeicherte Einstellung](gespeicherte-einstellung.md) | 2 bis 3 (vor app-rahmen/50: 8 bis 9) |
| [Menübefehl mit Kürzel](menuebefehl-mit-kuerzel.md) | 4, dazu 1 Test mit fester Liste (vor app-rahmen/49: 8 bis 9) |
| [Dialog](dialog.md) | 4 bis 6, mit Menü und Kürzel 8 (vor app-rahmen/49: 12) |
| [E2E-Journey](e2e-journey.md) ([Strategie](../e2e-teststrategie.md)) | 2 bis 6 |
| [Feld am Ticket](feld-am-ticket.md) | 6 bis 10, dazu bis zu 17 mit Testdaten |
| [Neuer Diagrammtyp](neuer-diagrammtyp.md) | 2 (Typ, Liste), dazu das erzeugte Bündel |
| [Clickdummy mit der Werkbank](clickdummy.md) | keine: Einstieg `main.ts` und Entwürfe als `.vue` unter `.scratch/`, nichts in `src/` |
| [Code dokumentieren](code-dokumentieren.md) | keine zusätzlichen: der Kommentar steht am Code |
| [Neues beobachtetes Ding](beobachtetes-ding.md) | 3 bis 5, meist 4 |
| [Fixtures für eine neue Version von Claude Code](fixtures-neue-claude-version.md) | 1 Skript, dazu `expected/<version>.json` |
| [Neue Art von Terminal](neue-art-von-terminal.md) | 6 bis 8, dazu die Komponente; Programm ohne Lebenszyklus 1 bis 2 |
| [Bild im Pull Request](bild-im-pull-request.md) | keine: Screenshot oder Diagramm für die Beschreibung, abgelegt mit `npm run pr:bild` |
| [Leitstand eines großen Vorhabens](leitstand.md) | keine: Seite und PDF aus Laufdateien, mit `npm run leitstand` |
| [Live-Prüfung der echten App](live-pruefung.md) | keine: prüft eine Änderung in der laufenden Dev-App |
| [Neue Operation der Agenten-API](neue-operation-der-agenten-api.md) | 2 bis 3: Katalog, Handler, mit eigenen Gründen Überwachung und Wörter |
| [Beta-Release anlegen](beta-release.md) | keine: startet den Workflow „Pakete“ und veröffentlicht den Entwurf |

Vor dem Commit: `npm run format`, `npm run lint`, `npm run typecheck`, gezielte Tests mit `npx vitest run <pfad>`; vor der Prüfspalte `npm run check:fast`, `npm run quality:change` und `node tests/e2e/run.mjs --affected`, vor dem Push `npm run check:push`, dann der grüne CI-Lauf des gepushten Commits; `npm run check` lokal nur auf Verlangen oder ohne CI (siehe `CLAUDE.md`).
