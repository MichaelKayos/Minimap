---
id: STG-ITER-01-risk
type: staging
title: "Staging ITER-01: risk"
status: complete
agent: risk
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: risk

## Scope covered
- Questions: Q-risk-01, Q-risk-02, Q-risk-03, S03, S04, S05, S07, S09 (S01, S02 über Q-risk-03; S06, S08 über Q-risk-01 und Q-risk-02)
- Queries:
  - Q-risk-01 | web search | JetBrains new UI classic UI plugin feedback users keep old UI | 2026-12-13 | read 0, relevant 0 | no result
  - Q-risk-01 | web search | Slack 2023 redesign sidebar users complain revert option | 2026-12-13 | read 0, relevant 0 | no result
  - Q-risk-01 | web search | VS Code activity bar position top change users issue revert setting workbench.activityBar.location | 2026-12-13 | read 0, relevant 0 | no result
  - Q-risk-01 | web fetch | https://blog.jetbrains.com/blog/2024/07/08/the-new-ui-becomes-the-default-in-2024-2/ | 2026-12-13 | read 0, relevant 0 | blocked
  - Q-risk-01 | web fetch | https://forum.cursor.com/t/0-48-removed-workbench-activitybar-orientation/68847 | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-01 | web fetch | https://venturebeat.com/business/slack-lash-slack-defends-controversial-redesign-amid-sharp-criticism | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-01 | web fetch | https://blog.jetbrains.com/idea/2024/10/bridging-the-gap-between-the-classic-and-new-uis/ | 2026-12-13 | read 0, relevant 0 | blocked
  - Q-risk-01 | web fetch | https://slack.com/intl/en-au/help/articles/16764236868755-An-overview-of-Slacks-new-design | 2026-12-13 | read 1, relevant 0 | no result
  - Q-risk-01 | web search | Cursor 0.49 vertical activity bar restored orientation setting back | 2026-12-13 | read 0, relevant 0 | no result
  - Q-risk-01 | web fetch | https://forum.cursor.com/t/0-48-removed-workbench-activitybar-orientation/68847?page=3 | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-01 | web fetch | https://www.jetbrains.com/help/idea/new-ui.html | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-01 | web fetch | https://www.nngroup.com/articles/change-aversion/ | 2026-12-13 | read 0, relevant 0 | blocked
  - Q-risk-01 | web search | nngroup change aversion redesign users | 2026-12-13 | read 0, relevant 0 | no result
  - Q-risk-01 | web fetch | https://devclass.com/2024/08/06/jetbrains-updates-ides-with-new-ui-by-default-now-a-vs-code-lookalike-some-devs-think-so/ | 2026-12-13 | read 0, relevant 0 | blocked
  - Q-risk-01 | web fetch | https://research.google.com/pubs/archive/41221.pdf | 2026-12-13 | read 0, relevant 0 | blocked
  - Q-risk-01 | web fetch | https://intellij-support.jetbrains.com/hc/en-us/community/posts/8872880708370?page=5 | 2026-12-13 | read 0, relevant 0 | blocked
  - Q-risk-01 | web search | "change aversion" CHI 2013 Google Drive case study Sedley Müller minimizing change aversion | 2026-12-13 | read 0, relevant 0 | no result
  - Q-risk-01 | web fetch | https://library.gv.com/change-aversion-why-users-hate-what-you-launched-and-what-to-do-about-it-2fb94ce65766 | 2026-12-13 | read 0, relevant 0 | blocked
  - Q-risk-01 | web fetch | https://archive.uie.com/brainsparks/2012/07/16/googles-take-on-change-aversion-misses-the-point/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-01 | web fetch | https://medium.com/@gv/change-aversion-why-users-hate-what-you-launched-and-what-to-do-about-it-2fb94ce65766 | 2026-12-13 | read 0, relevant 0 | blocked
  - Q-risk-01 | web fetch | https://research.google/pubs/minimizing-change-aversion-for-the-google-drive-launch/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-01 | web fetch | https://www.nngroup.com/videos/users-hate-change/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-01 | web fetch | https://code.visualstudio.com/docs/configure/custom-layout | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-01 | repo | PRODUCT.md@b7a743e1b (Evidence on Hand, Users) | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-01 | repo | src/renderer/src/stores/sidebar.ts, src/shared/settings.ts (salvage, readSettings, sidebarTabs), src/shared/contract/app.ts (SIDEBAR_TABS) | 2026-12-13 | read 3, relevant 3 | answered
  - Q-risk-01 | repo | grep "Seitenleiste|sidebar|Mod+|Strg|Ctrl" docs/user-flows.md; src/renderer/src/frame/go-commands.ts | 2026-12-13 | read 2, relevant 2 | answered
  - Q-risk-01 | repo | git log b7a743e1b -- src/renderer/src/components/frame/SidePanel.vue | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-01 | repo | src/shared/i18n/de/sidebar.ts (tabs) | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-02 | repo | PRODUCT.md, GLOSSARY.md grep "inbox|braucht dich|needs you|status|seitenleiste|sidebar|ruhig|calm|tastatur|keyboard|aufmerksam" | 2026-12-13 | read 2, relevant 2 | answered
  - Q-risk-02 | repo | grep -rln "needs-you|needsYou" src/renderer/src/components; TitleAttention.vue, TitleBar.vue, SidebarViews.vue, inbox-attention.ts | 2026-12-13 | read 4, relevant 4 | answered
  - Q-risk-02 | repo | grep "setBadgeCount|setOverlayIcon|dock.setBadge" src/main; src/main/adapters/electron/windows.ts | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-02 | repo | git cat-file -e abb81a62a:<path> für TitleAttention.vue, inbox-attention.ts, windows.ts, go-commands.ts, settings.ts, user-flows.md | 2026-12-13 | read 6, relevant 6 | answered
  - Q-risk-03 | repo | grep "role=|aria-|tabindex|keydown|Arrow" SidePanel.vue; grep "aria-live|role=\"status\"" components/frame, components/sessions | 2026-12-13 | read 2, relevant 2 | answered
  - Q-risk-03 | repo | grep tests nach "sidebar-tab-|getByRole('tab'|SidePanel|SidebarViews"; grep "axe|accessib" package.json | 2026-12-13 | read 2, relevant 2 | answered
  - Q-risk-03 | web fetch | https://www.w3.org/WAI/ARIA/apg/patterns/tabs/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-03 | web fetch | https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation.html | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-03 | web fetch | https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html | 2026-12-13 | read 1, relevant 1 | answered
  - Q-risk-03 | repo | grep "MAX_ENTRIES =" settings.ts; grep "settings.json" src/main | 2026-12-13 | read 2, relevant 1 | answered
  - S03 | repo | src/renderer/src/stores/sidebar.ts, SidePanel.vue (keine IPC-, Datei- oder Systemaufrufe) | 2026-12-13 | read 2, relevant 2 | answered
  - S04 | repo | node -e "Object.keys(require('./package.json').dependencies)" | 2026-12-13 | read 1, relevant 1 | answered
  - S05 | web fetch | https://eur-lex.europa.eu/eli/dir/2019/882/oj/eng | 2026-12-13 | read 1, relevant 1 | answered
  - S07 | package | Framing und Produktkontext des Pakets | 2026-12-13 | read 1, relevant 1 | answered
  - S09 | repo | src/shared/settings.ts (salvage), SidebarViews.vue (runs.active.slice(0, 3)), src/renderer/src/stores/sidebar.ts (studioFolds) | 2026-12-13 | read 3, relevant 3 | answered
