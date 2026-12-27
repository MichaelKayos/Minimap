---
id: STG-ITER-01-value
type: staging
title: "Staging ITER-01: value"
status: complete
agent: value
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: value

## Scope covered
- Questions: Q-value-01, Q-value-02, S01, S02, S03, S04, S05, S06, S07, S08, S09
- Queries:
  - Q-value-01 | repo | grep -rniE "telemetr|analytics|tracking|sentry|posthog|crash.?report" in src, PRODUCT.md, README.md, docs, package.json @b7a743e1b | 2026-12-13 | read 1, relevant 1 | answered
  - Q-value-01 | repo | grep -rniE "telemetr|nutzungsdaten|keine daten" .scratch/**/*.md @b7a743e1b | 2026-12-13 | read 3, relevant 2 | answered
  - Q-value-01 | repo | ls tests/e2e/messen; head tests/e2e/messen/eingabe-latenz.e2e.mjs, tests/e2e/messen/inbox/* @b7a743e1b | 2026-12-13 | read 3, relevant 1 | answered
  - Q-value-01 | web | https://www.nngroup.com/articles/tree-testing/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-value-01 | web | https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-value-01 | web search | first click usability testing Bailey 87% correct first click task success | 2026-12-13 | read 1, relevant 1 | answered
  - Q-value-01 | web | https://link.springer.com/content/pdf/10.1007/978-3-642-02806-9_1.pdf | 2026-12-13 | read 0, relevant 0 | blocked
  - Q-value-01 | web | https://www.userinterviews.com/ux-research-field-guide-chapter/first-click-testing | 2026-12-13 | read 1, relevant 1 | answered
  - Q-value-01 | web search | Single Ease Question SEQ task difficulty measuringu average | 2026-12-13 | read 0, relevant 0 | blocked
  - Q-value-01 | web | https://measuringu.com/evolution-of-seq ; https://measuringu.com/single-question/ | 2026-12-13 | read 0, relevant 0 | blocked
  - Q-value-01 | web search | "lostness" measure navigation Smith 1996 hypertext nodes visited optimal | 2026-12-13 | read 1, relevant 0 | saturated
  - Q-value-01 | web | https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2020.578154/full | 2026-12-13 | read 1, relevant 0 | no result
  - Q-value-01 | web search | tree testing how many participants recommended 50 Treejack Optimal Workshop | 2026-12-13 | read 1, relevant 1 | answered
  - Q-value-01 | web | https://treetesting.atlassian.net/wiki/spaces/TTFW/pages/1310747/How+many+participants | 2026-12-13 | read 1, relevant 1 | answered
  - Q-value-02 | repo | git log -- SidePanel.vue SidebarViews.vue @b7a743e1b | 2026-12-13 | read 42 commits, relevant 4 | answered
  - Q-value-02 | repo | grep SidebarTab und Reiter-Literale in src/renderer/src; sed src/shared/contract/app.ts; sed src/renderer/src/stores/sidebar.ts @b7a743e1b | 2026-12-13 | read 3, relevant 2 | answered
  - Q-value-02 | repo | git show --stat 529be81fb; cat .scratch/native-agent-sessions/issues/{39,40,43,44}-*.md @b7a743e1b | 2026-12-13 | read 4, relevant 2 | answered
  - Q-value-02 | repo | grep Begleitfläche/Seitenleiste/Reiter in GLOSSARY.md; grep seitenleiste/sidebar/reiter in docs/user-flows.md @b7a743e1b | 2026-12-13 | read 2, relevant 2 | answered
  - Q-value-02 | repo | grep -rliE "onboarding|erster start|first.run" .scratch docs PRODUCT.md README.md @b7a743e1b | 2026-12-13 | read 0, relevant 0 | no result
  - Q-value-02 | web search | VS Code activity bar views contribution extensions add view containers sidebar scalability | 2026-12-13 | read 1, relevant 1 | answered
  - Q-value-02 | web | https://code.visualstudio.com/api/ux-guidelines/views | 2026-12-13 | read 1, relevant 1 | answered
  - S01 | repo | PRODUCT.md (ganz) @b7a743e1b | 2026-12-13 | read 1, relevant 1 | answered
  - S02 | repo | PRODUCT.md Abschnitte Product Purpose, Positioning, Product Principles @b7a743e1b | 2026-12-13 | read 1, relevant 1 | answered
  - S03 | repo | PRODUCT.md Users, Operating Context @b7a743e1b | 2026-12-13 | read 1, relevant 1 | answered
  - S04 | repo + web | aus Q-value-01 abgeleitet (NN/g, treetesting wiki, userinterviews, tests/e2e/messen) | 2026-12-13 | read 0 zusätzlich, relevant 0 | answered
  - S05 | repo + web | aus Q-value-01 abgeleitet | 2026-12-13 | read 0 zusätzlich, relevant 0 | answered
  - S06 | repo | docs/user-flows.md §16a und Tastentabelle; SidePanel.vue Z. 83; ls tests/e2e/fake | 2026-12-13 | read 2, relevant 2 | answered
  - S07 | repo | wie Q-value-01 (Telemetrie-Suche) | 2026-12-13 | read 0 zusätzlich, relevant 0 | answered
  - S08 | repo + web | PRODUCT.md "Evidence on Hand"; Benchmarks über NN/g, treetesting wiki, userinterviews; measuringu blockiert | 2026-12-13 | read 0 zusätzlich, relevant 0 | answered
  - S09 | repo | git log der Seitenleiste (siehe Q-value-02); Suche nach Nutzerbeschwerden in .scratch (grep seitenleiste in issues ohne Treffer zu Nutzerberichten) | 2026-12-13 | read 0 zusätzlich, relevant 0 | answered
- Sources read: PRODUCT.md, docs/user-flows.md, GLOSSARY.md (Ausschnitte), src/main/adapters/electron/diagnostics.ts, src/renderer/src/components/frame/SidePanel.vue (Ausschnitte), src/shared/contract/app.ts, src/renderer/src/stores/sidebar.ts, tests/e2e/messen/*, .scratch/agent-providers/specs/betrieb.md, .scratch/agent-inbox/spec.md, .scratch/native-agent-sessions/issues/39,40,43,44, git log der Seitenleisten-Komponenten; NN/g Tree Testing, NN/g 5 Users, treetesting wiki (Optimal Workshop), User Interviews First-Click-Guide, VS Code UX Guidelines Views, Frontiers (Ferguson & van Oostendorp 2020).
- Negative results: keine Telemetrie- oder Analytics-Bibliothek in src/ (Suche siehe oben); keine Nutzerdaten, Nutzungsmetriken oder Baselines in PRODUCT.md, docs/ oder .scratch/; keine Onboarding-Spezifikation für die Seitenleiste in .scratch/ oder docs/; keine Nutzerberichte (außer der Aussage des Produktverantwortlichen, E-004) über Orientierungsprobleme; Lostness-Formel (Smith 1996) nicht im Wortlaut erreichbar; SEQ-Benchmark (MeasuringU) nicht erreichbar.
- Stop: answered, 6 Websuchen von 50, 29 Quellen gelesen von 60, ca. 30 Minuten von 40.

## Findings

### VALUE-F01 Keine Telemetrie: Wirkung nur lokal und ohne Datenabfluss messbar
- kind: other
- statement: [fact] Minimap sendet heute keine Nutzungsdaten: der Crash-Reporter läuft mit `uploadToServer: false`, eine Telemetrie-Bibliothek gibt es in `src/` nicht, und die Spezifikationen legen „keine zusätzliche Telemetrie“ bzw. „keine ungefragte Telemetrie“ fest; jede Messung der neuen Seitenleiste muss deshalb über Tests, Prototypen-Sitzungen oder lokale, auf Verlangen laufende Skripte geschehen.
- evidence: VALUE-E02, VALUE-E03, VALUE-E04
- confidence: high
- notes: answers: Q-value-01, S07; Fähigkeit Telemetrie: not-present (repo:src@b7a743e1b, Stand 2026-12-13); Crash-Reporter lokal: implemented-unreleased (main, kein Release-Tag)

### VALUE-F02 Vorbild im Repository: Messungen als E2E-Skript auf Verlangen
- kind: other
- statement: [observation] Das Repository hat bereits Messungen, die keine Prüfungen sind und nur auf Verlangen laufen (`tests/e2e/messen/`: Eingabe-Latenz, Inbox-Last), mit JSON-Ausgabe und Auswerteskript; dieselbe Form eignet sich, um Wege durch die Seitenleiste lokal und ohne Telemetrie zu zählen.
- evidence: VALUE-E05
- confidence: high
- notes: answers: Q-value-01, S07; Fähigkeit E2E-Messungen: implemented-unreleased (repo:tests/e2e/messen@b7a743e1b, 2026-12-13)

### VALUE-F03 Metrik: Schritte je Referenzaufgabe (deterministisch, ohne Nutzer)
- kind: metric
- statement: [recommendation] Für eine feste Liste von Referenzaufgaben (z. B. „Datei X öffnen, während Session Y sichtbar bleibt“, „zu Worktree Z wechseln“, „Session, die dich braucht, öffnen“, „Workflow-Lauf öffnen“) die minimale Zahl von Klicks und Tasten von einem definierten Startzustand aus zählen, alt gegen neu, als E2E-Messskript nach dem Vorbild `tests/e2e/messen/`.
- evidence: VALUE-E05, VALUE-E11
- confidence: medium
- notes: answers: Q-value-01, S04, S07; assumption: A-01 neutral; metric: Schritte je Referenzaufgabe; definition: minimale Zahl von Zeigeraktionen plus Tastenanschlägen vom Startzustand bis zum Ziel, je Aufgabe und gesamt, Maus- und Tastaturweg getrennt; type: outcome; direction: down (oder gleich bei zusätzlichem Platz für neue Bereiche); data_source: would need: Messskript unter tests/e2e/messen/ und Aufgabenliste; baseline: unknown (heute nicht gemessen, aus dem Stand b7a743e1b berechenbar); misst die Effizienz des Wegs, nicht Orientierung oder Auffindbarkeit

### VALUE-F04 Methode: Tree Test der Informationsarchitektur vor dem Clickdummy
- kind: metric
- statement: [recommendation] Die neue Gliederung als reinen Baum (ohne Gestaltung) gegen die heutige testen und Erfolgsrate und Direktheit je Aufgabe vergleichen; NN/g beschreibt genau diese Größen und warnt, dass der Tree Test Layout, visuelle Gestaltung und Interaktion nicht prüft; für eine quantitative Aussage nennt die Optimal-Workshop-Wiki „50 responses per task (the minimum recommended)“, was ein kleines Team ohne Nutzerbasis kaum erreicht, deshalb qualitativ mit wenigen Teilnehmenden.
- evidence: VALUE-E06, VALUE-E08, VALUE-E01
- confidence: medium
- notes: answers: Q-value-01, S04; assumption: A-04 neutral; metric: Tree-Test-Erfolg und Direktheit; definition: Anteil der Teilnehmenden, die je Aufgabe den richtigen Knoten wählen, und Anteil davon ohne Zurückgehen; type: outcome; direction: up; data_source: would need: Tree-Test-Werkzeug oder Papier-/HTML-Baum und Rekrutierung; baseline: unknown; Grenze: die Seitenleiste zeigt mehrere Ebenen gleichzeitig, was ein Tree Test laut NN/g (Mega-Menüs) schlecht abbildet

### VALUE-F05 Metrik: richtiger erster Klick im Clickdummy (Frühindikator)
- kind: metric
- statement: [recommendation] Im Clickdummy je Aufgabe festhalten, ob der erste Klick in die richtige Region der Seitenleiste geht; eine Sekundärquelle (usability.gov, wiedergegeben von User Interviews) nennt 87 % Aufgabenerfolg nach richtigem gegenüber 46 % nach falschem ersten Klick, die Originalstudie war nicht erreichbar, daher nur als Begründung, nicht als Zielwert.
- evidence: VALUE-E09
- confidence: low
- notes: answers: Q-value-01, S05, S08; assumption: A-04 neutral; metric: Quote richtiger erster Klicks; definition: Anteil der Aufgabenversuche, deren erster Klick in der Seitenleiste auf dem Pfad zum Ziel liegt; type: leading; direction: up; data_source: would need: Aufgabenliste und Protokoll (Beobachtung oder Klick-Logging nur im Clickdummy unter .scratch/app-rahmen/prototype/); baseline: unknown; lesbar sofort nach der Prototypen-Sitzung

### VALUE-F06 Methode: aufgabenbasierter Usability-Test mit wenigen Teilnehmenden
- kind: metric
- statement: [recommendation] Moderierter Test mit etwa fünf Personen aus der Zielgruppe, iterativ wiederholt (Nielsen: fünf Nutzer finden laut seinem Modell rund 85 % der Probleme, bei getrennten Nutzergruppen 3–4 je Gruppe), gemessen: Aufgabenerfolg, Zeit, Fehlklicks/Umwege und eine Einzelfrage zur Schwierigkeit nach jeder Aufgabe; Zeiten aus fünf Sitzungen taugen nicht für Statistik, nur Erfolg und beobachtete Probleme.
- evidence: VALUE-E07, VALUE-E06
- confidence: medium
- notes: answers: Q-value-01, S04, S05; assumption: A-01 neutral; metric: Aufgabenerfolg und Umwege je Aufgabe; definition: Aufgabe ohne Hilfe gelöst (ja/nein) und Zahl der Klicks außerhalb des minimalen Pfads; type: outcome; direction: success up, Umwege down; data_source: would need: Testskript, Teilnehmende, Bildschirmaufnahme lokal; baseline: unknown; Nielsens Modell setzt vergleichbare Nutzer voraus (Quelle 2000, methodisch, nicht schnelllebig)

### VALUE-F07 Rekrutierung ist der Engpass jeder nutzerbasierten Messung
- kind: other
- statement: [fact] PRODUCT.md nennt „No known users besides the owner, no testimonials, no customers, no metrics“; Tree Test, First-Click und Usability-Test (VALUE-F04 bis VALUE-F06) brauchen deshalb Teilnehmende außerhalb des Projekts, während die Schrittzählung (VALUE-F03) ohne Nutzer auskommt.
- evidence: VALUE-E01
- confidence: high
- notes: answers: Q-value-01, S07, S08

### VALUE-F08 Nutzerwert ist nicht belegt
- kind: value
- statement: [unknown] Ob die neue Seitenleiste Nutzern Zeit spart, Fehlgriffe vermeidet oder Orientierung gibt, ist ohne Nutzerbeleg; vorhanden ist nur die Aussage des Produktverantwortlichen aus eigener Erfahrung (E-004).
- evidence: none
- confidence: unknown
- notes: answers: S01, Q-value-02; searched: PRODUCT.md, docs/, .scratch/ (grep seitenleiste, onboarding, Nutzer), 2026-12-13, no relevant result; assumption: A-01 untested; E-004 ist Stakeholder-Aussage, kein Nutzerbeleg

### VALUE-F09 Bisher brachte jeder neue Bereich einen Reiter oder eine Zeile
- kind: value
- statement: [observation] Seit dem ersten Commit von SidePanel.vue am 2026-12-09 kamen in vier Tagen der Reiter Worktrees (2026-12-10, worktree-management/09), der Reiter Studio (2026-12-12, design-studio/08) und die Zeile Workflows (2026-12-12, workflows/06) hinzu; die beiden Dateien SidePanel.vue und SidebarViews.vue hatten bis b7a743e1b 42 Commits.
- evidence: VALUE-E10, E-001, E-003
- confidence: high
- notes: answers: Q-value-02, S09; assumption: A-07 supports; related: VALUE-F11; Studio-Reiter und Workflows-Zeile: in-development (Feature-Branch, Stand 2026-12-13), Worktrees-Reiter: implemented-unreleased (main)

### VALUE-F10 Sonderfälle je Reiter im Code
- kind: value
- statement: [observation] SidePanel.vue verzweigt je Reiter: „Alle zuklappen“ und „reveal“ per if/else nach `explorer`/`sessions`, eine eigene Prüfung `withoutShortcut` für `worktrees` und `studio` (nur Explorer und Sessions haben Tasten), je Reiter ein eigener `v-show`-Block, und der Seitenleisten-Store hat eine Sonderregel, nach der das Studio die linke Seitenleiste unter 1440 px einklappt; [inference] eine Gliederung, in der neue Bereiche einen gemeinsamen Platz mit einheitlichem Vertrag bekommen, würde diese Verzweigungen ersetzen, das ist aber unbelegt, bis ein Entwurf vorliegt.
- evidence: VALUE-E11, E-005
- confidence: medium
- notes: answers: Q-value-02; assumption: A-07 supports; assumption: A-05 neutral; Messgröße siehe VALUE-F12

### VALUE-F11 Geplante neue Bereiche zielen auf die „Begleitfläche“, nicht auf die linke Seitenleiste
- kind: value
- statement: [observation] Die am 2026-12-13 geplanten Tickets M16/M17 legen die PR-Übersicht (native-agent-sessions/40) und laufende Dienste (native-agent-sessions/44) in „die bestehende Begleitfläche“; der Begriff steht nicht in GLOSSARY.md; [inference] der Druck neuer Bereiche auf die linke Seitenleiste ist damit kleiner als das Muster aus VALUE-F09 nahelegt, falls die Begleitfläche die rechte Seitenleiste ist.
- evidence: VALUE-E12
- confidence: medium
- notes: answers: Q-value-02, S09; assumption: A-07 contradicts; assumption: A-08 supports; contradicts: VALUE-F09; Tickets: planned (needs-triage, Stand 2026-12-13); welche Fläche „Begleitfläche“ meint, ist offen

### VALUE-F12 Metrik: Einträge der obersten Ebene und neue Bereiche ohne neuen Reiter
- kind: metric
- statement: [recommendation] Strukturkennzahl aus dem Code: Zahl der Reiter und Zeilen der obersten Ebene der linken Seitenleiste sowie, je neu hinzukommendem Bereich, ob er ohne neuen Reiter und ohne neue Sonderverzweigung in SidePanel/Store eingebaut wurde.
- evidence: VALUE-E10, VALUE-E11, E-001, E-002, E-003
- confidence: high
- notes: answers: Q-value-02, S04; assumption: A-07 neutral; metric: Einträge oberster Ebene und Erweiterung ohne Sonderfall; definition: Zahl der Reiter plus Navigationszeilen; je neuem Bereich ja/nein „ohne neuen Reiter und ohne neue Reiter-Verzweigung“; type: outcome; direction: Einträge gleich oder kleiner bei wachsender Zahl der Bereiche, Quote „ohne Sonderfall“ up; data_source: existing: repo (SIDEBAR_TABS in src/shared/contract/app.ts, SidebarViews.vue, git log); baseline: 4 Reiter plus 5 Zeilen auf dem Feature-Branch @b7a743e1b (E-001, E-002), 3 Reiter plus 4 Zeilen auf main @abb81a62a (E-003), Stand 2026-12-13

### VALUE-F13 Einarbeitung: Doku weicht schon heute vom Code ab
- kind: value
- statement: [observation] docs/user-flows.md §16a beschreibt die Seitenleiste mit dem Umschalter „Explorer | Sessions“ und Tasten nur für diese zwei Reiter, der Code hat vier Reiter; [unknown] ob eine neue Gliederung das Einarbeiten neuer Nutzer erleichtert, ist ohne Nutzer und ohne Onboarding-Spezifikation nicht belegbar.
- evidence: VALUE-E13, VALUE-E11
- confidence: medium
- notes: answers: Q-value-02, S01; assumption: A-07 neutral; keine Onboarding-Spezifikation gefunden (Suche siehe Negative results)

### VALUE-F14 Geschäftswert nur als Ableitung aus den Produktprinzipien
- kind: value
- statement: [inference] PRODUCT.md misst Erfolg daran, dass ein Entwickler „sees at once what needs them“ und alles in „one picture“ hat; eine Seitenleiste, die Orte und Objekte ohne verdeckte Reiter zeigt, zahlt auf diese Positionierung ein; Gewinnung, Bindung oder Umsatz sind nicht messbar, da es außer dem Eigentümer keine bekannten Nutzer gibt.
- evidence: VALUE-E01
- confidence: low
- notes: answers: S02, Q-value-02; assumption: A-02 neutral

### VALUE-F15 Segment: Wert am größten bei vielen parallelen Sessions und Worktrees
- kind: segment
- statement: [inference] PRODUCT.md beschreibt den Arbeitsalltag mit „several agent sessions in parallel, often for many hours a day“ und Wechseln zwischen Kacheln, Dateien, Specs und Board; der Wert einer neuen Gliederung dürfte dort am größten sein, wo Sessions, Worktrees und Dateien gleichzeitig gebraucht werden, und klein bei einer einzelnen Session ohne Worktree; Nutzerbelege dafür fehlen.
- evidence: VALUE-E01, E-004
- confidence: low
- notes: answers: S03; assumption: A-03 untested; assumption: A-02 untested

### VALUE-F16 Leitplanken: Tastaturwege, Prüfungen, Codegrenzen
- kind: metric
- statement: [recommendation] Leitplanken, die nicht schlechter werden dürfen: (1) Zahl der Orte der Seitenleiste mit eigener Taste (heute nur Explorer und Sessions, Cmd/Ctrl+Shift+E und +S) und Erreichbarkeit jedes Ortes per Tastatur; (2) die vorhandenen E2E-Tests der Seitenleiste und des Session-Baums (tests/e2e/fake/22-session-baum, 22b, 15-tastatur) bleiben grün; (3) Status bleibt als Wort sichtbar; (4) `npm run quality:change` meldet keinen neuen Befund.
- evidence: VALUE-E11, VALUE-E13, VALUE-E14
- confidence: medium
- notes: answers: S06; assumption: A-06 neutral; assumption: A-09 neutral; metric: Tastaturerreichbarkeit und Prüfungen; definition: Zahl der Orte mit direkter Taste, Anteil der Orte per Tastatur erreichbar, Status der genannten E2E-Tests, neue fallow-Befunde; type: guardrail; direction: nicht sinken bzw. 0 neue Befunde; data_source: existing: docs/user-flows.md Tastentabelle, tests/e2e/fake, npm run check, npm run quality:change; baseline: 2 Orte mit eigener Taste von 4 Reitern @b7a743e1b (VALUE-E11), Rest unknown

### VALUE-F17 Baselines und Benchmarks fehlen
- kind: metric
- statement: [unknown] Für Erfolgsrate, Zeit, Fehlklicks oder Schritte der heutigen Seitenleiste gibt es keine Messwerte; ein veröffentlichter Benchmark für vergleichbare Seitenleisten in Entwicklerwerkzeugen wurde nicht gefunden; der SEQ-Benchmark von MeasuringU war nicht erreichbar.
- evidence: none
- confidence: unknown
- notes: answers: S08; searched: PRODUCT.md, docs/, .scratch/, tests/e2e/messen (repo @b7a743e1b); measuringu.com (403), Springer (Anmeldung), Websuchen zu Tree-Test-Teilnehmerzahl, First-Click, Lostness, 2026-12-13, no relevant result

### VALUE-F18 Kosten des Nichtstuns sind nicht durch Nutzer belegt
- kind: value
- statement: [unknown] Ob ohne Neugestaltung Nutzer abspringen oder Umwege bleiben, ist ohne Nutzerdaten unbekannt; belegt ist nur das Wachstum der Seitenleiste je Feature (VALUE-F09), das ohne Gegenmaßnahme weiterlaufen dürfte, solange neue Bereiche links landen.
- evidence: none
- confidence: unknown
- notes: answers: S09; searched: .scratch/**/issues (Seitenleiste, Nutzerberichte), PRODUCT.md, docs/, 2026-12-13, no relevant result; related: VALUE-F09, VALUE-F11

