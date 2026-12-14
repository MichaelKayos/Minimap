---
id: STG-ITER-01-ux
type: staging
title: "Staging ITER-01: ux"
status: complete
agent: ux
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: ux

## Scope covered

- Questions: Q-ux-01, Q-ux-02, Q-ux-03, Q-ux-04, Q-ux-05, S01, S02, S03, S04, S05, S06, S07, S08
- Queries:
  - Q-ux-01 | repo | .scratch/projekt-dashboard/spec.md, docs/user-flows.md (ganz, 401 Zeilen) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-ux-01 | repo | src/renderer/src/components/frame/SidebarViews.vue, src/renderer/src/frame/pages.ts | 2026-12-14 | read 2, relevant 2 | answered
  - Q-ux-01 | repo | grep "initial|restore|persist|remember|merk" src/renderer/src/stores/view.ts; sed view.ts 1-60, 140-215; grep "const view|kind: 'grid'" stores/view.ts frame/main-view.ts frame/view-history.ts; stores/layout-memory.ts 30-70 | 2026-12-14 | read 3, relevant 2 | answered
  - Q-ux-01 | repo | grep -rln "rückkehr|returnOverview|return-overview|returnSummary" src; components/agent-inbox/InboxOverview.vue; .scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md; grep "Rückkehr" .scratch/agent-inbox/specs/agent-inbox-v2.md | 2026-12-14 | read 4, relevant 3 | answered
  - Q-ux-01 | repo | grep -n -B2 -A10 "needsYouTotal" stores/workflow-sessions.ts; grep "verify|review" workflow/board-rules.ts; grep -rln "reviewColumn|isReviewColumn" src; components/workflow/FeatureRow.vue, EpicStand.vue, FeatureNeedsYouLine.vue | 2026-12-14 | read 5, relevant 4 | answered
  - Q-ux-01 | repo | grep -rln "gitStatus|modified|untracked|geändert" src/renderer/src/components/explorer; grep -rn "lastSeen|last-seen|zuletzt gesehen|seit deinem" src (*.ts, *.vue); src/shared/environment.ts | 2026-12-14 | read 3, relevant 2 | no result (Abwesenheitsbefund)
  - Q-ux-01 | repo | src/renderer/src/components/frame/EnvironmentStatusBar.vue (grep Template-Zeilen) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-ux-02 | repo | src/renderer/src/components/start/StartPage.vue 1-80, RecentCard.vue 1-60; docs/screenshots/startseite.png, session-raster.png | 2026-12-14 | read 4, relevant 2 | answered
  - Q-ux-02 | repo | PRODUCT.md (grep Prinzipien, Z. 55-77), DESIGN.md (grep Status/Farbe), GLOSSARY.md (grep Spalte/Prüfspalte) | 2026-12-14 | read 3, relevant 3 | answered
  - Q-ux-02 | web | WebSearch "docs.github.com "personal dashboard" "recent activity" about your personal dashboard"; WebFetch docs.github.com/en/account-and-profile/reference/personal-dashboard | 2026-12-14 | read 1, relevant 1 | answered
  - Q-ux-02 | web | WebSearch "Linear inbox "My issues" home view documentation"; WebFetch linear.app/docs/inbox | 2026-12-14 | read 1, relevant 1 | answered
  - Q-ux-03 | web | WebSearch "Nielsen Norman Group dashboards preattentive processing glanceable"; WebFetch nngroup.com/articles/dashboards-preattentive/ | 2026-12-14 | read 1, relevant 1 | answered
  - Q-ux-03 | web | WebSearch "Stephen Few "Common Pitfalls in Dashboard Design" perceptualedge pdf"; WebFetch perceptualedge.com/articles/Whitepapers/Dashboard_Design.pdf; WebFetch blogs.ischool.berkeley.edu/.../WhyMostDashboardsFail.pdf; WebFetch perceptualedge.com/blog/?p=2793 | 2026-12-14 | read 3, relevant 1 | answered
  - Q-ux-03 | web | WebSearch "Apple Human Interface Guidelines restore state "where they left off""; WebFetch developer.apple.com/documentation/appkit/restoring-your-app-s-state-with-appkit.md | 2026-12-14 | read 1, relevant 1 | answered
  - Q-ux-03 | web | WebFetch code.visualstudio.com/docs/getstarted/userinterface (Gegenbeleg: Wiederherstellen statt Startseite) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-ux-03 | web | WebFetch linear.app/docs/default-home-view (Gegenbeleg: wählbare Startansicht) | 2026-12-14 | read 0, relevant 0 | blocked (HTTP 404)
  - Q-ux-04 | web | WebFetch w3.org/TR/WCAG22/ (offset 0 und 100000) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-ux-05 | repo | ls .scratch/*/prototype; grep "rückkehr|seit du weg|while you were away" .scratch/*/prototype | 2026-12-14 | read 2, relevant 0 | no result
- Sources read: Repository bei 1686c0ebe (spec.md, docs/user-flows.md, PRODUCT.md, DESIGN.md, GLOSSARY.md, SidebarViews.vue, pages.ts, stores/view.ts, stores/layout-memory.ts, stores/workflow-sessions.ts, workflow/board-rules.ts, FeatureRow.vue, EpicStand.vue, FeatureNeedsYouLine.vue, InboxOverview.vue, i18n de/inbox-view.ts, agent-inbox Ticket 46 und Spec V2, StartPage.vue, RecentCard.vue, EnvironmentStatusBar.vue, shared/environment.ts, zwei Screenshots); web: NN/g, Perceptual Edge Blog, Apple AppKit, VS Code Docs, GitHub Docs, Linear Docs, WCAG 2.2.
- Negative results: kein "zuletzt gesehen"-Zeitpunkt im Code (grep lastSeen/last-seen/"zuletzt gesehen"/"seit deinem" über src, 0 Treffer); keine Git-Änderungsmarken im Explorer (grep gitStatus/modified/untracked/geändert in components/explorer, 0 Treffer); keine Zählung von Tickets in Prüfspalten außerhalb des Boards (isReviewColumn nur in workflow/board-rules.ts und shared/workflow); keine Rückkehr-Ansicht in vorhandenen Prototypen außer der Inbox; Few-Whitepaper-PDFs nicht lesbar; Linear "Default home view" 404.
- Stop: answered, ca. 12 Websuchen/-abrufe und ca. 35 gelesene Quellen von 50/60; Minutenbudget weitgehend genutzt.

