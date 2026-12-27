---
id: seitenleiste-links-evidence
type: evidence-register
title: "Evidence register: Linke Seitenleiste grundsätzlich neu gestalten"
status: current
iteration: ITER-01
---

# Evidence register: Linke Seitenleiste grundsätzlich neu gestalten

### E-001
- title: SidePanel.vue mit vier Reitern auf dem Feature-Branch
- source_url: repo:src/renderer/src/components/frame/SidePanel.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidePanel.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "const TABS: readonly SidebarTab[] = ['sessions', 'explorer', 'worktrees', 'studio']" — Reiter-Umschalter (role=tablist) über die volle Breite, Inhalt je Reiter darunter; Work enthält SidebarViews über dem SessionTree; Dateien den FileExplorer; Worktrees die WorktreeList; Studio das StudioPanel; Breite per SidebarResizer, im schmalen Fenster Schublade.
- interpretation: Die linke Seitenleiste bündelt heute vier unabhängige Inhalte hinter Reitern; nur einer ist gleichzeitig sichtbar.
- limitations: Stand des Feature-Branches, nicht von main; zeigt Aufbau, nicht Nutzung.

### E-002
- title: SidebarViews.vue mit Navigationszeilen über dem Session-Baum
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Im Reiter Work stehen über dem Session-Baum die Zeilen Arbeitsbereich (Zahl der Felder, Plus öffnet Workspace-Umschalter), Alle Sessions (Zahl, Plus = Neue Session mit Optionen), Features (Zahl oder „braucht dich“, Plus = Neues Feature), Workflows (laufende Läufe, Plus = Neuer Workflow) und Inbox (Zahl, daneben „Alle zuklappen“ des Baums); aria-current markiert die Seite des Hauptbereichs.
- interpretation: Seitenwechsel des Hauptbereichs (Navigation) und ein Objektbaum (Inhalt) teilen sich einen Reiter.
- limitations: Stand des Feature-Branches; Reihenfolge und Beschriftungen aus dem Code, nicht aus der laufenden App.

### E-003
- title: SidePanel.vue auf main mit drei Reitern
- source_url: repo:src/renderer/src/components/frame/SidePanel.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidePanel.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "const TABS: readonly SidebarTab[] = ['sessions', 'explorer', 'worktrees']"; SidebarViews.vue auf main nutzt Arbeitsbereich, Alle Sessions, Features, Inbox, aber keine Workflows-Zeile.
- interpretation: Reiter Studio und Zeile Workflows kamen erst mit dem Feature-Branch dazu; die Zahl der Einträge wächst mit jedem Feature.
- limitations: Kein Release-Tag im Repository; „auf main“ heißt implemented-unreleased.

### E-004
- title: Aussage des Produktverantwortlichen zu den Problemen der Seitenleiste
- source_url: doc:.scratch/app-rahmen/research/seitenleiste-links/iterations/ITER-01/intake.md
- source_type: internal-doc
- publisher: Produktverantwortlicher Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: hypothesis
- origin_key: doc:.scratch/app-rahmen/research/seitenleiste-links/iterations/ITER-01/intake.md
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "Navigation und Inhalt vermischt; Zu viele Reiter; Skaliert nicht" — Belege: "Nur meine Erfahrung (keine Notizen oder Tickets)"
- interpretation: Stakeholder-Aussage: schärft die Fragestellung, ist aber kein Nutzerbeleg für das Problem.
- limitations: Eine Person, eigene Erfahrung, keine Messung; kein Nutzerbeleg.

### E-005
- title: Seitenleisten-Store merkt Reiter je Ordner, Breite und Einklappen
- source_url: repo:src/renderer/src/stores/sidebar.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/sidebar.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Der gewählte Reiter je Ordner; was der Nutzer nicht gewählt hat, ist der Explorer." Breite gemerkt in den Einstellungen (sidebarWidth), eingeklappt (sidebarCollapsed); im Studio klappt die linke Leiste unter 1440 px ein; rechte Leiste (rightSidebarWidth) teilt sich die Fensterbreite.
- interpretation: Zustand der Seitenleiste ist je Umgebung gespeichert; ein Redesign muss Migration dieser Einstellungen bedenken.
- limitations: Nur Store-Ebene.

### E-006
- title: Interne Recherche „Worktrees in der Seitenleiste: wie Werkzeuge sie zeigen“
- source_url: repo:.scratch/worktree-management/research/seitenleiste-ux-2026-12-10.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/worktree-management/research/seitenleiste-ux-2026-12-10.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Abschnitt 4: „Nach Status gruppieren ist beliebt, aber umstritten“; „Conductor hat den Gruppiermodus wieder entfernt“ (0.75.0: „Removed the experimental Sidebar chats setting and sidebar grouping mode“); „Springende Reihenfolge galt bei Conductor als Fehler“ (0.45.0). Empfehlung 22: „Ab etwa 10 Worktrees öffnet Strg+F ein Filterfeld“ (als Einschätzung markiert).
- interpretation: Sekundärsammlung zu Mustern in Agenten-Werkzeugen; die Schwelle 10 ist eine eigene Schätzung.
- limitations: Interne Recherche, Conductor-Seite 5 nicht selbst nachgeprüft; Teile als „nur Suchtreffer“ markiert und hier nicht verwendet.

### E-007
- title: Integrationsreview IR-12 „Projekt- und Ticketkontext in schmalen Feldern erhalten“
- source_url: repo:.scratch/integrationsreview/issues/12-orientierung.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/integrationsreview/issues/12-orientierung.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Work und Work… sind schwer auseinanderzuhalten. Im engen Chat fehlen Ticket und Anbieter.“ Abnahmekriterium: „Bei Standardbreite sind Work und Worktrees in DE und EN unterscheidbar.“ P2, Navigation, „Vor Merge nein“, Status needs-triage.
- interpretation: Reviewer sehen ein Unterscheidungsproblem bei vier Reitern.
- limitations: Agenten-Review mit Screenshots, kein Nutzer; betrifft Beschriftung und Breite.

### E-008
- title: Integrationsreview Design und UX, Zeile zur Seitenleiste
- source_url: repo:.scratch/integrationsreview/specs/design-und-ux.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/integrationsreview/issues/12-orientierung.md@b7a743e1b
- duplicate_of: E-007
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 3: „Die größte Verbesserung ist mehr Orientierung beim Wechsel der Arbeitsfläche.“ Z. 13: „Karten, Menü und Sidebar ordnen sich der Arbeit unter. Die vier gleich breiten Reiter zeigen trotzdem „Work“ neben „Work…“, deutsch zusätzlich „Datei…“.“
- interpretation: Dieselbe Review-Quelle wie E02; lobt die Zurückhaltung der Seitenleiste und kritisiert nur die Reiterbeschriftung.
- limitations: Gleiche Origin wie E02, zählt nicht doppelt.

### E-009
- title: UX-Review des Studio-Clickdummys
- source_url: repo:.scratch/design-studio/research/ux-review-clickdummy.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/design-studio/research/ux-review-clickdummy.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Sieben Flächen gleichzeitig: linke Seitenleiste, Tableiste, … rechte Seitenleiste. Bei Arbeitsfenstern von 1280 px ist das die Obergrenze“; „Runde 2 muss die Rangfolge festlegen: Seite > Chat > Rückmeldungen > linke Seitenleiste.“ „Im Studio ist die linke Seitenleiste unter 1440 px standardmäßig eingeklappt.“
- interpretation: Die linke Seitenleiste hat in dieser Arbeitssituation den niedrigsten Rang.
- limitations: Heuristische Review mit fiktiver Persona, kein Nutzer.

### E-010
- title: Tickets app-rahmen/31 und design-studio/16 (Abnahme und Einklappen)
- source_url: repo:.scratch/app-rahmen/issues/31-seitenleiste-unter-der-titelzeile.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-08
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/app-rahmen/issues/31-seitenleiste-unter-der-titelzeile.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: app-rahmen/31: „2026-12-08: Vom Nutzer unter Windows von Hand geprüft: alles wie gewünscht. Geschlossen.“; „Nicht in diesem Ticket: Die flache Liste „Alle Sessions / Features / Aktiv / Beendet“ aus dem Dummy. Sie war nur Platzhalter; der Session-Baum bleibt.“ design-studio/16 (repo:.scratch/design-studio/issues/16-seitenleiste-folgt-tab.md@b7a743e1b): Kriterium „[x] Im Studio ist die linke Seitenleiste eingeklappt“.
- interpretation: Der Produktverantwortliche war mit der Seitenleiste nach 31 zufrieden; im Studio tritt sie zurück.
- limitations: „Nutzer“ ist hier der Produktverantwortliche (Stakeholder); Stand vor Studio-Reiter und Workflows-Zeile.

### E-011
- title: suche/07 „Suchfelder der Seitenleiste entfernen“
- source_url: repo:.scratch/suche/issues/07-suchfelder-der-seitenleiste-entfernen.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/suche/issues/07-suchfelder-der-seitenleiste-entfernen.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Die Suchfelder in den Reitern „Work“ und „Worktrees“ entfallen; Mod+F und `/` im Session-Baum öffnen die Suche mit „Sessions““. Entscheidung 2026-12-13: „„Alle zuklappen“ steht im Reiter „Work“ nicht mehr in einer eigenen Zeile, sondern … am Ende der Zeile „Inbox““.
- interpretation: Finden ist aus der Seitenleiste ausgelagert; Platz in der Seitenleiste ist knapp genug, dass Zeilen eingespart werden.
- limitations: Feature-Stand; Status „ready-for-agent“/Prüfspalte, nicht released.

### E-012
- title: docs/user-flows.md §16a „Seitenleiste und Session-Baum“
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
- observed: Z. 253–262: Umschalten Explorer | Sessions, Reiter je Ordner gemerkt, Cmd+Shift+E/S; Baum nach Feature und Ticket; Statuspunkt, Wort im Tooltip, amber Punkt an Überschriften; Klick öffnet Session im Vollbild aus jeder Ansicht; Kontextmenü Öffnen, Daneben öffnen, Umbenennen, Archivieren, Ticket öffnen, Beenden/Fortsetzen, Neue Session zum Ticket; „Ein Suchfeld hat der Baum nicht, auch der Reiter Worktrees nicht.“
- interpretation: Beschreibt die angebotenen Aufgaben, nicht ihre Nutzung.
- limitations: Doku nennt noch „Explorer | Sessions“ (zwei Reiter), der Code drei bzw. vier; zeigt Angebot, keine Häufigkeit.

### E-013
- title: Suche nach Nutzerbelegen zur Seitenleiste in Repository und Tracker
- source_url: repo:.scratch@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Geprüft am 2026-12-13 auf b7a743e1b: (1) `grep -rliE "seitenleiste|sidebar|SidePanel|Reiter" .scratch` → 121 Dateien, davon gelesen: integrationsreview/issues/12, specs/design-und-ux.md, app-rahmen/issues/31, 51, suche/issues/07, design-studio/issues/16, research/ux-review-clickdummy.md, worktree-management/research/seitenleiste-ux-2026-12-10.md, issues/09, 22, sessions/issues/42, 33, 44, agent-and-session-organization/spec.md; (2) Grep nach Beschwerdewörtern (finde, verwirr, unklar, überladen, vermisch, gleichzeitig) neben Seitenleiste/Reiter in .scratch und docs → 25 Treffer, keiner eine Nutzerbeschwerde; (3) `gh issue list --state all` für MichaelKayos/Minimap → 1 Issue („Zeilennummern“), keines zur Seitenleiste. Keine Interviews, Umfragen oder Analytik unter docs.paths.
- interpretation: Es gibt keine erfasste Nutzerstimme zur linken Seitenleiste; das Problem ruht auf Stakeholder-Erfahrung und Agenten-Reviews.
- limitations: Grep findet nur die gewählten Wörter; mündliches Feedback oder private Kanäle sind nicht erfasst.

### E-014
- title: sessions/44, Messung mit 293 Sessions
- source_url: repo:.scratch/sessions/issues/44-session-liste-gezielt-aktualisieren.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/sessions/issues/44-session-liste-gezielt-aktualisieren.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Gemessen am 8.12.2026 unter Windows mit Agent SDK 0.3.332 und 293 Sessions: `listSessions()` ca. 560 ms …“
- interpretation: Auf dem Entwicklerrechner liegen einige hundert Sessions vor, über alle Projekte.
- limitations: Zählt Sessions aller Projekte, misst Ladezeit, nicht die Bedienbarkeit der Seitenleiste; archivierte und beendete eingeschlossen.

### E-015
- title: sessions/33 „Raster für viele Sessions“
- source_url: repo:.scratch/sessions/issues/33-raster-fuer-viele-sessions.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/sessions/issues/33-raster-fuer-viele-sessions.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Zwanzig Sessions passen auf einen großen Bildschirm, und der Nutzer findet die drei, die ihn brauchen, mit einem Klick.“ Status resolved.
- interpretation: Das Produkt plant für etwa 20 gleichzeitige Sessions je Umgebung im Hauptbereich; die Aufgabe „die finden, die mich brauchen“ wird dort schon bedient.
- limitations: Zielwert des Teams, keine Nutzerbeobachtung; betrifft das Raster, nicht die Seitenleiste.

### E-016
- title: Cursor-Forum: „Agents Window sidebar unusable for multi-repo orchestration …“
- source_url: https://forum.cursor.com/t/agents-window-sidebar-unusable-for-multi-repo-orchestration-no-recent-list-no-multi-chat-view-repo-groups-bury-active-work/166317
- source_type: community-discussion
- publisher: Cursor-Community-Forum
- published: 2026-07-21
- retrieved: 2026-12-13
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/agents-window-sidebar-unusable-for-multi-repo-orchestration-no-recent-list-no-multi-chat-view-repo-groups-bury-active-work/166317
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Nutzer (Windows): „There is no global recent or active list for fast hopping; navigation is a per-repo history dump“; „every other repo's live chats disappear under a scroll of old sessions.“ Beschreibt „Switching among two or three real threads.“ Staff (2026-07-23): „the customize (filter) menu lets you change Group by to Updated (a global recency list)“, dazu „Status“ und „the Show filters can hide done/archived sessions“; „The Agents Window has a tiled layout so you can have multiple chats open at once“. Nutzer hatte die Option nicht gefunden, weil das Symbol nach Filter aussieht; Staff: das Symbol verwirre auch ihn.
- interpretation: Aktive Arbeit wird durch Gruppierung nach Repo vergraben; Lösung lag in Sortierung/Filter, die schwer auffindbar war.
- limitations: Ein Nutzer, Multi-Repo-Kontext; Seite über WebFetch-Zusammenfassung gelesen, Zitate wie geliefert; Reaktionszahlen nicht sichtbar.

### E-017
- title: Cursor-Forum: „Put Recently Used Agents at Top“
- source_url: https://forum.cursor.com/t/put-recently-used-agents-at-top/167516
- source_type: community-discussion
- publisher: Cursor-Community-Forum
- published: 2026-08-05
- retrieved: 2026-12-13
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/put-recently-used-agents-at-top/167516
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Paraphrase: Nutzer mit vielen Agenten über mehrere Projekte; das Agents Window „organizes everything by repo, which can be challenging“; er durchsucht bei jedem Kontextwechsel die Ordnerstruktur. Staff (2026-08-06): Gruppierung „Updated“ im Menü „Customize Sidebar“.
- interpretation: Zweite unabhängige Stimme für „aktive/zuletzt genutzte zuerst“.
- limitations: Ein Nutzer; keine Zahlen; WebFetch-Zusammenfassung.

### E-018
- title: Cursor-Forum: „Filter agent chat sidebar for active sessions only“
- source_url: https://forum.cursor.com/t/filter-agent-chat-sidebar-for-active-sessions-only/178214
- source_type: community-discussion
- publisher: Cursor-Community-Forum
- published: 2026-11-12
- retrieved: 2026-12-13
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/filter-agent-chat-sidebar-for-active-sessions-only/178214
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Nutzer: mit Sessions über mehrere Workspaces „it becomes laborious to find active chats we are working on in parallel“; will nicht von Hand an- und abheften. Antwort (Rolle nicht gekennzeichnet): kein Filter nach Minuten; Filter Status = Working, Needs Attention, Unread oder Gruppierung „Updated“ mit Abschnitt „Today“.
- interpretation: Wunsch, nur die laufende Arbeit zu sehen; Anheften als lästige Umgehung.
- limitations: Ein Nutzer; WebFetch-Zusammenfassung.

### E-019
- title: Cursor-Forum: „Scope sidebar for current workspace“
- source_url: https://forum.cursor.com/t/scope-sidebar-for-current-workspace/176227
- source_type: community-discussion
- publisher: Cursor-Community-Forum
- published: 2026-10-26
- retrieved: 2026-12-13
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/scope-sidebar-for-current-workspace/176227
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „now the tab shows everything from every workspace or repo I've ever accessed.“ Nutzer will die Begrenzung auf den offenen Workspace zurück. Antwort: im klassischen Editorfenster bleibt die Liste je Workspace.
- interpretation: Gegenstimme zur globalen Liste: Im Ein-Projekt-Kontext ist die Begrenzung gewünscht.
- limitations: Ein Nutzer; WebFetch-Zusammenfassung.

### E-020
- title: VS Code #26777 „Allow multiple views to show at the same time“
- source_url: https://github.com/microsoft/vscode/issues/26777
- source_type: issue-tracker
- publisher: GitHub microsoft/vscode
- published: 2017-05-16
- retrieved: 2026-12-13
- evidence_class: repeated-signal
- origin_key: https://github.com/microsoft/vscode/issues/26777
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Would be nice to be able to have both a left and right sidebar i,e file tree in left and VSC in right.“ 871 Daumen hoch am Ausgangsbeitrag. Kommentar 2021-10-06: „So I still have to switch between file explorer to debug to access the debug bar at top.“ Geschlossen als erledigt am 2022-04-12 (zweite Seitenleiste).
- interpretation: Starke Nachfrage nach gleichzeitig sichtbaren Ansichten in einer IDE; gelöst durch eine zweite Seitenleiste.
- limitations: Älter als 365 Tage; IDE-, nicht Agenten-Kontext; WebFetch-Zusammenfassung.

### E-021
- title: NN/g „Tabs, Used Right“
- source_url: https://nngroup.com/articles/tabs-used-right/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2024-08-02
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/tabs-used-right
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Reiter passen, „When users don't need to simultaneously see information presented under different tabs“, sonst „users must repeatedly switch between tabs to compare or reference information“. „In-page tabs are not for navigation“; „Mixing in-page and navigation tabs within one tab control will disorient users.“ Zuletzt geprüft 2026-09-02.
- interpretation: Expertenrichtlinie zu beiden Annahmen A-01 und A-02.
- limitations: Allgemeine Richtlinie, keine Studie zu Seitenleisten von Agenten-Werkzeugen; WebFetch-Zusammenfassung.

### E-022
- title: Claude Code #38036 „Session folders/grouping in Claude Code Desktop sidebar“
- source_url: https://github.com/anthropics/claude-code/issues/38036
- source_type: issue-tracker
- publisher: GitHub anthropics/claude-code
- published: 2026-03-24
- retrieved: 2026-12-13
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/38036
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „The session list in Claude Code Desktop is a single flat list, which becomes difficult to navigate when working across multiple projects concurrently. Finding the right session requires scrolling through an undifferentiated list, adding friction to context-switching.“ Paraphrase: sechs Repos, oft mehrere aktive Sessions je Projekt, „10+“ Sessions. 1 Reaktion; als not planned wegen Inaktivität geschlossen (2026-04-22); Bot nennt #36968, #22617, #30850 als mögliche Duplikate; Beteiligter (2026-05-20): Gruppierung und Sortierung sind schon einstellbar.
- interpretation: Flache Liste kippt schon bei wenigen Projekten; mehrere ähnliche Anfragen existieren.
- limitations: Eine Reaktion; Duplikate nicht gelesen; WebFetch-Zusammenfassung.

### E-023
- title: Claude Code #54044 „Bulk-manage Recents in Claude Code sidebar“
- source_url: https://github.com/anthropics/claude-code/issues/54044
- source_type: issue-tracker
- publisher: GitHub anthropics/claude-code
- published: 2026-04-27
- retrieved: 2026-12-13
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/54044
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „The Recents list … accumulates indefinitely.“ „Today my Recents list has 768 sessions in a single project and the only way to prune it is to manually `rm` session `.jsonl` files … and relaunch the app.“ Als Duplikat von #13514 geschlossen.
- interpretation: Unbegrenztes Wachstum in einem Projekt; Umgehung mit Risiko.
- limitations: Ein Nutzer; WebFetch-Zusammenfassung.

### E-024
- title: Claude Code #94181 „scheduled task runs pile up as dozens of loose sessions“
- source_url: https://github.com/anthropics/claude-code/issues/94181
- source_type: issue-tracker
- publisher: GitHub anthropics/claude-code
- published: 2026-09-14
- retrieved: 2026-12-13
- evidence_class: repeated-signal
- origin_key: https://github.com/anthropics/claude-code/issues/94181
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „An hourly monitoring task produced ~40 near-identical sessions in under two days, drowning out real work sessions.“ Weitere Stimme: 4 stündliche Aufgaben, etwa 96 Sessions am Tag, etwa 170 in zwei Tagen. 7 Daumen hoch; #82898 und #104332 als Duplikate markiert; offen; letzter Kommentar 2026-12-01: löscht alte Läufe weiter von Hand.
- interpretation: Automatische Läufe sind ein eigener Treiber für Länge.
- limitations: WebFetch-Zusammenfassung; Duplikate nicht gelesen.