### VALUE-F19 Vorbild VS Code: wenige Container, Bereiche als Views darin
- kind: prior-art
- statement: [fact] Die UX-Richtlinien von VS Code lassen Erweiterungen eigene View Container in der Activity Bar/Primary Sidebar anlegen und raten „Keep the number of Views to a minimum“ sowie „Limit the number of Views created as other extensions can contribute in the same View Container“; ein festes Gerüst mit Plätzen für neue Bereiche ist damit ein erprobter Kandidat für A-07, zugleich zeigt die Richtlinie, dass auch dieses Muster Wachstum begrenzen muss.
- evidence: VALUE-E14
- confidence: medium
- notes: answers: Q-value-02; assumption: A-07 supports; VS Code View Container: available (Richtlinie Stand 2026-12-09); nur eine Quelle, Herstellerdoku

## Evidence candidates

### VALUE-E01
- title: PRODUCT.md: Nutzer, Erfolgskriterium, Prinzipien und fehlende Nutzerbelege
- source_url: repo:PRODUCT.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:PRODUCT.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "No known users besides the owner, no testimonials, no customers, no metrics. Future work must not invent any." — "Success means a developer sees at once what needs them, whether a session or a ticket, picks up exactly there" — "runs several agent sessions in parallel, often for many hours a day" — Prinzip 1 "files, documentation, backlog and sessions belong to one picture".
- interpretation: Es gibt weder Nutzer noch Metriken als Baseline; der Produktwert ist als Prinzip formuliert, nicht gemessen.
- limitations: Produktdokument des Eigentümers; beschreibt Absicht, nicht beobachtetes Verhalten. published = Datum des inspizierten Commits.

