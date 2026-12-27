---
id: STG-ITER-01-problem
type: staging
title: "Staging ITER-01: problem"
status: complete
agent: problem
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: problem

## Scope covered
- Questions: Q-problem-01, Q-problem-02, Q-problem-03, Q-problem-04, S01, S02, S03, S04, S05, S06, S07, S08, S09
- Queries:
  - Q-problem-01 | repo .scratch (rg, read-only) | `grep -rliE "seitenleiste|sidebar|SidePanel|Reiter" .scratch --include=*.md` | 2026-12-13 | read 121 Treffer gesichtet, 14 Dateien gelesen, relevant 9 | answered
  - Q-problem-01 | repo .scratch + docs | `grep -rniE "(seitenleiste|reiter).{0,80}(finde|suche|verwirr|unklar|zu voll|zu lang|überladen|vermisch|gleichzeitig)|…"` (beide Richtungen) | 2026-12-13 | read 25, relevant 0 Nutzerbeschwerden | no result
  - Q-problem-01 | GitHub-Tracker des Produkts | `gh issue list --search "sidebar OR Seitenleiste" --state all` und `gh issue list --state all` | 2026-12-13 | read 1, relevant 0 | no result
  - Q-problem-01 | web: forum.cursor.com | Cursor agents sidebar too many chats hard to find active agent forum | 2026-12-13 | read 5, relevant 5 | answered
  - Q-problem-01 | web: github.com/microsoft/vscode | VS Code issue activity bar too many views sidebar cluttered can't see explorer and source control at same time | 2026-12-13 | read 2, relevant 2 | answered
  - Q-problem-01 | web: nngroup.com | nngroup tabs hide content users need to compare simultaneously "tabs" guidelines | 2026-12-13 | read 1, relevant 1 | answered
  - Q-problem-02 | repo .scratch | design-studio/research/ux-review-clickdummy.md, design-studio/issues/16, docs/user-flows.md §16a | 2026-12-13 | read 3, relevant 3 | answered
  - Q-problem-02 | web: github.com/zed-industries/zed | Zed agent threads sidebar many threads hard to find github issue | 2026-12-13 | read 0 (nur Suchtreffer), relevant 0 | no result
  - Q-problem-03 | web: github.com/anthropics/claude-code | Claude Code desktop app sidebar sessions list too long hard to find session github issue | 2026-12-13 | read 3, relevant 3 | answered
  - Q-problem-03 | repo .scratch | `grep -rniE "(viele|[0-9]{2,3}) (Sessions|Worktrees|Features)|virtualis|#stress|unübersichtlich|Überblick"` | 2026-12-13 | read 40 Zeilen, 3 Dateien gelesen, relevant 3 | answered
  - Q-problem-03 | web: discuss.ai.google.dev (Treffer der Conductor-Suche) | Conductor app sidebar many workspaces grouping removed changelog feedback | 2026-12-13 | read 2, relevant 2 | answered
  - Q-problem-04 | repo docs | docs/user-flows.md §16a, sessions/issues/42, suche/issues/07 | 2026-12-13 | read 3, relevant 3 | answered
  - Q-problem-04 | web: code.visualstudio.com (Suchtreffer) | VS Code "agent sessions" view sidebar too many sessions feedback github issue 2026 | 2026-12-13 | read 0, relevant 0 | no result
  - S07 | web | Slack 2023 redesign sidebar tabs Home DMs Activity users complain lost orientation | 2026-12-13 | read 0 (nur Suchtreffer, nicht als Beleg genutzt), relevant 0 | no result
  - S07 | web: gitkraken/vscode-gitlens | GitLens discussion 2721 (aus VS-Code-Suche) | 2026-12-13 | read 1, relevant 1 | answered
  - S07, S09 | web: forum.cursor.com, discuss.ai.google.dev, conductor.build | Gegenbelege: Staff-Antworten, geschlossene Issues, Umbau der Antigravity-Seitenleiste, Conductor-Changelog S. 3 | 2026-12-13 | read 4, relevant 4 | answered
