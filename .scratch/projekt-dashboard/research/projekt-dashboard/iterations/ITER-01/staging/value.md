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
- Questions: Q-value-01, Q-value-02, Q-value-03, Q-value-04, S01 (mit Q-value-01), S02, S03, S04, S05, S06, S07, S08, S09
- Queries:
  - Q-value-01 | repo | src/renderer/src/components/agent-inbox/InboxOverview.vue, src/renderer/src/components/sessions/OverviewTop.vue gelesen | 2026-12-14 | read 2, relevant 2 | answered
  - Q-value-01 | repo | grep -rn -iE "Rückkehr" .scratch/agent-inbox --include=*.md; .scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md gelesen; git merge-base --is-ancestor 5cae36932 HEAD | 2026-12-14 | read 2, relevant 2 | answered
  - Q-value-01 | repo | grep -n -i "dashboard" .scratch/agent-inbox/spec.md; sed -n 385,392p .scratch/agent-inbox/spec.md | 2026-12-14 | read 1, relevant 1 | answered
  - Q-value-01 | web | WebSearch "dashboard as home page usability research "dashboards" users ignore start page Nielsen Norman" | 2026-12-14 | read 0, relevant 0 | no result
  - Q-value-01 | web | WebFetch https://www.oracle.com/webfolder/ux/middleware/alta/patterns/HomePage.html | 2026-12-14 | read 0, relevant 0 | blocked
  - Q-value-01 | web | WebSearch "Parnin Rugaber resumption strategies interrupted programming tasks study findings" | 2026-12-14 | read 2, relevant 2 | answered
  - Q-value-01 | web | WebFetch https://sites.cc.gatech.edu/reverse/repository/resumptionstrategies.pdf (Text per pdftotext) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-value-01 | web | WebFetch https://www.microsoft.com/en-us/research/publication/evaluating-cues-for-resuming-interrupted-programming-tasks/ (zweimal) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-value-01 | web | WebSearch "running multiple Claude Code agents in parallel "lose track" which session needs input dashboard" | 2026-12-14 | read 3, relevant 3 | answered
  - Q-value-01 | web | WebFetch https://code.claude.com/docs/en/agent-view.md (Zeichen 0 bis 100000) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-value-01 | web | WebFetch https://blog.marcnuri.com/ai-coding-agent-dashboard | 2026-12-14 | read 1, relevant 1 | answered
  - Q-value-01 | web | WebFetch https://dev.to/stravukarl/what-actually-breaks-when-you-run-5-claude-code-agents-in-parallel-1lbd | 2026-12-14 | read 1, relevant 1 | answered
  - Q-value-01 | web | WebFetch https://towardsdatascience.com/how-to-effectively-run-many-claude-code-sessions-in-parallel/ | 2026-12-14 | read 0, relevant 0 | blocked
  - Q-value-01 | web (disconfirming) | WebSearch "VS Code "workbench.startupEditor" disable welcome page restore last session github issue" | 2026-12-14 | read 0, relevant 1 | answered
  - Q-value-01 | web (disconfirming) | WebFetch https://code.visualstudio.com/docs/getstarted/settings; https://code.visualstudio.com/docs/reference/default-settings | 2026-12-14 | read 2, relevant 0 | no result
  - Q-value-01 | web (disconfirming) | WebFetch https://raw.githubusercontent.com/microsoft/vscode/main/src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStarted.contribution.ts | 2026-12-14 | read 1, relevant 1 | answered
  - Q-value-01 | web (disconfirming) | WebSearch "JetBrains welcome screen "reopen projects on startup" setting documentation"; WebFetch https://www.jetbrains.com/help/idea/system-settings.html | 2026-12-14 | read 1, relevant 1 | answered
  - Q-value-02 | repo | grep -rliE "telemetry|analytics|posthog|sentry|mixpanel|crashReporter" src package.json docs/adr | 2026-12-14 | read 4, relevant 1 | answered
  - Q-value-02 | repo | grep -rn -iE "telemetr|analytics|tracking" PRODUCT.md README.md docs/architecture.md | 2026-12-14 | read 0, relevant 0 | no result
  - Q-value-02 | repo | src/main/adapters/electron/diagnostics.ts, src/shared/util/timing.ts gelesen | 2026-12-14 | read 2, relevant 2 | answered
  - Q-value-02 | repo | grep -rn -iE "lastSeen|last_seen|seenAt|lastVisit|lastOpened" src --include=*.ts; grep -rn -iE "openedAt|recent.*(at|time)|lastUsed|unread" src/main --include=*.ts | 2026-12-14 | read 0, relevant 0 | no result
  - Q-value-02 | repo | .scratch/agent-inbox/research/agent-inbox/lastmessung.md; .scratch/release/issues/07-probe-mit-externen-nutzern.md; .scratch/setup-onboarding/spec.md | 2026-12-14 | read 3, relevant 2 | answered
  - Q-value-03 | repo | grep -n -iE "screenshot|png" README.md; ls docs/screenshots; sed -n 95,135p README.md | 2026-12-14 | read 1, relevant 1 | answered
  - Q-value-03 | web | WebSearch "README screenshots effect on GitHub repository stars adoption study" | 2026-12-14 | read 2, relevant 2 | answered
  - Q-value-03 | web | WebFetch https://arxiv.org/abs/2206.10772v1 | 2026-12-14 | read 1, relevant 1 | answered
  - Q-value-03 | web | WebFetch https://enoei.github.io/papers/liu2022readme.pdf (Text per pdftotext) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-value-04 | repo | git log --since=2026-11-14 --until=2026-12-14 --oneline -- <Ordner> | wc -l, für src/renderer/src/components/{start,sessions,workflow,agent-inbox} und src/renderer/src/stores | 2026-12-14 | read 5, relevant 5 | answered
  - Q-value-04 | repo | Status- und stage-Zeilen aller Tickets unter .scratch/{agent-inbox,suche,worktree-management}/issues/ | 2026-12-14 | read 84, relevant 84 | answered
  - S02 | repo | PRODUCT.md (Product Purpose, Positioning, Evidence on Hand) | 2026-12-14 | read 1, relevant 1 | answered
  - S03 | repo | PRODUCT.md (Users, Operating Context) | 2026-12-14 | read 1, relevant 1 | answered
  - S08 | web | siehe Q-value-01 NN/g-Suche und Q-value-03-Suchen; keine veröffentlichten Benchmarks für Dashboards als Startansicht gefunden | 2026-12-14 | read 0, relevant 0 | no result
  - S09 | repo, web | E-001, Agent View (siehe Q-value-01) | 2026-12-14 | read 0, relevant 2 | answered