## Findings

### UX-F01 Ein Ordner öffnet im Raster, die Anordnung bleibt geparkt
- kind: ux
- statement: [observation] Beim Öffnen eines Ordners zeigt der Hauptbereich das Raster ("Alle Sessions"); eine gemerkte Workspace-Anordnung wird nur bereitgelegt (geparkt) und kommt erst mit einem Klick auf "Workspace" in der Seitenleiste zurück (implemented-unreleased, repo:src/renderer/src/stores/view.ts@1686c0ebe, Stand 2026-12-14). Die erste Ansicht ist also schon heute eine Übersicht, keine Wiederherstellung des letzten Arbeitsstands.
- evidence: UX-E01, E-003, E-005
- confidence: high
- notes: answers: Q-ux-01, Q-ux-03, S01, S02; assumption: A-03 neutral; related: UX-F13; Screenshots in docs/screenshots/ sind älter und zeigen die Seitenleisten-Navigation noch nicht, daher aus Code gezählt.

### UX-F02 "Braucht dich" und "läuft" sind ohne zusätzlichen Schritt sichtbar
- kind: ux
- statement: [observation] Nach dem Öffnen stehen ohne weiteren Klick: im Raster je Status eine Zahl (braucht dich, frei, läuft) und die Kacheln sortiert mit "braucht dich" zuerst; in der Seitenleiste bei "Features" die Zahl der Tickets, deren Session dich braucht, und bei "Inbox" die Zahl der Einträge, die dich brauchen, je als Wort (implemented-unreleased, repo:docs/user-flows.md §5 und repo:src/renderer/src/components/frame/SidebarViews.vue@1686c0ebe, 2026-12-14).
- evidence: E-003, E-005, UX-E02
- confidence: high
- notes: answers: Q-ux-01, S01; assumption: A-02 supports; related: UX-F06

### UX-F03 Tickets in der Prüfspalte sind nur Feature für Feature zu finden
- kind: ux
- statement: [observation] Die "braucht dich"-Zahl der Features zählt Tickets, deren Session dich braucht, nicht Tickets, die in einer Prüfspalte ("Nachprüfen") auf dich warten; die Zeile eines Features im Feature Backlog zeigt nur offen, blockiert, geschlossen und Session-Bedarf. Wer wissen will, welche Tickets auf Prüfung warten, braucht 1 Schritt (Features) plus je Feature einen Schritt ins Board (n Features = 1 + n Schritte) (implemented-unreleased, repo:src/renderer/src/stores/workflow-sessions.ts, components/workflow/FeatureRow.vue, EpicStand.vue @1686c0ebe, 2026-12-14).
- evidence: UX-E02, UX-E13
- confidence: high
- notes: answers: Q-ux-01, S01; assumption: A-01 supports; assumption: A-02 contradicts; related: UX-F09; Prüfspalten sind laut Glossar der Ort, an dem Autopilot und umsetzende Sessions fertige Arbeit ablegen, also genau "fertig, während du weg warst".

### UX-F04 Für "was hat sich seit meinem letzten Blick geändert" gibt es keine Grundlage
- kind: ux
- statement: [observation] Der Code kennt keinen gespeicherten "zuletzt gesehen"-Zeitpunkt je Ordner, und der Explorer zeigt keine Änderungsmarken für Dateien; die einzige Zeitmarke ist `openedAt` der zuletzt geöffneten Ordner ("Zeitpunkt des letzten Öffnens"). Teilantworten liegen verstreut: "Beendet (n)" im Raster, "n beendet" im Session-Baum, letzte Aktivität auf der Kachel, Checkout-Zustand in der Statusleiste (not-present für eine Änderungsübersicht, repo-Suche @1686c0ebe, 2026-12-14).
- evidence: UX-E04, UX-E07, E-005
- confidence: high
- notes: answers: Q-ux-01, S01; assumption: A-01 supports; assumption: A-09 neutral; related: UX-F09; `openedAt` wird beim Öffnen gesetzt, taugt also nur als Anker, wenn der vorherige Wert vor dem Überschreiben gelesen wird (Machbarkeit offen).

### UX-F05 Git zeigt die Statusleiste nur als Zustand, nicht als Verlauf
- kind: ux
- statement: [observation] Die Statusleiste zeigt Pfad, Workspace-Namen, Branch und Checkout-Zustand (sauber oder Änderungen, Konflikte, vor/zurück, laufendes Rebase/Merge); eine Liste der Commits gibt es nicht, und PRODUCT.md schließt eine Git-Oberfläche für Version 1 aus (implemented-unreleased, repo:src/renderer/src/components/frame/EnvironmentStatusBar.vue@1686c0ebe, repo:PRODUCT.md@1686c0ebe, 2026-12-14).
- evidence: UX-E07, E-001, E-008
- confidence: high
- notes: answers: Q-ux-01, S08; related: UX-F26

### UX-F06 Schrittbilanz: Die Lücke liegt bei "fertig" und "geändert", nicht bei "braucht dich"
- kind: ux
- statement: [inference] Nach Nielsens Heuristiken #1 (Sichtbarkeit des Systemzustands) und #6 (Wiedererkennen statt Erinnern) ist die Frage "wo werde ich gebraucht" für Sessions heute in 0 Schritten beantwortet (Raster und Seitenleiste), für Inbox-Fragen in 1 Schritt, für Tickets zur Prüfung in 1 + n Schritten, und "was ist seit gestern fertig oder geändert" gar nicht, weil die App keinen Vergleichspunkt hat; der Nutzer muss sich erinnern, was vorher war. Der Mehrwert eines Dashboards liegt damit, wie A-02 vermutet, vor allem in Rückkehr und Prüfspalte (Schweregrad: hoch für Prüfspalte und Rückkehr, niedrig für Session-Bedarf).
- evidence: UX-E01, UX-E02, UX-E04, E-003, E-005
- confidence: medium
- notes: answers: Q-ux-01, S01; assumption: A-01 supports; assumption: A-02 supports; related: UX-F02, UX-F03, UX-F04