### E-025
- title: Google-AI-Forum: „V2.36.0 Flat Unread/Idle Sidebar Breaks Multi-Project Workflows“ (Antigravity)
- source_url: https://discuss.ai.google.dev/t/v2-36-0-flat-unread-idle-sidebar-breaks-multi-project-workflows/209906
- source_type: community-discussion
- publisher: Google AI Developers Forum
- published: 2026-12-05
- retrieved: 2026-12-13
- evidence_class: direct-user-statement
- origin_key: https://discuss.ai.google.dev/t/v2-36-0-flat-unread-idle-sidebar-breaks-multi-project-workflows/209906
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Nutzer mit 6 aktiven Projekten, 6 angehefteten Hub-Konversationen, 180+ archivierten Chats: „the sidebar no longer tells you where you are or which project a conversation belongs to“; Wechseln wird „trial-and-error clicking“. Zweiter Nutzer (2026-12-06): „borderline unusable“. Staff (2026-12-09): v2.39.0 brachte eine neu gestaltete Seitenleiste mit Abschnitt „Pinned“ und Menü „Customize Sidebar“.
- interpretation: Ein Umbau, der die Projektverortung entfernte, kostete Orientierung; der Hersteller baute kurz darauf erneut um.
- limitations: WebFetch-Zusammenfassung; Likes nicht sichtbar; ob v2.39.0 das Problem löst, ist unbelegt.

### E-026
- title: GitLens Discussion #2721 „New views layout for greater focus and productivity“
- source_url: https://github.com/gitkraken/vscode-gitlens/discussions/2721
- source_type: community-discussion
- publisher: GitHub gitkraken/vscode-gitlens
- published: 2023-06-07
- retrieved: 2026-12-13
- evidence_class: direct-user-statement
- origin_key: https://github.com/gitkraken/vscode-gitlens/discussions/2721
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: Ankündigung: „we've restructured our views for greater focus and productivity“. Nutzer (2023-06-15): „the Source Control side bar is too crowded.“ Gegenstimme (2023-06-15): „My views moved themselves from the "source control" tab to the new tabs.“
- interpretation: Überfüllte Seitenleiste als Anlass einer Neuordnung; die Neuordnung selbst irritierte einen Teil der Nutzer.
- limitations: Älter als 365 Tage; IDE-Erweiterung; WebFetch-Zusammenfassung.

### E-027
- title: Conductor-Changelog Seite 3: Abschnitte in der Seitenleiste
- source_url: https://conductor.build/changelog/page/3
- source_type: release-notes
- publisher: Conductor
- published: 2026-09-09
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://conductor.build/changelog/page/3
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 0.85.0 (2026-09-09): „We’ve added a new way to organize your sidebar: sections! Right click a section header to edit or create a new one.“ 0.86.0: „Sidebar sections can now use emojis.“
- interpretation: Ein Agenten-Werkzeug ordnet seine Liste mit selbst angelegten Abschnitten.
- limitations: Release Notes zeigen Funktion, nicht Nutzerproblem; WebFetch-Zusammenfassung.

### E-028
- title: sessions/42 „Session-Baum in der Seitenleiste“
- source_url: repo:.scratch/sessions/issues/42-session-baum-in-der-seitenleiste.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/sessions/issues/42-session-baum-in-der-seitenleiste.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „So sieht man die Sessions in jeder Ansicht (Raster, Vollbild, Board, Vorschau) und öffnet sie mit einem Klick.“ „Beendete Sessions ohne laufende Nachkommen sind je Ebene zu einer Zeile „n beendet“ zusammengefasst“; „Archivierte Sessions erscheinen nicht.“ Strg+Umschalt+A deckt die nächste Session, die dich braucht, im Baum auf.
- interpretation: Absicht des Baums: Sessions aus jeder Ansicht sehen und öffnen; Länge wird durch Falten beendeter Sessions begrenzt.
- limitations: Ticket-Absicht, keine Nutzungsdaten.

### E-029
- title: Spec agent-and-session-organization, G32
- source_url: repo:.scratch/agent-and-session-organization/spec.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-and-session-organization/spec.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 17: „Repo-übergreifend (G32, P2): Überblick über mehrere Ordner erst, wenn Nutzer das nachweislich brauchen.“
- interpretation: Minimap zeigt bewusst eine Umgebung je Fenster; der häufigste externe Auslöser (Multi-Repo-Liste) liegt außerhalb des heutigen Modells.
- limitations: Planungsdokument, kein Nutzerbeleg.

### E-030
- title: Visual Studio Code User Interface
- source_url: https://code.visualstudio.com/docs/getstarted/userinterface
- source_type: first-party-docs
- publisher: Microsoft
- published: 2026-12-09
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/getstarted/userinterface
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Activity Bar "Lets you switch between views and gives you additional context-specific indicators"; Primary Side Bar "Contains different views like the Explorer"; Secondary Side Bar "By default, contains the Chat view"; "You can show or hide views by right-clicking the Activity Bar, and reorder them by using drag and drop"; "Within the Explorer view, you can show or hide sections via the '...' menu, or drag and drop sections to reorder them."
- interpretation: Zweistufig: feste Ortsleiste plus Ansicht mit Abschnitten.
- limitations: Datum steht unten auf der Seite, nicht als "last updated" beschriftet.

### E-031
- title: Custom Layout (VS Code)
- source_url: https://code.visualstudio.com/docs/configure/custom-layout
- source_type: first-party-docs
- publisher: Microsoft
- published: 2026-12-09
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/configure/custom-layout
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The Secondary Side Bar is always positioned opposite the Primary Side Bar"; "At any time, you can drag and drop views and panels into the Primary or Secondary Side Bar."; "You can also choose to hide the Activity Bar, or move it to the top or bottom of the Primary Side Bar."; "When you first open a folder or multi-root workspace, the Secondary Side Bar is shown by default."
- interpretation: Ansichten sind nicht an eine Seite gebunden; der Nutzer verteilt sie.
- limitations: Datum nicht als "last updated" beschriftet.

### E-032
- title: Use the Agents window (VS Code)
- source_url: https://code.visualstudio.com/docs/agents/run/agents-window
- source_type: first-party-docs
- publisher: Microsoft
- published: 2026-12-09
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/agents/run/agents-window
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Seitenleiste: "Start and switch between sessions across projects", "Group the sessions list by workspace"; Session-Bereich: "Arrange multiple sessions side by side"; Secondary Side Bar "to inspect and validate the active session's work" mit Files, Changes, Search, Browser; "Select Terminal in the session activity bar"; Create PR und Open in Editor in der Titelleiste.
- interpretation: Links Liste, rechts Kontext der aktiven Session, Titelleiste für Aktionen.
- limitations: Seite nennt keine Version und mischt Stable/Insiders; einige Teile experimentell; links/rechts aus Primary/Secondary abgeleitet.

### E-033
- title: Organize and triage agent sessions (VS Code)
- source_url: https://code.visualstudio.com/docs/agents/run/sessions/organize-sessions
- source_type: first-party-docs
- publisher: Microsoft
- published: 2026-12-09
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/agents/run/sessions/organize-sessions
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "use Filter Sessions > Grouping to group sessions by workspace or timeframe"; "Hover over a session to pin it at the top of the list."; Gruppenkopf: "mark its sessions as done"; Inbox-Kategorien Inbox, Working, On hold, Acknowledged, Done/Archived; "Sessions list Inbox mode is experimental and might change or be removed."
- interpretation: Skalierung über Anheften, Gruppieren, Erledigt, zustandsbasierte Inbox.
- limitations: Inbox, Workspace-Gruppierung und Prioritätsflaggen experimentell.

### E-034
- title: New UI (IntelliJ IDEA 2026.3 Help)
- source_url: https://www.jetbrains.com/help/idea/new-ui.html
- source_type: first-party-docs
- publisher: JetBrains
- published: 2026-11-04
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://jetbrains.com/help/idea/new-ui.html
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The tool window bars have big icons for easier visual navigation and a cleaner look."; "The More tool windows button shows tool windows not yet present on any of the tool window stripes."; Projekt-Widget "shows the name of the current project, allows switching between recent projects"; VCS-Widget "has replaced the branch widget previously located in the status bar".
- interpretation: Feste Symbolstreifen, Überlauf, Projekt/Branch im Fensterkopf.
- limitations: Keine Angabe zur Zahl sichtbarer Werkzeugfenster.

### E-035
- title: Meet the new Cursor (Cursor 3)
- source_url: https://cursor.com/blog/cursor-3
- source_type: release-notes
- publisher: Cursor
- published: 2026-04-02
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://cursor.com/blog/cursor-3
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "All local and cloud agents appear in the sidebar"; "The new interface is inherently multi-workspace"; "the option to switch back to the Cursor IDE at any time."
- interpretation: Agentenliste als Seitenleiste eines eigenen Fensters.
- limitations: Ankündigungsbeitrag; rechte Panels nicht beschrieben.

### E-036
- title: Projects (Agents Window), Grok Build Docs
- source_url: https://docs.grok.com/build/agents-window/agent/projects
- source_type: first-party-docs
- publisher: unknown
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://docs.grok.com/build/agents-window/agent/projects
- duplicate_of: none
- confidence: medium
- status: stale
- iteration: ITER-01
- observed: "Projects live in the left-hand nav of the Agents Window"; "Drag an eligible top-level Cloud Agent chat from the sidebar onto a Project row to add it."; Version "Grok Build 3.21.9 or later".
- interpretation: Cursor-Doku läuft jetzt unter dem Namen Grok Build; Projects als Abschnitt der linken Navigation.
- limitations: Erreicht über 308-Weiterleitung von cursor.com/docs/agent/projects; Herausgeber unklar; kein Datum.

### E-037
- title: Parallel Agents (Zed Docs)
- source_url: https://zed.dev/docs/ai/parallel-agents
- source_type: first-party-docs
- publisher: Zed Industries
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://zed.dev/docs/ai/parallel-agents
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "The sidebar shows your threads grouped by project."; "Threads running in linked Git worktrees appear under the same project as their main worktree."; "Threads appear below with their title, status indicator, and which agent is running them."; "To search your threads, press cmd-f|ctrl-f while the sidebar is focused."; Archivieren per Hover; Panel Layout > Agentic / Classic.
- interpretation: Thread-Liste als Hauptnavigation mit Projekt- und Worktree-Gruppierung.
- limitations: Keine Version auf der Seite.

### E-038
- title: Introducing Parallel Agents in Zed
- source_url: https://zed.dev/blog/parallel-agents
- source_type: release-notes
- publisher: Zed Industries
- published: 2026-04-22
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://zed.dev/blog/parallel-agents
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Threads now dock on the left by default, next to the Agent Panel, with the Project Panel and Git Panel on the right."; "As the Threads Sidebar became our primary way of navigating a project, we reconsidered which panels should sit where."; neues Layout opt-in für bestehende Nutzer.
- interpretation: Bewusste Verlagerung von Dateien nach rechts zugunsten der Agentenliste links, mit Rückweg.
- limitations: Herstellerbeitrag, keine Nutzerdaten.

### E-039
- title: Devin Desktop Changelog
- source_url: https://docs.devin.ai/desktop/changelog
- source_type: release-notes
- publisher: Cognition
- published: 2026-10-23
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://docs.devin.ai/desktop/changelog
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: v3.0.12 (2026-06-02) "Windsurf is now Devin Desktop."; v3.6.21 (2026-07-29) "per-workspace filters/sort/grouping"; v3.11.212 (2026-10-23) "Group sidebar sessions by workspace, with a "+" on each group to start a session in that folder." und "A Files view shows a local session's working directory ... as a file tree next to the editor."; v2.0.44 (2026-04-15) "New Kanban-style view showing all local and cloud agent sessions, organized by status".
- interpretation: Sessionliste mit wählbarer Gruppierung, Dateien folgen der aktiven Session.
- limitations: Nur Zeichen 0-100000 gelesen; Herausgeber angenommen (docs.devin.ai); published = jüngster zitierter Eintrag.

### E-040
- title: Claude Code Desktop documentation
- source_url: https://code.claude.com/docs/en/desktop
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/desktop
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "The sidebar lists your sessions and lets you run several in parallel."; "hover over a heading in the session list to show the Group and sort icon"; "turn on Auto-archive after PR merge or close"; "To manage connectors, skills, and plugins in one place, click Customize or Plugins in the sidebar."; "The session details panel is a set of cards beside the chat ... The panel appears after you start a session, while the chat is wide enough for it."; "To rename a session, open it and click the session title in the title bar."
- interpretation: Liste links, Details rechts, Titelleiste für die aktive Session.
- limitations: Nur Zeichen 0-200000 von 274302 gelesen; keine Datumsangabe; Seite unterscheidet "current" und "earlier layout".

### E-041
- title: Redesigning Claude Code on desktop for parallel agents
- source_url: https://claude.com/blog/claude-code-desktop-redesign
- source_type: release-notes
- publisher: Anthropic
- published: 2026-04-14
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://claude.com/blog/claude-code-desktop-redesign
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "The new sidebar puts every active and recent session in one place."; Filter nach Status, Projekt oder Umgebung, Gruppieren nach Projekt; "When a session's PR merges or closes, it archives itself so the sidebar stays focused on what's live."; "Every pane is drag-and-drop."
- interpretation: Explizites Ziel: Seitenleiste auf Laufendes fokussieren.
- limitations: Ankündigung; Stand des Layouts seither geändert (Doku nennt "earlier layout").

### E-042
- title: Let Claude coordinate ongoing work with Projects
- source_url: https://code.claude.com/docs/en/claude-projects
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/claude-projects
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "Projects are in public beta ... Look for the Projects item in the sidebar ... If you don't see it there, open the More menu."; "The Overview pane beside the conversation tracks the project's threads ... While the pane is closed, the button shows a dot when a thread is waiting on you."; Zustände "ready for review, waiting on you, and working".
- interpretation: Überlauf "More" in der Seitenleiste; Zustandsübersicht rechts statt links.
- limitations: Public Beta mit Warteliste für Pro/Max/Ultra.

### E-043
- title: Conductor Workflow docs
- source_url: https://www.conductor.build/docs/workflow
- source_type: first-party-docs
- publisher: Conductor
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://conductor.build/docs/workflow
- duplicate_of: none
- confidence: medium
- status: stale
- iteration: ITER-01
- observed: "Archive finished workspaces so your sidebar stays focused."; "open the History pane in the sidebar and restore it from there."
- interpretation: Archiv als Hauptmittel gegen wachsende Listen.
- limitations: Aufbau der Seitenleiste und des rechten Panels nicht beschrieben; erreicht über Weiterleitung von docs.conductor.build.

### E-044
- title: Conductor 0.28.0 changelog
- source_url: https://www.conductor.build/changelog/0.28.0-workspaces-page-claude-s-context-interactive-planning-keyboard-nav-and-more
- source_type: release-notes
- publisher: Conductor
- published: 2025-12-22
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://conductor.build/changelog/0.28.0-workspaces-page-claude-s-context-interactive-planning-keyboard-nav-and-more
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Use the workspaces page to view a history of all of your workspaces."; "Filter by repo, branch, or PR number."; "We've also added a new shortcut for toggles the sidebars with [ and ] keys."
- interpretation: Vollständiger Bestand auf eigener Seite, Seitenleiste nur aktiv.
- limitations: 356 Tage alt, knapp im Zeitfenster.

### E-045
- title: Codex app features
- source_url: https://learn.chatgpt.com/docs/features
- source_type: first-party-docs
- publisher: OpenAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://learn.chatgpt.com/docs/features
- duplicate_of: none
- confidence: low
- status: stale
- iteration: ITER-01
- observed: Produktbild einer Seitenleiste mit "New chat", Abschnitten Pinned ("Review pull request"), Projects ("developers-website"), Recents ("Refresh UI illustrations") und Plugins.
- interpretation: Gliederung Angeheftet / Projekte / Zuletzt.
- limitations: Nur ein Produktbild, kein Text; erreicht über 308-Weiterleitung von developers.openai.com/codex/app/features.

### E-046
- title: Navigating Linear (Enablement guide)
- source_url: https://linear.app/enablement/guide/navigating-linear
- source_type: first-party-docs
- publisher: Linear
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://linear.app/enablement/guide/navigating-linear
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "Use the sidebar to move between your personal work, shared workspace information, and your teams."; Inbox "updates that need your attention"; Favorites pinnen meistbesuchte Seiten; "Press Cmd + K on Mac or Ctrl + K on Windows, then type the page or action you need."
- interpretation: Drei Zonen plus Favoriten, globale Navigation über Befehlsmenü.
- limitations: Kein Datum.

### E-047
- title: Linear changelog: Personalized sidebar
- source_url: https://linear.app/changelog/2024-12-18-personalized-sidebar
- source_type: release-notes
- publisher: Linear
- published: 2024-12-18
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://linear.app/changelog/2024-12-18-personalized-sidebar
- duplicate_of: none
- confidence: medium
- status: stale
- iteration: ITER-01
- observed: "You can reorder items, hide items you don't use often,"; "hide items you don't need frequently behind a More menu."; "decide how unread notifications should be shown: with a count or dot."
- interpretation: Nutzer kürzt die feste Zone selbst, Überlauf in More.
- limitations: Älter als 365 Tage; aktuelle Gültigkeit nicht gegen neuere Quelle geprüft (Docs-Seite /docs/sidebar 404).

### E-048
- title: Favorites (Linear Docs)
- source_url: https://linear.app/docs/favorites.md
- source_type: first-party-docs
- publisher: Linear
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://linear.app/docs/favorites
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "Favorites are personal shortcuts which appear in your sidebar."; "Once you add your first favorite, the Favorites section appears in your sidebar above Your Teams."; Ordner für Favoriten per Drag.
- interpretation: Favoritenabschnitt erscheint erst bei Bedarf, oberhalb des Bestands.
- limitations: Kein Datum.

### E-049
- title: An overview of Slack's new design
- source_url: https://slack.com/intl/en-au/help/articles/16764236868755-An-overview-of-Slacks-new-design
- source_type: first-party-docs
- publisher: Slack
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://slack.com/help/articles/16764236868755
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "Home is where you'll access your conversations, including channels."; "DMs is a list of all your direct messages"; "Activity is a single view of everything that might need your attention."; "Files is the place to find any files shared or created in Slack."; "Use the search bar to find something in Slack, the plus button to create something new."
- interpretation: Feste Ortsleiste (Tabs) plus Suchleiste oben.
- limitations: Kein Datum; Later/More hier nicht erwähnt.

### E-050
- title: Organize your sidebar with custom sections (Slack)
- source_url: https://slack.com/help/articles/360043207674-Organize-your-sidebar-with-custom-sections
- source_type: first-party-docs
- publisher: Slack
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://slack.com/help/articles/360043207674
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "you can organize your channels, direct messages (DMs), and apps into custom sections within your sidebar."; Sortierung "alphabetically (A-Z), by Recency, or by Priority"; "By default, you'll see Active only, which will hide conversations with no new activity in the past 30 days."
- interpretation: Abschnitte plus automatisches Ausblenden Inaktiver.
- limitations: Eigene Abschnitte nur in bezahlten Plänen; kein Datum.

### E-051
- title: Adjust your sidebar preferences (Slack)
- source_url: https://slack.com/help/articles/212596808
- source_type: first-party-docs
- publisher: Slack
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://slack.com/help/articles/212596808
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "Items you leave unchecked will appear when you hover over More in the sidebar."; "The workspace switcher can appear on the outside of your sidebar" oder als ein Symbol oben.
- interpretation: Überlauf-Muster für Tabs; Kontextwechsler (Workspace) außerhalb der Liste.
- limitations: Kein Datum; Einklappen bei schmalem Fenster hier nicht beschrieben.

### E-052
- title: Navigate with the sidebar (Notion)
- source_url: https://www.notion.com/help/navigate-with-the-sidebar
- source_type: first-party-docs
- publisher: Notion Labs
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://notion.com/help/navigate-with-the-sidebar
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: Search, Home, Inbox oben; "The Inbox always stays in this corner, so you can't hide it or move it."; Abschnitte Recents, Favorites, Teamspaces, Shared, Private, per Klick auf den Namen einklappbar; "nest pages inside other pages with no limit".
- interpretation: Feste Einträge plus einklappbare Abschnitte.
- limitations: Kein Datum (© 2026).

### E-053
- title: Customize your sidebar (Notion)
- source_url: https://www.notion.com/help/customize-your-sidebar
- source_type: first-party-docs
- publisher: Notion Labs
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://notion.com/help/customize-your-sidebar
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "Your sidebar is made of tabs."; jeder Tab hält "Shortcuts that create or open something" und "Sections that list your content"; "You can show, hide, and reorder both, in any tab."; bis zu sechs Tabs, 25 Abkürzungen, 25 Abschnitte, drei angeheftete Datenbank-Ansichten je Tab.
- interpretation: Tabs als vom Nutzer definierte Orte, je Tab feste Abkürzungen getrennt von Inhaltsabschnitten.
- limitations: Kein Datum; seit wann es Tabs gibt, unbekannt.