- Sources read: PRODUCT.md, README.md, Evidence-Register (E-001 bis E-009), InboxOverview.vue, OverviewTop.vue, diagnostics.ts, timing.ts, Ticket agent-inbox/46, agent-inbox/spec.md (Abschnitt 7.1), agent-inbox lastmessung.md, release/07, setup-onboarding/spec.md, Status aller Tickets in drei Bereichen, git log; Parnin & Rugaber (PDF), DeLine & Parnin (Publikationsseite Microsoft Research), Venigalla & Chimalakonda (arXiv), Liu, Noei & Lyons (Preprint-PDF), VS Code Quelltext (main), IntelliJ IDEA 2026.3 Hilfe, Claude Code Agent View Doku, zwei Praktikerbeiträge.
- Negative results: keine Telemetrie- oder Analytics-Bibliothek in src/package.json/docs/adr gefunden (Suchbegriffe oben); keine gespeicherte „zuletzt gesehen“-Zeit je Ordner gefunden (Suchbegriffe oben); keine NN/g- oder sonstige Studie zu Dashboards als Startansicht und ob Nutzer sie überspringen; keine Studie, die Screenshots eines Dashboards als Ursache für Adoption eines OSS-Entwicklerwerkzeugs zeigt; keine Baselines für Wiedereinstiegszeit in Minimap.
- Stop: answered, 7 Websuchen und 14 Webabrufe von 50 Suchen, rund 35 gelesene Quellen von 60, etwa 35 von 40 Minuten.

## Findings

### VALUE-F01 Wert der Ebene Projekt liegt im Wiedereinstieg nach Unterbrechung
- kind: value
- statement: [inference] Der Nutzerwert eines Projekt-Dashboards liegt am ehesten beim Wiedereinstieg nach einer Pause („was ist passiert, wo mache ich weiter“): Studien zu unterbrochener Programmierarbeit zeigen, dass Wiedereinstieg selten sofort gelingt und dass automatische Hinweise auf die letzte Aktivität den Erfolg gegenüber Notizen verbessern. Ob das auf das Beaufsichtigen von Agenten übertragbar ist, ist ungeprüft.
- evidence: VALUE-E13, VALUE-E14, E-001
- confidence: low
- notes: answers: Q-value-01, S01; assumption: A-01 supports; assumption: A-02 supports; Quellen betreffen Einzelentwickler in IDEs (Daten aus Visual Studio und Eclipse), nicht Agenten-Sessions; kein Minimap-Nutzer hat das Problem bestätigt, E-001 nennt keine Nutzer außer dem Eigentümer.

### VALUE-F02 „Was dich braucht“ ist im Umgebungsfenster bereits mehrfach bedient
- kind: value
- statement: [observation] „Wo werde ich gebraucht“ zeigt Minimap heute schon an mehreren Stellen: Zähler je Status über dem Raster (implemented-unreleased, repo:OverviewTop.vue@1686c0e, 2026-12-14), die braucht-dich-Zahl an „Features“ in der Seitenleiste (E-003), die Hervorhebung auf der Startseite (E-002) und die Rückkehrübersicht der Inbox mit den Zählern braucht dich, ungelesen, läuft, gescheitert (implemented-unreleased, auf HEAD, Ticket in stage verify; repo:InboxOverview.vue@1686c0e, 2026-12-14). Der Mehrwert eines Dashboards für „braucht dich“ allein ist darum klein; offen bleibt „was sich seit dem letzten Blick geändert hat“ an Tickets, Dateien, Commits und Worktrees, das keine dieser Ansichten zeigt.
- evidence: VALUE-E01, VALUE-E02, VALUE-E03, E-002, E-003
- confidence: medium
- notes: answers: Q-value-01; assumption: A-02 supports; Hinweis an den Lead: das Paket führt die Rückkehrübersicht als in-development, im Code steht sie bereits auf HEAD (implemented-unreleased, ungeprüft im Fenster).

### VALUE-F03 Günstigere Alternative: Rückkehrübersicht erweitern statt neue Hauptansicht
- kind: value
- statement: [inference] Die günstigste Variante mit dem größten Teil des Werts ist eine Rückkehrzusammenfassung, die die vorhandene schließbare Leiste der Inbox (vier Zähler, ohne Modellaufruf) um Tickets in Nachprüfen, beendete Agenten und Änderungen an Dateien, Commits und Worktrees erweitert, oder eine gleichartige Leiste über dem Raster. Sie verdrängt den häufigsten Weg nicht und verdoppelt keine Ansicht; ein volles Dashboard als erste Ansicht bringt darüber hinaus vor allem Sprungziele und Querverweise (Ticket ↔ Session ↔ Worktree), deren Wert unbelegt ist.
- evidence: VALUE-E01, VALUE-E02, VALUE-E07, VALUE-E14
- confidence: low
- notes: answers: Q-value-01; assumption: A-02 supports; assumption: A-06 neutral; Kandidaten: (1) Raster verbessern, (2) nur Rückkehrzusammenfassung, (3) Inbox-Rückkehrübersicht erweitern, (4) Dashboard als erste Ansicht; Wert der Varianten nicht gemessen, nur aus Abdeckung abgeleitet.