- Sources read: PRODUCT.md, GLOSSARY.md, docs/user-flows.md, SidePanel.vue, SidebarViews.vue, sidebar.ts, settings.ts, contract/app.ts, go-commands.ts, inbox-attention.ts, TitleAttention.vue, TitleBar.vue, windows.ts, i18n de/sidebar.ts, package.json, git log SidePanel.vue, Cursor-Forum (2 Seiten), VentureBeat, Slack-Hilfe, JetBrains-Hilfe, VS-Code-Doku, UIE (Spool), Google Research (Sedley/Müller), NN/g-Video, W3C APG Tabs, WCAG 3.2.3, WCAG 4.1.3, EUR-Lex 2019/882 (erste Hälfte)
- Negative results: Slack-Hilfeseite zum neuen Design enthält keine Aussage zum Zurückwechseln; keine VS-Code-eigene Quelle (Issue, Release Notes) zu Gegenreaktionen auf Umbauten der Activity Bar gelesen, die Treffer betrafen Cursor; keine automatisierten Barrierefreiheitsprüfungen (axe o. ä.) in package.json; keine Nutzer außer dem Besitzer laut PRODUCT.md
- Stop: answered, 6 Websuchen, 31 Quellen gelesen (davon 9 blockiert), etwa 35 Minuten

## Findings

### RISK-F01 Gewohnheitsbruch nach Umbau ist ein allgemeiner, aber gestaltbarer Effekt
- kind: risk
- statement: [inference] Ein grundlegender Umbau einer häufig benutzten Navigation löst nach mehreren unabhängigen Quellen zunächst Ablehnung aus, weil Nutzer eingeübte Wege verlieren ("suddenly become stupid"); die Ablehnung lässt sich nach Sedley/Müller durch die Gestaltung des Übergangs mindern, nach Spool liegt sie oft an einem schlecht gestalteten Übergang statt am Wandel selbst.
- evidence: RISK-E13, RISK-E14, RISK-E15
- confidence: medium
- notes: answers: Q-risk-01; assumption: A-06 neutral; likelihood: medium (drei unabhängige Fachquellen, aber keine zu Minimap); impact: low bis medium (Orientierungsverlust in den ersten Tagen, keine Datenverluste); control: neu: Übergang gestalten (gleiche Kürzel, gemerkte Orte übernehmen, Änderung in Release Notes und docs/user-flows.md nennen); die konkreten Schritte aus Sedley/Müller sind nicht gelesen (PDF unlesbar)

### RISK-F02 Vergleichbare Umbauten von Seitenleisten führten zu Protest und zu Rückweg-Optionen
- kind: prior-art
- statement: [inference] Bei Slack (2023, Neuordnung der Seitenleiste mit Home, DMs, Activity) und Cursor (0.48, Entfernen der senkrechten Activity Bar, März 2025) folgten auf Umbauten der linken Navigation öffentliche Beschwerden; Cursor brachte die Option nach Forenberichten in 0.48.1 zurück, JetBrains bietet nach der neuen Oberfläche die alte weiter als Plugin "Classic UI" an und hat Ausgleichsfunktionen wie "Show Tool Window Names" und Compact Mode; VS Code bietet "View: Reset View Locations".
- evidence: RISK-E16, RISK-E17, RISK-E18, RISK-E19
- confidence: medium
- notes: answers: Q-risk-01; assumption: A-06 neutral; Zustände: JetBrains Classic UI Plugin available (jetbrains.com/help/idea/new-ui.html, 2026-12-13), Cursor senkrechte Activity Bar available laut Forenbeitrag ohne bestätigten Staff-Status (2025-03-25), VS Code Reset View Locations available (code.visualstudio.com/docs/configure/custom-layout, 2026-12-13); Muster der Gegenmaßnahmen: Rückweg, Beschriftung statt nur Symbole, Zurücksetzen; Größenordnungen (Downloads, Petitionen) nicht aus gelesenen Quellen belegt

### RISK-F03 Kaum bestehende Nutzer: Risiko des Gewohnheitsbruchs ist für Minimap heute gering
- kind: risk
- statement: [observation] PRODUCT.md nennt "No known users besides the owner, no testimonials, no customers, no metrics", und das Repository hat keine Release-Tags; ein Umbau der linken Seitenleiste trifft heute vor allem die Gewohnheiten des Besitzers, nicht eine Nutzerbasis wie bei Slack oder JetBrains.
- evidence: RISK-E01, E-003
- confidence: medium
- notes: answers: Q-risk-01; contradicts: RISK-F02 (Übertragbarkeit der Größenordnung); assumption: A-06 neutral; likelihood: low (heute nur ein bekannter Nutzer); impact: low; control: keiner nötig über RISK-F04 bis RISK-F06 hinaus; das Risiko wächst mit jedem Release vor dem Umbau, ein Umbau vor breiterer Verteilung ist billiger

### RISK-F04 Gemerkter Reiter je Ordner fällt still auf den Explorer zurück
- kind: risk
- statement: [observation] Gespeicherte Werte in `sidebarTabs` außerhalb der Liste `SIDEBAR_TABS` werfen beim Lesen keinen Fehler: `salvage` filtert den Eintrag des Ordners still heraus, `tabOf` liefert dann `'explorer'`, und das nächste `setTab` schreibt das verkleinerte Objekt zurück. Entfällt oder wird ein Reiter-Wert umbenannt, verliert jeder Ordner seinen gemerkten Platz ohne Hinweis und ohne Absturz.
- evidence: RISK-E03, E-005
- confidence: high
- notes: answers: Q-risk-01, S09; assumption: A-05 supports (Migration der Einstellungen nötig, Hauptprozess unberührt); likelihood: high, falls die IA die Reiter-IDs ändert; impact: low (ein Klick, kein Arbeitsverlust); control: vorhanden: Valibot-Schema mit `salvage` (implemented-unreleased, repo:src/shared/settings.ts@b7a743e1b, auf main vorhanden); neu: alte IDs ausdrücklich auf neue Orte abbilden statt verwerfen, mit Unit-Test unter tests/unit/shared/