### E-054
- title: Cure tab overload (Arc)
- source_url: https://start.arc.net/cure-tab-overload
- source_type: first-party-docs
- publisher: The Browser Company
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://start.arc.net/cure-tab-overload
- duplicate_of: none
- confidence: medium
- status: stale
- iteration: ITER-01
- observed: "Spaces are like unique sidebars for the different areas of your life"; "Pin tabs in a space to keep sites you visit all the time"; "Favorites can be accessed from any space"; Auto-Archive: "Clear today's tabs with one click" bzw. "clear out any tabs you didn't pin each day."
- interpretation: Angeheftet oben, Flüchtiges unten mit Auto-Archiv.
- limitations: Marketingseite, kein Datum; Produkt endet 2026-12-22.

### E-055
- title: Arc browser sunsets December 22 as The Browser Company doubles down on Dia
- source_url: https://techcrunch.com/2026/10/22/arc-browser-sunsets-december-22-as-the-browser-company-doubles-down-on-dia/
- source_type: independent-review
- publisher: TechCrunch
- published: 2026-10-22
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://techcrunch.com/2026/10/22/arc-browser-sunsets-december-22-as-the-browser-company-doubles-down-on-dia
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "sunsetting its design-forward Arc browser on December 22, 2026"; "stopped active feature development on Arc" 2025; "Arc's signature vertical tabs will remain as an optional sidebar layout" in Dia.
- interpretation: Arc-Muster lebt als Option weiter, nicht als Standard.
- limitations: Pressebericht, Herstellerbrief selbst nicht gelesen.

### E-056
- title: Vertical Tabs (Warp Docs)
- source_url: https://docs.warp.dev/terminal/windows/vertical-tabs
- source_type: first-party-docs
- publisher: Warp
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://docs.warp.dev/terminal/windows/vertical-tabs
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "See working directory, Git branch, agent conversation status, diff stats, and PR badges at a glance for every pane."; "Pane icons display a colored badge overlay showing agent state (in progress, done, errored, cancelled, or blocked)."; "Type to filter the visible tabs and panes by title, working directory, Git branch, PR label, or diff stats."; "Compact mode is the default."
- interpretation: Dichte Liste mit Metadaten und Filter durch Tippen.
- limitations: Keine Version, kein Datum; ob der Status zusätzlich als Wort erscheint, nicht beschrieben.

### E-057
- title: Banyan (GitHub)
- source_url: https://github.com/c0dr/banyan
- source_type: source-code
- publisher: GitHub
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://github.com/c0dr/banyan
- duplicate_of: none
- confidence: low
- status: stale
- iteration: ITER-01
- observed: "Select a worktree from the left sidebar, or create a new one from the app."; verwaltet "multiple root repositories and their Git worktrees"; Zustände "active, needs attention, completed recently, failed, and stopped"; 3 Commits, 0 Sterne, keine Lizenz sichtbar.
- interpretation: Repo/Worktree als Gliederung, Zustände mit Wörtern benannt.
- limitations: Sehr kleines Projekt, Darstellung der Zustände in der UI nicht beschrieben.

### E-058
- title: Gustav (GitHub)
- source_url: https://github.com/krumpyzoid/gustav
- source_type: source-code
- publisher: GitHub
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://github.com/krumpyzoid/gustav
- duplicate_of: none
- confidence: low
- status: stale
- iteration: ITER-01
- observed: "Each pinned repo appears in the sidebar with its sessions underneath."; "You can drag to reorder workspaces, repos, and sessions."; Status: Spinner (arbeitet), orangener Punkt (braucht Freigabe), grüner Punkt (fertig); 112 Commits, 3 Sterne.
- interpretation: Dreistufiger Baum; Status nur farbig, entgegen Minimaps Grundsatz "Status auch als Wort".
- limitations: Kleines Projekt, Lizenz nicht angegeben.

### E-059
- title: Lost in New UI's (Cursor Community Forum)
- source_url: https://forum.cursor.com/t/lost-in-new-uis/159278
- source_type: community-discussion
- publisher: community forum
- published: 2026-04-28
- retrieved: 2026-12-13
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/lost-in-new-uis/159278
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "I clicked try the new cursor UI and now have two UI's or windows or two IDE's, is the idea I switch between them?"; "I couldn't figure out how to get the 'old' VSCode UI back, then suddenly I got it back."
- interpretation: Zwei koexistierende Layouts verwirren.
- limitations: Ein Nutzer.

### E-060
- title: Please stop pushing the Agent Window so aggressively in IDE (Cursor Community Forum)
- source_url: https://forum.cursor.com/t/please-stop-pushing-the-agent-window-so-aggressively-in-ide/160204
- source_type: community-discussion
- publisher: community forum
- published: 2026-05-10
- retrieved: 2026-12-13
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/please-stop-pushing-the-agent-window-so-aggressively-in-ide/160204
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Please stop pushing the Agent Window this aggressively."; etwa 11 Antworten; eine Antwort nennt `cursor . --classic` als Rückweg.
- interpretation: Ablehnung eines aufgedrängten Layoutwechsels.
- limitations: Ein Ausgangsbeitrag; Rolle der Antwortenden nicht gekennzeichnet.

### E-061
- title: Cursor updates frequently and aggressively changes layouts? (Cursor Community Forum)
- source_url: https://forum.cursor.com/t/cursor-updates-frequently-and-aggressively-changes-layouts/165333
- source_type: community-discussion
- publisher: community forum
- published: 2026-07-09
- retrieved: 2026-12-13
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/cursor-updates-frequently-and-aggressively-changes-layouts/165333
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "One day my Agent Panel is on the left. Another day it is on the right."; Antwort 2026-07-15: "in Cursor 3.x, a new Agents Window Glass opens by default, and the familiar layout is the classic Editor Window."
- interpretation: Wechselnde Positionen zerstören das räumliche Gedächtnis.
- limitations: Ein Nutzer im Ausgangsbeitrag.

### E-062
- title: Visual Studio Code October 2025 (version 1.106) release notes
- source_url: https://code.visualstudio.com/updates/v1_106
- source_type: release-notes
- publisher: Microsoft (VS Code)
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/updates/v1_106
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "The Agent Sessions view is now enabled by default." "By default, the Agent Sessions view lists all your active chat sessions organized by their source." Single-view-Option "moves the Agent Sessions view next to the Chat view in the Secondary Side Bar." "The Agent Sessions view now also supports search."
- interpretation: VS Code macht die Session-Liste zur Standardansicht in der Seitenleiste und gruppiert nach Quelle.
- limitations: Genaues Veröffentlichungsdatum nicht gelesen (Seite trägt "October 2025"); Text über WebFetch-Modell wiedergegeben, nur die zitierten Sätze sind wörtlich.

### E-063
- title: Visual Studio Code 1.127 release notes
- source_url: https://code.visualstudio.com/updates/v1_127
- source_type: release-notes
- publisher: Microsoft (VS Code)
- published: 2026-07-01
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/updates/v1_127
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Agents-Fenster als "a dedicated companion window optimized for exploring, iterating on, and reviewing agent sessions"; "When you run several agent sessions at once, the sessions list can grow quickly and become hard to scan." "You can now organize the sessions list into groups to keep related sessions together." "Responsive sessions sidebar (Experimental)"; "On a narrow window, showing the editor, side panel, and sessions sidebar at once leaves little room to work."
- interpretation: Hersteller bestätigt das Skalierungs- und Breitenproblem von Session-Seitenleisten.
- limitations: Responsive Seitenleiste ist experimentell; Rest über WebFetch-Modell.

### E-064
- title: Visual Studio Code December 2025 (version 1.108) release notes
- source_url: https://code.visualstudio.com/updates/v1_108
- source_type: release-notes
- publisher: Microsoft (VS Code)
- published: 2026-01-08
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/updates/v1_108
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Keyboard access support for actions such as archive, read state, opening a session." Gruppierung "based on state and age when showing side-by-side." "From now on, previous chat sessions are not automatically restored when VS Code is restarted."
- interpretation: Session-Listen bekommen Tastaturbedienung, Lesestatus und Gruppierung nach Zustand.
- limitations: Über WebFetch-Modell wiedergegeben.

### E-065
- title: Cursor 2.0 changelog
- source_url: https://cursor.com/en-US/changelog/2-0
- source_type: release-notes
- publisher: Cursor (Anysphere)
- published: 2025-10-29
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://cursor.com/changelog/2-0
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "Manage agents in our new editor, with a sidebar for your agents and plans." "Run up to eight agents in parallel on a single prompt." "This uses git worktrees or remote machines to prevent file conflicts."
- interpretation: Cursor stellt eine Agenten-Seitenleiste ins Zentrum des Editors.
- limitations: Seit 2.0 mehrfach umgebaut (siehe E-066); aktueller Stand der Lage nicht in Doku geprüft.

### E-066
- title: [Megathread] Cursor layout and UI feedback
- source_url: https://forum.cursor.com/t/megathread-cursor-layout-and-ui-feedback/146790
- source_type: community-discussion
- publisher: Cursor community forum
- published: 2025-12-18
- retrieved: 2026-12-13
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/megathread-cursor-layout-and-ui-feedback/146790
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: Nutzer: "Every time Cursor updates, it completely disregards my carefully configured Editor mode layout preference." und "Please no automatic layout shifts or modes after update!"; ein Mitarbeiter des Cursor-Teams: Agent/Editor-Schalter zugunsten anpassbarer Layouts entfernt, Fehler zur Seitenleistenposition behoben.
- interpretation: Layout-Umbauten ohne Übergang erzeugen sichtbaren Widerstand.
- limitations: Ein Thread, eine Herkunft; Zitate über WebFetch-Modell, Stimmen nicht gezählt.

### E-067
- title: Zed docs: Parallel Agents
- source_url: https://zed.dev/docs/ai/parallel-agents
- source_type: first-party-docs
- publisher: Zed Industries
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://zed.dev/docs/ai/parallel-agents
- duplicate_of: E-037
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "The sidebar shows your threads grouped by project." "Threads appear below with their title, status indicator, and which agent is running them." Panel Layout > Agentic setzt "the Agent Panel and Threads Sidebar on the left, with the Project Panel, Git Panel, and other panels on the right." Classic stellt "the editor-oriented layout" wieder her; Threads in verknüpften Worktrees erscheinen unter dem Projekt des Haupt-Worktrees.
- interpretation: Zed ordnet Threads nach Projekt, Worktrees darunter, Dateibaum wandert nach rechts.
- limitations: Ob "Agentic" Standard ist, sagt die Seite nicht; Doku-Stand ohne Datum.

### E-068
- title: Introducing Parallel Agents in Zed
- source_url: https://zed.dev/blog/parallel-agents
- source_type: first-party-docs
- publisher: Zed Industries
- published: 2026-04-22
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://zed.dev/blog/parallel-agents
- duplicate_of: E-038
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "As the Threads Sidebar became our primary way of navigating a project, we reconsidered which panels should sit where." "We think this layout works better for agentic work, keeping agent threads front and center as you move between them."
- interpretation: Hersteller begründet den Wechsel der Primärnavigation von Dateien zu Threads.
- limitations: Herstellerblog, eigene Einschätzung.

### E-069
- title: Concurrent Agent Chat Windows (tabbed agent threads) #42381
- source_url: https://github.com/zed-industries/zed/discussions/42381
- source_type: issue-tracker
- publisher: GitHub (zed-industries/zed)
- published: 2026-04-22
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://github.com/zed-industries/zed/discussions/42381
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Maintainer: "we landed on a new sidebar design instead and we don't plan to pursue a tab-based implementation at this time."
- interpretation: Bewusste Entscheidung gegen Tabs für parallele Threads.
- limitations: Datum ist das des Maintainer-Kommentars; Begründung nicht ausgeführt.

### E-070
- title: Claude Code docs: Desktop (Code tab)
- source_url: https://code.claude.com/docs/en/desktop
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/desktop
- duplicate_of: E-040
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "The sidebar lists your sessions and lets you run several in parallel." "You group, sort, and find sessions from an icon in the sidebar's session list". Automatisches Archivieren: "Auto-archive after PR merge or close". "The Code tab is built around panes you can arrange in any layout: chat, diff, browser, terminal, file, plan, tasks, and subagent".
- interpretation: Claude Code Desktop navigiert über eine Session-Seitenleiste, Dateien sind ein Pane neben anderen.
- limitations: Nur die ersten 100000 Zeichen gelesen; Seite ohne Datum.

### E-071
- title: Redesigning Claude Code on desktop for parallel agents
- source_url: https://claude.com/blog/claude-code-desktop-redesign
- source_type: first-party-docs
- publisher: Anthropic
- published: 2026-04-14
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://claude.com/blog/claude-code-desktop-redesign
- duplicate_of: E-041
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "The new sidebar puts every active and recent session in one place." "Every pane is drag-and-drop."
- interpretation: Umbau der Desktop-App rund um eine Session-Seitenleiste.
- limitations: Herstellerblog; Filterangaben (Status, Projekt, Umgebung) nur als Umschreibung erhalten, daher nicht verwendet.

### E-072
- title: Build with Google Antigravity, our new agentic development platform
- source_url: https://developers.googleblog.com/build-with-google-antigravity-our-new-agentic-development-platform/
- source_type: first-party-docs
- publisher: Google
- published: 2025-11-20
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://developers.googleblog.com/build-with-google-antigravity-our-new-agentic-development-platform
- duplicate_of: none
- confidence: medium
- status: stale
- iteration: ITER-01
- observed: Manager-Oberfläche: "a dedicated interface where you can spawn, orchestrate, and observe multiple agents" "working asynchronously across different workspaces." Editor View als zweite Oberfläche. Eine Inbox erwähnt der Beitrag nicht.
- interpretation: Google trennt eine Agenten-Verwaltungsfläche vom Editor.
- limitations: Ankündigungsbeitrag; spätere Versionen (Antigravity 2.0) nicht in Primärquelle gelesen.

### E-073
- title: Google prepares new Inbox mode for Antigravity sidebar
- source_url: https://www.testingcatalog.com/google-prepares-new-inbox-mode-for-antigravity-sidebar/
- source_type: independent-review
- publisher: TestingCatalog
- published: 2026-11-23
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://testingcatalog.com/google-prepares-new-inbox-mode-for-antigravity-sidebar
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: Google "continues to work on a new Inbox mode for Antigravity"; "The feature is still in development and isn't available yet."
- interpretation: Inbox-Muster in Arbeit, nicht veröffentlicht (`planned`).
- limitations: Bericht über unveröffentlichte Funktion; nicht von Google bestätigt.

### E-074
- title: The best IDE for agentic AI may not be an IDE at all
- source_url: https://www.infoworld.com/article/4221481/the-best-ide-for-agentic-ai-may-not-be-an-ide-at-all.html
- source_type: independent-review
- publisher: InfoWorld
- published: 2026-09-15
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://infoworld.com/article/4221481/the-best-ide-for-agentic-ai-may-not-be-an-ide-at-all.html
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "a list of completed sessions doesn't tell the developer where to begin"; Abschnitt "Everyone's building a workspace switcher"; "Google introduced Antigravity 2.0 as a standalone agent application"; "the editor still has a job, even when it is no longer where every task begins."
- interpretation: Unabhängige Einordnung: Session-Listen reichen nicht, Aufmerksamkeit und Einstieg fehlen; Editor bleibt.
- limitations: Meinungsbeitrag eines freien Autors.

### E-075
- title: Apple Human Interface Guidelines: Sidebars
- source_url: https://developer.apple.com/design/human-interface-guidelines/sidebars
- source_type: first-party-docs
- publisher: Apple
- published: 2026-06-08
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://developer.apple.com/design/human-interface-guidelines/sidebars
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "In general, show no more than two levels of hierarchy in a sidebar. When a data hierarchy is deeper than two levels, consider using a split view interface that includes a content list between the sidebar items and detail view." "Group hierarchy with disclosure controls if your app has a lot of content." "When possible, let people customize the contents of a sidebar." "Avoid hiding the sidebar by default to ensure that it remains discoverable." "Consider automatically hiding and revealing a sidebar when its container window resizes." "Avoid putting critical information or actions at the bottom of a sidebar." Änderungsliste: "June 9, 2025 Added guidance for extending content beneath the sidebar."; "June 8, 2026 Updated guidance for sidebar icon colors, and clarified guidance for the adaptable sidebar style."
- interpretation: Apple erwartet flache, anpassbare, gruppierte, einklappbare Seitenleisten.
- limitations: Gelesen über den JSON-Endpunkt https://developer.apple.com/tutorials/data/design/human-interface-guidelines/sidebars.json (HTML-Seite lieferte keinen Text); `published` ist das letzte Änderungsdatum der Seite; gilt für native Apps.

### E-076
- title: NavigationView - Windows apps (Microsoft Learn)
- source_url: https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview
- source_type: first-party-docs
- publisher: Microsoft
- published: 2026-10-02
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://learn.microsoft.com/windows/apps/develop/ui/controls/navigationview
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Top: "You have 5 or fewer top-level navigation categories that are equally important"; Left: "You have 5-10 equally important top-level navigation categories."; "An expanded left pane on large window widths (1008px or greater)." "A left, icon-only, nav pane (`LeftCompact`) on medium window widths (641px to 1007px)." "Only a menu button (`LeftMinimal`) on small window widths (640px or less)." "we recommend keeping your app's navigation hierarchy shallow. We believe two levels is ideal for usability and comprehension." "Only one navigation item can be selected at a time."
- interpretation: Fluent setzt klare Zahlen für Menge, Tiefe und Breitenstufen der Navigation.
- limitations: Aufgerufen über /design/controls/navigationview, kanonische URL laut Seitenkopf; gilt für WinUI.

### E-077
- title: GNOME HIG: Sidebars
- source_url: https://developer.gnome.org/hig/patterns/nav/sidebars.html
- source_type: first-party-docs
- publisher: GNOME Project
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://developer.gnome.org/hig/patterns/nav/sidebars.html
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "A sidebar is a vertical panel which contains a list of different locations. Clicking each location navigates to it." "Sidebars can also be appropriate when it is necessary to navigate between dynamic locations" "Order the list according to what is most useful for the users of your app."
- interpretation: GNOME definiert die Seitenleiste als Liste von Orten, auch dynamischen (passt zu Sessions als Orten).
- limitations: Keine Aussagen zu schmalen Breiten oder Tiefe; gilt für GTK/libadwaita.

### E-078
- title: GNOME HIG: View Switchers
- source_url: https://developer.gnome.org/hig/patterns/nav/view-switchers.html
- source_type: first-party-docs
- publisher: GNOME Project
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://developer.gnome.org/hig/patterns/nav/view-switchers.html
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "As a rule of thumb, a view switcher should contain between three and five views." "If you have more views, a sidebar might be a more appropriate choice."
- interpretation: Umschalter für 3–5 Ansichten sind üblich; darüber Seitenleiste.
- limitations: Gilt für Header-Bar-Umschalter in GNOME, nicht für Tabs innerhalb einer Seitenleiste.

### E-079
- title: WAI-ARIA APG: Tabs Pattern
- source_url: https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/ARIA/apg/patterns/tabs
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Tabs are a set of layered sections of content, known as tab panels, that display one panel of content at a time." Tab-Taste: "When focus moves into the tab list, places focus on the active tab element." Rollen tablist, tab, tabpanel; aria-controls; aria-selected.
- interpretation: Tabs sind für einzeln gezeigte Inhaltsebenen gedacht.
- limitations: Informative Praxisleitlinie, keine Norm.

### E-080
- title: WAI-ARIA APG: Tree View Pattern
- source_url: https://www.w3.org/WAI/ARIA/apg/patterns/treeview/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/ARIA/apg/patterns/treeview
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "A tree view widget presents a hierarchical list." "Type-ahead is recommended for all trees, especially for trees with more than 7 root nodes." Beispiel "Navigation Treeview Example": "A tree that provides navigation to a set of web pages."
- interpretation: Tastaturmodell für Session- und Dateibäume.
- limitations: Informative Leitlinie.

### E-081
- title: WAI-ARIA APG: Example Disclosure Navigation Menu
- source_url: https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Das Beispiel nutzt die Menü-Rolle nicht, "because it does not provide the complex functionality" ; "Typical site navigation does not need all the keyboard interactions specified by the menu and menubar pattern." `aria-current="page"` "Indicates that the page referenced by the link is currently displayed."
- interpretation: Navigation zu Orten = Links mit aria-current, nicht Tabs oder Menüs.
- limitations: Web-Beispiel; Übertragung auf Desktop-App per Analogie.

### E-082
- title: WebAIM: Tabs
- source_url: https://webaim.org/techniques/tabs/
- source_type: independent-review
- publisher: WebAIM
- published: 2026-07-29
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://webaim.org/techniques/tabs
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "The tabs should be coded with the `<button>` element instead of links since they are about function rather than navigation."
- interpretation: Unabhängige Fachquelle trennt Tabs (Funktion) von Navigation.
- limitations: `published` ist das Aktualisierungsdatum.

### E-083
- title: What's New in WCAG 2.2
- source_url: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- source_type: first-party-docs
- publisher: W3C WAI
- published: 2023-10-05
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/standards-guidelines/wcag/new-in-22
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: WCAG 2.2 "was published as a 'W3C Recommendation' web standard on 5 October 2023." 2.4.11: "Ensure when an item gets keyboard focus, it is at least partially visible." 2.5.7: "For any action that involves dragging, provide a simple pointer alternative." 2.5.8: "is at least 24 by 24 CSS pixels".
- interpretation: Neue AA-Kriterien, die Drawer, Breitenziehen und kleine Knöpfe der Seitenleiste betreffen.
- limitations: `published` ist das Empfehlungsdatum, nicht das der Seite.