### VALUE-F04 Ebene Startseite: Bedarf nach „einer Sicht über alles“ belegt, aber teils von Claude Code selbst bedient
- kind: value
- statement: [signal] Zwei Praktiker, die viele Claude-Code-Sessions parallel betreiben, beschreiben den Bedarf nach einer gemeinsamen Sicht über Sessions mehrerer Projekte („I needed a single view of everything.“); beide bauen oder vertreiben dafür selbst ein Werkzeug. Claude Code bietet mit Agent View inzwischen selbst eine Liste aller Hintergrund-Sessions über alle Projekte mit Zustand und einer modellgenerierten Zusammenfassung je Zeile (available als Research Preview, nur Hintergrund-Sessions, Doku gelesen 2026-12-14). Die Belege betreffen „wer braucht mich“, nicht Board-Fortschritt je Ordner.
- evidence: VALUE-E17, VALUE-E18, VALUE-E19
- confidence: low
- notes: answers: Q-value-01, S09; assumption: A-05 supports; beide Praktikerquellen haben Eigeninteresse (eigenes Dashboard bzw. Produkt Nimbalyst); Agent View nur bis Zeichen 100000 der Seite gelesen.

### VALUE-F05 Gegenbeleg zur Startseiten-Ebene aus eigenen Entscheidungen
- kind: value
- statement: [observation] Die Spec der Agent Inbox hält für deren Platzierung fest: „kein neues globales Dashboard“; das Ticket der Startseite hält fest, dass Karten nicht springen und dem Startfenster Ticketdaten fehlen (E-002). Der Wert eines projektübergreifenden Überblicks muss gegen diese bestehenden Entscheidungen und die Kosten neuer Datenwege abgewogen werden.
- evidence: VALUE-E07, E-002
- confidence: medium
- notes: answers: Q-value-01, Q-value-04; assumption: A-05 contradicts; assumption: A-07 neutral; der Satz in der Inbox-Spec steht im Kontext der Inbox-Navigation (Abschnitt 7.1) und ist keine allgemeine Produktentscheidung gegen Dashboards.

### VALUE-F06 Etablierte IDEs stellen den letzten Zustand vor eine Startseite
- kind: other
- statement: [observation] In VS Code zeigt die Einstellung `workbench.startupEditor` die Willkommensseite nur, „if none are restored from the previous session“ (Quelltext auf main, 2026-12-14); IntelliJ IDEA 2026.3 bietet „Reopen projects on startup“. Das spricht dafür, dass ein Dashboard als erste Ansicht den häufigsten Weg (Ordner öffnen, weiter in der zuletzt aktiven Session) nicht verdrängen sollte; A-03 ist damit gefährdet, solange das Dashboard den gemerkten Zustand ersetzt statt ihm zu weichen.
- evidence: VALUE-E15, VALUE-E16
- confidence: medium
- notes: answers: Q-value-01; assumption: A-03 contradicts; Fähigkeiten: VS Code Willkommensseite available (Quelltext main, nicht an Release-Tag gepinnt), IntelliJ Reopen available (Hilfe 2026.3, 2026-09-22); über die Standardwerte von JetBrains keine Aussage.

### VALUE-F07 Messbarkeit heute: keine Telemetrie, keine Nutzungsereignisse, kein „zuletzt gesehen“
- kind: other
- statement: [observation] Minimap misst Nutzung heute nicht: keine Telemetrie- oder Analytics-Bibliothek gefunden, Absturzberichte nur lokal ohne Upload, Zeitmessungen standardmäßig aus und nur im Hauptprozess in einer Diagnose-Aufzeichnung über das Menü; eine je Ordner gespeicherte „zuletzt gesehen“-Zeit wurde mit den Suchbegriffen nicht gefunden. Jede Erfolgsmessung braucht darum Aufgabentests oder lokale Selbstmessung; Ereignisse im Renderer (erste Aktion nach dem Öffnen) müssten neu und lokal erfasst werden.
- evidence: VALUE-E04, VALUE-E05, VALUE-E06, E-001
- confidence: medium
- notes: answers: Q-value-02, S07; assumption: A-09 neutral; Datenschutz: PRODUCT.md verbietet erfundene Metriken, das Produkt sendet nichts; jede neue Messung bleibt lokal und abschaltbar.

### VALUE-F08 Metrik: Zeit bis zur ersten zielgerichteten Aktion nach dem Öffnen eines Ordners
- kind: metric
- statement: [recommendation] Im Aufgabentest mit Clickdummy und später gebauter App messen, wie lange eine Person nach dem Öffnen eines vorbereiteten Ordners braucht, bis sie die richtige wartende Session oder das richtige Ticket in Nachprüfen geöffnet hat, mit und ohne Dashboard.
- evidence: VALUE-E08, VALUE-E09, VALUE-E13
- confidence: low
- notes: answers: Q-value-02, S04; assumption: A-01 neutral; metric: Zeit bis zur ersten zielgerichteten Aktion; definition: Sekunden vom sichtbaren Fenster bis zum Öffnen des im Szenario richtigen Ziels (wartende Session, Ticket in Nachprüfen), je Aufgabe, Median über Teilnehmer; type: outcome; direction: kleiner ist besser; data_source: would need: moderierter Aufgabentest mit Bildschirmaufnahme nach dem Muster der Nutzerprobe in lastmessung.md bzw. release/07 (T01–T06), vorbereiteter Fixture-Ordner; baseline: unknown (erst im Test mit heutigem Raster als Vergleichsbedingung erheben).

### VALUE-F09 Metrik: richtig beantwortete Rückkehrfragen
- kind: metric
- statement: [recommendation] Nach dem Öffnen eines Ordners mit vorbereiteten Änderungen der Person drei Fragen stellen (was braucht dich, was ist seit gestern fertig geworden, welche Tickets warten auf Prüfung) und den Anteil richtiger Antworten innerhalb eines festen Zeitfensters zählen.
- evidence: VALUE-E08, VALUE-E14
- confidence: low
- notes: answers: Q-value-02, S04; assumption: A-01 neutral; assumption: A-02 neutral; metric: Rückkehr-Trefferquote; definition: Anteil richtig genannter Elemente (Sessions, Tickets, beendete Agenten) an den im Szenario vorhandenen, nach 30 s Blick auf die Startansicht; type: outcome; direction: höher ist besser; data_source: would need: Aufgabentest mit Fixture unter fixtures/ und Protokoll; baseline: unknown; das 30-s-Fenster ist ein Vorschlag, kein belegter Wert.