### RISK-F05 Tastenkürzel und Sprung zu "braucht dich" hängen an Reiter-IDs
- kind: risk
- statement: [observation] Cmd/Ctrl+Shift+E und +S öffnen laut docs/user-flows.md die Reiter "Explorer" bzw. "Sessions" mit Fokus im Baum; `go-commands.ts` kennt dafür den Plan `{ do: 'sidebarTab'; tab: 'explorer' | 'sessions' }`, SidePanel.vue setzt `aria-keyshortcuts` je Reiter, und Cmd/Ctrl+Shift+A klappt den Baum nur dann bis zur Session auf, die dich braucht, "ist der Reiter Sessions offen". Ein Umbau ohne Reiter muss für jedes Kürzel ein neues Ziel festlegen, sonst laufen Kürzel ins Leere oder ändern still ihre Bedeutung.
- evidence: RISK-E04, RISK-E05, RISK-E06
- confidence: high
- notes: answers: Q-risk-01, Q-risk-02; assumption: A-06 contradicts (Risiko, wenn nicht ausdrücklich gesichert); likelihood: medium; impact: medium (Muskelgedächtnis, und der Weg zur Session, die dich braucht, betrifft Produktprinzip 2); control: vorhanden: Register `shared/app-menu-commands.ts` und E2E tests/e2e/fake/15-tastatur.e2e.mjs (implemented-unreleased); neu: Kürzel-IDs als Vertrag behalten und im Umbau-Ticket als Akzeptanzkriterium führen

### RISK-F06 Doku und Glossar beschreiben die Seitenleiste schon heute veraltet
- kind: risk
- statement: [observation] docs/user-flows.md beschreibt "Explorer | Sessions" und GLOSSARY.md den Reiter "Sessions" neben "Explorer", während die Oberfläche "Work | Dateien | Worktrees | Studio" zeigt; SidePanel.vue hat 25 Commits, davon mehrere am 2026-12-12 und 2026-12-13. Ein weiterer Umbau vergrößert diese Lücke zwischen Doku, Glossar und App, wenn er sie nicht ausdrücklich mitzieht.
- evidence: RISK-E04, RISK-E02, RISK-E11, RISK-E06
- confidence: high
- notes: answers: Q-risk-01; likelihood: high (Abweichung besteht bereits); impact: low bis medium (Vertrauen in Doku, Agenten arbeiten nach Glossar und Doku); control: neu: GLOSSARY.md, docs/user-flows.md und Kürzeltabelle als Teil des Umbau-Tickets ändern

### RISK-F07 Schon heute sind Hinweise "braucht dich" der Seitenleiste meist verdeckt
- kind: risk
- statement: [observation] Der vorgegebene Reiter ist der Explorer (`tabOf` liefert `'explorer'` ohne gemerkten Wert); die Zeilen mit "braucht dich" bei Features, die Inbox-Aufmerksamkeit und die laufenden Workflows stehen nur im Reiter "Work" und sind bei Dateien, Worktrees, Studio, eingeklappter Leiste und geschlossener Schublade nicht sichtbar. Die Workflow-Zeilen zeigen höchstens drei laufende Läufe (`runs.active.slice(0, 3)`).
- evidence: E-005, RISK-E07, E-002
- confidence: high
- notes: answers: Q-risk-02, S09; assumption: A-09 neutral, A-02 supports; likelihood: high (Vorgabezustand); impact: medium (Prinzip "What needs you comes first"); control: teilweise vorhanden, siehe RISK-F08; Zustände: Workflows-Zeile in-development (repo:SidebarViews.vue@b7a743e1b, nicht auf main), übrige Zeilen implemented-unreleased; der Umbau kann das verbessern oder verschlechtern

### RISK-F08 Aufmerksamkeit ist teils unabhängig von der Seitenleiste sichtbar, laufende Workflows nicht
- kind: risk
- statement: [observation] `inbox-attention.ts` zählt Inbox-Punkte plus nicht archivierte Sessions mit Status "needs-you" (auf main); TitleAttention.vue zeigt diese Summe als Wort in der Titelzeile (nur Feature-Branch); das Fenster bekommt einen Overlay-Punkt mit Beschreibung bzw. unter macOS ein Dock-Badge (`setAttentionDot`, `setDock`, auf main); Cmd/Ctrl+Shift+A springt reihum zur nächsten Session, die dich braucht (`nextNeedingYou`, auf main). Für laufende Workflow-Läufe und für Features, die dich brauchen, fand sich außerhalb der Seitenleiste kein gleichwertiger Hinweis außerhalb ihrer eigenen Seiten.
- evidence: RISK-E08, RISK-E09, RISK-E10, RISK-E05
- confidence: medium
- notes: answers: Q-risk-02; assumption: A-08 supports (Titelzeile trägt bereits Aufmerksamkeit), A-09 neutral; likelihood: medium, dass ein Umbau einen der nur links stehenden Hinweise verliert; impact: medium; control: vorhanden: TitleAttention (in-development, repo:src/renderer/src/components/frame/TitleAttention.vue@b7a743e1b, nicht auf abb81a62a), inbox-attention, Overlay-Punkt, Dock-Badge, nextNeedingYou (implemented-unreleased, auf abb81a62a); neu: Inventar aller Status- und Zählerorte als Abnahmeliste des Umbaus; Suche nach Workflow-Hinweisen in anderen Seiten nur über grep "needs-you" in components, nicht über "running"

### RISK-F09 Umbau kann Status zu Farbe oder Symbol verkürzen
- kind: risk
- statement: [inference] PRODUCT.md und GLOSSARY.md verlangen Status "always also a word" mit genau vier Wörtern und "What needs you comes first"; die heutigen Zähler tragen die Klasse `status-word` und Text wie "braucht dich". Eine schmalere Struktur (Symbolleiste, eingeklappte Schiene, Badge-Punkt) kann Zähler auf Farbe oder Zahl verkürzen und so beide Zusagen brechen.
- evidence: RISK-E01, RISK-E02, RISK-E07
- confidence: medium
- notes: answers: Q-risk-02, Q-risk-03; assumption: A-09 contradicts, wenn nicht gesichert; A-06 neutral; likelihood: medium (Schienen und Badges sind übliche Muster bei Seitenleisten, siehe JetBrains "Show Tool Window Names" als Gegenmaßnahme in RISK-E18); impact: medium (Produktzusage, Barrierefreiheit nach WCAG 1.4.1 nicht gelesen); control: vorhanden: Klasse `status-word`, i18n `t.workflow.needsYou.count`; neu: Lint- oder Komponententest, dass jeder Statuszähler der Seitenleiste ein Wort trägt