### E-084
- title: Understanding SC 1.4.10 Reflow (WCAG 2.2)
- source_url: https://www.w3.org/WAI/WCAG22/Understanding/reflow.html
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/WCAG22/Understanding/reflow.html
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Content can be presented without loss of information or functionality, and without requiring scrolling in two dimensions for:" "Vertical scrolling content at a width equivalent to 320 CSS pixels;" "Neither adjusting or relocating content is considered a loss of information or functionality, so long as users are still able to access the content."
- interpretation: Navigation hinter einem Knopf/Drawer bei schmaler Breite ist zulässig.
- limitations: Informatives Understanding-Dokument.

### E-085
- title: Understanding SC 3.2.3 Consistent Navigation (WCAG 2.2)
- source_url: https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation.html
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
- observed: "occur in the same relative order each time they are repeated, unless a change is initiated by the user." "Presenting repeated content in the same order is also important for visual users who use spatial memory."
- interpretation: Feste Reihenfolge stützt räumliches Gedächtnis; spricht gegen kontextabhängig umsortierte Orte.
- limitations: Level AA, gilt für Sets von Seiten; für Software siehe E-086.

### E-086
- title: Guidance on Applying WCAG 2.2 to Non-Web ICT (WCAG2ICT)
- source_url: https://www.w3.org/TR/wcag2ict-22/
- source_type: first-party-docs
- publisher: W3C
- published: 2025-12-11
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/TR/wcag2ict-22
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zu 1.4.10: "This applies directly as written"; zu 2.4.11: "This applies directly as written"; zu 2.5.8: "This applies directly as written" mit Ersatz "user agent or other platform software"; zu 3.2.3: "Although not required by this success criterion, ensuring that navigation elements have consistent order when repeated within non-web documents or software programs directly addresses user needs identified in the Intent section for this success criterion, and is generally considered best practice."
- interpretation: Die für die Seitenleiste relevanten WCAG-2.2-Kriterien gelten auch für Desktop-Software.
- limitations: W3C Group Note, nicht normativ; Abschnitte aus dem heruntergeladenen HTML gezielt extrahiert.

### E-087
- title: What is the European Accessibility Act? (National Disability Authority, Ireland)
- source_url: https://nda.ie/eaa
- source_type: first-party-docs
- publisher: National Disability Authority (Ireland)
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://nda.ie/eaa
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "The EAA commenced on 28 June 2025." Erfasste Produkte u. a. "E-books and dedicated software", "E-commerce services", "Consumer general purpose computer hardware systems and operating systems for those hardware systems"; Dienste u. a. "Consumer banking services."
- interpretation: Liste von Verbraucherprodukten und -diensten; Entwicklerwerkzeuge nicht genannt.
- limitations: Nationale Umsetzungssicht (Irland), nicht der Richtlinientext; keine Rechtsberatung.

### E-088
- title: Stack Overflow Developer Survey 2025: AI
- source_url: https://survey.stackoverflow.co/2025/ai
- source_type: survey
- publisher: Stack Overflow
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://survey.stackoverflow.co/2025/ai
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Agenten bei der Arbeit, 31.877 Antworten: "Yes, I use AI agents at work daily" 14,1 %; weekly 9 %; monthly or infrequently 7,8 %; "No, but I plan to" 17,4 %; "No, and I don't plan to" 37,9 %. Profis: 14,9 % täglich, 9,2 % wöchentlich, 36,7 % nicht geplant (24.752 Antworten); Lernende: 13,2 %, 7,8 %, 44,1 % (2.610 Antworten).
- interpretation: Agentennutzung ist verbreitet, aber nicht Mehrheit; keine Daten zu Parallelität.
- limitations: Selbstselektierte Online-Umfrage; Methodik-Abschnitt und Erhebungszeitraum nicht gelesen; die Veröffentlichung (laut Suchtreffer Juli 2025) liegt vermutlich außerhalb des 365-Tage-Fensters und wurde nicht gegen eine neuere Quelle geprüft; ein im Suchsnippet genannter Pulse-Survey 2026 wurde nicht gelesen.

### E-089
- title: PRODUCT.md: Prinzipien, Fähigkeiten, Belege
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
- observed: Zeilen 69–75 „1. The project is the center … 2. What needs you comes first. Every view answers ‚where am I needed?‘ before anything else. 3. Calm, not intrusive. Nothing interrupts; state is legible at a glance and always also in words. 4. Restraint toward Claude Code and running work … 5. Files are the truth.“; Zeile 61 „Status is always also a word, never color alone.“; Zeile 67 „No known users besides the owner, no testimonials, no customers, no metrics. Future work must not invent any.“; Zeile 53 nennt „the Work tab“ und „Files (Dateien in German)“; Zeile 79 „everything is usable by keyboard“. Diff zu main nur in Operating Context (native Aufgaben).
- interpretation: Verbindliche Leitplanken der Vision; zur Struktur der Seitenleiste schweigt das Dokument.
- limitations: Produktdokument des Eigentümers; beschreibt Absicht, keine Nutzung.

### E-090
- title: GLOSSARY.md: Begriffe Umgebung, Status, Workspace, Feld, Feature/Bereich, Session-Baum, Titelzeile, Feature Backlog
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
- observed: Z. 11 „Im sichtbaren Text der Oberfläche heißt sie überall Ordner“; Z. 48 Status „genau vier“; Z. 73 Worktree „_Avoid_: Arbeitsbereich, Workspace“; Z. 137 „In diesem Repo ist jedes Feature ein Bereich“; Z. 148 Feature Backlog „erreichbar über den gleichnamigen Reiter der Seitenleiste“; Z. 158 Session-Baum „Der Reiter Sessions der Seitenleiste … Daneben der Reiter Explorer“, „_Avoid_: … Sidebar (in der Oberfläche heißt sie ‚Seitenleiste‘)“; Z. 240–251 Feld, Workspace („‚Workspace‘ über ‚Alle Sessions‘ zeigt die Zahl der Felder“), Anordnung „Keine Tabs“; Z. 255 Titelzeile mit Inhalten; Z. 260 Suche „die Seitenleiste hat kein eigenes Suchfeld mehr“.
- interpretation: Festes Vokabular, das der Neuentwurf übernehmen muss; Stellen zu Reitern sind veraltet.
- limitations: Glossar hinkt dem Code bei den Reiternamen hinterher.

### E-091
- title: DESIGN.md: Regel „Word Beside the Colour“ ohne Ausnahme
- source_url: repo:DESIGN.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:DESIGN.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 151 „The Word Beside the Colour Rule. A status colour never appears alone: the status word (needs you, running, ready, ended) is always on screen with it“. grep -n -i "exception\|ausnahme\|tree\|tooltip" DESIGN.md: kein Treffer; grep "seitenleiste\|sidebar": nur Farbwert Z. 6. Auf origin/main (abb81a62a) grep "session tree\|exception": kein Treffer.
- interpretation: Die in sessions/42 genannte Ausnahme ist in DESIGN.md nicht festgehalten.
- limitations: Nur per grep geprüft, Datei nicht ganz gelesen.

### E-092
- title: Ticket sessions/42 Session-Baum in der Seitenleiste
- source_url: repo:.scratch/sessions/issues/42-session-baum-in-der-seitenleiste.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/sessions/issues/42-session-baum-in-der-seitenleiste.md@b7a743e1b
- duplicate_of: E-028
- confidence: high
- status: current
- iteration: ITER-01
- observed: stage: verify, Status: ready-for-agent (main gleich). „links ein Umschalter ‚Explorer | Sessions‘“; „Strg+Umschalt+S ersetzt ‚Session wechseln‘“; „Session-Zeilen zeigen Titel und rechts nur den Status-Punkt … Das Status-Wort steht im aria-label und im Tooltip. Überschriften zeigen einen amber Punkt, wenn darunter … eine Session dich braucht … DESIGN.md hält diese Ausnahme von ‚The Word Beside the Colour Rule‘ für die Seitenleiste fest.“; Abschnitt „Suche“ mit Feld „Session suchen“ (später durch suche/07 entfernt).
- interpretation: Ursprüngliche Struktur und die Ausnahme beim Statuswort.
- limitations: Zeilen 1–40 gelesen; Teile sind durch spätere Tickets überholt.

### E-093
- title: SessionTreeRow.vue auf dem Branch mit sichtbarem Statuswort
- source_url: repo:src/renderer/src/components/sessions/SessionTreeRow.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/SessionTreeRow.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 59–61 `statusWord` aus `sessionStatusWord(row.session.status)`; Z. 161 `<span v-else-if="statusWord" class="row-status">{{ statusWord }}</span>` vor dem Punkt; git log -S"row-status": 3a8a41bcb, 4ccb28df5 (agent-providers/22).
- interpretation: Auf dem Branch steht das Statuswort in jeder Session-Zeile.
- limitations: Nur Code gelesen, nicht in der laufenden App gesehen.

### E-094
- title: SessionTreeRow.vue auf main ohne Statuswort
- source_url: repo:src/renderer/src/components/sessions/SessionTreeRow.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/sessions/SessionTreeRow.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: git show origin/main:src/renderer/src/components/sessions/SessionTreeRow.vue | grep -n "row-status": kein Treffer.
- interpretation: Auf main zeigt die Baumzeile nur den Punkt.
- limitations: Nur per grep auf die Klasse geprüft.

### E-095
- title: docs/user-flows.md Abschnitt 16a und Kürzel
- source_url: repo:docs/user-flows.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/user-flows.md@b7a743e1b
- duplicate_of: E-012
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Stand: 4. Dezember 2026“; Z. 255 „Oben in der Seitenleiste schaltet Explorer | Sessions zwischen Datei-Baum und Session-Baum um“; Z. 257 „Jede Session-Zeile zeigt den Titel und rechts den Status-Punkt; das Status-Wort steht im Tooltip“; Z. 262 „Die Breite gilt für beide Reiter“; Z. 376–377 Cmd+Shift+E „Reiter Explorer“, Cmd+Shift+S „Reiter Sessions“.
- interpretation: User Flows beschreiben die Seitenleiste vor Work, Worktrees, Studio und Statuswort.
- limitations: Dokument ist laut Kopf vom 4. Dezember; nur 16a und Kürzel gelesen.

### E-096
- title: Katalog: Reiter- und Eintragsnamen der Seitenleiste
- source_url: repo:src/shared/i18n/de/sidebar.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/i18n/de/sidebar.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: de Z. 41 `tabs: { sessions: 'Work', explorer: 'Dateien', worktrees: 'Worktrees', studio: 'Studio' }`; en/sidebar.ts Z. 39 `tabs: { sessions: 'Work', explorer: 'Files', worktrees: 'Worktrees', studio: 'Studio' }`; de Z. 160 `features: 'Feature Backlog'`; de/environment.ts Z. 309 `workspace: 'Workspace'`.
- interpretation: Sichtbare Namen; der Reiter heißt „Work“, der Eintrag „Workspace“.
- limitations: Nur die Zeilen per grep gelesen.

### E-097
- title: Keine Release-Tags; Stand von main und Branch
- source_url: repo:.git@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.git@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `git tag`: keine Ausgabe; origin/main = abb81a62a (2026-12-13 21:53), HEAD = b7a743e1b (2026-12-13 23:14); git show origin/main:src/renderer/src/frame/pages.ts: `simplePages = ['archive', 'ended', 'inbox']`, `PageKind = SimplePage | 'features' | 'board'`; git show origin/main:SidePanel.vue Z. 83 `['sessions', 'explorer', 'worktrees']`.
- interpretation: Nichts ist released; main ist implemented-unreleased, Branch-Inhalte in-development.
- limitations: Release-Notizen außerhalb des Repos (etwa GitHub Releases) nicht geprüft.

### E-098
- title: Ticket app-rahmen/31 Seitenleiste unter der Titelzeile
- source_url: repo:.scratch/app-rahmen/issues/31-seitenleiste-unter-der-titelzeile.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/app-rahmen/issues/31-seitenleiste-unter-der-titelzeile.md@b7a743e1b
- duplicate_of: E-010
- confidence: high
- status: current
- iteration: ITER-01
- observed: Status: resolved. „Die Seitenleiste bekommt die ruhigere Form aus dem Klick-Dummy … die Reiter sind ein Schalter über die volle Breite, und Suche und Ordnerwechsel … verschwinden aus ihr.“ „Nicht in diesem Ticket: Die flache Liste ‚Alle Sessions / Features / Aktiv / Beendet‘ aus dem Dummy. Sie war nur Platzhalter; der Session-Baum bleibt.“ Aufbau: „main/sidebar-collapsed.ts … Vertrag app.sidebarCollapsed … Menü: ‚Ansicht → Seitenleiste‘ (sidebar-toggle)“. „2026-12-08: Vom Nutzer unter Windows von Hand geprüft: alles wie gewünscht.“
- interpretation: Junge, abgenommene Entscheidung zur Form; Einklappen hängt am Hauptprozess.
- limitations: Beschreibt den Stand vom 2026-12-08; spätere Änderungen (user-interface/07) können den Speicherort verschoben haben.

### E-099
- title: Spec suche/app-suche und Ticket suche/07: keine Suchfelder in der Seitenleiste
- source_url: repo:.scratch/suche/specs/app-suche.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/suche/specs/app-suche.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 19 „Q2 Kontext: Aus einem Reiter der Seitenleiste geöffnet, ist dessen Filter vorgewählt (Files → Dateien, Work → Sessions).“ Z. 44 „Die Suchfelder der Seitenleiste (Work, Worktrees) entfallen ersatzlos.“ Ticket suche/07: stage verify, Status ready-for-agent (main gleich).
- interpretation: Suche ist bewusst aus der Seitenleiste in die Titelzeile gewandert; Filter hängt am Reiter.
- limitations: Spec nur per grep gelesen.

### E-100
- title: Ticket integrationsreview/12 Orientierung in schmalen Feldern
- source_url: repo:.scratch/integrationsreview/issues/12-orientierung.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/integrationsreview/issues/12-orientierung.md@b7a743e1b
- duplicate_of: E-007
- confidence: high
- status: current
- iteration: ITER-01
- observed: Status: needs-triage; nicht auf origin/main. „Work und Work… sind schwer auseinanderzuhalten.“ „Seitennavigation nach Textbreite verteilen.“ Abnahme „Bei Standardbreite sind Work und Worktrees in DE und EN unterscheidbar.“ Nennt src/renderer/src/components/frame/SidePanel.vue.
- interpretation: Offenes Ticket, das die Reiterzeile ändern würde; überschneidet sich mit dem Vorhaben.
- limitations: Vorschlag aus einem Review, nicht triagiert.

### E-101
- title: Integrationsreview design-und-ux: gekürzte Reiter
- source_url: repo:.scratch/integrationsreview/specs/design-und-ux.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/integrationsreview/specs/design-und-ux.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 13 „Karten, Menü und Sidebar ordnen sich der Arbeit unter. Die vier gleich breiten Reiter zeigen trotzdem ‚Work‘ neben ‚Work…‘, deutsch zusätzlich ‚Datei…‘. IR-12 hat Vorrang vor kosmetischen Änderungen.“ (Bilder projekt.png 1720 × 980, electron.png unter Windows).
- interpretation: Internes Review sieht die Beschriftung der vier Reiter als Problem, die Seitenleiste sonst als zurückhaltend.
- limitations: Ein Review, ein Ursprung; Bilder nicht selbst angesehen.

### E-102
- title: Änderungshäufigkeit von SidePanel.vue und SidebarViews.vue
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:git-log:SidePanel.vue+SidebarViews.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: git log -- SidePanel.vue SidebarViews.vue: 42 Commits; je Tag 2026-12-09: 2, -10: 15, -11: 11, -12: 7, -13: 7; SidebarViews.vue angelegt 2026-12-09. Darunter cb42120ce „design-studio/08: Reiter ‚Studio‘ …“, 4bdbb3af5 „workflows/06: Workflow-Bibliothek …“, b35945fc5 „suche/07: Suchfelder der Seitenleiste entfernt“, 9c18bc147 „… Work-Reiter …“, cf824f553 „app-rahmen/60: Workspace-Auswahl …“, c5227dfba „agent-inbox/05 …“.
- interpretation: Die Fläche ist der Sammelpunkt neuer Bereiche und ändert sich fast täglich.
- limitations: Zählt Commits, nicht Umfang; Merge-Commits eingeschlossen.

### E-103
- title: TitleBar.vue und TitleAttention.vue
- source_url: repo:src/renderer/src/components/frame/TitleBar.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/TitleBar.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Kopfkommentar: „Links ☰ … und in einer Umgebung der Knopf der Seitenleiste … der Umschalter des Ordners (FolderSwitcher.vue: Logo, Ordner, Branch), rechts ‚Projekt einrichten …‘, dann die Lupe der Suche … und der Knopf der rechten Seitenleiste“; Template: Zurück/Vor, `<TitleAttention />` (zeigt `t.workflow.needsYou.count(attention.total)`), Knopf `provider-settings`. git show origin/main:TitleBar.vue | grep -c "TitleAttention\|provider-settings": 0.
- interpretation: Titelzeile trägt Navigation (Zurück/Vor), Ordner, Suche; der Zähler „braucht dich“ ist nur auf dem Branch.
- limitations: FolderSwitcher.vue nicht gelesen.

### E-104
- title: RightSidebarContent.vue
- source_url: repo:src/renderer/src/components/frame/RightSidebarContent.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/RightSidebarContent.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `session = props.sessions.find(({ id }) => id === sidebar.sessionId)`, `shell = sidebar.shellId ? …`, Status über `sessionStatusWord`/`shellStateWord`; `toWorkspace()`, `clear()`; Template: ReadingView, sonst `<StudioSidebarCard v-else-if="studioSidebar.card" />`, sonst `<RightSidebarEmpty …>`. Datei existiert auf origin/main.
- interpretation: Die rechte Seitenleiste hält genau ein Objekt neben dem Hauptbereich, keine Navigation.
- limitations: Store right-sidebar.ts nicht gelesen.

### E-105
- title: EnvironmentStatusBar.vue
- source_url: repo:src/renderer/src/components/frame/EnvironmentStatusBar.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/EnvironmentStatusBar.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Die Fußzeile einer Umgebung …: Pfad des Ordners und, in einem Repo, der Git-Branch; mit nutzbarem Git daneben der Zustand des Checkouts (app-rahmen/48).“ Template: Pfad, `workspace-context` (activeName), Branch, `checkout`-Teile, `inbox-paused`.
- interpretation: Statusleiste zeigt Zustand, nicht Navigation.
- limitations: Nur Kopf und Template-Klassen gelesen.

### E-106
- title: frame/pages.ts: Seiten des Hauptbereichs
- source_url: repo:src/renderer/src/frame/pages.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/frame/pages.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `const simplePages = ['archive', 'ended', 'inbox', 'studio'] as const`; `export type PageKind = SimplePage | 'features' | 'board' | 'workflows'`; `hasPageFilter`: board, features, inbox. SidebarViews.vue Z. 41–46 `place`: inbox/workflows, `view.kind === 'open'` → workspace, Vollbild/simplePage/worktree → undefined, sonst features oder grid.
- interpretation: Sieben Seiten plus Raster, Workspace, Detailansicht; die Seitenleiste markiert nur fünf Orte.
- limitations: Board-Zuordnung zu „features“ aus `workflowView` geschlossen, nicht in der App geprüft.

### E-107
- title: OverviewTop.vue und Rezept „Ansicht im Hauptbereich“
- source_url: repo:docs/howto/ansicht-im-hauptbereich.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/howto/ansicht-im-hauptbereich.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Rezept Z. 12 „Auslöser: ein Knopf, der { type: 'page', kind } an navigate gibt; im Raster über das Ereignis list von …/OverviewTop.vue“. OverviewTop.vue@b7a743e1b Kopf: „Der Kopf über dem Raster …: Überschrift, die Knöpfe zu ‚Autopilot‘, ‚Beendet‘ und ‚Archiv‘, davor ‚Workspace öffnen‘ …, die Zähler je Status“.
- interpretation: Ein zweiter Navigationsort für Seiten liegt im Kopf des Rasters.
- limitations: OverviewTop.vue nur Kopf und grep gelesen.

### E-108
- title: Spec design-studio: Q2, Q9, Q17, N6
- source_url: repo:.scratch/design-studio/spec.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/design-studio/spec.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 53 „Q17 Einstieg: Reiter ‚Studio‘ in der linken Seitenleiste: Prototypen der Umgebung mit Name, Quelle, Session, Zahl offener Rückmeldungen …“; Z. 69 „N6 Layout: Im Studio ist die linke Seitenleiste eingeklappt (Reiter bleibt erreichbar).“; Z. 38 „Die zugehörige Session steht in der rechten Seitenleiste …, die genau eine Session oder Shell neben dem Arbeitsbereich hält.“ Ticket design-studio/08: Branch stage verify, ready-for-agent; origin/main Status needs-triage. design-studio/16: stage verify (Branch).
- interpretation: Studio verankert sich links als Reiter und klappt die linke Leiste zugleich weg.
- limitations: Spec per grep gelesen.