### VALUE-F10 Metrik: Sprünge aus dem Dashboard und Überspringen
- kind: metric
- statement: [recommendation] Lokal und nur nach Einwilligung zählen, wie oft die erste Aktion nach dem Öffnen ein Sprung aus dem Dashboard ist und wie oft es ohne Aktion verlassen oder geschlossen wird; zunächst als Selbstmessung des Eigentümers über zwei Wochen.
- evidence: VALUE-E04, VALUE-E05, VALUE-E06
- confidence: low
- notes: answers: Q-value-02, S05; assumption: A-03 neutral; metric: Anteil Sprünge aus dem Dashboard; definition: Öffnungen eines Ordners, deren erste Navigation ein Sprungziel des Dashboards ist, geteilt durch alle Öffnungen; dazu Anteil der Öffnungen, in denen das Dashboard ohne Klick verlassen wird; type: leading; direction: Sprünge höher, Verlassen ohne Klick niedriger; data_source: would need: lokale Ereignisse im Renderer (heute nicht vorhanden, Zeitmessung nur im Hauptprozess), alternativ Tagebuch; baseline: unknown; frühestens nach zwei Wochen Selbstmessung lesbar.

### VALUE-F11 Metrik: spät entdeckte Wartende
- kind: metric
- statement: [recommendation] Im Tagebuch notieren, wie oft eine wartende Session oder ein Ticket in Nachprüfen erst entdeckt wird, nachdem es länger als eine Arbeitsunterbrechung gewartet hat.
- evidence: VALUE-E02, E-001
- confidence: low
- notes: answers: Q-value-02, S05; assumption: A-01 neutral; metric: spät entdeckte Wartende je Woche; definition: Zahl der Fälle, in denen der Nutzer beim Wiedereinstieg ein schon wartendes Element erst über eine zweite Ansicht findet; type: leading; direction: niedriger ist besser; data_source: would need: Tagebuch des Eigentümers vor und nach dem Bau; baseline: unknown.

### VALUE-F12 Guardrail: Weg zur zuletzt aktiven Session darf nicht länger werden
- kind: metric
- statement: [recommendation] Messen, dass Ordner öffnen und in der zuletzt aktiven Session weiterarbeiten mit Dashboard nicht mehr Schritte oder Zeit braucht als heute, und dass das Dashboard das Öffnen nicht verlangsamt.
- evidence: VALUE-E04, VALUE-E05, VALUE-E15, VALUE-E16
- confidence: low
- notes: answers: Q-value-02, S06; assumption: A-03 neutral; metric: Schritte und Zeit bis zur Eingabe in der zuletzt aktiven Session; definition: Klicks und Sekunden vom sichtbaren Fenster bis zum Fokus im Terminal der zuletzt aktiven Session; dazu Hauptprozess-Last beim Öffnen (mainLoopP99Ms der Diagnose-Aufzeichnung); type: guardrail; direction: nicht größer als heute; data_source: Last existing: Diagnose-Aufzeichnung (src/main/adapters/electron/diagnostics.ts); Schritte would need: Aufgabentest oder E2E-Fall mit Zeitmessung im Renderer; baseline: unknown.

### VALUE-F13 Guardrail: Pflegeaufwand und Verdopplung
- kind: metric
- statement: [recommendation] Den Pflegeaufwand als Guardrail führen: neue Befunde von `npm run quality:change` (Duplikate, Zyklen, Grenzen) durch das Dashboard und Zahl der Tickets, die nur Dashboard-Fehler nach Änderungen an Raster, Board oder Inbox beheben.
- evidence: VALUE-E20, VALUE-E21
- confidence: low
- notes: answers: Q-value-04, S06; assumption: A-06 neutral; metric: Folgeaufwand des Dashboards; definition: (a) neue fallow-Befunde je Änderung am Dashboard, (b) Tickets je Monat, deren Ursache eine Änderung an einer Quellansicht ist; type: guardrail; direction: (a) null, (b) niedriger ist besser; data_source: (a) existing: npm run quality:change (AGENTS.md), (b) would need: Kennzeichnung solcher Tickets im Tracker; baseline: unknown.

### VALUE-F14 Bilder im README korrelieren mit Beliebtheit, Ursache unbelegt
- kind: value
- statement: [fact] Zwei Studien zu GitHub-READMEs finden, dass beliebte Repositories häufiger Bilder enthalten bzw. READMEs mit Links zu Bildern mit mehr Sternen einhergehen; beide messen Korrelation, keine Wirkung, und keine betrifft Dashboards. Minimaps README zeigt heute als erstes Bild das Session-Raster, die Startseite nur aufgeklappt.
- evidence: VALUE-E10, VALUE-E11, VALUE-E12
- confidence: medium
- notes: answers: Q-value-03; ein Dashboard könnte das erste Bild im README werden, der Nutzen für Adoption folgt daraus nicht.

### VALUE-F15 Wirkung eines Dashboards auf Adoption und ersten Eindruck unbekannt
- kind: value
- statement: [unknown] Ob ein Dashboard als Startansicht die Adoption oder den ersten Eindruck eines Open-Source-Entwicklerwerkzeugs verbessert, ist nicht belegt; für Minimap gibt es weder Download- noch Nutzerdaten, und die geplante Probe mit externen Nutzern (release/07) ist needs-triage.
- evidence: none
- confidence: unknown
- notes: answers: Q-value-03; searched: WebSearch "README screenshots effect on GitHub repository stars adoption study", WebSearch "dashboard as home page usability research ... Nielsen Norman", repo README.md, .scratch/release/issues/07, .scratch/setup-onboarding/spec.md, 2026-12-14, no relevant result; ein leerer Ordner beim Erststart würde ein Dashboard ohne Inhalt zeigen, ungeprüft.

### VALUE-F16 Pflegekosten: das Dashboard hängt an den Ansichten mit dem meisten Wandel
- kind: value
- statement: [inference] Ein Dashboard, das Raster, Board, Inbox und Startseite zusammenfasst, koppelt sich an Code, der sich stark bewegt: in den 30 Tagen bis 2026-12-14 zählt `git log --oneline` 186 Commits in components/sessions, 152 in components/workflow, 98 in components/agent-inbox, 20 in components/start und 411 in stores. Jede Änderung dort kann das Dashboard mitziehen; eine schmale Rückkehrzusammenfassung koppelt sich an weniger.
- evidence: VALUE-E20
- confidence: medium
- notes: answers: Q-value-04; assumption: A-06 neutral; related: VALUE-F03; Commit-Zahlen messen Wandel, nicht Aufwand; Mergecommits mitgezählt.