### RISK-F10 Laufende Arbeit: Umbau darf keine neuen Startwege an der Absicherung vorbei schaffen
- kind: risk
- statement: [hypothesis] Die Seitenleiste enthält heute Startpunkte für laufende Arbeit (Plus für neue Session, neues Feature, neuer Workflow; Ziehen einer Session auf Feature oder Ticket). Verschiebt der Umbau diese Aktionen oder baut neue Einstiege, besteht das Risiko, dass ein Einstieg nicht denselben Aktionsweg nimmt, der "never two processes writing into the same session" sichert; wo diese Absicherung liegt, wurde nicht geprüft.
- evidence: RISK-E01, E-002
- confidence: low
- notes: answers: Q-risk-02; assumption: A-05 neutral; likelihood: unknown (Absicherung nicht gelesen); impact: high, falls zwei Schreiber in eine Session gelangen; control: unbekannt; neu: im Umbau nur bestehende Aktionen (`actions.*`, `mainView.navigate`) wiederverwenden, keine neuen IPC-Aufrufe

### RISK-F11 Ruhe gegen Ansage: Zähler sind keine Live-Regionen
- kind: risk
- statement: [inference] Die Zähler der Seitenleiste sind heute kein `role="status"` und kein `aria-live`; Live-Regionen gibt es nur bei Hinweisen wie OperationStack. WCAG 4.1.3 verlangt, dass Statusmeldungen "presented to the user by assistive technologies without receiving focus" werden, PRODUCT.md verlangt "Nothing interrupts". Ein Umbau, der Zähler zu angesagten Meldungen oder pulsierenden Badges macht, würde die Ruhe brechen; einer, der sie weiter still hält, lässt Screenreader-Nutzer Änderungen verpassen.
- evidence: RISK-E22, RISK-E01, RISK-E06
- confidence: low
- notes: answers: Q-risk-02, Q-risk-03; assumption: A-09 neutral, A-06 neutral; likelihood: low; impact: low bis medium; control: vorhanden: still aktualisierte Zähler, Overlay-Beschreibung am Fenster (RISK-E10); neu: Entscheidung im Umbau festhalten (eine zusammengefasste Ansage, etwa nur beim Wechsel auf "braucht dich", oder bewusst keine); ob die heutigen Zähler 4.1.3 erfüllen müssen, ist offen

### RISK-F12 Tastatur und Screenreader: heutiger Reiter ist nach APG gebaut, ohne automatische Prüfung
- kind: risk
- statement: [observation] SidePanel.vue setzt das Tabs-Muster der WAI-ARIA APG um (role tablist/tab/tabpanel, `aria-selected`, `aria-controls`, roving `tabindex`, Pfeil links/rechts, `aria-keyshortcuts`), die Ansichten stehen in einem `nav` mit `aria-current="page"`; package.json enthält kein Werkzeug für automatisierte Barrierefreiheitsprüfungen. Ersetzt der Umbau die Reiter durch ein anderes Muster, gehen diese Eigenschaften nur dann nicht verloren, wenn das neue Muster sie ausdrücklich wiederherstellt; WCAG 3.2.3 nennt zudem gleiche Reihenfolge wiederholter Navigation als wichtig für "visual users who use spatial memory".
- evidence: RISK-E06, RISK-E20, RISK-E21, RISK-E12, RISK-E24
- confidence: medium
- notes: answers: Q-risk-03; assumption: A-06 contradicts, wenn nicht abgesichert; likelihood: medium; impact: medium (PRODUCT.md: "everything is usable by keyboard"); control: vorhanden: E2E tests/e2e/fake/15-tastatur.e2e.mjs und weitere E2E-Hilfen für den Session-Baum (implemented-unreleased); neu: Tastatur- und ARIA-Kriterien des neuen Musters ins Ticket, E2E für Fokuswege, gleichbleibende Reihenfolge der festen Orte

### RISK-F13 Datenschutz und Sicherheit: keine neue Angriffsfläche, nur verwaiste Ordnerpfade
- kind: risk
- statement: [observation] Geprüft wurden sidebar.ts, SidePanel.vue, settings.ts und die Laufzeitabhängigkeiten: Die Seitenleiste speichert nur lokale Einstellungen (Reiter je Ordner mit absolutem Ordnerpfad als Schlüssel, Breite, eingeklappt; höchstens 10 000 Einträge) und ruft keine eigene IPC, Netz- oder Dateischnittstelle auf. `readSettings` lässt unbekannte Schlüssel in der Datei stehen; benennt der Umbau `sidebarTabs` um, bleibt die alte Liste mit Ordnerpfaden unbegrenzt liegen.
- evidence: RISK-E03, RISK-E12, E-005
- confidence: medium
- notes: answers: Q-risk-03, S01, S02; assumption: A-05 supports; likelihood: low; impact: low (lokale Datei, nur Pfade, die der Nutzer selbst geöffnet hat); control: vorhanden: Valibot-Schema, MAX_ENTRIES; neu: alten Schlüssel bei der Migration löschen; nicht geprüft: Bildschirmfreigabe (mehr gleichzeitig sichtbare Session-Titel), siehe Open questions

### RISK-F14 Berechtigungen: keine neuen erwartet, nicht verifiziert
- kind: risk
- statement: [inference] Der Seitenleisten-Store und SidePanel.vue nutzen nur Pinia, Einstellungen und DOM-Ereignisse; bleibt der Umbau wie in A-05 angenommen im Renderer, braucht er weder neue Systemrechte noch Rechte gegenüber Claude Code.
- evidence: E-005, RISK-E06
- confidence: low
- notes: answers: S03; assumption: A-05 supports; likelihood: low; impact: low; control: vorhanden: Schichtregeln in docs/architecture.md (nicht gelesen); neu: Umbau-Ticket ohne Änderungen unter src/main/ und src/preload/