### E-109
- title: UX-Review des Studio-Clickdummys
- source_url: repo:.scratch/design-studio/research/ux-review-clickdummy.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/design-studio/research/ux-review-clickdummy.md@b7a743e1b
- duplicate_of: E-009
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 26 „Sieben Flächen gleichzeitig: linke Seitenleiste, Tableiste, Adresszeile, Modusleiste, Seite, Spalte …, rechte Seitenleiste. Bei Arbeitsfenstern von 1280 px ist das die Obergrenze“; Z. 83 „Rangfolge: Seite ≥ 560 px > Chat 360–400 px > Rückmeldungen 300 px > linke Seitenleiste. Im Studio ist die linke Seitenleiste unter 1440 px standardmäßig eingeklappt.“
- interpretation: Bestehende interne Recherche ordnet die linke Leiste im Studio zuletzt ein.
- limitations: Per grep gelesen; Review eines Clickdummys, nicht der gebauten App.

### E-110
- title: Spec agent-inbox Q29: Ort der Inbox
- source_url: repo:.scratch/agent-inbox/spec.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/spec.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 48 „Q29 Ort: Die Inbox ist eine dritte Zeile ‚Inbox‘ in der Seitenleiste unter ‚Alle Sessions‘ und ‚Features‘ und öffnet eine Seite im Hauptbereich“.
- interpretation: Entscheidung, neue Seiten als Zeile im Reiter Work zu verankern.
- limitations: Nur die Zeile gelesen.

### E-111
- title: worktree-management: Spec Q11 und Recherche „Worktrees in der Seitenleiste“
- source_url: repo:.scratch/worktree-management/research/seitenleiste-ux-2026-12-10.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/worktree-management/research/seitenleiste-ux-2026-12-10.md@b7a743e1b
- duplicate_of: E-006
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Titel „Worktrees in der Seitenleiste: wie Werkzeuge sie zeigen (Stand 2026-12-10)“, 564 Zeilen, Abschnitt 1.1 Conductor aus dessen Changelog. Spec worktree-management Z. 66 „Reiter ‚Worktrees‘ in der Seitenleiste neben ‚Sessions‘ und ‚Explorer‘ (Q11)“. Ticket 09: stage verify, ready-for-agent (main gleich).
- interpretation: Es gibt schon Recherche zur Seitenleiste, entgegen dem Paket.
- limitations: Nur Zeilen 1–60 gelesen; ihre Webquellen nicht selbst geprüft.

### E-112
- title: Ticket kosten/06: keine Kosten in der Seitenleiste
- source_url: repo:.scratch/kosten/issues/06-ansicht-kosten.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/kosten/issues/06-ansicht-kosten.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Status needs-triage. Z. 13 „Ein Knopf ‚Kosten‘ öffnet die Seite: im Kopf des Session-Rasters neben ‚Features‘, ‚Beendet‘ und ‚Archiv‘ … Kacheln, Session-Baum, Seitenleiste … bleiben unverändert.“ Z. 26 „2026-12-08: Nach dem Klick-Dummy geändert. Kosten erscheinen nur in eigenen Ansichten, … nicht in der Seitenleiste.“
- interpretation: Ein geplanter Bereich wird bewusst nicht in die Seitenleiste gelegt.
- limitations: Ticket nicht triagiert; PRODUCT.md schließt Kosten für Version 1 aus.

### E-113
- title: native-agent-sessions: Begleitfläche für PR-Übersicht und Dienste
- source_url: repo:.scratch/native-agent-sessions/issues/40-pr-uebersicht.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/native-agent-sessions/issues/40-pr-uebersicht.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 40: Status needs-triage, „Die GitHub-Anbindung aus Ticket 23 um eine projektbezogene PR-Übersicht in der bestehenden Begleitfläche ergänzen.“ 44: „Server, Testläufe und weitere Dienste … starten und in der Begleitfläche verfolgen.“ specs/laufzeiten-und-arbeitsbereich.md Z. 27 „Im breiten Feld stehen Chat und Begleitfläche nebeneinander.“ Commit 529be81fb (2026-12-13).
- interpretation: Neue Fähigkeiten von M16/M17 sitzen im Feld neben dem Chat, nicht in der linken Leiste.
- limitations: Status von 44 nicht gelesen; nur Kopfzeilen der Tickets.

### E-114
- title: Ticket workflows/06 Workflows als Hauptansicht
- source_url: repo:.scratch/workflows/issues/06-workflows-als-hauptansicht-oeffnen.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/workflows/issues/06-workflows-als-hauptansicht-oeffnen.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: stage: verify, Status ready-for-agent; „Der Eintrag Workflows öffnet eine eigene Hauptseite, das Plus öffnet die Anlage.“ git show origin/main:<Pfad>: „exists on disk, but not in ‚origin/main‘“.
- interpretation: Zeile Workflows ist in-development, nur auf dem Branch.
- limitations: Nur Kopf gelesen.

### E-115
- title: Spec workflow-board Punkt 19: Name „Feature Backlog“
- source_url: repo:.scratch/workflow-board/spec.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/workflow-board/spec.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 41 „19. Name ‚Feature Backlog‘. Die Seite heißt ‚Feature Backlog‘ statt ‚Features‘, ebenso ihr Reiter in der Seitenleiste und der Rückweg …“. Ticket workflow-board/49: stage verify.
- interpretation: Die Spec nennt den Eintrag „Reiter“, obwohl er eine Zeile im Reiter Work ist.
- limitations: Nur die Zeile gelesen.

### E-116
- title: Commit 9c18bc147: Umbenennung zu „Work“
- source_url: repo:src/shared/i18n/de/sidebar.ts@9c18bc147
- source_type: source-code
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/i18n/de/sidebar.ts@9c18bc147
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: git log -S"'Work'" -- src/shared/i18n: 9c18bc147 „Detailansicht im Raster, Work-Reiter und Terminalnamen“, 2026-12-11; ändert GLOSSARY.md, PRODUCT.md, SidePanel.vue, SidebarViews.vue, i18n sidebar.ts; `git merge-base --is-ancestor 9c18bc147 origin/main`: ja.
- interpretation: Der Reitername ist zwei Tage alt und auf main.
- limitations: Diff des Commits nicht im Einzelnen gelesen.

### E-117
- title: Statuszeilen der Seitenleisten-Tickets (HEAD und main)
- source_url: repo:.scratch@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch-status-scan@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: grep Status:/stage: über 52 Tickets mit „seitenleiste|sidebar“: app-rahmen/51, app-rahmen/60, terminal/45, worktree-management/22, workflow-board/49 je „ready-for-agent | verify“; user-interface/07 „resolved“ (stage verify); design-studio/23 und kosten/06 „needs-triage“; app-rahmen/51 auf origin/main „stage: verify, ready-for-agent“. terminal/45: „Der Reiter ‚Sessions‘ der Seitenleiste zeigt offene und beendete Shells in einer eigenen Gruppe ‚Terminals‘“.
- interpretation: Fast alle Tickets der Fläche liegen in der Prüfspalte; offen sind nur Vorschläge und Randtickets.
- limitations: Nur erste Status-/stage-Zeile je Datei; für viele Tickets nicht gegen main geprüft.

### E-118
- title: Ticket agent-inbox/15: E2E wählt Bereiche der Seitenleiste
- source_url: repo:.scratch/agent-inbox/issues/15-haertung-und-nutzerprobe.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/issues/15-haertung-und-nutzerprobe.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Status ready-for-agent. Z. 28 „Der erste gefilterte Fake-Lauf meldete vier Zeitüberschreitungen beim Klick auf die Inbox im ausgeblendeten Bereich ‚Work‘ … Die Fälle wählen jetzt den richtigen Seitenleistenbereich“.
- interpretation: E2E-Fälle hängen an der Reiterstruktur; ein Umbau zieht Testanpassungen nach sich.
- limitations: Nur die Zeile gelesen.

### E-119
- title: Reiter der Seitenleiste als gemeinsamer Vertrag
- source_url: repo:src/shared/contract/app.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/contract/app.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 54–59: "export const SIDEBAR_TABS = ['explorer', 'sessions', 'worktrees', 'studio'] as const" / "export type SidebarTab = (typeof SIDEBAR_TABS)[number]"
- interpretation: Der Reitersatz ist ein Vertrag in `src/shared/`, den Hauptprozess und Oberfläche teilen.
- limitations: Feature-Zweig; auf main ohne `studio`.

### E-120
- title: SidePanel.vue setzt Reiter, Inhalte und Tastatur zusammen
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
- observed: 317 Zeilen. Z. 81 "const TABS: readonly SidebarTab[] = ['sessions', 'explorer', 'worktrees', 'studio']"; Z. 91–107 Pfeiltasten/Pos1/Ende im tablist; Z. 114–117 "Strg+Umschalt+A: Ist der Reiter „Sessions“ offen, deckt er die Session auf." `if (tab.value === 'sessions')`; Z. 131 `role="tablist"`; Inhalte je `v-show="tab === '…'"` mit `role="tabpanel"`, `id="sidebar-panel-…"`; SessionTree-Ereignisse an `actions.open`, `actions.openBeside` usw.; `SidebarViews` im Slot `above-tree`; `/` per `slashSearch` nur im Panel sessions.
- interpretation: Die Anordnung liegt in einer Datei; Inhalte und Aktionen sind ausgelagert.
- limitations: Nur Zeilen 1–220 gelesen (Skript und Vorlage bis Studio-Panel), CSS nicht.

### E-121
- title: Sidebar-Store mit Reiter je Ordner
- source_url: repo:src/renderer/src/stores/sidebar.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/sidebar.ts@b7a743e1b
- duplicate_of: E-005
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 92–100: "function tabOf(folder: string): SidebarTab { return tabs.value[folder] ?? 'explorer' }" und "settings.set('sidebarTabs', { ...tabs.value, [folder]: tab })"; Z. 102–106 `setCollapsed` mit Studio-Sonderfall.
- interpretation: Speicher je Ordner läuft über den allgemeinen Settings-Store; Vorgabe `explorer`.
- limitations: keine.

### E-122
- title: Schublade und showSidebarTab
- source_url: repo:src/renderer/src/composables/use-sidebar-drawer.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/composables/use-sidebar-drawer.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 11–14 Schnittstelle "show(tab: SidebarTab, focus: boolean)" und "focusCurrent()"; Z. 58–62 "Strg+Umschalt+E und Strg+Umschalt+S: der Reiter, mit dem Fokus in seinem Baum." `await panel()?.show(tab, true)`; Schublade bis 760 px (`matchMedia('(max-width: 760px)')`).
- interpretation: Schublade und Kürzel sind über eine schmale Schnittstelle an SidePanel gebunden, die genau einen Reiter kennt.
- limitations: Nur Z. 1–70 gelesen.

### E-123
- title: Plan der Gehe-zu-Befehle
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
- observed: Z. 21 "| { do: 'sidebarTab'; tab: 'explorer' | 'sessions' }"; Z. 98–100 "case 'explorer': case 'sessions': return { do: 'sidebarTab', tab: command }"; ausgeführt in `use-go-commands.ts` Z. 72 "sidebarTab: (plan) => void context.showSidebarTab(plan.tab)".
- interpretation: Nur zwei Reiter haben einen Gehe-zu-Befehl; neue Ziele brauchen hier einen Fall.
- limitations: use-go-commands.ts per grep gelesen, nicht ganz.

### E-124
- title: Explorer.showEntry stellt den Reiter um
- source_url: repo:src/renderer/src/stores/explorer.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/explorer.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 78–89: "Auf ausdrücklichen Wunsch den Explorer einblenden und das Ziel zeigen." … "sidebar.setTab(environment.path, 'explorer')" … "if (drawer.narrow) drawer.open = true else sidebar.setCollapsed(false)" … "reveal(path, folder)".
- interpretation: „Im Explorer zeigen“ hängt am Reiterwert `explorer`.
- limitations: keine.

### E-125
- title: Studio-Store setzt Reiter studio
- source_url: repo:src/renderer/src/stores/studio.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/studio.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 150: "if (environment) useSidebarStore().setTab(environment.path, 'studio')"
- interpretation: Ein weiterer Bereich schreibt direkt den Reiterwert.
- limitations: Nur per grep gesehen; Studio ist in-development (Feature-Zweig).

### E-126
- title: Befehls-Register mit go-explorer und go-sessions
- source_url: repo:src/shared/app-menu-commands.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/app-menu-commands.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 143–145: "// Die Reiter der Seitenleiste (sessions/42); Strg+Umschalt+S war „Session wechseln“." "'go-explorer': go('explorer', 'view', 'Mod+Shift+E')," "'go-sessions': go('sessions', 'view', 'Mod+Shift+S'),"; Z. 129–135 'sidebar-toggle' im Menü view, Abschnitt sidebar. In `search/sources/actions.ts` Z. 72 "'go-explorer': 'folder'".
- interpretation: Kürzel, Menü und Aktionen-Suche teilen dieselben IDs.
- limitations: keine.

### E-127
- title: Haupt-Test listet die Menü-IDs
- source_url: repo:tests/unit/main/menu/app-menu-items.test.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:tests/unit/main/menu/app-menu-items.test.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 10 "'go-explorer'," Z. 18 "'go-sessions'," Z. 26 "'sidebar-toggle'"; dazu tests/unit/shared/commands.test.ts Z. 312 "expect(ariaKeys(appMenuKeys('darwin', 'go-explorer'))).toBe('Meta+Shift+E')".
- interpretation: Eine Änderung der Befehle zieht Tests des Hauptprozesses nach.
- limitations: Nur grep-Treffer gelesen.

### E-128
- title: Settings-Schema und salvage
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
- observed: Z. 1–11: "Ein Wert, der nicht zum Schema passt, gilt als die Vorgabe, nie als Absturz. Listen und Objekte je Ordner behalten dabei ihre gültigen Einträge"; Z. 98–99 "sidebarTabs: v.optional(perFolder(v.picklist(SIDEBAR_TABS)), () => ({}))"; `salvage` (ab ca. Z. 152): "So kostet ein einzelner fremder Eintrag nicht die ganze Einstellung."; `readSettings`: "eine Liste, aus der nur einzelne Einträge fielen, [zählt] auch nicht" als invalid. Weitere Schlüssel u. a. rightSidebarWidth, sidebarCollapsed, nativeCompanions, sessionTreeCollapsed.
- interpretation: Ein entfernter Reiterwert verschwindet je Ordner still; Vorgabe greift.
- limitations: Verhalten aus Code und Kommentar, nicht ausgeführt.

### E-129
- title: Stabile Einstellungs-Schlüssel
- source_url: repo:docs/breaking-changes.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/breaking-changes.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 11: "Stand 2026-12-10: `autoSave`, `language`, `sidebarWidth`, `sidebarCollapsed`, `sidebarTabs`, … Ein Schlüssel wird nicht umbenannt; ein Wert, der nicht mehr passt, gilt als Vorgabe (kein Absturz). Eine Datei dieses Stands liegt als `fixtures/app-settings/settings-2026-12.json` und muss lesbar bleiben."
- interpretation: Projektregel für jede Migration.
- limitations: Liste veraltet gegenüber SETTINGS (siehe F-093).

### E-130
- title: Test zeigt das Retten gültiger Reiter-Einträge
- source_url: repo:tests/unit/main/settings/settings.test.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:tests/unit/main/settings/settings.test.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 99 "sidebarTabs: { '/a': 'sessions', '/b': 'unbekannt', '': 'explorer' }," Z. 105 "expect(settings.get('sidebarTabs')).toEqual({ '/a': 'sessions' })"
- interpretation: Unbekannte Reiterwerte fallen im Hauptprozess heraus; belegt das Verhalten aus E10 durch einen Test.
- limitations: Prüft das Verhalten aus E-128; eigene Datei und eigene Herkunft, gleicher Autor.

### E-131
- title: Hauptprozess hält Menühaken der Seitenleiste synchron
- source_url: repo:src/main/menu/menu.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/main/menu/menu.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 88 "menus.setChecked(SIDEBAR_MENU_ID, !settings.get('sidebarCollapsed'))"; Z. 242 "if (key === 'sidebarCollapsed') syncSidebarMenuItem()"
- interpretation: Einklappen ist schon heute mit dem Hauptprozess verbunden; bleibt `sidebarCollapsed`, bleibt das unverändert.
- limitations: Nur grep-Treffer.

### E-132
- title: useSidebarActions als Aktionsschicht
- source_url: repo:src/renderer/src/composables/use-sidebar-actions.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/composables/use-sidebar-actions.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 161 Zeilen; `useOpenSession()` ("Öffnet eine Session aus jeder Ansicht … Für „Gehe zu“"), `useSidebarActions()` mit u. a. `openTicket`, `features` und Rückgabe der Handler, die SidePanel an SessionTree, FileExplorer und WorktreeList hängt.
- interpretation: Aktionen hängen nicht an der Reiterstruktur.
- limitations: Nur Kopf und Funktionssignaturen gelesen.

### E-133
- title: SidebarViews liest nur Stores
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
- observed: 269 Zeilen; Kopf: "Über dem Session-Baum der Seitenleiste (SidePanel.vue) … das Raster und die Features, je mit ihrer Zahl. Am Ende jeder Zeile ein kleines Plus"; importiert useSessionsStore, useInboxStore, useInboxAttentionStore, useWorkflowRunsStore, useWorkflowStateStore, useWorkflowSessionsStore, useWorkflowNavigationStore, useViewStore, useWorkspaceSwitcherStore und `useSidebarActions`.
- interpretation: Die Ortszeilen sind ein eigenständiger Baustein und lassen sich an anderer Stelle einhängen.
- limitations: Nur Z. 1–40 gelesen.

### E-134
- title: E2E-Helfer für Reiter und Ortszeilen
- source_url: repo:tests/e2e/fake/support/session-tree.mjs@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:tests/e2e/fake/support/session-tree.mjs@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 20 "export const tab = (name) => find(`#sidebar-tab-${name}`)"; Z. 21 "export const aside = () => find('aside#environment-explorer')"; Z. 28–29 "export const focusIn = (panel) =>" … "closest(`#sidebar-panel-${wanted} [role=\"tree\"]`)"; Z. 63 "export const viewRow = (name) => find(`button.view-row*=${name}`, find('#sidebar-panel-sessions nav.views'))"; dazu tests/e2e/fake/support/shared.mjs Z. 37 "export const sidebarTab = (name) => find(`#sidebar-tab-${name}`)" und support/inbox-fixture.mjs Z. 109 "find('#sidebar-tab-sessions').click()".
- interpretation: Die DOM-Verträge sind in wenigen Helfern gebündelt.
- limitations: shared.mjs und inbox-fixture.mjs nur per grep.

### E-135
- title: Zählung der Testdateien mit Seitenleisten-Bezug
- source_url: repo:tests@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:tests@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: grep über tests/e2e mit dem Muster aus der Suchzeile: 24 Dateien (21 Testdateien unter tests/e2e/fake/, 3 Helfer unter tests/e2e/fake/support/); Häufigkeiten sidebarTab('explorer') 14, sidebarTab('sessions') 12, tab('explorer') 7, tab('sessions') 6, viewRow('Alle Sessions') 2, viewRow('Feature Backlog') 1; 20 Zeilen mit #environment-explorer, nav.views oder view-row. grep über tests/unit (SidePanel|SidebarViews|sidebar-tab|sidebar-panel|useSidebarStore|setTab|tabOf): 14 Dateien; SidePanel.test.ts 178 Zeilen, stores/sidebar.test.ts 242 Zeilen. Gesamtzahl tests/e2e/fake/*.mjs: 66.
- interpretation: Etwa ein Drittel der Fake-E2E-Dateien berührt die Seitenleiste.
- limitations: Eigene Zählung per grep am 2026-12-13, Commit b7a743e1b; indirekte Abhängigkeiten (z. B. Klick auf eine Baumzeile ohne Selektor der Seitenleiste) nicht erfasst.

### E-136
- title: Vergleichsänderungen an der Seitenleiste in der Git-Historie
- source_url: repo:src/renderer/src/components/frame@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/frame@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `git show --shortstat -- src tests`: e557e9b15 (2026-12-08, sessions/42 Umschalter und Session-Baum) 21 Dateien +2342/−83; 03dcd0b52 (2026-12-08, app-rahmen/31) 25 Dateien +467/−204, E2E 1 Datei +5/−8, berührte src/main (sidebar-collapsed.ts, menu-template.ts, menu.ts); c6efd9960 (2026-12-09, user-interface/07 Reiter in die App-Daten) 11 Dateien +223/−32, berührte src/main/sidebar-tabs.ts und src/main/ipc/routes/app.ts; 1c3c27e8a (2026-12-10, app-rahmen/51) 14 Dateien +895/−711; 30a4e1a61 (2026-12-10, Reiter Worktrees) 11 Dateien +1654/−14, SidePanel +35, E2E 1 Datei +24/−1; 0dd16c364 (2026-12-11, Sessions zuerst) 2 Dateien +20/−3; 9c18bc147 (2026-12-11, Work-Reiter u. a.) 38 Dateien +371/−108, E2E 3 Dateien +46/−28; cb42120ce (2026-12-12, Reiter Studio) 26 Dateien +1530/−19; b35945fc5 (2026-12-12, suche/07) 56 Dateien +499/−1065, E2E 4 Dateien +45/−42. SidePanel.vue: 33 Commits seit 2026-12-08 (git log --oneline --follow); SidebarViews.vue: 27 Commits. Repository: 4064 Commits seit 2026-11-28.
- interpretation: Basis für die Größen in F-057 und die Umbaurate in F-106.
- limitations: Mehrere Commits bündeln fremde Änderungen (z. B. 9c18bc147, b35945fc5); Dauer zwischen Commits ist bei agentischer Arbeit kein Aufwandmaß; eine Quelle, daher höchstens low für die Größe.