### VALUE-F17 Opportunitätskosten: offene Prüfarbeit in laufenden Bereichen
- kind: value
- statement: [observation] In den laufenden Bereichen stehen viele Tickets gebaut zur Prüfung an: agent-inbox 28 Tickets ready-for-agent mit stage verify (48 gesamt), worktree-management 22 von 26, suche 8 von 10 (Stand 1686c0e, 2026-12-14). Ein neuer Bereich konkurriert vor allem mit dieser Prüfkapazität, und die Rückkehrübersicht der Inbox (agent-inbox/46) überschneidet sich inhaltlich mit dem Dashboard.
- evidence: VALUE-E21, VALUE-E02
- confidence: medium
- notes: answers: Q-value-04; related: VALUE-F03; Aufwand in Stunden unbekannt, nicht geschätzt.

### VALUE-F18 Geschäftswert nur als Positionierung ableitbar
- kind: value
- statement: [inference] Minimap hat kein Geschäftsmodell und keine bekannten Nutzer außer dem Eigentümer; der „Geschäftswert“ ist darum nur Passung zur erklärten Produktabsicht („Success means a developer sees at once what needs them ...“, Prinzip „What needs you comes first“, Positionierung „One picture of the project“). Das Dashboard passt zu dieser Absicht; Akquise, Bindung oder Umsatz lassen sich nicht belegen.
- evidence: E-001
- confidence: low
- notes: answers: S02; kein Business-Material in docs.paths gefunden außer PRODUCT.md.

### VALUE-F19 Segmente: Wert am größten bei vielen Sessions und mehreren Ordnern
- kind: segment
- statement: [inference] Der Wert konzentriert sich auf Entwickler, die viele Sessions über lange Tage und in mehreren Ordnern laufen lassen und nach Pausen zurückkehren (Operating Context in PRODUCT.md); für jemanden mit einer Session in einem Ordner ohne Unterbrechung ist er vernachlässigbar. Die Ebene Startseite wirkt nur für das Segment mit mehreren Ordnern.
- evidence: E-001, VALUE-E13, VALUE-E18
- confidence: low
- notes: answers: S03; assumption: A-05 neutral; Segmentgrößen unbekannt, nur ein bekannter Nutzer.

### VALUE-F20 Keine Baselines und keine übertragbaren Benchmarks
- kind: metric
- statement: [unknown] Für keine der vorgeschlagenen Metriken gibt es eine Baseline in Minimap; veröffentlichte Benchmarks für Dashboards als Startansicht wurden nicht gefunden. Die Werte aus Parnin & Rugaber (10 % der Sessions mit Code-Aktivität in unter einer Minute) stammen aus IDE-Daten ohne Agenten und taugen nicht als Ziel.
- evidence: none
- confidence: unknown
- notes: answers: S08; searched: repo (lastmessung.md, release/07, Evidence-Register), WebSearch NN/g-Dashboard-Startseite, WebSearch README-Studien, 2026-12-14, no relevant result; die Inbox-Messung (p95 940 ms) misst Publikationslatenz, keine Wiedereinstiegszeit.

### VALUE-F21 Kosten des Nichtbauens: keine Belege für Abwanderung, Claude Code zieht nach
- kind: value
- statement: [inference] Ohne Dashboard bleibt der heutige Weg über Raster, Seitenleiste, Board und Inbox; Belege für verlorene Arbeit oder Nutzer gibt es nicht (keine Nutzerdaten). Das externe Risiko liegt eher darin, dass Claude Code mit Agent View „was braucht mich, über alle Projekte“ selbst abdeckt (Research Preview); Minimaps Unterscheidung läge dann bei Tickets, Board und Querverweisen, nicht beim Session-Status.
- evidence: VALUE-E17, E-001
- confidence: low
- notes: answers: S09; assumption: A-02 supports; related: VALUE-F04.

## Evidence candidates

### VALUE-E01
- title: InboxOverview.vue, Rückkehrübersicht der Inbox
- source_url: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "const groups = ['needs', 'unread', 'running', 'failed'] as const"; `<aside v-if="memory.preferences.overview" ...>` mit je einem Knopf „{{ t.inbox.filters[key] }} {{ lists[key].length }}“ und Schließen-Knopf `memory.configure({ overview: false })`; Commit 5cae36932 ist Vorfahre von HEAD (git merge-base --is-ancestor).
- interpretation: Eine schließbare Rückkehrübersicht mit vier Zählern existiert im Code; sie zeigt Gesprächszustände, keine Tickets, Dateien, Commits oder Worktrees.
- limitations: Was genau in `lists` landet, nicht geprüft; nicht im Fenster gesehen; Ticket noch in stage verify.

### VALUE-E02
- title: Ticket agent-inbox/46, Organisation und Rückkehrübersicht
- source_url: repo:.scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Frontmatter "stage: verify"; "**Status:** ready-for-agent"; Kommentar 12.12.2026 "Gebaut in Welle 8, Prüfung am Ende. Lokale Labels, Sichten und Rückkehrübersicht."; Kommentar 13.12.2026 "`npm run check` (8.694 bestanden, 34 übersprungen) ... Fake-E2E (213/213) bestanden."
- interpretation: Die Rückkehrübersicht ist gebaut und automatisch geprüft, wartet auf Prüfung durch einen Menschen; sie ist ein naher Verwandter der Projekt-Ebene des Dashboards.
- limitations: Status der menschlichen Prüfung offen.

### VALUE-E03
- title: OverviewTop.vue, Kopf über dem Raster mit Zählern je Status
- source_url: repo:src/renderer/src/components/sessions/OverviewTop.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/OverviewTop.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Kommentar Zeilen 2–6: "Der Kopf über dem Raster (SessionOverview.vue): Überschrift, die Knöpfe zu „Beendet“ und „Archiv“, davor „Workspace öffnen“, solange es eine gemerkte Anordnung gibt (app-rahmen/43), die Zähler je Status und der Hinweis zu Sessions im Terminal."
- interpretation: Die Standardansicht zeigt bereits Zähler je Status inklusive „braucht dich“.
- limitations: Nur Code gelesen.