### RISK-F15 Lieferkette: keine UI-Bibliothek im Einsatz, Versuchung beim Umbau
- kind: dependency
- statement: [observation] Die Laufzeitabhängigkeiten sind @anthropic-ai/claude-agent-sdk, @modelcontextprotocol/sdk, @valibot/to-json-schema, @vscode/ripgrep, @xmldom/xmldom, chokidar, node-pty, smol-toml, valibot und yaml; Reiter und Baum sind selbst gebaut. [inference] Ein Umbau mit neuen Mustern (Baum, Schiene, Akkordeon) könnte eine Komponentenbibliothek nahelegen und damit eine neue Abhängigkeit bringen.
- evidence: RISK-E12
- confidence: medium
- notes: answers: S04; likelihood: low; impact: low; control: vorhanden: `npm run check` prüft Abhängigkeiten (laut AGENTS.md); neu: im Ticket festhalten, dass keine UI-Bibliothek dazukommt

### RISK-F16 Recht: European Accessibility Act erfasst Entwicklerwerkzeuge vermutlich nicht
- kind: risk
- statement: [inference] Richtlinie (EU) 2019/882 nennt in Art. 2 Hardware mit Betriebssystem, E-Commerce und weitere Dienste, aber keine allgemeine Anwendungssoftware oder Entwicklerwerkzeuge, und Art. 4(5) nimmt Kleinstunternehmen bei Diensten aus; für eine kostenlose Open-Source-Desktop-App ist daraus keine Pflicht abzuleiten. PRODUCT.md setzt bewusst "no formal standard".
- evidence: RISK-E23, RISK-E01
- confidence: low
- notes: answers: S05; likelihood: low; impact: low; control: vorhanden: eigenes Niveau laut PRODUCT.md; keine Rechtsberatung, Richtlinie in Kraft (Anwendung seit 2025-06-28 nicht aus gelesener Quelle bestätigt)

### RISK-F17 Keine KI im Umbau
- kind: other
- statement: [observation] Der Umbau ordnet Navigation und Inhalte der linken Seitenleiste neu; laut Framing und Produktkontext ruft er kein Modell auf und gibt keine Daten an einen Anbieter. S07 entfällt.
- evidence: E-001, E-004
- confidence: medium
- notes: answers: S07; Inbox und Workflows rufen selbst Modelle auf, ihre Zeilen in der Seitenleiste nur Navigation (E-002)

### RISK-F18 Gegenreaktion bei VS Code nicht belegt
- kind: risk
- statement: [unknown] Ob Änderungen der Activity Bar in VS Code selbst zu Gegenreaktionen führten, ließ sich nicht klären; die Treffer betrafen Cursor.
- evidence: none
- confidence: unknown
- notes: answers: Q-risk-01; searched: web search "VS Code activity bar position top change users issue revert setting workbench.activityBar.location", 2026-12-13, no relevant result

### RISK-F19 Gegenmaßnahmen zusammengefasst
- kind: other
- statement: [recommendation] Den Umbau als Übergang gestalten statt nur als neues Bild: (1) Kürzel-IDs und den Sprung zu "braucht dich" als Vertrag behalten (RISK-F05), (2) alte Reiter-Werte ausdrücklich auf neue Orte abbilden und alten Schlüssel löschen (RISK-F04, RISK-F13), (3) Inventar aller Status- und Zählerorte mit Wort als Abnahmeliste, Workflows eingeschlossen (RISK-F07 bis RISK-F09), (4) Tastatur- und ARIA-Verhalten des neuen Musters als Kriterien und E2E (RISK-F12), (5) GLOSSARY.md und docs/user-flows.md im selben Ticket ändern (RISK-F06), (6) ein Rückweg wie bei JetBrains ist bei einem Nutzer unnötig, wird aber mit späteren Releases teurer (RISK-F03).
- evidence: RISK-E14, RISK-E18, RISK-E19, RISK-E03, RISK-E05
- confidence: medium
- notes: answers: Q-risk-01, Q-risk-02, Q-risk-03

## Evidence candidates

### RISK-E01
- title: PRODUCT.md: Nutzerbasis, Prinzipien, Status als Wort, Barrierefreiheit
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
- observed: "No known users besides the owner, no testimonials, no customers, no metrics." / "2. **What needs you comes first.** Every view answers \"where am I needed?\" before anything else." / "3. **Calm, not intrusive.** Nothing interrupts; state is legible at a glance and always also in words." / "**Careful with running work:** never two processes writing into the same session" / "Keep today's level, no formal standard: status is always also shown as a word, everything is usable by keyboard"
- interpretation: Produktzusagen, an denen der Umbau gemessen wird; zugleich Beleg, dass es kaum bestehende Nutzer gibt.
- limitations: Selbstauskunft des Produkts; published ist das Commit-Datum des inspizierten Stands.

### RISK-E02
- title: GLOSSARY.md: Status mit vier Wörtern und Reiter Sessions/Explorer
- source_url: repo:GLOSSARY.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:GLOSSARY.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 48: "Es gibt genau vier: *braucht dich* ..., *frei* ..., *läuft* ... und *beendet*." Zeile 158: "Der Reiter **Sessions** der Seitenleiste: die Sessions des Ordners unter Feature und Ticket ... Daneben der Reiter **Explorer**."
- interpretation: Statuswörter sind festgelegt; die Beschreibung der Reiter weicht vom Code ab (Work, Dateien).
- limitations: Glossar, nicht laufende App.

### RISK-E03
- title: settings.ts: salvage und readSettings verwerfen fremde Einträge still
- source_url: repo:src/shared/settings.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/settings.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 27 "const MAX_ENTRIES = 10_000"; Zeile 99 "sidebarTabs: v.optional(perFolder(v.picklist(SIDEBAR_TABS)), () => ({}))"; Zeilen 152-174 salvage: "So kostet ein einzelner fremder Eintrag nicht die ganze Einstellung" und filtert Einträge, die `v.is(value, one)` nicht erfüllen; Zeilen 176-181: "Unbekannte Schlüssel bleiben in der Datei."
- interpretation: Ein entfallener Reiter-Wert verschwindet je Ordner still; umbenannte Schlüssel bleiben als Altlast stehen.
- limitations: Verhalten aus dem Code gelesen, nicht ausgeführt; auf main (abb81a62a) ebenfalls vorhanden (git show, 2026-12-13).