### E-137
- title: Fenstertechnik des Explorers
- source_url: repo:src/renderer/src/explorer/explorer-view.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/explorer/explorer-view.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 11 "export const ROW_HEIGHT = 30"; Z. 12–13 "So viele Zeilen zeichnet die App über und unter dem Sichtbaren mit." "export const SPARE_ROWS = 10"; Z. 22–30 `firstRendered`, `renderedCount(height) = Math.ceil(height / ROW_HEIGHT) + 2 * SPARE_ROWS`.
- interpretation: Explorer ist virtualisiert mit eigener, wiederverwendbarer Logik.
- limitations: keine.

### E-138
- title: FileExplorer nutzt den Ausschnitt
- source_url: repo:src/renderer/src/components/explorer/FileExplorer.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/explorer/FileExplorer.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 63–64 "const first = computed(() => firstRendered(scrollTop.value, height.value, store.rows.length))" "const visible = computed(() => store.rows.slice(first.value, first.value + renderedCount(height.value)))"; 463 Zeilen.
- interpretation: Gerendert wird nur der sichtbare Ausschnitt.
- limitations: Laden großer Ordner im Hauptprozess nicht geprüft.

### E-139
- title: SessionTree rendert alle sichtbaren Zeilen
- source_url: repo:src/renderer/src/components/sessions/SessionTree.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/SessionTree.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 101–106 "const rows = computed(() => visibleRows(nodes.value, { collapsed: collapsed.value, openFolds: openFolds.value }))"; Z. 370 "<template v-for=\"row in rows\" :key=\"row.node.key\">" mit `<SessionTreeRow>`; Z. 132 `watch(rows, …)` setzt Fokus nach jedem Wechsel; 449 Zeilen.
- interpretation: Jede aufgeklappte Zeile ist eine Komponente im DOM.
- limitations: SessionTreeRow nicht gelesen.

### E-140
- title: Filter der Sessions im Baum
- source_url: repo:src/renderer/src/sessions/session-tree.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/session-tree.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 95–96 "So lange bleibt eine beendete Session im Baum. Mit laufenden Nachkommen länger." "export const RECENT_ENDED_MS = 7 * 24 * 60 * 60 * 1000"; Z. 114 "Die Sessions im Baum: nicht archiviert; beendete nur kürzlich oder mit laufenden Nachkommen."
- interpretation: Die einzige Mengenbegrenzung ist fachlich, nicht technisch.
- limitations: keine.

### E-141
- title: Keine Virtualisierung außerhalb des Explorers
- source_url: repo:src/renderer/src@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: grep -rniE "virtual|vue-virtual|tanstack|content-visibility|IntersectionObserver|windowing" src/renderer/src (.vue/.ts/.css): Treffer nur SessionTile.vue (IntersectionObserver), use-inbox-visibility.ts, use-native-stream.ts (TanStack AI), preview/markdown-scroll.ts; grep "virtual" package.json: kein Treffer; grep v-for: WorktreeList.vue Z. 206/210 (Gruppen, Worktrees), StudioPanel.vue Z. 123/135/151, SessionTree.vue Z. 370, jeweils ohne Ausschnitt.
- interpretation: Session-Baum, Worktree-Liste und Studio-Liste sind nicht virtualisiert; es gibt keine Bibliothek dafür.
- limitations: Eigene Suche am 2026-12-13, Commit b7a743e1b; nur die genannten Muster.

### E-142
- title: Fundament-Plan: Virtualisierung erst messen
- source_url: repo:.scratch/architecture/specs/fundament.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/architecture/specs/fundament.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 131–133 "## Bewusst nicht Teil" / "- Listen virtualisieren (Sessions, Leseansicht, Spalten des Boards): im Review nicht als Befund geführt; erst messen."
- interpretation: Eine Projektentscheidung, Virtualisierung nur nach Messung.
- limitations: Datum des Plans nicht geprüft.

### E-143
- title: Politur-Plan wiederholt „erst messen“
- source_url: repo:.scratch/architecture/specs/politur.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/architecture/specs/politur.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 1041 "- Listen virtualisieren: weiter erst messen."
- interpretation: Die Entscheidung gilt fort.
- limitations: Gleiches Projekt und gleicher Planungsstrang wie E24; zählt nicht unabhängig.

### E-144
- title: User-Flows beschreiben zwei Reiter
- source_url: repo:docs/user-flows.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/user-flows.md@b7a743e1b
- duplicate_of: E-012
- confidence: high
- status: current
- iteration: ITER-01
- observed: §16a Z. 255: "Oben in der Seitenleiste schaltet **Explorer | Sessions** zwischen Datei-Baum und Session-Baum um; **Alle zuklappen** steht im Explorer rechts neben **Datei suchen**"; Z. 377 "Cmd+Shift+S … Seitenleiste: Reiter **Sessions**, Fokus in den Session-Baum".
- interpretation: Doku hinkt dem Code hinterher.
- limitations: keine.