### VALUE-E04
- title: diagnostics.ts, lokale Diagnose und Absturzberichte
- source_url: repo:src/main/adapters/electron/diagnostics.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/adapters/electron/diagnostics.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 1–5: "eine Aufzeichnung je Start über das Menü, im Ordner `diagnostics` der App-Daten"; Zeilen 44–50: "Absturzberichte nur lokal (technik/183) ... nichts verlässt den Rechner." und "crashReporter.start({ uploadToServer: false })"; Stichprobe mit "mainLoopP99Ms".
- interpretation: Es gibt eine lokale, manuell gestartete Diagnose mit Last des Hauptprozesses, aber keine Nutzungsereignisse; nutzbar als Guardrail-Quelle für Last.
- limitations: Erfasst Hauptprozess, nicht Klicks im Renderer.

### VALUE-E05
- title: timing.ts, Zeitmessungen des Hauptprozesses
- source_url: repo:src/shared/util/timing.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-09
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/util/timing.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 1–3: "Zeitmessungen des Hauptprozesses und seiner Adapter. Die Aufzeichnung ist standardmäßig aus."; Feld `bytes`: "Menge der Daten, nie die Daten selbst."
- interpretation: Messinfrastruktur ist datensparsam und aus; Zeit bis zur ersten Aktion im Fenster misst sie nicht.
- limitations: Nur diese Datei gelesen.

### VALUE-E06
- title: Suche nach Telemetrie und „zuletzt gesehen“-Speicher im Repository
- source_url: repo:src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `grep -rliE "telemetry|analytics|posthog|sentry|mixpanel|crashReporter" src package.json docs/adr` fand nur diagnostics.ts (crashReporter lokal), session-mutation.ts (Name `TelemetrySafeError` in Kommentar), canvas-file.ts und canvas-watch.ts (Treffer nur durch „canvasEntry“, das „sentry“ enthält, kein Bezug); `grep -rn -iE "telemetr|analytics|tracking" PRODUCT.md README.md docs/architecture.md` ohne Treffer; `grep -rn -iE "lastSeen|last_seen|seenAt|lastVisit|lastOpened" src --include=*.ts` ohne Treffer; `grep -rn -iE "openedAt|recent.*(at|time)|lastUsed|unread" src/main --include=*.ts` nur Treffer zu Subagenten-Metadaten und Dateilesefehlern.
- interpretation: Mit diesen Begriffen keine Telemetrie und keine gespeicherte Zeit des letzten Besuchs je Ordner gefunden.
- limitations: Suchbegriffe schmal; andere Namen für einen gemerkten Zeitpunkt (z. B. in Stores des Renderers oder in der Liste zuletzt geöffneter Ordner) nicht ausgeschlossen.

### VALUE-E07
- title: Agent-Inbox-Spec, Abschnitt 7.1 Navigation und Layout
- source_url: repo:.scratch/agent-inbox/spec.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/spec.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 390: "Die Agent Inbox wird eine eigene Hauptansicht im Umgebungsfenster ... „Was dich braucht“ springt in die relevante Nachricht und nutzt den bestehenden Attention-Aggregator. Ein Agentenprofil-Dialog ist aus der Inbox erreichbar und projektbezogen; kein neues globales Dashboard."
- interpretation: Für die Inbox wurde ein globales Dashboard bewusst ausgeschlossen; ein vorhandener Attention-Aggregator könnte Datenquelle eines Dashboards sein.
- limitations: Aussage im Kontext der Inbox, keine Produktentscheidung über ein Projekt-Dashboard.

### VALUE-E08
- title: Lastmessung und Nutzerprobe der Agent Inbox
- source_url: repo:.scratch/agent-inbox/research/agent-inbox/lastmessung.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/research/agent-inbox/lastmessung.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Eine Person erledigt in der gebauten App die Journeys A–G ohne vorbereitende Erklärung. Beobachtet werden die Zeit bis zur offenen Entscheidung ..." und "Die menschliche Nutzerprobe und ein Lauf mit NVDA beziehungsweise VoiceOver sind offen."
- interpretation: Das Projekt hat bereits ein Muster für aufgabenbasierte Messung ohne Telemetrie (Zeit bis zur Entscheidung), übertragbar auf das Dashboard.
- limitations: Die Probe selbst ist nicht durchgeführt; keine Ergebnisse.

### VALUE-E09
- title: Ticket release/07, Probe mit externen Nutzern
- source_url: repo:.scratch/release/issues/07-probe-mit-externen-nutzern.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/release/issues/07-probe-mit-externen-nutzern.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Fünf bis acht Entwickler außerhalb des Teams erledigen in moderierten Tests die Kernaufgabe an einem eigenen Repo" und "**Status:** needs-triage"; "Blocked by: 02".
- interpretation: Ein moderierter Test mit externen Nutzern ist geplant (planned) und könnte Dashboard-Aufgaben aufnehmen.
- limitations: Blockiert, nicht terminiert; Teilnehmerzahl ist Plan, kein Ergebnis.

### VALUE-E10
- title: README, Abschnitt „A look at the app“
- source_url: repo:README.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:README.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 106–132: erstes Bild "![Session grid with status overview, explorer and actions](docs/screenshots/session-raster.png)"; Startseite, Leseansicht und Dialog in `<details>`; sechs Bilder in docs/screenshots/, aktualisiert per `npm run screenshots`.
- interpretation: Der erste Eindruck im README ist heute das Raster; ein Dashboard würde diesen Platz beanspruchen.
- limitations: Keine Zugriffs- oder Sternedaten.

### VALUE-E11
- title: An Empirical Study On Correlation between Readme Content and Project Popularity
- source_url: https://arxiv.org/abs/2206.10772v1
- source_type: research-publication
- publisher: arXiv
- published: 2022-06-21
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://arxiv.org/abs/2206.10772v1
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "readme files in majority of the popular projects are well organised using lists and images"
- interpretation: Bilder sind in READMEs beliebter Projekte verbreitet.
- limitations: Preprint, Korrelation; nur Abstract gelesen; nicht spezifisch für Screenshots oder Dashboards; älter als time_window_days, aber keine schnelllebige Aussage.

