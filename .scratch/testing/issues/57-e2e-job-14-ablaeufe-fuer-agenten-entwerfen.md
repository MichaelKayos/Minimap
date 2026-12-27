---
stage: build
---

# 57: E2E Job 14 „Abläufe für Agenten entwerfen“ als Journeys

**Früher:** `technik/221`

**What to build:** Die Fälle aus `tests/e2e/zu-migrieren/46-workflows-simulation.e2e.mjs` und `47-workflows-monitor.e2e.mjs` (aus main, Bereich workflows) werden zu Journeys in `tests/e2e/jobs/14-ablaeufe-fuer-agenten-entwerfen/`, nach unten verschoben oder gestrichen. Neuer Job im Katalog, entschieden am 14. Dezember 2026 beim Merge von main.

**Type:** task

**Blocked by:** 54

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story: „Wenn Agenten eine Arbeit immer gleich erledigen sollen, will ich den Ablauf einmal entwerfen, durchspielen und freigeben, damit jeder Lauf ihm folgt.“

## Abnahmekriterien

- [x] `tests/e2e/jobs/14-ablaeufe-fuer-agenten-entwerfen/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys; der Job-Katalog in `docs/e2e-teststrategie.md` hat die Zeile 14.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der Dateien → 1, 2 oder 3 → Ziel.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`; Selektoren nach Namen.
- [x] Für jede Journey ist „Rot sehen“ gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Beide Dateien unter `tests/e2e/zu-migrieren/` sind gelöscht; `AREAS` in `scripts/lib/e2e-affected.mjs` führt die Workflows zum Job 14.
- [ ] `MINIMAP_E2E_GREP='Abläufe für Agenten entwerfen' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Bestandstabelle (15. Dezember 2026)

Kategorien: **1** Schritt einer Journey; **2** gehört nach unten, der Test ist neu geschrieben; **3** gestrichen, eine Journey oder ein bestehender Test prüft dasselbe (Datei:Zeile selbst nachgesehen). Use Cases und Journeys: `tests/e2e/jobs/14-ablaeufe-fuer-agenten-entwerfen/job.md`. Kein Fall der Kategorie 2: Was unter der Grenze liegt, prüfen die Unit- und Komponententests aus main schon. Kein Fall gehört zu einem anderen Job.

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 46 „Workflows: von der leeren Fläche über zwei Aufgaben bis zur simulierten Überarbeitung“ | 46:19 | | |
| · „Neuer Workflow“, Name, Entwurf anlegen | 46:24 | 1 | UC 1 „Der neue Ablauf liegt als BPMN im Projekt, und die Simulation lässt die Datei unverändert“, Schritte 1 und 2 |
| · Start, Prompt und Mensch mit Abschluss „Bestätigung“, Ende anfügen | 46:28 | 1 | UC 1, Schritte 3 bis 6 |
| · Speichern sperrt „Speichern“ und gibt „Veröffentlichen“ frei | 46:32 | 1 | UC 1, Schritt 7; neu Schritt 8: Inhalt der BPMN-Datei (vorher nur als Vergleichsstand gelesen). Speichern und erneutes Öffnen auch `tests/unit/renderer/src/components/workflows/WorkflowsView.test.ts:65` |
| · Simulieren, Schritt, Überarbeiten → Revision 1, wieder beim Prompt | 46:36 | 1 | UC 1, Schritte 9 bis 11; Logik der Überarbeitung `tests/unit/renderer/src/workflows/simulation.test.ts:43`, im Editor `tests/unit/renderer/src/components/workflows/WorkflowEditor.test.ts:27` |
| · Zurück in den Entwurf, die Datei ist unverändert | 46:43 | 1 | UC 1, Schritt 12 |
| 47 „Workflows: veröffentlichte Fassung freigeben, menschlich abnehmen und im Monitor abschließen“ | 47:13 | | |
| · Ablauf von außen, Bibliothek, Entwurf öffnen | 47:14 | 1 | UC 2 „Die veröffentlichte Fassung liegt im Projekt, und der Lauf schließt nach der Bestätigung im Monitor ab“, Schritte 1 und 2 |
| · Veröffentlichen | 47:22 | 1 | UC 2, Schritte 3 und 4; neu Schritt 5: genau eine `*.published.bpmn` auf der Platte (vorher nur im `finally` aufgeräumt) |
| · „Lauf starten“ gesperrt bis zur Freigabe des Rechts | 47:24 | 1 | UC 2, Schritte 6 und 7; die Regel je Recht auch `tests/unit/renderer/src/components/workflows/monitor/RunMonitor.test.ts:44` |
| · Status „Wartet“ | 47:28 | 1 | UC 2, Schritt 7 |
| · „Entscheidung abgeben“ gesperrt, solange Wahl und Nachweis fehlen | 47:29 | 3 | `tests/unit/renderer/src/components/workflows/WorkflowDecision.test.ts:58` (ohne Wahl und Nachweis keine Antwort); die Journey prüft in Schritt 8 nur, dass der Knopf nach dem Ausfüllen frei ist |
| · Bestätigen, Nachweis, abgeben → „Abgeschlossen“ | 47:30 | 1 | UC 2, Schritte 8 und 9; neu Schritt 11: Lauf mit Entscheidung `accept` und Zustand `completed` in `workflow-runs.json` |
| · Laufbericht als JSON und Markdown | 47:34 | 1 | UC 2, Schritt 10; Inhalt der Berichte `RunMonitor.test.ts:103` und `:181` |

### Rot sehen

| Journey | Zurückgenommen | Scheitert an |
| --- | --- | --- |
| UC 1 „Der neue Ablauf liegt als BPMN im Projekt, …“ | `src/shared/workflows/bpmn/write.ts`: `mm:kind` des Prompts nicht mehr geschrieben | Schritt 8 „Der Ablauf liegt als BPMN in .minimap/workflows“ (`serviceTask … mm:kind="prompt"` fehlt) |
| UC 2 „Die veröffentlichte Fassung liegt im Projekt, …“ | `src/renderer/src/components/workflows/monitor/PendingDecisions.vue`: `store.change` der Antwort nicht aufgerufen | Schritt 9 „„Entscheidung abgeben““ (Status bleibt „Wartet“) |

Danach `git checkout -- src`, `git status` unter `src/` sauber.

Hinweise für den Orchestrator: `tests/e2e/support/shared.mjs`, `driver.mjs`, `run.mjs` und `fixtures.mjs` sind unverändert. `minimumPassed.fake` in `tests/e2e/run.mjs` zählt zwei Journeys mehr (die Fälle unter `zu-migrieren/` zählten nicht); Katalogzeile 14 in `docs/e2e-teststrategie.md` und `AREAS` in `scripts/lib/e2e-affected.mjs` trägt der Orchestrator nach.

- 2026-12-15, Orchestrator, Stand 24ac7fdac (main gemergt, testing/56–58 gemergt): `npm run test:e2e:parallel` grün ohne Wiederholung (fake 139 bestanden, 1 übersprungen; real 31, sprache 1, englisch 1; 466 s). `quality:change -- --base origin/main` ohne Befund. `npm run check`: Tests grün (13423), scheitert nur in `fallow health` an `src/renderer/src/components/frame/EnvironmentView.vue:224` (Template, kognitiv 16), Datei gegenüber origin/main unverändert, also aus main. Darum bleibt das Kriterium mit `npm run check` offen.