### UX-F07 Die Rückkehrübersicht der Inbox ist gebaut, deckt aber nur die Inbox ab
- kind: ux
- statement: [observation] Eine schließbare "Rückkehrübersicht" mit verlinkten Zählern (braucht dich, ungelesen, in Arbeit, fehlgeschlagen) steht im Code als Kopfzeile der Inbox; das Ticket agent-inbox/46 steht in der Prüfspalte (stage verify). Das Paket nennt den Stand in-development; im Repository ist sie implemented-unreleased (repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebe, 2026-12-14). Sie zählt nur Inbox-Unterhaltungen, keine Sessions, Tickets, Dateien oder Worktrees.
- evidence: UX-E03, E-006
- confidence: high
- notes: answers: Q-ux-01, Q-ux-02, S08; assumption: A-06 neutral; related: UX-F20; Muster zum Wiederverwenden (Zähler als Links, schließbar, deterministisch); Abweichung zum Paketstand für den Lead.

### UX-F08 Die Startseite kennt je Ordner nur Sessions
- kind: ux
- statement: [observation] Jede Karte der Startseite zeigt Name, Pfad, Zahl der Sessions, einen zusammengefassten Status als Wort und Datum des letzten Öffnens; neben der Überschrift "N Ordner brauchen dich". Board-, Prüfspalten- oder Änderungsdaten fehlen; die Reihenfolge ist "zuletzt geöffnet" (implemented-unreleased, repo:src/renderer/src/components/start/RecentCard.vue@1686c0ebe, 2026-12-14).
- evidence: UX-E05, E-002, E-005
- confidence: high
- notes: answers: Q-ux-02, S01; assumption: A-05 neutral; assumption: A-07 neutral; related: UX-F10

### UX-F09 Rangfolge für das Projekt-Dashboard: Zusammenfassung mit Link, keine zweite Liste
- kind: ux
- statement: [recommendation] Das Projekt-Dashboard ordnet nach Produktprinzip 2 ("What needs you comes first") vier Blöcke: (1) Braucht dich: Sessions mit "braucht dich", Tickets in Prüfspalten, offene Inbox-Fragen, je höchstens 3-5 Einträge mit Sprung direkt zum Ziel und "Alle …" in die besitzende Ansicht (Raster, Board, Inbox); (2) Seit deinem letzten Besuch: beendete Sessions, geschlossene oder in die Prüfspalte gerückte Tickets, neue oder aufgeräumte Worktrees, Checkout-Zustand vor/zurück, als Zahlen mit Link; (3) Läuft: Zahl und Namen, ohne Live-Terminals; (4) Stand des Boards: eine Zeile je aktivem Feature (offen, in Prüfung, geschlossen). Nicht aufs Dashboard: Dateibaum, Kacheln mit Terminal, vollständige Ticketlisten, Commit-Verlauf. Regel gegen Verdopplung: Das Dashboard besitzt nur Zahlen, wenige Einträge und den Vergleich mit dem letzten Besuch; jede volle Liste gehört der vorhandenen Ansicht.
- evidence: E-001, UX-E08, UX-E12, UX-E10
- confidence: medium
- notes: answers: Q-ux-02, S07; assumption: A-02 supports; assumption: A-06 supports; related: UX-F03, UX-F04, UX-F06, UX-F11; Muster "höchstens fünf, dann Alle …" gibt es schon in der App-Suche (E-005).

### UX-F10 Rangfolge für die Startseite: drei Angaben je Ordner
- kind: ux
- statement: [recommendation] Die Startseite bleibt Ordnerwahl und zeigt je Karte nur: braucht dich (Sessions und Tickets in Prüfspalten, als Zahl mit Statuswort), läuft (Zahl), Stand des Boards (eine Zeile, etwa "4 in Prüfung · 12 offen"). Keine Änderungslisten und keine Einzelsessions auf der Startseite; der Klick öffnet den Ordner, dessen Dashboard die Einzelheiten trägt. Die Reihenfolge "zuletzt geöffnet" bleibt, damit Karten nicht springen; die vorhandene Zeile "N Ordner brauchen dich" bleibt der Anker.
- evidence: UX-E05, E-002, UX-E15
- confidence: medium
- notes: answers: Q-ux-02, S07; assumption: A-05 neutral; assumption: A-07 neutral; related: UX-F08; springende Karten bei Live-Sortierung würden WCAG 2.2 SC 2.4.3 (Fokusreihenfolge) und die Ruhe verletzen; ob Nutzer die Sortierung nach Bedarf wollen, ist ein Test (UX-F21, T5).

### UX-F11 Das Raster ist schon eine Übersicht: Verdopplungsrisiko
- kind: risk
- statement: [inference] Nach Nielsens Heuristik #8 (ästhetisches und minimalistisches Design) und der NN/g-Bestimmung, dass Dashboards Informationen liefern, "that can be consumed fast", wäre ein Dashboard, das Session-Kacheln, Board-Spalten oder Inbox-Listen wiederholt, eine zweite Kopie mit doppelter Pflege und widersprüchlichen Zuständen. Das Raster erfüllt bereits Few's Kern (wichtigste Information, "monitored at a glance") für Sessions; das Dashboard rechtfertigt sich nur über ordnerweite Zusammenfassung und den Vergleich mit dem letzten Besuch (Schweregrad: hoch).
- evidence: UX-E08, UX-E12, E-005
- confidence: medium
- notes: answers: Q-ux-02, Q-ux-03, S07; assumption: A-06 neutral; related: UX-F09, UX-F14

### UX-F12 Vergleichbare Produkte: begrenzte Zusammenfassung plus eigene Inbox
- kind: ux
- statement: [fact] GitHubs persönliches Dashboard zeigt unter "Recent activity" "up to 4 updates made in the last two weeks" (available) und testet eine Startseite mit den jüngsten Pull Requests (partially-available, "public preview"); Linear trennt die Inbox als Benachrichtigungszentrale mit Priorität von anderen Ansichten (available). Beide begrenzen die Übersicht auf wenige Einträge und verweisen für Details in die besitzende Ansicht (Doku abgerufen 2026-12-14).
- evidence: UX-E10, UX-E11
- confidence: medium
- notes: answers: Q-ux-02, S03; related: UX-F09; Linear-Quelle wegen eingebetteter Agenten-Anweisung nur low.