### VALUE-E12
- title: How README Files are Structured in Open Source Java Projects
- source_url: https://enoei.github.io/papers/liu2022readme.pdf
- source_type: research-publication
- publisher: University of Toronto (Preprint, eingereicht bei Elsevier)
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://enoei.github.io/papers/liu2022readme.pdf
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "We show that projects with README files that contain project name, usage information, installation instructions, license information, code snippets, or links to images tend to get more stars." und "README file structure shares a statistically significant relationship with popularity as measured by number of stars"
- interpretation: Zweite unabhängige Quelle für einen Zusammenhang zwischen Bildern im README und Sternen.
- limitations: Nur Java-Repositories (14.901), Korrelation, Bilder mit anderen Merkmalen zusammen genannt; Preprint, Erscheinungsjahr im PDF nicht genannt.

### VALUE-E13
- title: Resumption Strategies for Interrupted Programming Tasks
- source_url: https://sites.cc.gatech.edu/reverse/repository/resumptionstrategies.pdf
- source_type: research-publication
- publisher: Georgia Institute of Technology
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://sites.cc.gatech.edu/reverse/repository/resumptionstrategies.pdf
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Abstract: "we perform exploratory analysis on 10,000 recorded programming sessions of 85 programmers ... only 10% of the programming sessions have coding activity start in less than a minute, only 7% of the programming sessions involve no navigation to other locations prior to editing"; Ergebnisteil: "in 91 of 1213 sessions (7.5%) the programmers were able to make changes without navigating to other methods."
- interpretation: Wiedereinstieg in Programmierarbeit kostet regelmäßig Zeit und Navigation; das stützt den Wert von Rückkehrhilfen.
- limitations: Daten von Einzelentwicklern in Visual Studio und Eclipse (Eclipse-Daten 2008), keine Agenten; Venue und Jahr im gelesenen PDF nicht angegeben.