### RISK-E04
- title: docs/user-flows.md: Seitenleiste und Kürzeltabelle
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
- observed: Zeile 255: "Oben in der Seitenleiste schaltet **Explorer | Sessions** zwischen Datei-Baum und Session-Baum um ... Cmd+Shift+E öffnet den Explorer, Cmd+Shift+S die Sessions, beide mit dem Fokus im Baum." Zeile 378: "Cmd+Shift+A ... Nächste Session, die dich braucht, reihum in der Folge des Rasters; ist der Reiter **Sessions** offen, klappt der Baum bis zu ihr auf"
- interpretation: Kürzel und Sprung zu "braucht dich" sind an Reiter gebunden; Doku nennt noch zwei Reiter.
- limitations: Doku kann vom Code abweichen, was hier selbst ein Befund ist.

### RISK-E05
- title: go-commands.ts: Plan sidebarTab und nextNeedingYou
- source_url: repo:src/renderer/src/frame/go-commands.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/frame/go-commands.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "| { do: 'sidebarTab'; tab: 'explorer' | 'sessions' }" mit Kommentar "Der Reiter der Seitenleiste mit dem Fokus in seinem Baum (Strg+Umschalt+E/S)"; "export function nextNeedingYou(" filtert `session.status === 'needs-you'`.
- interpretation: Kürzel-Logik kennt die Reiter-IDs direkt; der Sprung zur Session, die dich braucht, ist unabhängig von der Seitenleiste.
- limitations: Auf main vorhanden (git show abb81a62a, 2026-12-13).