### VALUE-E02
- title: Diagnose: Crash-Reporter ohne Upload, keine Telemetrie im Code
- source_url: repo:src/main/adapters/electron/diagnostics.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/main/adapters/electron/diagnostics.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 50: "crashReporter.start({ uploadToServer: false })". Geprüft: grep -rniE "telemetr|analytics|tracking|sentry|posthog|crash.?report" über src/, PRODUCT.md, README.md, docs/, package.json @b7a743e1b am 2026-12-13: Treffer nur Crash-Reporter (lokal), ein Kommentar zu `TelemetrySafeError` und Zeiger-Tracking im Canvas; keine Telemetrie- oder Analytics-Bibliothek.
- interpretation: Minimap erhebt keine Nutzungsdaten; Messung der Navigation braucht andere Wege.
- limitations: Textsuche; eine Telemetrie unter anderem Namen wäre nicht erfasst. Stand Feature-Branch.

### VALUE-E03
- title: Spezifikation Agent-Provider Betrieb: keine zusätzliche Telemetrie
- source_url: repo:.scratch/agent-providers/specs/betrieb.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-providers/specs/betrieb.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 5: "Q117 · Lokal — Kein eigenes Onlinekonto oder Backend, keine zusätzliche Telemetrie oder Cloud-Synchronisierung als Vorgabe."
- interpretation: Festgelegte Produktvorgabe gegen Telemetrie.
- limitations: Spezifikation eines anderen Bereichs; gilt sinngemäß fürs Produkt, nicht ausdrücklich für die Seitenleiste.