### VALUE-E14
- title: Evaluating Cues for Resuming Interrupted Programming Tasks
- source_url: https://www.microsoft.com/en-us/research/publication/evaluating-cues-for-resuming-interrupted-programming-tasks/
- source_type: research-publication
- publisher: Microsoft Research (CHI '10, ACM)
- published: 2010-04
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://www.microsoft.com/en-us/research/publication/evaluating-cues-for-resuming-interrupted-programming-tasks/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "We surveyed 371 programmers on the nature of their tasks, interruptions, task suspension and resumption strategies" ... "developers using either cue completed their tasks with twice the success rate as those using note-taking alone."
- interpretation: Automatisch erzeugte Hinweise auf frühere Aktivität helfen beim Wiedereinstieg messbar; ein „was hat sich geändert“-Bereich ist eine solche Hilfe.
- limitations: Laborstudie mit Codeaufgaben, nur Publikationsseite gelesen; gleiche Forschungsgruppe wie VALUE-E13 (Mitautor), darum keine voll unabhängige Bestätigung.

### VALUE-E15
- title: VS Code, Konfiguration workbench.startupEditor
- source_url: https://raw.githubusercontent.com/microsoft/vscode/main/src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStarted.contribution.ts
- source_type: source-code
- publisher: Microsoft (VS Code)
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStarted.contribution.ts
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: description: "Controls which editor is shown at startup, if none are restored from the previous session."; default 'welcomePage'; enum 'none', 'welcomePage', 'readme', 'newUntitledFile', 'welcomePageInEmptyWorkbench', 'terminal'.
- interpretation: Die Startseite weicht dem wiederhergestellten Zustand; sie ist abschaltbar.
- limitations: Stand des Zweigs main am Abruftag, nicht an einen Release-Tag gepinnt; Verhalten nicht selbst geprüft.

### VALUE-E16
- title: IntelliJ IDEA 2026.3 Hilfe, System Settings
- source_url: https://www.jetbrains.com/help/idea/system-settings.html
- source_type: first-party-docs
- publisher: JetBrains
- published: 2026-09-22
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://jetbrains.com/help/idea/system-settings.html
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Reopen projects on startup": "Open all projects that were open when you closed IntelliJ IDEA last time."
- interpretation: Auch JetBrains bietet das Fortsetzen des letzten Zustands statt eines Startbildschirms.
- limitations: Seite nennt keinen Standardwert und den Willkommensbildschirm nicht.

### VALUE-E17
- title: Claude Code Doku, Agent View
- source_url: https://code.claude.com/docs/en/agent-view.md
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/agent-view
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Agent view, opened with `claude agents`, is one screen for all your background sessions: what's running, what needs your input, and what's done."; "By default the list shows every background session you've started, across all your projects."; "Agent view is in research preview."; "The one-line summary in each row is generated by a Haiku-class model".
- interpretation: Claude Code deckt „was braucht mich, über alle Projekte“ für Hintergrund-Sessions selbst ab (available, Research Preview, Stand 2026-12-14); Minimap kann das nicht übernehmen, weil es ohne Modellaufrufe und Hooks arbeitet, muss sich aber davon abheben.
- limitations: Nur Zeichen 0 bis 100000 der Seite gelesen; kein Datum auf der Seite; nur Hintergrund-Sessions, interaktive Sessions in anderen Terminals erscheinen nicht.

### VALUE-E18
- title: Praktikerbeitrag, Dashboard für KI-Coding-Agenten
- source_url: https://blog.marcnuri.com/ai-coding-agent-dashboard
- source_type: community-discussion
- publisher: persönliches Blog eines Entwicklers
- published: 2026-02-23
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://blog.marcnuri.com/ai-coding-agent-dashboard
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "I needed a single view of everything." (Kontext: viele Claude-Code-Sessions über Rechner und Branches hinweg; Dashboard zeigt Repository, Branch, PR, Modell, Kontextnutzung, Status.)
- interpretation: Ein Nutzer mit vielen parallelen Sessions wünscht eine Sicht über Projekte hinweg.
- limitations: Autor baut das Dashboard selbst; zuletzt aktualisiert 2026-05-01; spricht von Status, nicht von „was hat sich geändert“.

### VALUE-E19
- title: Praktikerbeitrag, Was bricht bei 5+ parallelen Claude-Code-Agenten
- source_url: https://dev.to/stravukarl/what-actually-breaks-when-you-run-5-claude-code-agents-in-parallel-1lbd
- source_type: community-discussion
- publisher: DEV Community
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://dev.to/stravukarl/what-actually-breaks-when-you-run-5-claude-code-agents-in-parallel-1lbd
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "It doesn't tell me that session 3 is stuck reconciling three conflicting test fixtures" und "Every tool has a transcript, and every transcript is trapped in the session that produced it."
- interpretation: Zweite unabhängige Stimme für fehlenden Überblick über parallele Sessions.
- limitations: Beitrag bewirbt das Produkt Nimbalyst (Sessions als Kanban-Karten); Jahr der Veröffentlichung auf der Seite nicht angegeben („April 20“).

### VALUE-E20
- title: Commit-Häufigkeit der Quellansichten, 30 Tage
- source_url: repo:src/renderer/src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/renderer/src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `git log --since=2026-11-14 --until=2026-12-14 --oneline -- <Ordner> | wc -l`: components/start 20, components/sessions 186, components/workflow 152, components/agent-inbox 98, stores 411; Dateien je Ordner: 5, 71, 109, 72, 62.
- interpretation: Die Ansichten, die ein Dashboard zusammenfassen würde, ändern sich sehr häufig; Kopplung daran erhöht Pflegeaufwand.
- limitations: Commit-Zahl ist kein Aufwandsmaß; Mergecommits mitgezählt; Projektphase mit hohem Tempo, nicht unbedingt dauerhaft.

### VALUE-E21
- title: Ticketstand der laufenden Bereiche agent-inbox, suche, worktree-management
- source_url: repo:.scratch@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:.scratch@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Je Ticket erste Zeile `**Status:**` und `stage:` ausgezählt. agent-inbox 48: ready-for-agent/verify 28, ready-for-agent/build 2, ready-for-agent ohne stage 3, resolved 14, needs-triage 1. suche 10: ready-for-agent/verify 8, resolved 1, needs-info 1. worktree-management 26: ready-for-agent/verify 22, resolved 3, needs-triage 1.
- interpretation: Der größte Teil der laufenden Arbeit ist gebaut und wartet auf Prüfung; neue Bereiche konkurrieren um diese Prüfkapazität.
- limitations: Laut issue-tracker.md hat resolved Vorrang vor stage; Aufwand je Prüfung unbekannt.

## Assumptions spotted
- [hypothesis] A-01: Users returning to a folder lack a quick picture of the project state and today assemble it from several views. - supported by VALUE-F01
- [hypothesis] A-02: "What needs me" is already reasonably served by grid, sidebar counts and the start page; the dashboard's added value lies mainly in return orientation and cross-artefact links. - supported by VALUE-F02, VALUE-F03, VALUE-F21
- [hypothesis] A-03: A dashboard as the first view does not slow the most frequent path. - contradicted by VALUE-F06
- [hypothesis] A-05: A cross-project overview on the start page is wanted. - supported by VALUE-F04; contradicted by VALUE-F05
- [hypothesis] A-06: A clear IA split is possible so that the dashboard does not duplicate Workspace, grid, board or inbox. - untested by VALUE-F03, VALUE-F16
- [hypothesis] A-07: The start page window can get per-folder board/ticket data at acceptable cost. - untested by VALUE-F05
- [hypothesis] A-09: "Changes since last visit" can be computed reliably with a locally stored last-seen time. - untested by VALUE-F07
- [hypothesis] new: Befunde zum Wiedereinstieg in eigene Programmierarbeit (IDE-Studien) übertragen sich auf das Beaufsichtigen von Agenten, deren Arbeit man nicht selbst gemacht hat. - kind: desirability - importance: high - evidence: none
- [hypothesis] new: Der Eigentümer als einziger bekannter Nutzer repräsentiert die Zielgruppe gut genug, um Wert per Selbstmessung zu beurteilen. - kind: desirability - importance: medium - evidence: none
- [hypothesis] new: Der Unterschied zu Claude Codes Agent View (Tickets, Board, Querverweise statt nur Session-Status) ist für Nutzer wertvoll genug, um eine eigene Übersicht zu rechtfertigen. - kind: desirability - importance: high - evidence: none

## Open questions
- Verkürzt ein Dashboard oder eine erweiterte Rückkehrzusammenfassung die Zeit bis zur ersten zielgerichteten Aktion gegenüber dem heutigen Raster? - would be answered by: Aufgabentest mit Clickdummy in zwei Bedingungen (VALUE-F08, VALUE-F09)
- Welcher Teil von „was hat sich geändert“ (Tickets, Commits, Dateien, Worktrees, beendete Agenten) wird beim Wiedereinstieg tatsächlich gebraucht? - would be answered by: Tagebuch des Eigentümers über zwei Wochen, später Interviews in release/07
- Nutzt der Eigentümer mehrere Ordner gleichzeitig so oft, dass die Startseiten-Ebene Wert hat? - would be answered by: Selbstmessung (Zahl gleichzeitig offener Ordner je Tag)
- Gibt es eine gespeicherte Zeit des letzten Besuchs je Ordner unter anderem Namen (z. B. Liste zuletzt geöffneter Ordner)? - would be answered by: Code-Spike im Startseiten-Code (src/renderer/src/components/start/, Hauptprozess der zuletzt geöffneten Ordner)
- Wirkt ein Dashboard-Screenshot im README auf Interesse oder Installationen? - would be answered by: nicht messbar ohne Telemetrie; höchstens qualitativ in release/07

## Sources unavailable
- https://www.oracle.com/webfolder/ux/middleware/alta/patterns/HomePage.html: blocked (HTTP 403)
- https://towardsdatascience.com/how-to-effectively-run-many-claude-code-sessions-in-parallel/: blocked (HTTP 403)
- https://code.visualstudio.com/docs/getstarted/settings und /docs/reference/default-settings: abgerufen, enthalten die gesuchten Einträge nicht (Ersatz: Quelltext, VALUE-E15)
- no public sources found for: Q-value-03 (Wirkung eines Dashboards auf Adoption), S08 (Benchmarks für Dashboards als Startansicht)