- Sources read: 14 Repository-Dateien unter .scratch/ und docs/, gh-Issue-Liste des Produkts, forum.cursor.com (4 Threads), github.com/microsoft/vscode#26777, github.com/anthropics/claude-code#38036, #54044, #94181, discuss.ai.google.dev Thread 209906, nngroup.com „Tabs, Used Right“, github.com/gitkraken/vscode-gitlens Discussion 2721, conductor.build/changelog/page/3. Web-Seiten über WebFetch gelesen (Zusammenfassung durch ein Hilfsmodell; Zitate nur, wo es Anführungszeichen lieferte).
- Negative results: keine Nutzerbeschwerde, kein Interview, keine Umfrage und keine Analytik zur linken Seitenleiste von Minimap in .scratch/, docs/ oder im GitHub-Tracker (1 Issue gesamt, ohne Bezug), Commit b7a743e1b, 2026-12-13; kein Zed-Issue zu „viele Threads schwer zu finden“ gelesen (nur Suchtreffer); kein VS-Code-Issue zur Agent-Sessions-Liste gefunden; Slack-Neugestaltung nur als Suchtreffer, nicht geöffnet; keine Quelle nennt eine Schwelle (Anzahl), ab der eine Baum- oder Listenseitenleiste kippt.
- Stop: answered (Q-problem-01..04, S01–S09 je mit Befund oder [unknown]; Gegenbelege gesucht), Budget: 10 Websuchen von 50, 13 Web-Quellen + 14 Repo-Dateien = 27 von 60 gelesen, rund 30 von 40 Minuten.

## Findings

### PROBLEM-F01 Für Minimap selbst gibt es keinen Nutzerbeleg zum Orientierungsproblem
- kind: assumption
- statement: [observation] In .scratch/, docs/ und im GitHub-Tracker des Produkts steht keine Nutzerbeschwerde, kein Interview, keine Umfrage und keine Messung dazu, dass Nutzer in der linken Seitenleiste die Orientierung verlieren; die einzige Problemquelle ist die Aussage des Produktverantwortlichen (E-004), selbst ausdrücklich „nur meine Erfahrung“.
- evidence: PROBLEM-E08, E-004
- confidence: high
- notes: answers: Q-problem-01, S02, S03; assumption: A-01 neutral; frequency: unknown (0 Nutzer-Origins in 3 internen Kanälen); Kosten in Minimap: unknown. A-01 bleibt untested, nicht widerlegt; „nicht gefunden“ heißt hier: keine Nutzerstimme erfasst, nicht: kein Problem.

### PROBLEM-F02 Interne Reviews sehen Verwechslung zwischen den Reitern
- kind: problem
- statement: [observation] Das Integrationsreview (Agenten-Review mit Screenshots) hält fest, dass die vier gleich breiten Reiter „Work“ neben „Work…“ (gekürzt „Worktrees“) und deutsch „Datei…“ zeigen und „Work und Work… … schwer auseinanderzuhalten“ sind; es ist ein Heuristik-Befund, keine Nutzerbeobachtung.
- evidence: PROBLEM-E02, PROBLEM-E03
- confidence: medium
- notes: answers: Q-problem-01, S03; assumption: A-01 supports; related: PROBLEM-F03; frequency: isolated (1 Origin, Integrationsreview, Kanal interne Reviews; zwei Dateien desselben Reviews zählen einmal); JTBD: Wenn ich zwischen Sessions, Dateien und Worktrees wechsle, will ich den Reiter auf einen Blick erkennen, damit ich nicht im falschen Inhalt lande. Problem: Nutzer im Standardfenster (DE und EN) haben Mühe, den richtigen Reiter zu wählen, wenn vier Reiter sich die Breite teilen, weil gekürzte Beschriftungen gleich anfangen [inference], was zu Fehlklicks führen kann [hypothesis]. Segment: alle Nutzer mit Studio-Reiter (in-development, Feature-Branch) bei Standardbreite. Kosten: unknown. Bewertet als P2, „Vor Merge nein“. Betrifft die Zahl der Reiter, nicht die Mischung von Navigation und Inhalt.

### PROBLEM-F03 Gemischte Navigations- und Inhaltsreiter desorientieren laut Expertenrichtlinie
- kind: assumption
- statement: [inference] NN/g unterscheidet Navigationsreiter (führen auf andere Seiten) von Reitern im Inhalt (ändern nur das Feld) und schreibt „Mixing in-page and navigation tabs within one tab control will disorient users“; im Reiter „Work“ stehen Seitenwechsel des Hauptbereichs (Arbeitsbereich, Alle Sessions, Features, Inbox, Workflows) und ein Objektbaum untereinander (E-002), also ein verwandtes Muster, aber nicht dasselbe Steuerelement.
- evidence: PROBLEM-E16, E-002
- confidence: low
- notes: answers: Q-problem-01; assumption: A-01 supports; related: PROBLEM-F02; Übertragung ist eigene Schlussfolgerung: die NN/g-Regel betrifft eine Reiterleiste, Minimap mischt Zeilen und Baum unter einem Reiter. Kein Nutzerbeleg.