### VALUE-E04
- title: Spezifikation Agent-Inbox: keine ungefragte Telemetrie, lokale Messwerte
- source_url: repo:.scratch/agent-inbox/spec.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/spec.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 525: "Keine ungefragte Telemetrie. Lokale Messwerte: Dispatch-Latenz, Queue-Alter, erfolgreiche/fehlgeschlagene Runs, ..."
- interpretation: Muster im Projekt: lokale Messwerte statt Telemetrie.
- limitations: Spezifikation eines anderen Bereichs.

### VALUE-E05
- title: E2E-Messungen auf Verlangen (tests/e2e/messen)
- source_url: repo:tests/e2e/messen/eingabe-latenz.e2e.mjs@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:tests/e2e/messen/eingabe-latenz.e2e.mjs@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 1–5: "Messung, keine Prüfung (terminal/62): Wie lange es von der Taste bis zum gemalten Zeichen dauert ... Läuft nur auf Verlangen: `node tests/e2e/run.mjs --stage=latenz` ... Je Block eine Zeile JSON ... auswerten mit `node scripts/measure/latenz-auswerten.mjs <Datei>`." Daneben tests/e2e/messen/inbox/agent-inbox-ansichten.e2e.mjs und agent-inbox-last.e2e.mjs.
- interpretation: Vorhandenes Muster für lokale, reproduzierbare Messungen ohne Datenabfluss.
- limitations: Misst Latenz und Last, keine Navigationswege; published = letzter Commit der Datei.