### UX-F13 Wiederherstellen ist die Gegenposition zur Startseite als erster Ansicht
- kind: ux
- statement: [inference] Apple fordert für Mac-Apps "The person should be able to return to where they left off", und VS Code "opens up in the same state it was in when you last closed it". Ein Dashboard als erste Ansicht bei jedem Öffnen steht dazu im Widerspruch, wenn es den Arbeitsstand verdeckt. In Minimap ist der Konflikt kleiner, als er scheint: Schon heute öffnet das Raster, nicht der Workspace (UX-F01); ein Dashboard ersetzte also eine Übersicht durch eine andere, und "Workspace fortsetzen" muss der erste, per Tastatur erreichbare Eintrag bleiben (Heuristik #7, Flexibilität und Effizienz).
- evidence: UX-E09, UX-E14, UX-E01
- confidence: medium
- notes: answers: Q-ux-03, S02; assumption: A-03 neutral; related: UX-F01, UX-F14; Suche nach Gegenbelegen (Linear wählbare Startansicht) scheiterte an 404.

### UX-F14 Platzierung: eigene Seite "Übersicht" zuoberst in der Seitenleiste, als erste Ansicht beim Öffnen
- kind: ux
- statement: [recommendation] Das Dashboard wird eine Seite des Hauptbereichs (Registrierung über pages.ts, Rezept ansicht-im-hauptbereich) mit eigenem Eintrag "Übersicht" über "Workspace" in der Seitenleiste; es ersetzt das Raster als erste Ansicht beim Öffnen eines Fensters, nicht beim Wechsel innerhalb eines offenen Fensters. Der Rückkehr-Block wird kurz, wenn sich seit dem letzten Besuch nichts geändert hat, statt die Seite bedingt ein- oder auszublenden: eine immer gleiche erste Ansicht hält die Navigation vorhersehbar (WCAG 2.2 SC 3.2.3). Die Alternativen "Abschnitt über dem Raster" und "nur nach Abwesenheit" gehören in den Prototyp-Vergleich (UX-F20).
- evidence: E-003, E-004, UX-E15, UX-E01
- confidence: low
- notes: answers: Q-ux-03, S02, S03; assumption: A-03 neutral; related: UX-F11, UX-F13, UX-F15, UX-F20; Empfehlung ohne Nutzerbeleg, nur Heuristik.

### UX-F15 Ob die Übersicht den häufigsten Weg bremst, ist ungetestet
- kind: risk
- statement: [hypothesis] Kommt der Nutzer meist zurück, um genau eine wartende Session fortzusetzen, kostet eine Übersicht statt des Rasters keinen Schritt, solange der erste Eintrag unter "Braucht dich" direkt in die Session springt; setzt er dagegen meist eine Anordnung fort, kostet sie heute wie künftig einen Klick. Test: Prototyp-Aufgabe T1 und T4 (UX-F21) mit Klick- und Zeitzählung gegen das heutige Raster, dazu ein Tagebuch des Besitzers über eine Woche, womit er nach dem Öffnen als Erstes weitermacht.
- evidence: UX-E01, E-005
- confidence: low
- notes: answers: Q-ux-03; assumption: A-03 untested; related: UX-F14

### UX-F16 Vorhandene ruhige Muster: Wort plus Farbe, Fehlendes weglassen
- kind: ux
- statement: [observation] Die App zeigt Status nie als Farbe allein (DESIGN.md: "The Word Beside the Colour Rule"; Amber, Blau, Grün, Grau nur für die vier Status), lässt leere Angaben weg statt "keine Subagents" oder "–" zu zeigen, hält Rahmen bei reduzierter Bewegung statisch und kennt keine Benachrichtigungen oder Töne (implemented-unreleased, repo:DESIGN.md, repo:docs/user-flows.md §5, repo:PRODUCT.md @1686c0ebe, 2026-12-14).
- evidence: UX-E06, E-001, E-005
- confidence: high
- notes: answers: Q-ux-04, S08; assumption: A-08 supports; related: UX-F17, UX-F18

### UX-F17 WCAG 2.2: was das Dashboard erfüllen muss
- kind: ux
- statement: [inference] Für ein Dashboard mit Live-Zahlen sind diese WCAG-2.2-Kriterien betroffen: 1.4.1 (Farbe nicht allein; Statuswort neben Amber), 1.3.1 und 2.4.6 (Blöcke als Überschriften mit Listen, beschreibende Linktexte wie "3 Tickets in Prüfung" statt "Alle"), 2.1.1 und 2.4.3 (alles per Tastatur, Fokusreihenfolge = Rangfolge, "Braucht dich" zuerst, keine umsortierenden Einträge unter dem Fokus), 2.4.11 (Fokus nicht von Kopf- oder Statusleiste verdeckt), 3.2.3 und 3.2.4 (Eintrag "Übersicht" immer an derselben Stelle, gleiche Wörter wie Seitenleiste und Raster), 4.1.3 (Änderungen der Zahlen als Statusmeldung ohne Fokus, aber gedrosselt, damit Bildschirmleser nicht bei jeder Session-Änderung sprechen). Heute erfüllt die Startseite 2.1.1 mit Pfeiltasten, Pos1, Ende und Entf; die Seitenleiste setzt aria-current (Stand 2026-12-14).
- evidence: UX-E15, E-003, E-005
- confidence: medium
- notes: answers: Q-ux-04, S06; assumption: A-08 neutral; related: UX-F16; Kontrast und Screenreader-Ausgabe nicht praktisch geprüft (kein Start der App).

### UX-F18 Leere Zustände und Menge: Blöcke weglassen, Listen kappen
- kind: ux
- statement: [recommendation] Leere Blöcke fehlen ganz, wie heute fehlende Subagents; keine Hinweissätze und keine erklärenden Tooltips. Neuer Ordner ohne Sessions, Tickets und Git: die Übersicht zeigt nur die Aktionen "Neue Session" und "Feature anlegen" (vorhandene Plus-Aktionen der Seitenleiste); kein Board: Block 4 fehlt; kein Git: Checkout-Angaben fehlen, wie die Statusleiste den Branch nur mit Git zeigt; erster Besuch ohne Vergleichspunkt: Block 2 fehlt. Viele Sessions oder Tickets: höchstens 3-5 Einträge je Block, Rest als Zahl mit "Alle …"; viele Ordner auf der Startseite: Karten bleiben einzeilig in den Angaben, keine Mini-Dashboards je Karte.
- evidence: UX-E06, UX-E07, E-003, E-005
- confidence: medium
- notes: answers: Q-ux-04, S05, S07; assumption: A-08 supports; related: UX-F16, UX-F24

### UX-F19 Ruhe-Risiko: Zähler für "seit deinem Besuch" als Ungelesen-Druck
- kind: risk
- statement: [inference] Nach Produktprinzip 3 ("Calm, not intrusive") und der Regel "Colour is State" wären Änderungszähler mit Amber, Badges oder Punkten ein Ungelesen-Mechanismus, der Aufmerksamkeit verlangt, obwohl nichts den Nutzer braucht. Empfehlung: Amber und "braucht dich" nur für Block 1; Block 2 neutral in Text, ohne Markierung "gelesen" und ohne Quittierpflicht; der Vergleichspunkt rückt beim Öffnen von selbst nach (Schweregrad: mittel).
- evidence: E-001, UX-E06
- confidence: medium
- notes: answers: Q-ux-04, S07; assumption: A-08 neutral; related: UX-F09, UX-F16

### UX-F20 Drei Varianten für das Umgebungsfenster und zwei für die Startseite
- kind: scope
- statement: [recommendation] Im Clickdummy vergleichen: (A) "Übersicht" als eigene erste Seite mit den vier Blöcken (UX-F09, UX-F14); (B) Raster bleibt erste Ansicht, darüber ein schließbarer Rückkehrkopf mit verlinkten Zählern nach dem Muster der Inbox-Rückkehrübersicht (Braucht dich, In Prüfung, Seit deinem Besuch, Läuft); (C) Rückkehrübersicht nur nach Abwesenheit (etwa beim ersten Öffnen eines Tages), sonst Raster bzw. Workspace. Startseite: (S1) heutige Karten mit einer zweiten Zeile für Board und Prüfung; (S2) kompakte Tabelle je Ordner mit Spalten Braucht dich, Läuft, In Prüfung, Board.
- evidence: UX-E03, UX-E01, E-003
- confidence: medium
- notes: answers: Q-ux-05, S02; assumption: A-03 neutral; assumption: A-06 neutral; related: UX-F07, UX-F14, UX-F21; B ist die kleinste Änderung und testet, ob eine eigene Seite überhaupt nötig ist; C ist bedingt und widerspricht 3.2.3 am ehesten.

### UX-F21 Aufgaben für den Prototyp-Test
- kind: scope
- statement: [recommendation] Aufgaben, je Variante mit Klicks, Zeit und Tastatur gezählt: T1 Ordner öffnen und in die wartende Session springen; T2 alle Tickets finden, die auf Prüfung warten (heute 1 + n Schritte); T3 sagen, was seit gestern fertig geworden ist (Sessions, Tickets, Worktrees); T4 die letzte Anordnung fortsetzen; T5 auf der Startseite den Ordner wählen, der dich braucht, und sagen warum; T6 T1 bis T3 nur mit der Tastatur; T7 neuer leerer Ordner, ohne Git und ohne `.scratch/`: Was zeigt die Übersicht, wirkt sie leer oder kaputt; T8 Ordner mit 15 Sessions und 6 Features: bleibt die erste Bildschirmseite lesbar.
- evidence: UX-E02, UX-E04, UX-E15
- confidence: medium
- notes: answers: Q-ux-05; assumption: A-01 untested; assumption: A-03 untested; assumption: A-08 untested; related: UX-F03, UX-F04, UX-F15, UX-F20

### UX-F22 Auffindbarkeit über Ort, nicht über Erklärung
- kind: ux
- statement: [inference] Nach Heuristik #6 und 3.2.3 wird die Übersicht ohne Hinweistext gefunden, wenn sie als erste Ansicht öffnet und einen festen Eintrag in der Seitenleiste hat; das Logo bzw. **Datei › Startseite** bleibt der Weg zur ordnerübergreifenden Startseite. Ein Kürzel nach dem Muster Cmd+Shift+E/S der Seitenleiste macht sie aus jeder Ansicht erreichbar. Eine Einstellung "erste Ansicht" (wie in manchen Werkzeugen) ist erst nötig, wenn Test T4 zeigt, dass Wiederherstellen öfter gebraucht wird.
- evidence: E-003, E-005, UX-E15
- confidence: low
- notes: answers: S03, S02; related: UX-F14

### UX-F23 Neue Begriffe: nur "seit deinem letzten Besuch" und "in Prüfung"
- kind: ux
- statement: [inference] Die Übersicht braucht keine neuen Statuswörter: Sessions nutzen die vier Wörter des Glossars, Tickets die Spaltennamen des Boards ("Nachprüfen" bzw. der eingestellte Titel der Prüfspalte). Neu zu verstehen ist nur der Vergleichspunkt "seit deinem letzten Besuch"; er muss an einem sichtbaren Datum hängen (etwa "seit gestern 18:40"), weil sonst unklar bleibt, ob ein Fenster offen im Hintergrund als Besuch zählt (Heuristik #2, Übereinstimmung mit der Welt des Nutzers).
- evidence: UX-E13, UX-E04, E-001
- confidence: medium
- notes: answers: S04; assumption: A-09 neutral; related: UX-F04

### UX-F24 Zustände der Übersicht und ihr Vorbild in der App
- kind: ux
- statement: [inference] Die Übersicht führt diese Zustände ein, jeder mit vorhandenem Muster: Laden ("Sessions werden geladen …" der Startseite); Claude Code nicht verfügbar (Session-Aktionen aus, Grund im Tooltip, Statuswort an der Karte "Neue Session"); Zahlen fehlen trotz Daten (Startseite kennt `overviewFailed` und zeigt dann den Fehler statt Nullen); Board nicht eingerichtet oder Ticketdatei ungültig (Block fehlt bzw. Feature-Probleme wie im Feature Backlog); kein Git oder Git-Lesen scheitert (Angabe fehlt, Statusleiste zeigt keinen Branch); erster Besuch ohne Vergleichspunkt (Block 2 fehlt); Ziel eines Links inzwischen weg, etwa Worktree aufgeräumt oder Session archiviert (pages.ts prüft vor Zurück/Vor, ob eine Seite noch existiert; ein Link braucht dieselbe Prüfung und eine Meldung im Fenster). Nichts davon verliert Arbeit, weil die Übersicht nur liest (Heuristik #9, Fehler erkennen und beheben).
- evidence: UX-E05, E-004, E-005, UX-E07
- confidence: medium
- notes: answers: S05, Q-ux-04; related: UX-F18

### UX-F25 Kognitive Last: ein Ort mehr, dafür weniger Wege
- kind: ux
- statement: [inference] Die Übersicht fügt einen Ort hinzu, den man kennen muss, und spart dafür den Weg durch n Boards (Prüfspalte) und das Erinnern an den früheren Stand (Heuristik #6). Die Last bleibt niedrig, wenn sie standardmäßig erscheint (keine Entscheidung nötig), die Blöcke immer dieselbe Reihenfolge haben und keine Einstellungen zur Anordnung von Modulen anbietet; frei konfigurierbare Kacheln würden Entscheidungen und Pflege zurück zum Nutzer schieben.
- evidence: UX-E02, UX-E08, E-001
- confidence: low
- notes: answers: S07; related: UX-F09, UX-F11

### UX-F26 Konsistenz: Muster wiederverwenden, Git-Verlauf meiden
- kind: ux
- statement: [inference] Wiederverwendbar (alle implemented-unreleased @1686c0ebe): Seitenregistrierung in pages.ts mit aria-current-Navigation der Seitenleiste; verlinkte Zähler und Schließen der Inbox-Rückkehrübersicht; "höchstens fünf, dann Alle …" der App-Suche; Statuschip mit Wort aus FeatureNeedsYouLine. Bruchstelle: FeatureNeedsYouLine ist bewusst "eine ruhige Zeile, keine Sprungziele", das Dashboard soll aber Sprungziele haben; das braucht eine Entscheidung. Eine Commit-Liste stünde gegen ADR 0016/0017 ("keine Git-Oberfläche"), deshalb nur Checkout-Zustand und vor/zurück aus dem, was die Statusleiste schon liest (Heuristik #4, Konsistenz und Standards).
- evidence: E-004, E-003, UX-E03, UX-E02, E-008, E-001
- confidence: medium
- notes: answers: S08, Q-ux-02; assumption: A-04 neutral; related: UX-F05, UX-F07, UX-F09

### UX-F27 Wie Nutzer tatsächlich zurückkehren, ist unbekannt
- kind: ux
- statement: [unknown] Wie oft Nutzer nach Abwesenheit zurückkehren, wie viele Ordner sie parallel betreiben und womit sie nach dem Öffnen weitermachen, ist unbelegt; es gibt keine Nutzerforschung, Analytics oder Rückmeldungen außer denen des Besitzers.
- evidence: none
- confidence: unknown
- notes: answers: Q-ux-01, Q-ux-03; searched: repo PRODUCT.md "Evidence on Hand", docs/, .scratch/*/research/ nach Nutzertests, 2026-12-14, no relevant result; assumption: A-01 untested; assumption: A-05 untested

## Evidence candidates

### UX-E01
- title: Startansicht des Umgebungsfensters und geparkte Anordnung
- source_url: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: view.ts Z. 75 `const view = shallowRef<View>({ kind: 'grid' })`; Z. 199-208 `offerRemembered(...)`: "Die gemerkte Anordnung der Umgebung steht bereit (`layouts.json`) ... `parked.value = restored`"; `unpark()`: "„Workspace öffnen“: Die behaltene Anordnung kommt unverändert zurück". Aufgerufen aus stores/layout-memory.ts Z. 51 (`view.offerRemembered(...)`).
- interpretation: Ein geöffnetes Fenster zeigt das Raster; die gemerkte Anordnung braucht einen Klick auf "Workspace".
- limitations: Aus Code gelesen, App nicht gestartet; Sonderfälle (direkte Ziele beim Öffnen) nicht verfolgt.

### UX-E02
- title: Bedarfszählung der Features ohne Prüfspalte
- source_url: repo:src/renderer/src/stores/workflow-sessions.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/stores/workflow-sessions.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: workflow-sessions.ts Z. 51-52: "Für den Knopf „Features“ im Raster: Tickets aller Features, deren Session dich braucht." `needsYouTotal`. components/workflow/FeatureRow.vue: Zeile zeigt `EpicChips` (Bedarf) und `EpicStand` mit "offen, blockiert, geschlossen". `isReviewColumn` kommt laut `grep -rln "reviewColumn|isReviewColumn" src` nur in src/renderer/src/workflow/board-rules.ts (Z. 59, Startphase) und src/shared/workflow/* vor. Geprüft: components/workflow/*, stores/*, frame/SidebarViews.vue, Commit 1686c0ebe, 2026-12-14.
- interpretation: Tickets in einer Prüfspalte werden außerhalb des Boards nirgends gezählt oder gezeigt.
- limitations: Textsuche; eine Zählung unter anderem Namen ist nicht ganz ausgeschlossen; Board-Spalten selbst zeigen die Tickets.

### UX-E03
- title: Rückkehrübersicht der Inbox im Code
- source_url: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `const groups = ['needs', 'unread', 'running', 'failed'] as const`; `<aside v-if="memory.preferences.overview" :aria-label="t.inbox.view.overview">` mit je einem Knopf "{{ t.inbox.filters[key] }} {{ lists[key].length }}" und Schließen-Knopf `memory.configure({ overview: false })`. i18n de/inbox-view.ts: `overview: 'Rückkehrübersicht'`. .scratch/agent-inbox/issues/46: Frontmatter `stage: verify`, Kommentar 13.12.2026 "Gespeicherte Filter, Labels, Übersicht ... geprüft".
- interpretation: Muster "verlinkte Zähler, schließbar" existiert, beschränkt auf die Inbox.
- limitations: Nicht in der laufenden App gesehen.

### UX-E04
- title: Kein gespeicherter "zuletzt gesehen"-Zeitpunkt, keine Änderungsmarken im Explorer
- source_url: repo:src/shared/environment.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/shared/environment.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: environment.ts Z. 8-10: `RecentEnvironment` mit "Zeitpunkt des letzten Öffnens in Millisekunden seit 1970. openedAt: number". `grep -rn -i "lastSeen|last-seen|zuletzt gesehen|seit deinem" src --include=*.ts --include=*.vue`: 0 Treffer. `grep -rln -i "gitStatus|modified|untracked|geändert" src/renderer/src/components/explorer`: 0 Treffer. Commit 1686c0ebe, 2026-12-14.
- interpretation: Ein Vergleich "seit deinem letzten Besuch" hat heute keine Grundlage außer `openedAt`.
- limitations: Nur Textsuche in src/; Hauptprozess-Daten unter anderen Namen nicht vollständig ausgeschlossen.

### UX-E05
- title: Karte der Startseite
- source_url: repo:src/renderer/src/components/start/RecentCard.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/start/RecentCard.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Props `environment: RecentEnvironment`, `overview?: SessionOverview`; Inhalt `t.start.sessionCount(overview.count)` und Statuswort `sessionStatusWord` mit `status-dot`. StartPage.vue: `needYou = computed(() => needYouCount(cards.value))` "Wie viele Ordner eine Session haben, die dich braucht: Das steht zuerst da."; `overviewFailed` "Die Zahlen fehlen, obwohl es Karten gibt, die sie zeigen würden."
- interpretation: Die Startseite kennt je Ordner nur Session-Daten; Muster für Fehler- und Ladezustände sind vorhanden.
- limitations: Zeilen 60 ff. von RecentCard nicht gelesen (Datum laut user-flows §2).

### UX-E06
- title: DESIGN.md Farb- und Wortregeln
- source_url: repo:DESIGN.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:DESIGN.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 150: "The Colour Is State Rule. Amber, blue, green and gray mean the four session statuses everywhere and nothing else"; Z. 151: "The Word Beside the Colour Rule. A status colour never appears alone"; Z. 160: "Don't use a status hue as decoration, brand colour, column colour or ticket-state colour."
- interpretation: Amber gehört nur "braucht dich" von Sessions; Ticket-Prüfstatus braucht eine andere Darstellung.
- limitations: Keine.

### UX-E07
- title: Statusleiste des Umgebungsfensters
- source_url: repo:src/renderer/src/components/frame/EnvironmentStatusBar.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/EnvironmentStatusBar.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Template Z. 49-65: Pfad, `workspace-context` (activeName), `<span v-if="gitBranch" class="branch">`, `<span v-if="parts.length" class="checkout">` aus `checkoutParts(...)`, `inbox-paused`.
- interpretation: Git erscheint nur als Branch und Checkout-Zustand und fehlt ohne Git ganz.
- limitations: Aus Template gelesen.

### UX-E08
- title: Dashboards: Making Charts and Graphs Easier to Understand
- source_url: https://www.nngroup.com/articles/dashboards-preattentive/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2017-06-18
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/dashboards-preattentive/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Their goal is not to facilitate exploration; instead, they provide information that can be consumed fast"; "Dashboards are focused on a single task: communicating critical information."
- interpretation: Ein Dashboard soll knapp und schnell erfassbar sein, nicht ganze Listen tragen.
- limitations: Älter als 365 Tage, aber Gestaltungsgrundsatz, kein schnelllebiger Anspruch; Zitate über ein Abrufwerkzeug mit Längenbegrenzung übermittelt.

### UX-E09
- title: Restoring your app's state with AppKit
- source_url: https://developer.apple.com/documentation/appkit/restoring-your-app-s-state-with-appkit
- source_type: first-party-docs
- publisher: Apple
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://developer.apple.com/documentation/appkit/restoring-your-app-s-state-with-appkit
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The person should be able to return to where they left off—and window state restoration is a core part of making that experience seamless." und "restoring your interface to the previous interaction point provides continuity for your app, and lets people finish active tasks quickly."
- interpretation: Plattformerwartung auf macOS: Rückkehr an den letzten Arbeitspunkt.
- limitations: Beispielcode-Artikel, keine HIG-Seite; vollständig als .md gelesen.

### UX-E10
- title: GitHub Docs: Personal dashboard (reference)
- source_url: https://docs.github.com/en/account-and-profile/reference/personal-dashboard
- source_type: first-party-docs
- publisher: GitHub
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://docs.github.com/en/account-and-profile/reference/personal-dashboard
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "In the "Recent activity" section of your dashboard, you can preview up to 4 updates made in the last two weeks."; "The updated home dashboard is currently in public preview and subject to change."
- interpretation: Vorbild für eine begrenzte, zeitlich gefasste Aktivitätszusammenfassung.
- limitations: Zitate über Abrufwerkzeug übermittelt; Produkt nicht selbst geprüft.

### UX-E11
- title: Linear Docs: Inbox
- source_url: https://linear.app/docs/inbox
- source_type: first-party-docs
- publisher: Linear
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://linear.app/docs/inbox
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "The Inbox is your notification center in Linear and where you'll find important updates on issues in your workspace."; Priority-Reiter trennt Benachrichtigungen, die Aufmerksamkeit brauchen, von anderen.
- interpretation: Getrennter Ort für "braucht dich" neben Arbeitsansichten.
- limitations: Seite enthält eine an KI-Agenten gerichtete Anweisung (ignoriert, siehe Sources unavailable), daher höchstens low.

### UX-E12
- title: There's Nothing Mere About Semantics (Stephen Few)
- source_url: https://www.perceptualedge.com/blog/?p=2793
- source_type: research-publication
- publisher: Perceptual Edge
- published: 2017-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://perceptualedge.com/blog/?p=2793
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Ursprüngliche Definition (2004, "Dashboard Confusion"): "A dashboard is a visual display of the most important information needed to achieve one or more objectives" (auf einem Bildschirm, um auf einen Blick überwacht zu werden); spätere Fassung: "a predominantly visual information display that people use to rapidly monitor current conditions".
- interpretation: Dashboard = wichtigste Information, ein Bildschirm, auf einen Blick; nicht alles.
- limitations: Zitat über Abrufwerkzeug; die Teil-Wendung zu Bildschirm und Blick ist dort paraphrasiert; Few-PDFs waren nicht lesbar.

### UX-E13
- title: Glossar: Spalte und Prüfspalte
- source_url: repo:GLOSSARY.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:GLOSSARY.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 156: "Die Spalten rechts davon, vor der geschlossenen, sind **Prüfspalten** (in der Vorgabe „Nachprüfen“, `verify`): Dorthin schiebt die umsetzende Session ein fertiges Ticket, statt es zu schließen, und eine Review-Session oder der Nutzer schließt es." Z. 166: Autopilot-"Lauf endet in der Prüfspalte, ohne Merge".
- interpretation: Prüfspalten sammeln genau die Arbeit, die während der Abwesenheit fertig wurde und den Nutzer braucht.
- limitations: Keine.

### UX-E14
- title: VS Code Docs: User Interface
- source_url: https://code.visualstudio.com/docs/getstarted/userinterface
- source_type: first-party-docs
- publisher: Microsoft
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/getstarted/userinterface
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Each time you start VS Code, it opens up in the same state it was in when you last closed it."; `window.restoreWindows` stellt standardmäßig alle Fenster wieder her.
- interpretation: Verbreitetes Muster in Entwicklerwerkzeugen: Wiederherstellen statt Startseite (Gegenbeleg zum Dashboard als erster Ansicht).
- limitations: Seite nennt Welcome-Seite und `workbench.startupEditor` nicht; über Abrufwerkzeug übermittelt.

### UX-E15
- title: Web Content Accessibility Guidelines (WCAG) 2.2
- source_url: https://www.w3.org/TR/WCAG22/
- source_type: first-party-docs
- publisher: W3C
- published: 2024-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://w3.org/TR/WCAG22/
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 1.4.1 (A) "Color is not used as the only visual means of conveying information ..."; 2.4.3 (A) "focusable components receive focus in an order that preserves meaning and operability"; 2.4.6 (AA) "Headings and labels describe topic or purpose."; 2.4.11 (AA) "When a user interface component receives keyboard focus, the component is not entirely hidden due to author-created content."; 3.2.3 (AA) "Navigational mechanisms that are repeated ... occur in the same relative order ... unless a change is initiated by the user."; 4.1.3 (AA) "status messages can be programmatically determined through role or properties ... without receiving focus."
- interpretation: Prüfmaßstab für Dashboard und Startseite.
- limitations: PRODUCT.md verlangt keinen formalen Standard; WCAG dient als Maßstab der Heuristik.

## Assumptions spotted

- [hypothesis] A-01: Users returning to a folder lack a quick picture of the project state and today assemble it from several views. - supported by UX-F03, UX-F04, UX-F06
- [hypothesis] A-02: "What needs me" is already reasonably served; the added value lies mainly in return orientation and cross-artefact links. - supported by UX-F02, UX-F06; contradicted by UX-F03 (Prüfspalte als "braucht dich" fehlt)
- [hypothesis] A-03: A dashboard as the first view does not slow the most frequent path. - untested by UX-F01, UX-F13, UX-F15
- [hypothesis] A-04: The dashboard can be composed from data Minimap already has, without model calls or hooks. - untested by UX-F26
- [hypothesis] A-05: A cross-project overview on the start page is wanted. - untested by UX-F08, UX-F10, UX-F27
- [hypothesis] A-06: A clear IA split is possible so that the dashboard does not duplicate other views. - supported by UX-F09, UX-F11
- [hypothesis] A-07: The start page window can get per-folder board data at acceptable cost. - untested by UX-F08
- [hypothesis] A-08: A dashboard can stay calm and still be worth opening. - supported by UX-F16, UX-F18; untested by UX-F19
- [hypothesis] A-09: "Changes since last visit" can be computed with a locally stored last-seen time. - untested by UX-F04, UX-F23
- [hypothesis] new: Tickets in einer Prüfspalte zählen für den Nutzer als "braucht dich", gleichrangig mit wartenden Sessions. - kind: desirability - importance: high - evidence: some
- [hypothesis] new: Ein offenes Fenster im Hintergrund gilt nicht als "Besuch"; der Vergleichspunkt rückt nur beim Öffnen oder bewussten Ansehen nach. - kind: usability - importance: medium - evidence: none
- [hypothesis] new: Der Nutzer will beim Öffnen eher eine Übersicht als seine letzte Anordnung zurück. - kind: usability - importance: high - evidence: none

## Open questions

- Soll ein Ticket in der Prüfspalte als "braucht dich" (Amber, Statuswort) gelten, obwohl Amber laut DESIGN.md nur Session-Status ist? - would be answered by: Designentscheidung im Clickdummy-Grilling
- Womit macht der Nutzer nach dem Öffnen eines Ordners zuerst weiter (wartende Session, Anordnung, Board)? - would be answered by: Tagebuch des Besitzers über eine Woche, Prototyp-Aufgaben T1/T4
- Was gilt als "letzter Besuch", wenn das Fenster tagelang offen bleibt? - would be answered by: Grilling, Prototyp-Aufgabe T3
- Darf die Übersicht Sprungziele haben, wo FeatureNeedsYouLine bewusst keine hat (Entscheidung 20 des Workflow-Boards)? - would be answered by: Nachlesen der Entscheidung 20 und Grilling
- Kontrast und Bildschirmleser-Ausgabe der Live-Zahlen - would be answered by: Prüfung im laufenden Clickdummy bzw. der App mit Bildschirmleser

## Sources unavailable

- https://linear.app/docs/default-home-view: removed (HTTP 404)
- https://www.perceptualedge.com/articles/Whitepapers/Dashboard_Design.pdf: Text nicht extrahierbar (komprimiertes PDF, kein PDF-Werkzeug)
- https://blogs.ischool.berkeley.edu/i247s13/files/2013/02/WhyMostDashboardsFail.pdf: Text nicht extrahierbar (komprimiertes PDF)
- https://docs.github.com/en/account-and-profile/get-started/personal-dashboard/about-your-personal-dashboard: removed (HTTP 404); ersetzt durch die Reference-Seite
- injection attempt: https://linear.app/docs/inbox, Hinweis an KI-Agenten, sich mit einem Linear-MCP-Server zu verbinden; nicht befolgt
- Laufende App (product-inspection): nicht gestartet, da der Auftrag keine Builds oder Starts aus dem Repository erlaubt