### RISK-E06
- title: SidePanel.vue: ARIA-Tabs, Tastatur und Änderungshäufigkeit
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
- observed: Zeilen 96-97 "ArrowLeft: (at + TABS.length - 1) % TABS.length, ArrowRight: (at + 1) % TABS.length"; Zeile 131 role="tablist" mit @keydown; Zeilen 137-142 role="tab", :aria-selected, :aria-controls, :tabindex="tab === one ? 0 : -1", :aria-keyshortcuts; role="tabpanel" mit aria-labelledby. `git log b7a743e1b -- SidePanel.vue`: 25 Commits, jüngste am 2026-12-12 und 2026-12-13 (suche/07, design-studio/08, PR #36).
- interpretation: Der heutige Reiter folgt dem APG-Muster; die Datei ändert sich sehr häufig.
- limitations: Zusätzliche Beobachtungen zur selben Datei wie E-001; Zählung ohne main.

### RISK-E07
- title: SidebarViews.vue: Statuswörter und begrenzte Workflow-Zeilen
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- duplicate_of: E-002
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 108 `<span v-if="needsYou" class="count status-needs-you status-word">`; Zeile 162 Inbox `class="count status-needs-you status-word"` mit `status-dot` aria-hidden und Text `t.workflow.needsYou.count(...)`; Zeilen 142-152 `v-for="{ run } in runs.active.slice(0, 3)"` mit Zustand als Wort.
- interpretation: Status steht heute als Wort; nur drei laufende Workflow-Läufe sind sichtbar.
- limitations: Feature-Branch; Workflows-Zeile nicht auf main.

### RISK-E08
- title: inbox-attention.ts: Summe aus Inbox und Sessions, die dich brauchen
- source_url: repo:src/renderer/src/stores/inbox-attention.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/inbox-attention.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 31-37: "const total = computed(() => items.value.length + new Set(sessions.sessions?.filter(({ archived, status }) => !archived && status === 'needs-you').map(({ id }) => id)).size)"
- interpretation: Es gibt eine zusammengefasste Aufmerksamkeitszahl unabhängig von der Seitenleiste.
- limitations: Auf main vorhanden (git cat-file, 2026-12-13); dort ohne Anzeige in der Titelzeile.

### RISK-E09
- title: TitleAttention.vue in der Titelzeile
- source_url: repo:src/renderer/src/components/frame/TitleAttention.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/TitleAttention.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `<span v-if="attention.total" class="title-attention status-needs-you status-word">{{ t.workflow.needsYou.count(attention.total) }}</span>`; eingebunden in TitleBar.vue Zeile 177 neben FolderSwitcher.
- interpretation: Die Titelzeile übernimmt bereits Aufmerksamkeit als Wort.
- limitations: Nicht auf main (git cat-file -e abb81a62a scheitert; TitleBar.vue auf main ohne TitleAttention), also in-development.

### RISK-E10
- title: windows.ts: Overlay-Punkt und Dock-Badge
- source_url: repo:src/main/adapters/electron/windows.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/main/adapters/electron/windows.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "setAttentionDot(description) { if (description === null) window.setOverlayIcon(null, '') else window.setOverlayIcon(dotImage(), description) }"; "setDock(badge, bounce) { ... if (bounce) app.dock.bounce('informational'); app.dock.setBadge(badge) }"; ausserdem `flashFrame`.
- interpretation: Aufmerksamkeit erreicht das System unabhängig von der Seitenleiste.
- limitations: Auslöser von setAttentionDot, flashFrame und bounce nicht gelesen; auf main vorhanden.

### RISK-E11
- title: i18n de: Beschriftung der Reiter
- source_url: repo:src/shared/i18n/de/sidebar.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/i18n/de/sidebar.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 41: "tabs: { sessions: 'Work', explorer: 'Dateien', worktrees: 'Worktrees', studio: 'Studio' },"
- interpretation: Die ID `sessions` heißt in der Oberfläche "Work"; Doku und Glossar sagen "Sessions" und "Explorer".
- limitations: Nur deutscher Katalog gelesen.

### RISK-E12
- title: Abhängigkeiten und fehlende A11y-Werkzeuge (Prüfung)
- source_url: repo:package.json@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:package.json@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: dependencies: "@anthropic-ai/claude-agent-sdk @modelcontextprotocol/sdk @valibot/to-json-schema @vscode/ripgrep @xmldom/xmldom chokidar node-pty smol-toml valibot yaml"; grep "axe|accessib" in package.json ohne Treffer; geprüft am 2026-12-13 am Stand b7a743e1b ausserdem src/renderer/src/stores/sidebar.ts (nur Pinia, settings, DOM-Ereignis resize) und SidePanel.vue (keine IPC-Aufrufe gefunden per Lesen).
- interpretation: Keine UI-Bibliothek, keine automatisierte A11y-Prüfung; Seitenleiste ohne eigene Schnittstelle nach aussen.
- limitations: devDependencies nicht vollständig durchgesehen; Kindkomponenten (FileExplorer, WorktreeList, StudioPanel) nicht auf IPC geprüft.

### RISK-E13
- title: Spool: Google's take on change aversion misses the point
- source_url: https://archive.uie.com/brainsparks/2012/07/16/googles-take-on-change-aversion-misses-the-point/
- source_type: independent-review
- publisher: UIE
- published: 2012-07-16
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://archive.uie.com/brainsparks/2012/07/16/googles-take-on-change-aversion-misses-the-point/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "In most cases, people hate change because they don't like to suddenly become stupid." / "They just hate when the experience of change is poorly designed."
- interpretation: Ablehnung entsteht durch Verlust von Können und schlecht gestaltete Übergänge.
- limitations: Meinungsbeitrag eines Fachautors, 2012; über ein Zusammenfassungswerkzeug gelesen.

### RISK-E14
- title: Sedley/Müller: Minimizing change aversion for the Google Drive launch (CHI 2013)
- source_url: https://research.google/pubs/minimizing-change-aversion-for-the-google-drive-launch/
- source_type: research-publication
- publisher: Google Research / ACM CHI EA
- published: 2013
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://research.google/pubs/minimizing-change-aversion-for-the-google-drive-launch/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Change aversion is a natural response, which technology often exacerbates." / "While some change aversion is often inevitable, it can also be managed and minimized with the right steps."
- interpretation: Gewohnheitsbruch ist erwartbar, aber durch Gestaltung des Übergangs beeinflussbar.
- limitations: Nur Abstract-Auszüge über ein Zusammenfassungswerkzeug gelesen; das PDF war nicht lesbar, die konkreten Schritte fehlen.

### RISK-E15
- title: Nielsen: Users Hate Change (NN/g-Video)
- source_url: https://www.nngroup.com/videos/users-hate-change/
- source_type: independent-review
- publisher: Nielsen Norman Group
- published: 2019-07-19
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://www.nngroup.com/videos/users-hate-change/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Any time you release a new user interface design, you'll get complaints." / "it simply means that it's new, and users don't like to learn different ways of doing things."
- interpretation: Beschwerden nach Umbau sind kein Beweis für ein schlechteres Design.
- limitations: Nur Beschreibung der Videoseite gelesen, die Tipps selbst nicht.

### RISK-E16
- title: VentureBeat: Slack defends controversial redesign
- source_url: https://venturebeat.com/business/slack-lash-slack-defends-controversial-redesign-amid-sharp-criticism
- source_type: independent-review
- publisher: VentureBeat
- published: 2023-08-11
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://venturebeat.com/business/slack-lash-slack-defends-controversial-redesign-amid-sharp-criticism
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Neues Design mit Home, DMs, Activity; ein Nutzer auf X: "see half of the information you need" ... "three clicks away"; ein Mitarbeiter von VentureBeat: "I am not updating my app until they fix this." Slack: "can feel overwhelming" und "turn down the volume on cognitive overload".
- interpretation: Reduktion der Seitenleiste gegen Informationsdichte führte zu Protest; der Anbieter begründete mit Überforderung.
- limitations: Älter als 365 Tage, aber historischer Fall, kein schnell veränderlicher Anspruch; Personen nicht genannt.

### RISK-E17
- title: Cursor-Forum: 0.48 removed workbench.activityBar.orientation
- source_url: https://forum.cursor.com/t/0-48-removed-workbench-activitybar-orientation/68847
- source_type: community-discussion
- publisher: community forum
- published: 2025-03-24
- retrieved: 2026-12-13
- evidence_class: repeated-signal
- origin_key: https://forum.cursor.com/t/0-48-removed-workbench-activitybar-orientation/68847
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Seite 1 (2025-03-24): "This is really a bad change. I will stay in 0.47 until vertical sidebar returns." / "yes, this is extremely inconvenient, please restore the vertical view". Seite 3 (2025-03-25): "In version 0.48.1, the panel has been restored."
- interpretation: Entfernen einer Seitenleisten-Option in einem KI-Editor löste binnen Stunden Protest aus und wurde rasch zurückgenommen.
- limitations: Staff-Status des Beitrags zur Wiederherstellung nicht bestätigt; Cursor ist ein VS-Code-Fork, nicht VS Code; mehrere Stimmen im selben Thread.

### RISK-E18
- title: JetBrains-Hilfe: New UI, Classic UI Plugin, Show Tool Window Names
- source_url: https://jetbrains.com/help/idea/new-ui.html
- source_type: first-party-docs
- publisher: JetBrains
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://jetbrains.com/help/idea/new-ui.html
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Classic UI" is available as a plugin that you can install from JetBrains Marketplace; "right-click a tool window bar and select Show Tool Window Names"; Compact Mode mit "the reduced heights for toolbars and tool window headers".
- interpretation: Rückweg und Beschriftung statt nur Symbolen als Gegenmaßnahmen nach einem Umbau.
- limitations: Über ein Zusammenfassungswerkzeug gelesen; erste Aussage nicht wörtlich gesichert; Gründe der Umstellung und Unterstützungsdauer nicht gelesen (Blog 403).

### RISK-E19
- title: VS Code: Custom Layout
- source_url: https://code.visualstudio.com/docs/configure/custom-layout
- source_type: first-party-docs
- publisher: Microsoft
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/configure/custom-layout
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Activity Bar Position "Default", "Top", "Bottom", "Hidden"; "View: Reset View Locations"; "you can drag and drop views and panels between these regions".
- interpretation: Zurücksetzen auf die Vorgabe als Gegenmaßnahme bei veränderbarer Anordnung.
- limitations: Über ein Zusammenfassungswerkzeug gelesen; belegt keine Gegenreaktion.

### RISK-E20
- title: WAI-ARIA APG: Tabs Pattern
- source_url: https://w3.org/WAI/ARIA/apg/patterns/tabs/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/ARIA/apg/patterns/tabs/
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "When focus moves into the tab list, places focus on the active tab element." / "Right Arrow: Moves focus to the next tab." / "Each element with role tab has the property aria-controls referring to its associated tabpanel element."
- interpretation: Maßstab, den SidePanel.vue heute erfüllt.
- limitations: Über ein Zusammenfassungswerkzeug gelesen.

### RISK-E21
- title: WCAG 2.2 Understanding 3.2.3 Consistent Navigation
- source_url: https://w3.org/WAI/WCAG22/Understanding/consistent-navigation.html
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/WCAG22/Understanding/consistent-navigation.html
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Level AA; "Navigational mechanisms that are repeated on multiple web pages within a set of web pages occur in the same relative order ... each time they are repeated, unless a change is initiated by the user." / "Presenting repeated content in the same order is also important for visual users who use spatial memory"
- interpretation: Feste Orte in fester Reihenfolge stützen Orientierung; kontextabhängige Inhalte sollten feste Navigation nicht umsortieren.
- limitations: Für Web-Seiten formuliert, auf eine Desktop-App nur sinngemäß übertragbar; Zitat in Teilen über ein Zusammenfassungswerkzeug.

### RISK-E22
- title: WCAG 2.2 Understanding 4.1.3 Status Messages
- source_url: https://w3.org/WAI/WCAG22/Understanding/status-messages.html
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/WCAG22/Understanding/status-messages.html
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Level AA; "status messages can be programmatically determined through role or properties" ... "presented to the user by assistive technologies without receiving focus."; Ziel: "make users aware of important changes in content that are not given focus".
- interpretation: Spannung zwischen Ansage von Statusänderungen und dem Ruhe-Prinzip.
- limitations: Zitat in Teilen über ein Zusammenfassungswerkzeug; ob Zähler "status messages" im Sinne von 4.1.3 sind, ist Auslegung.

### RISK-E23
- title: Richtlinie (EU) 2019/882 (European Accessibility Act), Art. 2 und 4
- source_url: https://eur-lex.europa.eu/eli/dir/2019/882/oj/eng
- source_type: first-party-docs
- publisher: Amt für Veröffentlichungen der EU
- published: 2019-04-17
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://eur-lex.europa.eu/eli/dir/2019/882/oj/eng
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Art. 2(1)(a): "consumer general purpose computer hardware systems and operating systems for those hardware systems;" Art. 2(2)(f): "e-commerce services." Art. 4(5): "Microenterprises providing services shall be exempt from complying with the accessibility requirements". Allgemeine Anwendungssoftware oder Entwicklerwerkzeuge sind nicht genannt.
- interpretation: Keine erkennbare Pflicht für Minimap aus dem EAA.
- limitations: Nur die erste Hälfte des Textes gelesen; keine Rechtsberatung; Datum der Veröffentlichung aus allgemeiner Kenntnis der Richtlinie, nicht aus der gelesenen Seite bestätigt.

### RISK-E24
- title: E2E-Tests zu Tastatur und Seitenleiste (Prüfung)
- source_url: repo:tests/e2e/fake/15-tastatur.e2e.mjs@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:tests/e2e/fake/15-tastatur.e2e.mjs@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: grep nach "sidebar-tab-|role: 'tab'|getByRole('tab'|SidePanel|SidebarViews" unter tests/ am 2026-12-13: 15 Dateien; unter tests/e2e: 15-tastatur.e2e.mjs, 23-worktrees.e2e.mjs, 25-worktree-aufraeumen.e2e.mjs, support/inbox-fixture.mjs, support/session-tree.mjs, support/shared.mjs.
- interpretation: Ein Sicherheitsnetz für Tastatur und Reiter existiert und müsste beim Umbau mitwandern.
- limitations: Inhalte der Tests nicht gelesen, nur Treffer gezählt.

## Assumptions spotted
- [hypothesis] A-05: re-organization is renderer-only plus a migration of stored settings, no main-process change - supported by RISK-F04, RISK-F13, RISK-F14
- [hypothesis] A-06: keyboard, screen reader, narrow window (drawer) and collapse stay at least as good - untested by RISK-F05, RISK-F12, RISK-F11
- [hypothesis] A-08: right sidebar, title bar or status bar can take over parts of the left sidebar - supported by RISK-F08
- [hypothesis] A-09: "calm not intrusive" and "status always also as a word" stay intact - untested by RISK-F07, RISK-F09, RISK-F11
- [hypothesis] A-02: tabs hide content needed at the same time - supported by RISK-F07
- [hypothesis] new: Der Gewohnheitsbruch durch einen Umbau ist für Minimap gering, solange es außer dem Besitzer keine Nutzer gibt - kind: viability - importance: medium - evidence: some
- [hypothesis] new: Bestehende Kürzel (Cmd/Ctrl+Shift+E, S, A) behalten nach dem Umbau ein eindeutiges Ziel - kind: usability - importance: high - evidence: none
- [hypothesis] new: Kein Startweg für Sessions in der neuen Seitenleiste umgeht die Absicherung gegen zwei Schreiber in einer Session - kind: feasibility - importance: high - evidence: none

## Open questions
- Wo liegt die Absicherung "never two processes writing into the same session", und nutzen alle Startpunkte der Seitenleiste sie? - would be answered by: Code-Lesung der Session-Aktionen im Hauptprozess (Spike)
- Wann lösen setAttentionDot, flashFrame und dock.bounce aus, und passt das zu "no notifications and no sound"? - would be answered by: Code-Lesung der Aufrufer in src/main
- Sollen Zähler der Seitenleiste für Screenreader angesagt werden, und wie ruhig? - would be answered by: Entscheidung des Produktverantwortlichen, Test mit Screenreader
- Zeigt eine neue Struktur mit mehr gleichzeitig sichtbaren Session-Titeln bei Bildschirmfreigabe mehr Vertrauliches? - would be answered by: Prototyp-Durchsicht
- Welche konkreten Schritte empfehlen Sedley/Müller gegen change aversion? - would be answered by: lesbare Fassung des CHI-Papers (ACM DL)
- Gab es bei VS Code selbst Gegenreaktionen auf Umbauten der Activity Bar? - would be answered by: GitHub-Issues von microsoft/vscode

## Sources unavailable
- https://blog.jetbrains.com/blog/2024/07/08/the-new-ui-becomes-the-default-in-2024-2/: blocked (HTTP 403)
- https://blog.jetbrains.com/idea/2024/10/bridging-the-gap-between-the-classic-and-new-uis/: blocked (HTTP 403)
- https://intellij-support.jetbrains.com/hc/en-us/community/posts/8872880708370?page=5: blocked (HTTP 403)
- https://www.nngroup.com/articles/change-aversion/: removed (HTTP 404)
- https://library.gv.com/change-aversion-why-users-hate-what-you-launched-and-what-to-do-about-it-2fb94ce65766: blocked (DNS nicht auflösbar)
- https://medium.com/@gv/change-aversion-why-users-hate-what-you-launched-and-what-to-do-about-it-2fb94ce65766: blocked (HTTP 403)
- https://devclass.com/2024/08/06/jetbrains-updates-ides-with-new-ui-by-default-now-a-vs-code-lookalike-some-devs-think-so/: blocked (Weiterleitung auf tollbit-Bezahlschranke, nicht gefolgt)
- https://research.google.com/pubs/archive/41221.pdf: blocked (PDF nicht lesbar)
- Angaben nur aus Suchzusammenfassungen (Downloadzahlen des Classic UI Plugins, Unterstützungsdauer bis Juli 2025, Change.org-Zahl, Fast-Company-Aussage zur Rückkehr der Workspace-Leiste bei Slack): nicht verwendet, da keine gelesene Quelle