### VALUE-E06
- title: NN/g: Tree Testing
- source_url: https://www.nngroup.com/articles/tree-testing/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2023-08-06
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://nngroup.com/articles/tree-testing/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Tree Test zeigt, ob Nutzer die „correct“ Antwort finden, und "whether users bounced around trying a few categories before making a choice or went *directly* to their selection (a measure called directness)"; qualitatives Testen "requires only a few participants", quantitatives "a larger sample size"; prüft nicht visuelle Gestaltung, Layout, Interaktion und schlecht Mega-Menüs, die mehrere Unterkategorien zugleich zeigen.
- interpretation: Geeignet für die Gliederung, nicht für die Darstellung der Seitenleiste.
- limitations: Methodenartikel, zuletzt geprüft 2026-08-19; über WebFetch-Zusammenfassung gelesen.

### VALUE-E07
- title: NN/g: Why You Only Need to Test with 5 Users
- source_url: https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2000-03-18
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://nngroup.com/articles/why-you-only-need-to-test-with-5-users/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "The best results come from testing no more than 5 users and running as many small tests as you can afford." Ein Nutzer findet im Mittel L = 31 % der Probleme; nach fünf rund 85 %; bei unterschiedlichen Gruppen 3–4 je Gruppe bei zwei Gruppen.
- interpretation: Kleine, wiederholte qualitative Tests passen zu einem kleinen Team.
- limitations: Älteres Modell, umstritten für komplexe Software; Methode, kein schnelllebiger Befund.