### PROBLEM-F04 In Agenten-Werkzeugen verlieren Nutzer aktive Sessions in langen Seitenleisten
- kind: problem
- statement: [signal] In Cursor, Claude Code Desktop und Google Antigravity berichten Nutzer, dass aktive Arbeit in der Sessions-Seitenleiste unter alten oder automatisch erzeugten Einträgen verschwindet und das Finden mühsam ist („every other repo's live chats disappear under a scroll of old sessions“; „laborious to find active chats we are working on in parallel“; „drowning out real work sessions“).
- evidence: PROBLEM-E11, PROBLEM-E12, PROBLEM-E13, PROBLEM-E17, PROBLEM-E18, PROBLEM-E19, PROBLEM-E20
- confidence: medium
- notes: answers: Q-problem-01, Q-problem-03, S01, S02, S03; assumption: A-03 supports; related: PROBLEM-F12, PROBLEM-F14; frequency: recurring (7 Origins in 3 von 5 externen Kanälen: Cursor-Forum, GitHub anthropics/claude-code, Google-AI-Forum); JTBD: Wenn mehrere Agenten parallel laufen, will ich schnell zu der Session springen, die gerade arbeitet oder mich braucht, damit ich ohne Suchen weiterarbeiten kann. Problem: Entwickler mit vielen parallelen Agenten-Sessions haben Mühe, die aktive Session zu finden, wenn die Seitenleiste nach Repo/Projekt gruppiert oder unbegrenzt wächst, weil alte und automatische Sessions nicht wegfallen [inference], was zu Scrollen, Ordnersuche und Ausprobieren führt. Segment: Multi-Repo-Nutzer und Nutzer mit geplanten Läufen. Häufigkeit pro Nutzer: unknown (implizit bei jedem Kontextwechsel). Kosten: nur qualitativ („laborious“, „trial-and-error clicking“, Löschen von Dateien von Hand), keine Zeitangaben. Übertragbarkeit auf Minimap begrenzt, siehe PROBLEM-F15.

### PROBLEM-F05 Berichtete Mengen, bei denen Listen kippen, streuen stark
- kind: other
- statement: [inference] Die Quellen nennen Mengen von „two or three real threads“ über mehrere Repos (Cursor), „10+“ Sessions über sechs Repos (Claude Code #38036), etwa 40 Sessions in zwei Tagen durch einen stündlichen Lauf (#94181), 6 Projekte mit 180+ archivierten Chats (Antigravity) bis 768 Sessions in einem Projekt (#54044); jede Zahl stammt von einem Nutzer, eine gemeinsame Schwelle lässt sich daraus nicht ableiten.
- evidence: PROBLEM-E11, PROBLEM-E17, PROBLEM-E18, PROBLEM-E19, PROBLEM-E20
- confidence: low
- notes: answers: Q-problem-03; assumption: A-03 supports; related: PROBLEM-F04, PROBLEM-F06; topic: scale. Auffällig: Schon wenige Sessions über mehrere Repos werden als Problem beschrieben, wenn die Gruppierung aktive Arbeit vergräbt; die Ursache ist eher Sortierung/Gruppierung als die reine Zahl [inference].

### PROBLEM-F06 Schwelle für Minimap unbekannt
- kind: problem
- statement: [unknown] Ab welcher Zahl von Sessions, Features oder Worktrees einer Umgebung die linke Seitenleiste von Minimap unübersichtlich wird, belegt keine Quelle; die interne Worktree-Recherche schätzt ein Filterfeld „ab etwa 10 Worktrees“ (Einschätzung), und 293 Sessions auf dem Entwicklerrechner sind eine SDK-Messung über alle Projekte, keine Aussage zur Bedienbarkeit.
- evidence: none
- confidence: unknown
- notes: answers: Q-problem-03; searched: .scratch/ (grep nach Mengen, #stress, unübersichtlich, Überblick), worktree-management/research/seitenleiste-ux-2026-12-10.md, sessions/issues/44, sessions/issues/33, GitHub-Issues von claude-code, Cursor-Forum, 2026-12-13, no relevant result; assumption: A-03 neutral; frequency: unknown; JTBD wie PROBLEM-F04; Segment: unknown; Kosten: unknown. Zugehörige Repo-Daten zur Einordnung: PROBLEM-E01, PROBLEM-E09, PROBLEM-E10 (Raster ist für 20 Sessions ausgelegt) — sie stützen keine Schwelle. 30 Bereiche unter .scratch/ dieses Repositorys (eigene Zählung) sind die Menge, die die Zeile „Features“ heute für den Entwickler selbst führt.

### PROBLEM-F07 IDE-Nutzer wollen mehrere Seitenleisten-Ansichten gleichzeitig sehen
- kind: user-need
- statement: [signal] In VS Code forderten Nutzer, mehrere Ansichten gleichzeitig zu zeigen (#26777, „Would be nice to be able to have both a left and right sidebar i,e file tree in left and VSC in right“, 871 Daumen hoch, 2022 mit der zweiten Seitenleiste geschlossen), und GitLens-Nutzer nannten die Source-Control-Seitenleiste „too crowded“.
- evidence: PROBLEM-E15, PROBLEM-E21
- confidence: medium
- notes: answers: Q-problem-02; assumption: A-02 supports; related: PROBLEM-F08; request: mehrere Ansichten (Dateibaum und Versionskontrolle) zugleich sichtbar; frequency: occasional (2 Origins in 1 Kanal: GitHub-Issue-Tracker); Segment: IDE-Nutzer, nicht Agenten-Werkzeuge. Beide Quellen älter als 365 Tage.

### PROBLEM-F08 Hin- und Herschalten zwischen Ansichten, die man zugleich braucht
- kind: problem
- statement: [user-statement] Ein Nutzer schreibt im VS-Code-Issue #26777: „So I still have to switch between file explorer to debug to access the debug bar at top.“
- evidence: PROBLEM-E15
- confidence: low
- notes: answers: Q-problem-02; assumption: A-02 supports; related: PROBLEM-F07; frequency: isolated (1 Origin als Problembeschreibung; die 871 Reaktionen gelten der Anfrage); JTBD: Wenn ich Dateien bearbeite und zugleich einen anderen Zustand (Debug, Versionskontrolle, bei Minimap: Sessions) im Blick halten muss, will ich beides sehen, damit ich nicht umschalten muss. Problem: IDE-Nutzer haben Mühe, zwei Ansichten zu nutzen, wenn die Seitenleiste nur eine zeigt, weil Reiter/Container exklusiv sind, was zu wiederholtem Umschalten führt. Segment: IDE-Nutzer; Kosten: unknown; Häufigkeit: unknown. NN/g stützt das Prinzip: Reiter nur, wenn man Inhalte nicht gleichzeitig sehen muss (PROBLEM-E16).

### PROBLEM-F09 Ob Minimap-Nutzer Sessions und Dateien gleichzeitig brauchen, ist unbelegt
- kind: user-need
- statement: [unknown] Für Agenten-Werkzeuge und für Minimap fand sich keine Nutzerstimme, die Sessions-Baum und Dateibaum (oder Worktrees) gleichzeitig in der Seitenleiste verlangt; die gefundenen Wünsche nach Gleichzeitigkeit betreffen mehrere Chats im Hauptbereich (PROBLEM-F10) oder IDE-Ansichten (PROBLEM-F07).
- evidence: none
- confidence: unknown
- notes: answers: Q-problem-02; searched: .scratch/ (grep gleichzeitig/Reiter), Cursor-Forum, claude-code-Issues, Zed (nur Suchtreffer), 2026-12-13, no relevant result; assumption: A-02 neutral; problem: unknown

### PROBLEM-F10 Ein Nutzer will mehrere Agenten-Chats zugleich sehen
- kind: user-need
- statement: [user-statement] Ein Cursor-Nutzer bemängelt im Titel seines Threads „no multi-chat view“; das Werkzeug-Team verweist auf ein gekacheltes Layout „so you can have multiple chats open at once“.
- evidence: PROBLEM-E11
- confidence: low
- notes: answers: Q-problem-02; assumption: A-02 neutral; related: PROBLEM-F04; request: mehrere Chats gleichzeitig; frequency: isolated (1 Origin). Betrifft den Hauptbereich, nicht die Seitenleiste; Minimap hat dafür Felder und Raster.

### PROBLEM-F11 Produktentscheidung: Linke Seitenleiste tritt hinter die Arbeitsfläche zurück
- kind: assumption
- statement: [observation] Die UX-Review zum Studio legt die Rangfolge „Seite > Chat > Rückmeldungen > linke Seitenleiste“ fest, und im Studio ist die linke Seitenleiste unter 1440 px eingeklappt (Ticket design-studio/16, Kriterium abgehakt); der Inhalt der linken Seitenleiste wird dort also nicht gleichzeitig mit der Arbeit gebraucht.
- evidence: PROBLEM-E04, PROBLEM-E05
- confidence: medium
- notes: answers: Q-problem-02, S07; assumption: A-02 contradicts; assumption: A-08 supports; Studio: in-development (Feature-Branch, repo:.scratch/design-studio/issues/16-seitenleiste-folgt-tab.md@b7a743e1b, 2026-12-13). Gilt für das Studio, nicht für die übrigen Seiten.

### PROBLEM-F12 Aufgaben über die linke Seitenleiste: wechseln, überwachen, anlegen; Finden ist ausgelagert
- kind: other
- statement: [observation] Laut docs/user-flows.md §16a und SidebarViews (E-002) dient die linke Seitenleiste zum Wechseln (Session öffnen, Ticket öffnen, Seite Arbeitsbereich/Alle Sessions/Features/Inbox), Überwachen (Statuspunkt, amber Punkt an Überschriften, Zähler, „braucht dich“), Anlegen (Plus für Session, Feature, Workflow) und Organisieren (Kontextmenü, Ein-/Zuklappen); das Finden ist mit suche/07 aus der Seitenleiste in die App-Suche gewandert (Suchfelder entfernt, Strg+F und `/` öffnen die Suche).
- evidence: PROBLEM-E07, PROBLEM-E06, PROBLEM-E23, E-002
- confidence: high
- notes: answers: Q-problem-04, S05; assumption: A-01 neutral; related: PROBLEM-F13; topic: jobs. Status: Sessions-Baum, Explorer, Worktrees implemented-unreleased (main abb81a62a, kein Release-Tag); Workflows-Zeile und Studio in-development (Feature-Branch b7a743e1b); Stand 2026-12-13.

### PROBLEM-F13 Wie oft welche Aufgabe vorkommt, ist unbekannt
- kind: other
- statement: [unknown] Es gibt keine Nutzungsdaten, Logs oder Befragung dazu, wie oft Nutzer über die linke Seitenleiste wechseln, überwachen, anlegen oder suchen.
- evidence: none
- confidence: unknown
- notes: answers: Q-problem-04, S02; searched: .scratch/, docs/, docs.paths, GitHub-Tracker, 2026-12-13, no relevant result; topic: jobs. Kurzbefehle Strg+Umschalt+E/S/A (docs/user-flows.md) zeigen, dass Wechseln als häufige Aufgabe angenommen wird [inference].

### PROBLEM-F14 Extern dominieren Springen und Überwachen, nicht Struktur
- kind: user-need
- statement: [signal] Die externen Wünsche zielen auf schnelles Springen zur aktiven oder wartenden Session (Cursor: „global recent or active list for fast hopping“, Liste nach Aktualität, Filter nur aktive; Claude Code: Reibung beim „context-switching“), nicht auf mehr Hierarchie.
- evidence: PROBLEM-E11, PROBLEM-E12, PROBLEM-E13, PROBLEM-E17
- confidence: medium
- notes: answers: Q-problem-04, S05, S09; assumption: A-04 neutral; related: PROBLEM-F04; request: Liste nach Aktualität/Status, Filter „nur aktiv“, Gruppen/Ordner; frequency: recurring (4 Origins in 2 von 5 Kanälen); JTBD: Wenn ein Agent fertig ist oder mich braucht, will ich in einem Schritt zu ihm, damit Agenten nicht auf mich warten. Nutzer fragen nach Sortier- und Filterlösungen, nicht nach einer neuen Informationsarchitektur der Seitenleiste.

### PROBLEM-F15 Gegenbelege: Problem teils schon gelöst, teils anderer Kontext
- kind: assumption
- statement: [inference] Mehrere Stimmen sprechen gegen ein großes, allgemeines Problem: Cursor-Staff verweist auf vorhandene Gruppierung nach „Updated“ und „Status“ sowie Filter; Claude Code #38036 wurde mit einer Reaktion wegen Inaktivität geschlossen, ein Beteiligter verweist auf vorhandene Gruppierung und Sortierung; VS Code #26777 ist seit 2022 mit der zweiten Seitenleiste erledigt; der Produktverantwortliche prüfte die Seitenleiste nach app-rahmen/31 „alles wie gewünscht“; und fast alle externen Klagen betreffen Listen über mehrere Repos, während Minimap ein Fenster je Umgebung zeigt und Repo-übergreifendes bewusst zurückstellt (G32).
- evidence: PROBLEM-E11, PROBLEM-E13, PROBLEM-E17, PROBLEM-E15, PROBLEM-E05, PROBLEM-E14, PROBLEM-E24
- confidence: medium
- notes: answers: S07, Q-problem-01; assumption: A-01 contradicts; assumption: A-03 contradicts; contradicts: PROBLEM-F04; Die Klage eines Cursor-Nutzers, die Liste solle wieder nur den offenen Workspace zeigen (PROBLEM-E14), zeigt, dass Nutzer im Ein-Projekt-Kontext Begrenzung wollen – das ist Minimaps heutiges Modell. Die Abnahme durch den Produktverantwortlichen (2026-12-08) ist eine Stakeholder-Aussage, kein Nutzerbeleg, und lag vor Workflows, Studio und Worktrees-Reiter.

### PROBLEM-F16 Segmente: Multi-Projekt- und Automationsnutzer am stärksten betroffen
- kind: segment
- statement: [inference] Am stärksten betroffen sind Nutzer mit vielen parallelen Agenten über mehrere Projekte (6 Repos, 6 Projekte) und Nutzer mit geplanten/automatischen Läufen (bis etwa 96 Sessions am Tag); Nutzer in einem einzelnen Workspace wünschen dagegen Begrenzung auf diesen Workspace, und ihre Bedürfnisse widersprechen denen der Multi-Repo-Nutzer (globale Aktualitätsliste).
- evidence: PROBLEM-E12, PROBLEM-E14, PROBLEM-E17, PROBLEM-E19, PROBLEM-E20
- confidence: low
- notes: answers: S01, S06; assumption: A-03 neutral; related: PROBLEM-F04, PROBLEM-F15; Ziel-Segment des Items (kleine Teams, eine Umgebung, viele Sessions und Worktrees): für den Ein-Umgebungs-Fall keine direkte Stimme gefunden. Teamgröße, Plattform und Erfahrung: unknown.

### PROBLEM-F17 Umgehungen: Gruppieren, Anheften, Filtern, Löschen von Hand
- kind: workaround
- statement: [fact] Belegte Umgehungen: in Cursor Gruppierung nach „Updated“ oder „Status“ und „Show“-Filter (laut Staff, available, Stand 2026-07/11), Anheften; in Conductor Abschnitte der Seitenleiste (0.85.0, 2026-09-09, available); in Claude Code Desktop Löschen der `.jsonl`-Dateien von Hand und Neustart, bei geplanten Läufen ebenfalls Löschen von Hand.
- evidence: PROBLEM-E11, PROBLEM-E13, PROBLEM-E18, PROBLEM-E19, PROBLEM-E22
- confidence: medium
- notes: answers: S04; assumption: A-03 supports; related: PROBLEM-F04; Kosten: Löschen von Hand riskiert Datenverlust und ist laufender Aufwand („still deletes old runs by hand“, 2026-12-01) [user-statement]; die Cursor-Filter fanden Nutzer nicht, weil das Symbol wie ein Filter aussieht (Staff: das Symbol verwirre auch ihn). Minimap selbst: „n beendet“-Zeile, Ausblenden archivierter Sessions und Kappen beendeter nach sieben Tagen (PROBLEM-E23, implemented-unreleased, main abb81a62a, 2026-12-13).

### PROBLEM-F18 Ein Umbau der Seitenleiste kann Orientierung zerstören
- kind: problem
- statement: [user-statement] Nach dem Umbau der Antigravity-Seitenleiste (v2.36.0, Projekte durch flache Listen „Unread“/„Idle“ ersetzt) schreibt ein Nutzer, „the sidebar no longer tells you where you are or which project a conversation belongs to“, Wechseln werde „trial-and-error clicking“; ein zweiter nennt die Änderung „borderline unusable“.
- evidence: PROBLEM-E20, PROBLEM-E01
- confidence: low
- notes: answers: S09, S07, S03; assumption: A-04 contradicts; related: PROBLEM-F04; frequency: isolated (1 Origin, Thread mit 2 Nutzerstimmen); JTBD: Wenn ich zwischen Projekten wechsle, will ich sehen, wo ich bin, damit ich die richtige Konversation finde. Problem: Nutzer mit mehreren Projekten verlieren nach einer Neuordnung die Orientierung, weil die gewohnte Gruppierung wegfällt, was zu Ausprobieren führt. Segment: Multi-Projekt-Nutzer; Kosten: unknown. Gegenbeleg zur Lösungskandidatin „Neuordnung von Grund auf“: Umbauten ohne Erhalt der Verortung werden als Rückschritt erlebt. Die interne Recherche (PROBLEM-E01) berichtet zudem, Conductor habe einen Gruppiermodus wieder entfernt und springende Reihenfolge als Fehler behandelt (aus Changelog, nicht selbst nachgeprüft).

### PROBLEM-F19 Zahlungs- oder Wechselbereitschaft
- kind: other
- statement: [user-statement] Ein Nutzer investiert wiederkehrend Aufwand (löscht Läufe von Hand, 2026-12-01), ein anderer nennt sein Werkzeug nach dem Seitenleisten-Umbau „borderline unusable“; eine Aussage zu Wechsel oder Zahlung wegen der Seitenleiste fand sich nicht.
- evidence: PROBLEM-E19, PROBLEM-E20
- confidence: low
- notes: answers: S08; topic: willingness-to-pay; related: PROBLEM-F04. Minimap ist Open Source (MIT), Zahlungsbereitschaft ist hier ohnehin nicht der Maßstab; Wechselbereitschaft: unknown.

### PROBLEM-F20 Interne Größenordnungen: 20 Sessions im Raster, Hunderte auf dem Rechner, Filter ab etwa 10 Worktrees
- kind: other
- statement: [observation] Das Team plant das Raster für etwa 20 Sessions („Zwanzig Sessions passen auf einen großen Bildschirm“), misst 293 Sessions über alle Projekte auf dem Entwicklerrechner und schätzt ein Filterfeld der Worktree-Liste „ab etwa 10 Worktrees“; keine dieser Zahlen ist eine beobachtete Kippschwelle der Seitenleiste.
- evidence: PROBLEM-E09, PROBLEM-E10, PROBLEM-E01
- confidence: medium
- notes: answers: Q-problem-03; assumption: A-03 neutral; related: PROBLEM-F06; topic: scale

## Evidence candidates

### PROBLEM-E01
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

### PROBLEM-E02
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

### PROBLEM-E03
- title: Integrationsreview Design und UX, Zeile zur Seitenleiste
- source_url: repo:.scratch/integrationsreview/specs/design-und-ux.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/integrationsreview/issues/12-orientierung.md@b7a743e1b
- duplicate_of: PROBLEM-E02
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 3: „Die größte Verbesserung ist mehr Orientierung beim Wechsel der Arbeitsfläche.“ Z. 13: „Karten, Menü und Sidebar ordnen sich der Arbeit unter. Die vier gleich breiten Reiter zeigen trotzdem „Work“ neben „Work…“, deutsch zusätzlich „Datei…“.“
- interpretation: Dieselbe Review-Quelle wie E02; lobt die Zurückhaltung der Seitenleiste und kritisiert nur die Reiterbeschriftung.
- limitations: Gleiche Origin wie E02, zählt nicht doppelt.

### PROBLEM-E04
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

### PROBLEM-E05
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

### PROBLEM-E06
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

### PROBLEM-E07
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

### PROBLEM-E08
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

### PROBLEM-E09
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

### PROBLEM-E10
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

### PROBLEM-E11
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

### PROBLEM-E12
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

### PROBLEM-E13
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

### PROBLEM-E14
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

### PROBLEM-E15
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

### PROBLEM-E16
- title: NN/g „Tabs, Used Right“
- source_url: https://nngroup.com/articles/tabs-used-right/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2024-08-02
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/tabs-used-right/
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Reiter passen, „When users don't need to simultaneously see information presented under different tabs“, sonst „users must repeatedly switch between tabs to compare or reference information“. „In-page tabs are not for navigation“; „Mixing in-page and navigation tabs within one tab control will disorient users.“ Zuletzt geprüft 2026-09-02.
- interpretation: Expertenrichtlinie zu beiden Annahmen A-01 und A-02.
- limitations: Allgemeine Richtlinie, keine Studie zu Seitenleisten von Agenten-Werkzeugen; WebFetch-Zusammenfassung.

### PROBLEM-E17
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

### PROBLEM-E18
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

### PROBLEM-E19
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

### PROBLEM-E20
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

### PROBLEM-E21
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

### PROBLEM-E22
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

### PROBLEM-E23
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

### PROBLEM-E24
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

## Assumptions spotted
- [hypothesis] A-01: Mixed navigation+trees costs orientation/time - untested by PROBLEM-F01, PROBLEM-F02, PROBLEM-F03, PROBLEM-F15
- [hypothesis] A-02: Tabs hide content needed at the same time (e.g. sessions and files) - untested by PROBLEM-F07, PROBLEM-F08, PROBLEM-F09, PROBLEM-F11
- [hypothesis] A-03: Sidebar gets unwieldy with many sessions/features/worktrees - supported by PROBLEM-F04, PROBLEM-F05, PROBLEM-F17; contradicted by PROBLEM-F15
- [hypothesis] A-04: Separating fixed places from a context-dependent content area is easier to understand than tabs with mixed content - contradicted by PROBLEM-F18; untested by PROBLEM-F14
- [hypothesis] A-08: Right sidebar, title bar or status bar can take over parts of the left sidebar - supported by PROBLEM-F11, PROBLEM-F12
- [hypothesis] new: Das Problem langer Listen entsteht vor allem durch Sortierung und Gruppierung (aktive Arbeit unter alten Einträgen), nicht durch die Aufteilung in Reiter; Sortieren/Filtern nach Status könnte genügen - kind: desirability - importance: high - evidence: some
- [hypothesis] new: Externe Klagen über Multi-Repo-Listen übertragen sich auf Minimap mit einer Umgebung je Fenster - kind: desirability - importance: high - evidence: some
- [hypothesis] new: Ein Umbau der Seitenleiste kostet Bestandsnutzern zunächst Orientierung (Umgewöhnung), auch wenn die neue Struktur besser ist - kind: usability - importance: medium - evidence: some

## Open questions
- Verlieren echte Minimap-Nutzer (außer dem Produktverantwortlichen) in der linken Seitenleiste die Orientierung, und bei welcher Aufgabe? - would be answered by: 5 kurze Interviews oder beobachtete Sitzungen mit Nutzern, die viele Sessions und Worktrees haben
- Wie oft wird über die Seitenleiste gewechselt, überwacht, angelegt, gesucht, und wie oft wird zwischen den Reitern umgeschaltet? - would be answered by: lokale, freiwillige Zählung im Dev-Build oder Tagebuchstudie über eine Woche
- Bei wie vielen Sessions, Features, Worktrees je Umgebung wird der Baum unübersichtlich? - would be answered by: Klickdummy mit #stress-Daten (z. B. 10/30/60 Sessions, 30 Features, 15 Worktrees) und Aufgabe „finde die Session, die dich braucht“ mit Zeitmessung
- Brauchen Nutzer Sessions und Dateien gleichzeitig in der Seitenleiste, oder genügt der schnelle Wechsel per Kurzbefehl? - would be answered by: Beobachtung in Sitzungen, Zählung von Reiterwechseln pro Stunde
- Bestätigt Conductor 0.75.0 das Entfernen des Gruppiermodus? - would be answered by: conductor.build/changelog/page/5 lesen

## Sources unavailable
- no public sources found for: Q-problem-04 (Häufigkeit der Aufgaben), Q-problem-03 (Schwelle)
- Slack-Neugestaltung 2023 (venturebeat.com, tidbits.com, fastcompany.com): nur Suchtreffer, aus Budgetgründen nicht geöffnet, nicht als Beleg genutzt
- Zed-Diskussion #42381 und Issue #41240: nur Suchtreffer, nicht geöffnet
- claudeissues.com-Spiegel (z. B. #48495, #38433): Spiegel von GitHub, nicht genutzt; Originale nicht geöffnet