### E-145
- title: Keine Messung für Baum oder Explorer
- source_url: repo:tests/e2e/messen@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:tests/e2e/messen@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: ls tests/e2e/messen: eingabe-latenz.e2e.mjs, inbox/agent-inbox-ansichten.e2e.mjs, inbox/agent-inbox-last.e2e.mjs (100 Threads × 100 Nachrichten, 20 Proben). grep measureAfterPaint('minimap.… in src/renderer: nur 'minimap.search.results' und 'minimap.sessions.switch'.
- interpretation: Es gibt eine Messinfrastruktur (E2E-Messläufe, measureAfterPaint), die ein Spike für den Session-Baum nutzen kann; eine Baummessung fehlt.
- limitations: Eigene Suche am 2026-12-13, Commit b7a743e1b.

### E-146
- title: Dateigrößen-Grenze max-lines
- source_url: repo:AGENTS.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:AGENTS.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "ESLint `max-lines` is an error (400 code lines per file under `src/`, 450 under `tests/`)." Zeilen gesamt (wc -l, mit Kommentaren): SidePanel.vue 317, SidebarViews.vue 269, SessionTree.vue 449, FileExplorer.vue 463, EnvironmentView.vue 460.
- interpretation: Wachstum in SessionTree, FileExplorer und EnvironmentView zwingt zum Teilen.
- limitations: wc zählt auch Kommentare und Leerzeilen; Codezeilen nach ESLint nicht ermittelt.

### E-147
- title: Architektur: Schichten, Befehle, Einstellungen, Suche
- source_url: repo:docs/architecture.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/architecture.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 77 Bereich `frame`: "Titelzeile, Seitenleiste, Teiler"; Z. 109 "Befehle und Kürzel: Titel, Taste und Abschnitt stehen im Register (`src/shared/commands.ts`, App-Menü `src/shared/app-menu-commands.ts`)"; Z. 113 "Gemerkter Zustand der Oberfläche: über `api.*` in die App-Daten, nie `localStorage`. Eine Einstellung der App ist ein Eintrag in `SETTINGS`"; Z. 68 Suche mit Quellen für Sessions, Tickets, Dateien, Aktionen, Chats, Worktrees, Terminals.
- interpretation: Ein Umbau passt in die bestehende Architektur (Bereich frame, Register, SETTINGS); kein neuer Kanal oder Prozess.
- limitations: Doku beschreibt laut Kopf den Ist-Zustand vom 13.12.2026; Abgleich nur für die genannten Stellen.

### E-148
- title: Reiter auf main
- source_url: repo:src/shared/contract/app.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/contract/app.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: git show main:src/shared/contract/app.ts Z. 54 "export const SIDEBAR_TABS = ['explorer', 'sessions', 'worktrees'] as const"; git show main:src/renderer/src/explorer/explorer-view.ts Z. 13 "export const SPARE_ROWS = 10"; `git tag` ohne Ausgabe.
- interpretation: Explorer, Sessions und Worktrees sind implemented-unreleased; Studio ist in-development.
- limitations: Keine Release-Tags, daher nichts released.

### E-149
- title: Zuletzt verwendete Aktionen speichern Befehls-IDs
- source_url: repo:src/shared/recent-items.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/recent-items.ts@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 13 "const RECENT_KINDS = ['session', 'ticket', 'feature', 'file', 'chat', 'action'] as const"; Z. 22–25 `kind: v.picklist(RECENT_KINDS)`, `id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_RECENT_ID))`; search/sources/recent.ts Z. 68 "return hit.source === 'actions' ? { kind: 'action', id: hit.id } : undefined"; search/sources/actions.ts Z. 99–101: aus `menuEntries(appMenuCommands, …)` wird "[{ id, title: label, keys, run: () => run(id) }]", die ID ist also die Befehls-ID.
- interpretation: Gemerkte Aktionen sind freier Text; ein entfernter Befehl bleibt gespeichert.
- limitations: Ob nicht auflösbare IDs beim Anzeigen still wegfallen, nicht geprüft.

### E-150
- title: Kein Lesen eines Versionsfeldes der Einstellungen
- source_url: repo:src/main/settings@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/main/settings@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: fixtures/app-settings/settings-2026-12.json Z. 2 "\"version\": 1,". grep -nE "version|migrat" src/main/settings/settings.ts: kein Treffer; grep -rnE "\bversion\b" src/main/settings src/shared/settings.ts src/main/host/app-files.ts: Treffer nur in app-files.ts (App-Version `version: string` in AppInfo), nicht in den Einstellungen.
- interpretation: Das Feld `version` in settings.json wird nicht ausgewertet; es bleibt als unbekannter Schlüssel in der Datei. Migration läuft nur über Schemas und Vorgaben.
- limitations: Eigene Suche am 2026-12-13, Commit b7a743e1b, nur die genannten Pfade; ein Lesen an anderer Stelle (z. B. Adapter für App-Daten) nicht ausgeschlossen.

### E-151
- title: SidePanel.vue, Reiter-Umschalter der Seitenleiste
- source_url: repo:src/renderer/src/components/frame/SidePanel.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/frame/SidePanel.vue@b7a743e1b
- duplicate_of: E-001
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 81 `const TABS = ['sessions', 'explorer', 'worktrees', 'studio']`; Z. 85 „Kürzel haben nur Explorer und Sessions“; Z. 91-107 Pfeiltasten, Pos1/Ende, Fokus folgt dem Reiter; Z. 131-147 `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`, `aria-keyshortcuts`; Z. 149-223 vier `role="tabpanel"` mit `v-show`; `SidebarViews` nur im Slot `above-tree` des Panels „sessions“; Z. 263 „Vier Reiter in der schmalsten Leiste: wenig Rand, das Wort darf kürzen.“
- interpretation: Orte und Session-Baum teilen sich einen Reiter; Worktrees und Studio sind eigene Reiter ohne Kürzel.
- limitations: Code gelesen, App nicht ausgeführt.

### E-152
- title: SidebarViews.vue, Ortszeilen über dem Session-Baum
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- duplicate_of: E-002
- confidence: high
- status: current
- iteration: ITER-01
- observed: `<nav class="views" :aria-label="t.sidebar.nav.label">` mit Zeilen Workspace (Zahl der Felder, „+“ öffnet Workspace-Wechsel), Alle Sessions (Zahl, „+“ „Neue Session mit Optionen …“), Feature Backlog („n braucht dich“ oder Zahl, „+“ „Neues Feature …“), Workflows („+“), bis zu drei Run-Zeilen mit Statuswort, Inbox (Punkt plus „n braucht dich“ oder Zahl, Slot „Alle zuklappen“); `aria-current="page"` nach `place`; `.view-add` 26 × 26 px; `.view-row` min-height 30px.
- interpretation: Globale Orte mit Zählern als Wort, aber nur im Reiter „Work“.
- limitations: Code gelesen; Zeile Workflows nur auf dem Branch.

### E-153
- title: use-sidebar-actions.ts, was Seitenleiste und Bäume auslösen
- source_url: repo:src/renderer/src/composables/use-sidebar-actions.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/composables/use-sidebar-actions.ts@b7a743e1b
- duplicate_of: E-132
- confidence: high
- status: current
- iteration: ITER-01
- observed: `features()` → `navigation.showFeatures()`; `workflows()`, `inbox()`, `openWorktree()` navigieren mit `[{type:'park'}, …]`; `allSessions()` ins Raster; `newSessionDialog()` ins Raster und Dialog; `openedFile` schließt die Schublade mit Fokus in den Arbeitsbereich; „Im schmalen Fenster schließt jede Aktion die Schublade.“
- interpretation: Zeilen und Listen der Seitenleiste wechseln den Hauptbereich; Grundlage der Schrittzählung.
- limitations: Code gelesen, nicht ausgeführt.

### E-154
- title: stores/sidebar.ts, gemerkter Reiter, Einklappen, Studio
- source_url: repo:src/renderer/src/stores/sidebar.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/stores/sidebar.ts@b7a743e1b
- duplicate_of: E-005
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Der Reiter eines Ordners; ohne gemerkten der Explorer.“ `return tabs.value[folder] ?? 'explorer'`; „Das Studio klappt die linke Seitenleiste für sich ein (design-studio/16, N6).“; rechte Leiste lässt dem Arbeitsbereich 320 px.
- interpretation: Standard ist „Dateien“; Studio blendet die linke Leiste aus.
- limitations: Schwelle 1440 px aus dem README des Prototyps und dem Kommentar in SidePanel/stores, `studioFoldsLeft` nicht im Detail gelesen.

### E-155
- title: UI-Texte de/en der Seitenleiste, des Menüs und des Feldes
- source_url: repo:src/shared/i18n/de/sidebar.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/shared/i18n/de/sidebar.ts@b7a743e1b
- duplicate_of: E-096
- confidence: high
- status: current
- iteration: ITER-01
- observed: de/sidebar.ts `tabs: { sessions: 'Work', explorer: 'Dateien', worktrees: 'Worktrees', studio: 'Studio' }`, `nav: { label: 'Ansichten', allSessions: 'Alle Sessions', features: 'Feature Backlog', … }`; en/sidebar.ts `tabs: { sessions: 'Work', explorer: 'Files', … }`, `nav.label: 'Views'`; de/menu.ts `go: { backToGrid: 'Zurück zu den Sessions', features: 'Feature Backlog', explorer: 'Explorer', sessions: 'Sessions', … }`; de/environment.ts Z. 309 unter `pane`: `workspace: 'Workspace'`; de/workspace.ts `switch: 'Workspace wechseln'`.
- interpretation: Sichtbare Namen weichen vom Glossar und vom Menü ab.
- limitations: Mehrere Katalogdateien unter einem Kandidaten; Pfade im observed genannt.

### E-156
- title: Befehle, Kürzel und Aktionen der Suche (Prüfung auf fehlende Orte)
- source_url: repo:src/shared/app-menu-commands.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/shared/app-menu-commands.ts@b7a743e1b
- duplicate_of: E-126
- confidence: high
- status: current
- iteration: ITER-01
- observed: Geprüft am 2026-12-13 auf b7a743e1b: src/shared/app-menu-commands.ts (go-backToGrid Mod+Shift+G, go-features Mod+Shift+F, go-explorer Mod+Shift+E, go-sessions Mod+Shift+S, go-nextNeedsYou Mod+Shift+A, new-session Mod+N, new-session-dialog Mod+Shift+N, sidebar-toggle ohne Kürzel), src/shared/commands.ts (uiCommands, u. a. workspace-switcher Mod+Shift+L, app-search Mod+K, sessions-search Mod+F, inbox-search nur im Bereich inbox), src/renderer/src/frame/go-commands.ts, src/renderer/src/search/sources/actions.ts (Aktionen aus dem Register). Grep nach inbox, workflow, worktree, studio: kein Befehl, der Inbox, Workflows, den Reiter Worktrees oder den Reiter Studio öffnet.
- interpretation: Vier Orte sind nur über die Seitenleiste erreichbar.
- limitations: Andere Wege (Klick im Raster, Benachrichtigungen im Fenster) nicht vollständig geprüft; Worktrees als Objekte findet die Suche (search/sources/worktrees.ts).

### E-157
- title: GLOSSARY.md, Begriffe zu Orten der Seitenleiste
- source_url: repo:GLOSSARY.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:GLOSSARY.md@b7a743e1b
- duplicate_of: E-090
- confidence: high
- status: current
- iteration: ITER-01
- observed: Umgebung: „Im sichtbaren Text der Oberfläche heißt sie überall **Ordner**“, _Avoid_: Workspace; Worktree: „_Avoid_: Arbeitsbereich, Workspace, Sandbox“, Besitzer ist Ticket oder Feature; Feature Backlog: „erreichbar über den gleichnamigen Reiter der Seitenleiste … Früher hieß die Seite „Features“. _Avoid_: Features (als Name der Seite)“; Session-Baum: „Der Reiter **Sessions** der Seitenleiste … Daneben der Reiter **Explorer**.“; Workspace: „„Workspace“ über „Alle Sessions“ zeigt die Zahl der Felder“.
- interpretation: Glossar nennt die Reiter „Sessions“ und „Explorer“, nicht „Work“ und „Dateien“; „Arbeitsbereich“ ist ein zu vermeidendes Wort.
- limitations: Glossar ist Soll, nicht Ist.

### E-158
- title: docs/user-flows.md, Abschnitt 16a und Tastenkürzel
- source_url: repo:docs/user-flows.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:docs/user-flows.md@b7a743e1b
- duplicate_of: E-012
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 255 „Oben in der Seitenleiste schaltet **Explorer | Sessions** zwischen Datei-Baum und Session-Baum um; **Alle zuklappen** steht im Explorer rechts neben **Datei suchen**“; Z. 376-377 Kürzel „Seitenleiste: Reiter **Explorer**“, „Reiter **Sessions**“; Sitemap ohne Inbox, Feature Backlog, Worktrees, Studio.
- interpretation: Die Doku der Abläufe ist hinter dem Stand der UI zurück.
- limitations: Nur die genannten Abschnitte gelesen.

### E-159
- title: Seitenleiste auf main
- source_url: repo:src/renderer/src/components/frame/SidePanel.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/frame/SidePanel.vue@abb81a62a
- duplicate_of: E-003
- confidence: high
- status: current
- iteration: ITER-01
- observed: `git show main:…SidePanel.vue` Z. 83 `const TABS = ['sessions', 'explorer', 'worktrees']`; main SidebarViews.vue ohne „workflows“ (0 Treffer), mit Workspace, Alle Sessions, Feature Backlog, Inbox; main i18n `tabs: { sessions: 'Work', explorer: 'Dateien', worktrees: 'Worktrees' }`; main stores/sidebar.ts `?? 'explorer'`.
- interpretation: Auf main (implemented-unreleased) drei Reiter; Studio und Workflows nur auf dem Branch (in-development).
- limitations: Keine Release-Tags; „released“ gibt es nicht.

### E-160
- title: Schublade und Einklappen (use-sidebar-drawer.ts, drawer.ts, TitleBar.vue, EnvironmentView.vue)
- source_url: repo:src/renderer/src/composables/use-sidebar-drawer.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/composables/use-sidebar-drawer.ts@b7a743e1b
- duplicate_of: E-122
- confidence: high
- status: current
- iteration: ITER-01
- observed: „im schmalen Fenster (bis 760 px) eine Schublade, im breiten eine Spalte, die sich einklappen lässt“; Schublade „höchstens bis 24 px vor den Rand“; `toggleSidebar` setzt den Fokus in den Baum des offenen Reiters; Esc schließt; beim Einklappen geht der Fokus auf den Knopf; TitleBar: Knopf mit `aria-controls="environment-explorer"`, `aria-expanded`, „Solange die Schublade offen ist, ist alles außer ihrem Knopf `inert`“; EnvironmentView: `<aside id="environment-explorer" :aria-label="t.sidebar.label">`.
- interpretation: Gute Grundlage für Tastatur und Fokus, an Reiter gebunden (`focusCurrent`).
- limitations: Nicht in der App mit Vorleser geprüft.

### E-161
- title: Ticket sessions/42, Session-Baum in der Seitenleiste
- source_url: tracker:.scratch/sessions/issues/42-session-baum-in-der-seitenleiste.md
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/sessions/issues/42-session-baum-in-der-seitenleiste.md@b7a743e1b
- duplicate_of: E-028
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Session-Zeilen zeigen Titel und rechts nur den Status-Punkt … Das Status-Wort steht im `aria-label` und im Tooltip. … DESIGN.md hält diese Ausnahme von „The Word Beside the Colour Rule“ für die Seitenleiste fest.“; „Strg+Umschalt+S ersetzt „Session wechseln““; leerer Ordner „In diesem Ordner laufen keine Sessions.“; Fehlerzeile „Grund und „Erneut versuchen““; Schublade „Geöffnet bekommt sie den Fokus, der Rest ist `inert`“.
- interpretation: Belegt Entscheidungen zu Status nur als Punkt, Kürzeln und Zuständen.
- limitations: Ticket in stage verify; Suchfeld inzwischen durch suche/07 entfernt.

### E-162
- title: Ticket app-rahmen/31, Seitenleiste unter der Titelzeile
- source_url: tracker:.scratch/app-rahmen/issues/31-seitenleiste-unter-der-titelzeile.md
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/app-rahmen/issues/31-seitenleiste-unter-der-titelzeile.md@b7a743e1b
- duplicate_of: E-010
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Reiter: Explorer und Sessions als ein Schalter über die volle Breite“; „Nicht in diesem Ticket: Die flache Liste „Alle Sessions / Features / Aktiv / Beendet“ aus dem Dummy. Sie war nur Platzhalter; der Session-Baum bleibt.“; Status resolved.
- interpretation: Der Umschalter war für zwei Reiter gedacht; die Ortszeilen kamen später hinzu.
- limitations: Historie nur aus diesem Ticket, nicht aus git log.

### E-163
- title: SessionTree.vue, Aufbau des Reiters „Work“
- source_url: repo:src/renderer/src/components/sessions/SessionTree.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/sessions/SessionTree.vue@b7a743e1b
- duplicate_of: E-139
- confidence: high
- status: current
- iteration: ITER-01
- observed: Template: `SessionFilters` (details/summary), `<slot name="above-tree" />`, `.scroller` mit `role="alert"` für Fehler, `SessionTreeEmpty`, `<ul role="tree" :aria-label="t.sidebar.sessions">`; Kommentar: „Ganz unten stehen die Shells des Fensters unter „Terminals““.
- interpretation: Reihenfolge Filter → Orte → Baum in einem Rollbereich-Gefüge.
- limitations: Teile der Datei (Zeilen 140-348) nicht gelesen.

### E-164
- title: PRODUCT.md und DESIGN.md, Grundsätze
- source_url: repo:PRODUCT.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:PRODUCT.md@b7a743e1b
- duplicate_of: E-089
- confidence: high
- status: current
- iteration: ITER-01
- observed: PRODUCT.md: „Success means a developer sees at once what needs them … picks up exactly there“; „The developer switches between watching tiles, typing into a session in full screen, reading Markdown specs, dragging files from the explorer into a session's chat, and moving tickets on the board.“; „Calm, not intrusive.“ DESIGN.md Z. 151: „A status colour never appears alone: the status word … is always on screen with it“; grep nach sidebar/exception/tooltip/dot alone in DESIGN.md: keine Ausnahme für die Seitenleiste.
- interpretation: Grundsätze für Status als Wort; die in sessions/42 genannte Ausnahme ist in DESIGN.md nicht zu finden.
- limitations: PRODUCT.md ist eine Selbstbeschreibung, keine Nutzerforschung.

### E-165
- title: README des Clickdummys Design Studio
- source_url: repo:.scratch/design-studio/prototype/design-studio/README.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/design-studio/prototype/design-studio/README.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Im Studio ist die linke Seitenleiste eingeklappt (Symbol links in der Titelzeile; ab 1440 px offen).“; „**Reiter „Studio“** (linke Seitenleiste, Q17): Prototypen mit Quelle, Session und Zahl offener Rückmeldungen“.
- interpretation: Studio-Einstieg und Einklappen kollidieren.
- limitations: Prototyp, nicht die App.

### E-166
- title: Reiter Worktrees (WorktreeList.vue und README des Clickdummys)
- source_url: repo:src/renderer/src/components/sessions/WorktreeList.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/sessions/WorktreeList.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Kommentar: „Der Reiter „Worktrees“ der Seitenleiste … Ohne Git steht „Kein Git“. Ein Suchfeld hat der Reiter nicht mehr … Die Liste ist eine Tab-Stelle: ↑/↓, Pos1/Ende wandern, Enter öffnet die Ansicht, Umschalt+F10 … das Menü“; README worktree-management: „Ein Klick auf einen Worktree öffnet rechts seine Ansicht: seine Sessions“.
- interpretation: Auch dieser Reiter navigiert den Hauptbereich.
- limitations: Nur Kopf und Tastenbehandlung gelesen.

### E-167
- title: NN/g, Tabs, Used Right
- source_url: https://www.nngroup.com/articles/tabs-used-right/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2024-08-02
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/tabs-used-right
- duplicate_of: E-021
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „In-page tabs should have similar content and keep users where they are.“ „Navigation tabs should have dissimilar content and navigate users away from the current page.“ „Mixing in-page and navigation tabs within one tab control will disorient users.“ Reiter nicht verwenden, wenn Nutzer Inhalte verschiedener Reiter gleichzeitig sehen müssen („users must repeatedly switch between tabs to compare or reference information“). „Tab labels should usually be 1-2 words.“
- interpretation: Heuristische Grundlage gegen den gemischten Umschalter.
- limitations: Über ein zusammenfassendes Abrufwerkzeug gelesen; Zitate sind kurz gehalten und könnten leicht abweichen; Richtlinie, keine Studie zu Desktop-Apps.

### E-168
- title: NN/g, Local Navigation Is a Valuable Orientation and Wayfinding Aid
- source_url: https://www.nngroup.com/articles/local-navigation/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2021-07-04
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/local-navigation
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Local navigation is a type of navigation that is contextual to the user’s current location“; „The global navigation is stable — users can expect that it will remain the same throughout the site.“; „local navigation should not be more salient than the global navigation.“; „Visual hierarchy should reflect information hierarchy.“
- interpretation: Stützt feste Orte oben und kontextbezogenen Inhalt darunter.
- limitations: Für Websites geschrieben; Übertragung auf eine Desktop-Seitenleiste ist eigene Ableitung. Abruf über zusammenfassendes Werkzeug.

### E-169
- title: NN/g, Left-Side Vertical Navigation on Desktop
- source_url: https://www.nngroup.com/articles/vertical-nav/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2021-05-16
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/vertical-nav
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Vertical navigation is an excellent choice for sites where the navigation is likely to grow in the future.“; „visual search in a list is more efficient if the list is vertical than if it is horizontal“; Nachteil: vertikale Navigation „takes up more space“, lange Menüs schieben Einträge aus dem Blick.
- interpretation: Vertikale Ortsliste skaliert besser als horizontale Reiter.
- limitations: Websites; Abruf über zusammenfassendes Werkzeug.

### E-170
- title: VS Code, User Interface (Activity Bar, Primary Side Bar)
- source_url: https://code.visualstudio.com/docs/getstarted/userinterface
- source_type: first-party-docs
- publisher: Microsoft
- published: 2026-12-09
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/getstarted/userinterface
- duplicate_of: E-030
- confidence: high
- status: current
- iteration: ITER-01
- observed: Activity Bar: „Located on the far left-hand side“, „Lets you switch between views and gives you additional context-specific indicators“; Primary Side Bar: „Contains different views like the Explorer“; Outline „is a separate section at the bottom of the Explorer view“; Abschnitte lassen sich ein- und ausblenden und umordnen.
- interpretation: Vorbild für Aktivitätsleiste (available) und einklappbare Abschnitte (available).
- limitations: Beschreibt Funktion, keine Nutzerbewertung.

### E-171
- title: Linear, Navigating Linear (Leitfaden)
- source_url: https://linear.app/enablement/guide/navigating-linear
- source_type: first-party-docs
- publisher: Linear
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://linear.app/enablement/guide/navigating-linear
- duplicate_of: E-046
- confidence: medium
- status: stale
- iteration: ITER-01
- observed: „**Inbox** shows updates that need your attention“; „**My Issues** shows work assigned to you“; „**Workspace** contains shared projects, initiatives, and views“; „**Your teams** contain the issues, cycles, projects, and Triage queues“; „**Favorites** lets you pin the pages you visit most“; „G then I to open Inbox“.
- interpretation: Vorbild „feste Orte plus Objektgruppen“ mit Tastenwegen zu jedem Ort (available).
- limitations: Reihenfolge der Abschnitte in der App nicht aus der Seite ableitbar; App nicht inspiziert.

### E-172
- title: Linear Changelog, Personalized sidebar
- source_url: https://linear.app/changelog/2024-12-18-personalized-sidebar
- source_type: release-notes
- publisher: Linear
- published: 2024-12-18
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://linear.app/changelog/2024-12-18-personalized-sidebar
- duplicate_of: E-047
- confidence: medium
- status: stale
- iteration: ITER-01
- observed: „You can reorder items, hide items you don’t use often,“ „and decide how unread notifications should be shown: with a count or dot.“ „You can also hide items you don’t need frequently behind a More menu.“
- interpretation: Seltene Orte ausblendbar statt neuer Reiter (available, Stand 2024-12-18).
- limitations: Älter als 365 Tage; aktueller Stand nicht neu geprüft.

### E-173
- title: WAI-ARIA APG, Tabs Pattern
- source_url: https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/ARIA/apg/patterns/tabs
- duplicate_of: E-079
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Tabs are a set of layered sections of content, known as tab panels, that display one panel of content at a time.“; Pfeiltasten wandern und springen am Ende um; „It is recommended that tabs activate automatically when they receive focus“.
- interpretation: Der heutige Umschalter folgt dem Muster; Tabs sind für Inhaltsebenen, nicht für Ortswechsel beschrieben.
- limitations: Abruf über zusammenfassendes Werkzeug.

### E-174
- title: WAI-ARIA APG, Disclosure Pattern
- source_url: https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/ARIA/apg/patterns/disclosure
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „A disclosure is a widget that enables content to be either collapsed (hidden) or expanded (visible).“; Knopf mit `aria-expanded`, optional `aria-controls`; Enter und Leertaste schalten um; Beispiele „Disclosure (Show/Hide) Navigation Menu“.
- interpretation: Muster für einklappbare Abschnitte und Ortsgruppen.
- limitations: Abruf über zusammenfassendes Werkzeug.

### E-175
- title: WCAG 2.2 (W3C Recommendation)
- source_url: https://www.w3.org/TR/WCAG22/
- source_type: first-party-docs
- publisher: W3C
- published: 2024-12-12
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/TR/WCAG22
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 2.4.3 „focusable components receive focus in an order that preserves meaning and operability“; 2.5.8 „at least 24 by 24 CSS pixels“; 3.2.3 „Navigational mechanisms that are repeated … occur in the same relative order each time they are repeated, unless a change is initiated by the user“; 3.2.4 „Components that have the same functionality within a set of web pages are identified consistently.“; 4.1.3 Statusmeldungen „can be presented to the user by assistive technologies without receiving focus“.
- interpretation: Prüfmaßstab für den Umbau.
- limitations: Die Seite wurde in zwei Teilen und gekürzt gelesen; nur kurze, sichere Bruchstücke zitiert.

### E-176
- title: NN/g, 10 Usability Heuristics
- source_url: https://www.nngroup.com/articles/ten-usability-heuristics/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 1994-04-24
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/ten-usability-heuristics
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Nr. 4 „Users should not have to wonder whether different words, situations, or actions mean the same thing.“; Nr. 6 „Minimize the user's memory load by making elements, actions, and options visible.“; Nr. 8 „Interfaces should not contain information that is irrelevant or rarely needed.“ (zuletzt geprüft 2024-01-30)
- interpretation: Benannter Heuristiksatz der Bewertungen.
- limitations: Heuristiken, keine Messung.

### E-177
- title: NN/g, Icon Usability
- source_url: https://www.nngroup.com/articles/icon-usability/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2014-07-27
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/icon-usability
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „a text label must be present alongside an icon to clarify its meaning in that particular context.“; „Icon labels should be visible at all times, without any interaction from the user.“; „most icons continue to be ambiguous to users“.
- interpretation: Gegenbeleg zur Aktivitätsleiste nur mit Symbolen.
- limitations: Älter als 365 Tage; Grundsatzaussage, für Entwickler mit VS-Code-Gewohnheit evtl. schwächer.

### E-178
- title: NN/g, Accordions on Desktop
- source_url: https://www.nngroup.com/articles/accordions-on-desktop/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2023-07-30
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/accordions-on-desktop
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Nicht verwenden, „When your audience requires the majority or all the content on the page“ und „When the content has a deep hierarchy with multiple sublevels“ (Nutzer verlieren die Orientierung); Vorteil: „They simplify the page, lowering users' cognitive load.“
- interpretation: Gegenbeleg zu einklappbaren Abschnitten für tiefe Bäume.
- limitations: Für Webseiten; Abruf über zusammenfassendes Werkzeug.

### E-179
- title: Studio-Einstieg (StudioPanel.vue, browser-tabs.ts)
- source_url: repo:src/renderer/src/components/studio/StudioPanel.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/studio/StudioPanel.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: StudioPanel: „Der Reiter „Studio“ der Seitenleiste … oben „Prototypen“ mit +, darunter die Prototypen, darunter „Nicht eingerichtet“ … Ein Klick wählt (`studio.open`)“; stores/browser-tabs.ts:148 `navigate([{ type: 'park' }, { type: 'page', kind: 'studio' }])`.
- interpretation: Der Studio-Reiter navigiert in die Studio-Seite.
- limitations: Nur Kopf gelesen.

### E-180
- title: settings.ts, gemerkter Reiter je Ordner; Tests, die Reiter ansprechen
- source_url: repo:src/shared/settings.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/shared/settings.ts@b7a743e1b
- duplicate_of: E-128
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 99 `sidebarTabs: v.optional(perFolder(v.picklist(SIDEBAR_TABS)), () => ({}))`; Z. 33 `perFolder = … v.record(folder, entry), v.maxEntries(MAX_ENTRIES)`; grep „sidebar-tab-|role="tab"|'Work'|sidebarTabs“ in tests/: 13 E2E-Dateien bzw. Hilfen und 7 Unit-Testdateien, u. a. tests/unit/renderer/src/components/frame/SidePanel.test.ts.
- interpretation: Neue Ortswerte brauchen eine Abbildung der alten; Tests müssen mitwandern.
- limitations: Verhalten bei ungültigem Wert (ganzer Eintrag oder nur Teil fällt zurück) nicht geprüft; Treffer im grep nicht einzeln gelesen.

### E-181
- title: PRODUCT.md: Nutzerbasis, Prinzipien, Status als Wort, Barrierefreiheit
- source_url: repo:PRODUCT.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:PRODUCT.md@b7a743e1b
- duplicate_of: E-089
- confidence: high
- status: current
- iteration: ITER-01
- observed: "No known users besides the owner, no testimonials, no customers, no metrics." / "2. **What needs you comes first.** Every view answers \"where am I needed?\" before anything else." / "3. **Calm, not intrusive.** Nothing interrupts; state is legible at a glance and always also in words." / "**Careful with running work:** never two processes writing into the same session" / "Keep today's level, no formal standard: status is always also shown as a word, everything is usable by keyboard"
- interpretation: Produktzusagen, an denen der Umbau gemessen wird; zugleich Beleg, dass es kaum bestehende Nutzer gibt.
- limitations: Selbstauskunft des Produkts; published ist das Commit-Datum des inspizierten Stands.

### E-182
- title: GLOSSARY.md: Status mit vier Wörtern und Reiter Sessions/Explorer
- source_url: repo:GLOSSARY.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:GLOSSARY.md@b7a743e1b
- duplicate_of: E-090
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 48: "Es gibt genau vier: *braucht dich* ..., *frei* ..., *läuft* ... und *beendet*." Zeile 158: "Der Reiter **Sessions** der Seitenleiste: die Sessions des Ordners unter Feature und Ticket ... Daneben der Reiter **Explorer**."
- interpretation: Statuswörter sind festgelegt; die Beschreibung der Reiter weicht vom Code ab (Work, Dateien).
- limitations: Glossar, nicht laufende App.

### E-183
- title: settings.ts: salvage und readSettings verwerfen fremde Einträge still
- source_url: repo:src/shared/settings.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/settings.ts@b7a743e1b
- duplicate_of: E-128
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 27 "const MAX_ENTRIES = 10_000"; Zeile 99 "sidebarTabs: v.optional(perFolder(v.picklist(SIDEBAR_TABS)), () => ({}))"; Zeilen 152-174 salvage: "So kostet ein einzelner fremder Eintrag nicht die ganze Einstellung" und filtert Einträge, die `v.is(value, one)` nicht erfüllen; Zeilen 176-181: "Unbekannte Schlüssel bleiben in der Datei."
- interpretation: Ein entfallener Reiter-Wert verschwindet je Ordner still; umbenannte Schlüssel bleiben als Altlast stehen.
- limitations: Verhalten aus dem Code gelesen, nicht ausgeführt; auf main (abb81a62a) ebenfalls vorhanden (git show, 2026-12-13).

### E-184
- title: docs/user-flows.md: Seitenleiste und Kürzeltabelle
- source_url: repo:docs/user-flows.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/user-flows.md@b7a743e1b
- duplicate_of: E-012
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 255: "Oben in der Seitenleiste schaltet **Explorer | Sessions** zwischen Datei-Baum und Session-Baum um ... Cmd+Shift+E öffnet den Explorer, Cmd+Shift+S die Sessions, beide mit dem Fokus im Baum." Zeile 378: "Cmd+Shift+A ... Nächste Session, die dich braucht, reihum in der Folge des Rasters; ist der Reiter **Sessions** offen, klappt der Baum bis zu ihr auf"
- interpretation: Kürzel und Sprung zu "braucht dich" sind an Reiter gebunden; Doku nennt noch zwei Reiter.
- limitations: Doku kann vom Code abweichen, was hier selbst ein Befund ist.

### E-185
- title: go-commands.ts: Plan sidebarTab und nextNeedingYou
- source_url: repo:src/renderer/src/frame/go-commands.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/frame/go-commands.ts@b7a743e1b
- duplicate_of: E-123
- confidence: high
- status: current
- iteration: ITER-01
- observed: "| { do: 'sidebarTab'; tab: 'explorer' | 'sessions' }" mit Kommentar "Der Reiter der Seitenleiste mit dem Fokus in seinem Baum (Strg+Umschalt+E/S)"; "export function nextNeedingYou(" filtert `session.status === 'needs-you'`.
- interpretation: Kürzel-Logik kennt die Reiter-IDs direkt; der Sprung zur Session, die dich braucht, ist unabhängig von der Seitenleiste.
- limitations: Auf main vorhanden (git show abb81a62a, 2026-12-13).

### E-186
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

### E-187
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

### E-188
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

### E-189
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

### E-190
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

### E-191
- title: i18n de: Beschriftung der Reiter
- source_url: repo:src/shared/i18n/de/sidebar.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/i18n/de/sidebar.ts@b7a743e1b
- duplicate_of: E-096
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 41: "tabs: { sessions: 'Work', explorer: 'Dateien', worktrees: 'Worktrees', studio: 'Studio' },"
- interpretation: Die ID `sessions` heißt in der Oberfläche "Work"; Doku und Glossar sagen "Sessions" und "Explorer".
- limitations: Nur deutscher Katalog gelesen.

### E-192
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

### E-193
- title: Spool: Google's take on change aversion misses the point
- source_url: https://archive.uie.com/brainsparks/2012/07/16/googles-take-on-change-aversion-misses-the-point/
- source_type: independent-review
- publisher: UIE
- published: 2012-07-16
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://archive.uie.com/brainsparks/2012/07/16/googles-take-on-change-aversion-misses-the-point
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "In most cases, people hate change because they don't like to suddenly become stupid." / "They just hate when the experience of change is poorly designed."
- interpretation: Ablehnung entsteht durch Verlust von Können und schlecht gestaltete Übergänge.
- limitations: Meinungsbeitrag eines Fachautors, 2012; über ein Zusammenfassungswerkzeug gelesen.

### E-194
- title: Sedley/Müller: Minimizing change aversion for the Google Drive launch (CHI 2013)
- source_url: https://research.google/pubs/minimizing-change-aversion-for-the-google-drive-launch/
- source_type: research-publication
- publisher: Google Research / ACM CHI EA
- published: 2013-01-01
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://research.google/pubs/minimizing-change-aversion-for-the-google-drive-launch
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Change aversion is a natural response, which technology often exacerbates." / "While some change aversion is often inevitable, it can also be managed and minimized with the right steps."
- interpretation: Gewohnheitsbruch ist erwartbar, aber durch Gestaltung des Übergangs beeinflussbar.
- limitations: Nur Abstract-Auszüge über ein Zusammenfassungswerkzeug gelesen; das PDF war nicht lesbar, die konkreten Schritte fehlen. Nur das Jahr 2013 ist bekannt; published auf den 2013-01-01 gesetzt.

### E-195
- title: Nielsen: Users Hate Change (NN/g-Video)
- source_url: https://www.nngroup.com/videos/users-hate-change/
- source_type: independent-review
- publisher: Nielsen Norman Group
- published: 2019-07-19
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/videos/users-hate-change
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Any time you release a new user interface design, you'll get complaints." / "it simply means that it's new, and users don't like to learn different ways of doing things."
- interpretation: Beschwerden nach Umbau sind kein Beweis für ein schlechteres Design.
- limitations: Nur Beschreibung der Videoseite gelesen, die Tipps selbst nicht.

### E-196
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

### E-197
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

### E-198
- title: JetBrains-Hilfe: New UI, Classic UI Plugin, Show Tool Window Names
- source_url: https://jetbrains.com/help/idea/new-ui.html
- source_type: first-party-docs
- publisher: JetBrains
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://jetbrains.com/help/idea/new-ui.html
- duplicate_of: E-034
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Classic UI" is available as a plugin that you can install from JetBrains Marketplace; "right-click a tool window bar and select Show Tool Window Names"; Compact Mode mit "the reduced heights for toolbars and tool window headers".
- interpretation: Rückweg und Beschriftung statt nur Symbolen als Gegenmaßnahmen nach einem Umbau.
- limitations: Über ein Zusammenfassungswerkzeug gelesen; erste Aussage nicht wörtlich gesichert; Gründe der Umstellung und Unterstützungsdauer nicht gelesen (Blog 403).

### E-199
- title: VS Code: Custom Layout
- source_url: https://code.visualstudio.com/docs/configure/custom-layout
- source_type: first-party-docs
- publisher: Microsoft
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/configure/custom-layout
- duplicate_of: E-031
- confidence: high
- status: current
- iteration: ITER-01
- observed: Activity Bar Position "Default", "Top", "Bottom", "Hidden"; "View: Reset View Locations"; "you can drag and drop views and panels between these regions".
- interpretation: Zurücksetzen auf die Vorgabe als Gegenmaßnahme bei veränderbarer Anordnung.
- limitations: Über ein Zusammenfassungswerkzeug gelesen; belegt keine Gegenreaktion.

### E-200
- title: WAI-ARIA APG: Tabs Pattern
- source_url: https://w3.org/WAI/ARIA/apg/patterns/tabs/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/ARIA/apg/patterns/tabs
- duplicate_of: E-079
- confidence: high
- status: current
- iteration: ITER-01
- observed: "When focus moves into the tab list, places focus on the active tab element." / "Right Arrow: Moves focus to the next tab." / "Each element with role tab has the property aria-controls referring to its associated tabpanel element."
- interpretation: Maßstab, den SidePanel.vue heute erfüllt.
- limitations: Über ein Zusammenfassungswerkzeug gelesen.

### E-201
- title: WCAG 2.2 Understanding 3.2.3 Consistent Navigation
- source_url: https://w3.org/WAI/WCAG22/Understanding/consistent-navigation.html
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/WCAG22/Understanding/consistent-navigation.html
- duplicate_of: E-085
- confidence: high
- status: current
- iteration: ITER-01
- observed: Level AA; "Navigational mechanisms that are repeated on multiple web pages within a set of web pages occur in the same relative order ... each time they are repeated, unless a change is initiated by the user." / "Presenting repeated content in the same order is also important for visual users who use spatial memory"
- interpretation: Feste Orte in fester Reihenfolge stützen Orientierung; kontextabhängige Inhalte sollten feste Navigation nicht umsortieren.
- limitations: Für Web-Seiten formuliert, auf eine Desktop-App nur sinngemäß übertragbar; Zitat in Teilen über ein Zusammenfassungswerkzeug.

### E-202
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

### E-203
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

### E-204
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

### E-205
- title: PRODUCT.md: Nutzer, Erfolgskriterium, Prinzipien und fehlende Nutzerbelege
- source_url: repo:PRODUCT.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:PRODUCT.md@b7a743e1b
- duplicate_of: E-089
- confidence: high
- status: current
- iteration: ITER-01
- observed: "No known users besides the owner, no testimonials, no customers, no metrics. Future work must not invent any." — "Success means a developer sees at once what needs them, whether a session or a ticket, picks up exactly there" — "runs several agent sessions in parallel, often for many hours a day" — Prinzip 1 "files, documentation, backlog and sessions belong to one picture".
- interpretation: Es gibt weder Nutzer noch Metriken als Baseline; der Produktwert ist als Prinzip formuliert, nicht gemessen.
- limitations: Produktdokument des Eigentümers; beschreibt Absicht, nicht beobachtetes Verhalten. published = Datum des inspizierten Commits.

### E-206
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

### E-207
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

### E-208
- title: Spezifikation Agent-Inbox: keine ungefragte Telemetrie, lokale Messwerte
- source_url: repo:.scratch/agent-inbox/spec.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/spec.md@b7a743e1b
- duplicate_of: E-110
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 525: "Keine ungefragte Telemetrie. Lokale Messwerte: Dispatch-Latenz, Queue-Alter, erfolgreiche/fehlgeschlagene Runs, ..."
- interpretation: Muster im Projekt: lokale Messwerte statt Telemetrie.
- limitations: Spezifikation eines anderen Bereichs.

### E-209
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

### E-210
- title: NN/g: Tree Testing
- source_url: https://www.nngroup.com/articles/tree-testing/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2023-08-06
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://nngroup.com/articles/tree-testing
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Tree Test zeigt, ob Nutzer die „correct“ Antwort finden, und "whether users bounced around trying a few categories before making a choice or went *directly* to their selection (a measure called directness)"; qualitatives Testen "requires only a few participants", quantitatives "a larger sample size"; prüft nicht visuelle Gestaltung, Layout, Interaktion und schlecht Mega-Menüs, die mehrere Unterkategorien zugleich zeigen.
- interpretation: Geeignet für die Gliederung, nicht für die Darstellung der Seitenleiste.
- limitations: Methodenartikel, zuletzt geprüft 2026-08-19; über WebFetch-Zusammenfassung gelesen.

### E-211
- title: NN/g: Why You Only Need to Test with 5 Users
- source_url: https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2000-03-18
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: https://nngroup.com/articles/why-you-only-need-to-test-with-5-users
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "The best results come from testing no more than 5 users and running as many small tests as you can afford." Ein Nutzer findet im Mittel L = 31 % der Probleme; nach fünf rund 85 %; bei unterschiedlichen Gruppen 3–4 je Gruppe bei zwei Gruppen.
- interpretation: Kleine, wiederholte qualitative Tests passen zu einem kleinen Team.
- limitations: Älteres Modell, umstritten für komplexe Software; Methode, kein schnelllebiger Befund.

### E-212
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

### E-213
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

### E-214
- title: Git-Historie von SidePanel.vue und SidebarViews.vue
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
- observed: `git log -- SidePanel.vue SidebarViews.vue`: 42 Commits; erster Commit von SidePanel.vue 6da5bbe60 am 2026-12-09; 30a4e1a61 2026-12-10 "worktree-management/09: Reiter „Worktrees“ ..."; cb42120ce 2026-12-12 "design-studio/08: Reiter „Studio“ ..."; 4bdbb3af5 2026-12-12 "workflows/06: Workflow-Bibliothek und Neuanlage im Hauptbereich öffnen".
- interpretation: Jeder neue Bereich hat die Seitenleiste bisher um einen Reiter oder eine Zeile erweitert, in kurzer Folge.
- limitations: Commit-Betreffs, kein Diff-Inhalt geprüft; Zeitraum kurz (5 Tage).

### E-215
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

### E-216
- title: Geplante Tickets M16/M17: PR-Übersicht und Dienste in der Begleitfläche
- source_url: tracker:native-agent-sessions/40
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/native-agent-sessions/issues/40-pr-uebersicht.md@b7a743e1b
- duplicate_of: E-113
- confidence: medium
- status: current
- iteration: ITER-01
- observed: 40: "Die GitHub-Anbindung aus Ticket 23 um eine projektbezogene PR-Übersicht in der bestehenden Begleitfläche ergänzen." 44: "Server, Testläufe und weitere Dienste über die vorhandene Terminalverwaltung starten und in der Begleitfläche verfolgen." Beide Status needs-triage (Commit 529be81fb, 2026-12-13). "Begleitfläche" ohne Treffer in GLOSSARY.md.
- interpretation: Neue Bereiche sind nicht zwingend für die linke Seitenleiste geplant.
- limitations: Geplant, nicht entschieden; Bedeutung von „Begleitfläche“ ungeklärt.

### E-217
- title: docs/user-flows.md §16a: Seitenleiste mit zwei Reitern beschrieben
- source_url: repo:docs/user-flows.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/user-flows.md@b7a743e1b
- duplicate_of: E-012
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 255: "Oben in der Seitenleiste schaltet **Explorer | Sessions** zwischen Datei-Baum und Session-Baum um"; Z. 376–377: Cmd+Shift+E öffnet Explorer, Cmd+Shift+S Sessions; kein Eintrag für Worktrees oder Studio.
- interpretation: Doku und Code laufen bei der Seitenleiste auseinander; Indiz für Pflegeaufwand bei jedem neuen Reiter.
- limitations: Doku kann absichtlich nachgezogen werden; kein Beleg für Nutzerverwirrung.

### E-218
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

### E-219
- title: Begleitfläche in der Spezifikation laufzeiten-und-arbeitsbereich und Ticket native-agent-sessions/35
- source_url: repo:.scratch/native-agent-sessions/specs/laufzeiten-und-arbeitsbereich.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/native-agent-sessions/specs/laufzeiten-und-arbeitsbereich.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 27: „Im breiten Feld stehen Chat und Begleitfläche nebeneinander. In schmalen Feldern führt die Schaltfläche zum Einklappen zurück zum Chat. … Terminal und Arbeitskopien verwenden die vorhandene rechte Seitenleiste und die geprüften Startordner.“ Dazu .scratch/native-agent-sessions/issues/35-arbeitsbereich.md Z. 5: „# 35: M14 · Begleitflächen beim Arbeiten im Chat offen halten“.
- interpretation: Die Begleitfläche ist eine Fläche im Feld neben dem Chat, ausdrücklich getrennt von der rechten Seitenleiste; geplante Bereiche von M16/M17 gehen dorthin, nicht in die linke Seitenleiste.
- limitations: Planungs- und Spezifikationstext; ob M16/M17 so gebaut werden, ist offen. Dieselbe Spezifikationszeile steht schon in E-113, dort aber nicht ausgewertet. Aus dem Review der Iteration (Abruf 2026-12-14).

### E-220
- title: Weiterleitung der Cursor-Doku zu Projects
- source_url: https://cursor.com/docs/agent/projects
- source_type: product-inspection
- publisher: unknown
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://cursor.com/docs/agent/projects
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: HTTP 308 Permanent Redirect auf https://docs.grok.com/build/agents-window/agent/projects (Abruf 2026-12-14).
- interpretation: Die Projects-Seite, auf die sich F-015 stützte, ist nicht mehr unter cursor.com veröffentlicht; Herausgeber und Bezug zu Cursor sind unklar, der Fähigkeitsstand von Cursor-Projects ist unknown.
- limitations: Nur die Weiterleitung geprüft, Zielseite nicht erneut gelesen; Inspektion per Abruf, keine App-Version.

### E-221
- title: Korrektur zu E-002: sichtbare Beschriftungen der Ortszeilen auf dem Feature-Branch
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- duplicate_of: E-002
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen über `t.environment.pane.workspace`, `t.sidebar.nav.allSessions`, `t.sidebar.nav.features`, `t.workflows.title`, `t.inbox.title`; Katalog src/shared/i18n/de/environment.ts Z. 309 `workspace: 'Workspace'`, de/sidebar.ts Z. 159–160 `allSessions: 'Alle Sessions'`, `features: 'Feature Backlog'`, Z. 41 `tabs: { sessions: 'Work', explorer: 'Dateien', worktrees: 'Worktrees', studio: 'Studio' }`; en/sidebar.ts Z. 147–148 `allSessions: 'All sessions'`, `features: 'Feature Backlog'`, Z. 39 `tabs: { sessions: 'Work', explorer: 'Files', … }`; de/workflows.ts `title: 'Workflows'`, de/inbox.ts `title: 'Inbox'`.
- interpretation: Korrigiert die Wortwahl in `observed` von E-002: Die sichtbaren Zeilen heißen „Workspace“, „Alle Sessions“, „Feature Backlog“, „Workflows“, „Inbox“, nicht „Arbeitsbereich“ und „Features“. E-002 bleibt als Beleg für Aufbau und Zahl der Zeilen gültig, seine Wörter gelten in der Fassung dieses Blocks.
- limitations: Code und Katalog, laufende App nicht gestartet; `git diff b7a743e1b HEAD -- src` ist leer.

### E-222
- title: Korrektur zu E-003: Beschriftungen der Ortszeilen auf main
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidebarViews.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `git show abb81a62a:…/SidebarViews.vue` nutzt `t.environment.pane.workspace`, `t.sidebar.nav.allSessions`, `t.sidebar.nav.features`, `t.inbox.title`, keine Workflows-Zeile; Katalog auf main: de/sidebar.ts `tabs: { sessions: 'Work', explorer: 'Dateien', worktrees: 'Worktrees' }`, `allSessions: 'Alle Sessions'`, `features: 'Feature Backlog'`, de/environment.ts `workspace: 'Workspace'`.
- interpretation: Korrigiert die Wortwahl in `observed` von E-003: Auch auf main heißen die Zeilen „Workspace“, „Alle Sessions“, „Feature Backlog“, „Inbox“.
- limitations: Code und Katalog auf main; kein Release-Tag, also implemented-unreleased.

### E-223
- title: Linear Changelog 2026-04-30: More-Menü der Seitenleiste
- source_url: https://linear.app/changelog/2026-04-30-releases
- source_type: release-notes
- publisher: Linear
- published: 2026-04-30
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://linear.app/changelog/2026-04-30-releases
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Right-clicking items in the More menu now opens the same context menu as regular sidebar items"
- interpretation: Linears Seitenleiste hat im Jahr 2026 ein More-Menü, in dem Einträge der Seitenleiste liegen; das Muster „seltene Orte hinter More“ ist datiert belegt.
- limitations: Sagt nichts über Aufbau, Ausblenden oder Umordnen der Seitenleiste; dafür bleibt E-047 (2024-12-18, stale).

### E-224
- title: Notion 3.4 Release Notes 2026-03-26: Seitenleiste in vier Tabs
- source_url: https://www.notion.com/releases/2026-03-26
- source_type: release-notes
- publisher: Notion
- published: 2026-03-26
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://notion.com/releases/2026-03-26
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "The sidebar was getting far too crowded. So we organized it into four new tabs, with easy access to your pages, agent chats, meetings, and notifications." / "you decide which sections to toggle on and off." / "Be among the first to try it by opting in"
- interpretation: Notion ordnete eine überfüllte Seitenleiste 2026 in feste Tabs (Seiten, Agenten-Chats, Meetings, Benachrichtigungen) mit abschaltbaren Abschnitten, als Opt-in; ein Hersteller begründet den Umbau ausdrücklich mit Überfüllung.
- limitations: Herstellerankündigung, Opt-in; ob es Standard wurde, nicht geprüft. Widerspricht der undatierten Hilfe-Seite (E-053: bis zu sechs vom Nutzer definierte Tabs).

### E-225
- title: Slack Feature Drop Juni 2026: Filter der Seitenleiste über Home und DMs
- source_url: https://slack.com/intl/en-gb/blog/news/slack-feature-drop-june2026
- source_type: first-party-docs
- publisher: Slack
- published: 2026-06-30
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://slack.com/intl/en-gb/blog/news/slack-feature-drop-june2026
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Sidebar filtering makes it easy to find what you need without scrolling." / "All you have to do is type to filter your sidebar in real time." / "it works across the Home and DMs tabs, with a handoff to search when there are no results."
- interpretation: Slacks Navigation mit Tabs (Home, DMs) besteht 2026; lokales Tipp-Filtern in der Seitenleiste mit Übergabe an die globale Suche ist datiert belegt.
- limitations: Herstellerblog; sagt nichts über das More-Menü für abgewählte Tabs (dafür bleibt E-051, stale).

### E-226
- title: Warp Changelog 2026: vertikale Tabs mit Agentenstatus und Suche
- source_url: https://docs.warp.dev/changelog/2026
- source_type: release-notes
- publisher: Warp
- published: 2026-06-03
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://docs.warp.dev/changelog/2026
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: 2026.06.03: "Vertical tab agent icons now reflect active child-agent status for orchestration sessions."; 2026.05.14: "Summary mode for vertical tabs provides a compact overview of tab contents"; 2026.09.30: "Vertical tabs search now matches and highlights tab group names"
- interpretation: Warps vertikale Tabs mit Agentenstatus am Symbol und Suche sind 2026 ausgeliefert und werden weiter ausgebaut.
- limitations: Seite teilweise gelesen (lang); der Eintrag zur Einführung der vertikalen Tabs wurde nicht gefunden; published ist das Datum des Eintrags zum Agentenstatus, der die Aussage trägt; der Eintrag 2026-05-14 ist älter, der Eintrag 2026-09-30 jünger.

### E-227
- title: Invariante „je Session höchstens ein Schreiber“ in session-access.ts
- source_url: repo:src/shared/sessions/session-access.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/sessions/session-access.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Kopfkommentar: „Der Zugang zu einer Session als reine Funktion (sessions/48): wer sie anhängen, fortsetzen, beenden oder umbenennen darf … Ausgeführt in `src/main/terminal/terminals.ts`. … Invariante: Je Session höchstens ein Prozess, der in sie schreibt: ein angehängtes `claude attach`, ein endendes oder ein laufendes Fortsetzen. Die Fälle stehen in `fixtures/session-access/cases.json`.“
- interpretation: Die Absicherung „never two processes writing into one session“ für CLI-Sessions liegt im Hauptprozess, als reine Zustandsfunktion mit Fixture-Fällen, nicht in der Oberfläche.
- limitations: Kommentar und Struktur gelesen, nicht jeder Übergang und nicht die Fixture-Fälle.

### E-228
- title: terminals.ts führt Start, Fortsetzen und Anhängen durch den Zugang; Start neuer Sessions über beginStart
- source_url: repo:src/main/terminal/terminals.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/terminal/terminals.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `beginStart(owner, environment, …)` sendet `{ type: 'start-begin', … }` an den Zugang; `beginResume`: „Setzt die Session erst fort, wenn der bisherige Schreiber nachweislich endete“; `src/main/sessions/new-session.ts` Z. 407 und 452 rufen `dependencies.terminals.beginStart(`; `src/main/ipc/routes/terminal.ts` Z. 39 `terminals.attachSession(sessionId, size, asking, …)`, Z. 122 `attach: (input, sender) => …`; `src/main/sessions/resume.ts` Z. 80 `deps.terminals.beginResume(…)`.
- interpretation: Jeder Start, jedes Fortsetzen und jedes Anhängen einer CLI-Session, das über die IPC-Wege `newSession` und `terminal:attach` kommt, läuft durch den Zugang im Hauptprozess, gleich welche Fläche der Oberfläche ihn auslöst.
- limitations: Aufrufer im Hauptprozess per Suche gefunden; nicht geprüft, ob es weitere IPC-Wege gibt, die eine Session ohne diese Funktionen starten.

### E-229
- title: Startpunkte der Seitenleiste rufen nur Stores der Oberfläche
- source_url: repo:src/renderer/src/composables/use-sidebar-actions.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/composables/use-sidebar-actions.ts@b7a743e1b
- duplicate_of: E-132
- confidence: high
- status: current
- iteration: ITER-01
- observed: `open` → `terminals.openSession(session)` bzw. `terminals.switchSession`; `openBeside` → `terminals.openSessionBeside`; `newTicketSession` → `board.requestStart(path, true)`; `newFeatureSession` → `board.startBoardSession(id)` (stores/workflow-board.ts → `newSessions.startNewSession(…)`); `newSession` → `newSessions.startNewSession()`; `newSessionDialog` → `newSessions.openDialog()`. SidePanel.vue Z. 182–213 verdrahtet SessionTree und WorktreeList nur mit diesen Aktionen; SidebarViews.vue ruft nur `actions.*`. Ziehen einer Session auf ein Ticket (`use-tree-link-drag.ts` Z. 55) ruft `writes.relinkSession` (Verknüpfung, kein Schreiben in die Session); „Neues Terminal“ in der Gruppe Terminals öffnet eine Shell.
- interpretation: Die verfolgten Startpunkte der Seitenleiste starten oder hängen keinen Prozess selbst an; sie gehen über dieselben Stores wie Raster und Board und damit, soweit verfolgt, über die IPC-Wege, die E-228 beschreibt.
- limitations: Der Weg vom Store `terminals.show` bis zum IPC-Aufruf `terminal.attach` ist aus Namen und Route geschlossen, nicht Zeile für Zeile verfolgt; der Startweg `board.requestStart` endet im Startdialog des Boards (nicht weiter verfolgt); nicht verfolgt sind auch das Ziehen einer Zeile ins Feld oder an den Rand (`use-session-tree-drag.ts`), die Kontextmenüs der Baumzeilen und der Worktrees und ob jede schreibende IPC-Route `terminals` oder `ownership` nutzt.

### E-230
- title: Native Sessions sichern den einen Schreiber über eine Besitz-Reservierung
- source_url: repo:src/main/sessions/native-writer.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/sessions/native-writer.ts@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `nativeWriter(ownership, snapshot)`: `lease ??= ownership.reserve(sessionId, { provider, instance, scope: 'native', account, thread })`, `lease?.release(true)` beim Schließen; `src/main/providers/ownership.ts` Z. 14 `function reserve(id: SessionId, alias?: Alias): WriterLease | undefined`; `native-conversation.ts` Z. 55 `const writer = nativeWriter(ownership, current())`.
- interpretation: Für native Agenten-Sessions (Branch) liegt die Absicherung in einer Schreiber-Reservierung je Session im Hauptprozess; die Oberfläche erreicht sie über `api.native.resume`.
- limitations: Nur Kopf und Aufrufstellen gelesen; Verhalten bei verweigerter Reservierung nicht geprüft; nur auf dem Feature-Branch (in-development).