### VALUE-E08
- title: Tree Testing for Websites (Optimal Workshop Wiki): How many participants?
- source_url: https://treetesting.atlassian.net/wiki/spaces/TTFW/pages/1310747/How+many+participants
- source_type: first-party-docs
- publisher: Optimal Workshop (Wiki eines Beraters)
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://treetesting.atlassian.net/wiki/spaces/TTFW/pages/1310747/How+many+participants
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Aim for about 50 participants per user group"; "50 responses per task (the minimum recommended)"; bei 30 je Gruppe zeigen sich Muster, kleine Effekte sind schwer zu deuten.
- interpretation: Quantitativer Tree Test übersteigt die Reichweite eines Projekts ohne Nutzerbasis.
- limitations: Praxisempfehlung, keine Studie; Datum unbekannt.

### VALUE-E09
- title: User Interviews Field Guide: First Click Testing
- source_url: https://www.userinterviews.com/ux-research-field-guide-chapter/first-click-testing
- source_type: independent-review
- publisher: User Interviews
- published: 2025-11-01
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://usability.gov/how-to-and-tools/methods/first-click-testing.html
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "Participants who click down the right path on the first click will achieve task success 87% of the time", sonst "tend to only complete their task 46% of the time" (Quelle laut Artikel: usability.gov); "50+ completed first-click tests should give you the most reliable data."
- interpretation: Der erste Klick sagt den Aufgabenerfolg voraus und ist ein früher Indikator im Prototyp.
- limitations: Sekundärquelle; Originalstudie (Springer) hinter Anmeldung nicht erreichbar; Webseiten-Kontext, nicht Desktop-Seitenleiste. origin_key auf die genannte Ursprungsquelle gesetzt, die selbst nicht gelesen wurde.

### VALUE-E10
- title: Git-Historie von SidePanel.vue und SidebarViews.vue
- source_url: repo:src/renderer/src/components/frame/SidePanel.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidePanel.vue@b7a743e1b#git-log
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `git log -- SidePanel.vue SidebarViews.vue`: 42 Commits; erster Commit von SidePanel.vue 6da5bbe60 am 2026-12-09; 30a4e1a61 2026-12-10 "worktree-management/09: Reiter „Worktrees“ ..."; cb42120ce 2026-12-12 "design-studio/08: Reiter „Studio“ ..."; 4bdbb3af5 2026-12-12 "workflows/06: Workflow-Bibliothek und Neuanlage im Hauptbereich öffnen".
- interpretation: Jeder neue Bereich hat die Seitenleiste bisher um einen Reiter oder eine Zeile erweitert, in kurzer Folge.
- limitations: Commit-Betreffs, kein Diff-Inhalt geprüft; Zeitraum kurz (5 Tage).

### VALUE-E11
- title: SidePanel.vue und Store: Verzweigungen je Reiter, Tasten nur für zwei Reiter
- source_url: repo:src/renderer/src/components/frame/SidePanel.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidePanel.vue@b7a743e1b
- duplicate_of: E-001
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 83 "const withoutShortcut = (one: SidebarTab): one is 'worktrees' | 'studio' => one === 'worktrees' || one === 'studio'"; Z. 110–111 "if (tab.value === 'explorer') explorer.collapseAll() / else if (tab.value === 'sessions') sessionTree.value?.collapseAll()"; Z. 116 reveal nur für 'sessions'; Z. 150, 171, 207, 216 je ein `v-show="tab === '…'"`; src/renderer/src/stores/sidebar.ts Z. 24–27 Studio klappt die linke Seitenleiste ein (design-studio/16); src/renderer/src/frame/go-commands.ts Z. 21 `tab: 'explorer' | 'sessions'`.
- interpretation: Jeder Reiter bringt eigene Sonderfälle in Komponente, Store und Befehle.
- limitations: Gleiche Datei wie E-001 (daher duplicate_of), hier mit Blick auf Sonderfälle; zählt keine Wartungskosten.

### VALUE-E12
- title: Geplante Tickets M16/M17: PR-Übersicht und Dienste in der Begleitfläche
- source_url: tracker:native-agent-sessions/40
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: tracker:native-agent-sessions/40
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: 40: "Die GitHub-Anbindung aus Ticket 23 um eine projektbezogene PR-Übersicht in der bestehenden Begleitfläche ergänzen." 44: "Server, Testläufe und weitere Dienste über die vorhandene Terminalverwaltung starten und in der Begleitfläche verfolgen." Beide Status needs-triage (Commit 529be81fb, 2026-12-13). "Begleitfläche" ohne Treffer in GLOSSARY.md.
- interpretation: Neue Bereiche sind nicht zwingend für die linke Seitenleiste geplant.
- limitations: Geplant, nicht entschieden; Bedeutung von „Begleitfläche“ ungeklärt.

### VALUE-E13
- title: docs/user-flows.md §16a: Seitenleiste mit zwei Reitern beschrieben
- source_url: repo:docs/user-flows.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/user-flows.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 255: "Oben in der Seitenleiste schaltet **Explorer | Sessions** zwischen Datei-Baum und Session-Baum um"; Z. 376–377: Cmd+Shift+E öffnet Explorer, Cmd+Shift+S Sessions; kein Eintrag für Worktrees oder Studio.
- interpretation: Doku und Code laufen bei der Seitenleiste auseinander; Indiz für Pflegeaufwand bei jedem neuen Reiter.
- limitations: Doku kann absichtlich nachgezogen werden; kein Beleg für Nutzerverwirrung.

### VALUE-E14
- title: VS Code UX Guidelines: Views
- source_url: https://code.visualstudio.com/api/ux-guidelines/views
- source_type: first-party-docs
- publisher: Microsoft (VS Code)
- published: 2026-12-09
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/api/ux-guidelines/views
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Extensions can contribute custom View Containers to the Activity Bar/Primary Sidebar or to the Panel." "Limit the number of Views created as other extensions can contribute in the same View Container." Do: "Keep the number of Views to a minimum".
- interpretation: Etabliertes Muster: festes Gerüst mit Plätzen für neue Bereiche, begrenzt durch Richtlinien.
- limitations: Richtlinie für Erweiterungsautoren, kein Wirkungsnachweis.

## Assumptions spotted
- [hypothesis] A-01: Vermischte Navigation und Bäume kosten Orientierung und Zeit - untested by VALUE-F08, VALUE-F03, VALUE-F06
- [hypothesis] A-02: Reiter verbergen gleichzeitig gebrauchte Inhalte - untested by VALUE-F14, VALUE-F15
- [hypothesis] A-03: Seitenleiste wird mit vielen Sessions/Features/Worktrees unhandlich - untested by VALUE-F15
- [hypothesis] A-04: Trennung fester Orte von kontextabhängigem Inhalt ist verständlicher als Reiter - untested by VALUE-F04, VALUE-F05
- [hypothesis] A-05: Umbau nur im Renderer plus Migration der Einstellungen - untested by VALUE-F10
- [hypothesis] A-06: Tastatur, Screenreader, Schublade und Einklappen bleiben mindestens gleich gut - untested by VALUE-F16
- [hypothesis] A-07: Neue Struktur nimmt künftige Bereiche ohne neue Reiter oder Zeilen auf - supported by VALUE-F09, VALUE-F10, VALUE-F19; contradicted by VALUE-F11
- [hypothesis] A-08: Rechte Seitenleiste, Titelzeile oder Statusleiste können Teile übernehmen - supported by VALUE-F11
- [hypothesis] A-09: „Ruhig statt aufdringlich“ und „Status auch als Wort“ bleiben erhalten - untested by VALUE-F16
- [hypothesis] new: Die Wirkung der Seitenleiste lässt sich ohne Telemetrie hinreichend über Schrittzählung und kleine Prototypentests belegen - kind: viability - importance: high - evidence: some
- [hypothesis] new: Es lassen sich Teilnehmende außerhalb des Eigentümers für Tests der Seitenleiste gewinnen - kind: feasibility - importance: high - evidence: none
- [hypothesis] new: Die „Begleitfläche“ der geplanten M16/M17-Tickets ist die rechte Seitenleiste - kind: feasibility - importance: medium - evidence: none

## Open questions
- Wie viele Schritte brauchen die Referenzaufgaben heute (Baseline)? - would be answered by: Messskript nach tests/e2e/messen/ gegen b7a743e1b
- Woher kommen Teilnehmende für Tree Test, First-Click und Usability-Test? - would be answered by: Rückfrage beim Produktverantwortlichen, Aufruf im öffentlichen Repository
- Was meint „Begleitfläche“ in native-agent-sessions/40 und /44, und welche künftigen Bereiche landen links? - would be answered by: Rückfrage beim Produktverantwortlichen, Klärung im GLOSSARY.md
- Wie lauten die Originalzahlen der First-Click-Studie (Bailey/Wolfson) und der SEQ-Benchmark? - would be answered by: Springer-Kapitel 10.1007/978-3-642-02806-9_1 mit Zugang, measuringu.com
- Erleichtert eine neue Gliederung die Einarbeitung? - would be answered by: Erstnutzer-Test mit dem Clickdummy (Aufgaben ohne Einführung)

## Sources unavailable
- https://link.springer.com/content/pdf/10.1007/978-3-642-02806-9_1.pdf: blocked (Weiterleitung zur Anmeldung)
- https://measuringu.com/evolution-of-seq: blocked (HTTP 403)
- https://measuringu.com/single-question/: blocked (HTTP 403)
- Smith (1996), Towards a practical measure of hypertext usability, Interacting with Computers 8: paywalled, nicht versucht; Formel auf Frontiers nicht im Text
