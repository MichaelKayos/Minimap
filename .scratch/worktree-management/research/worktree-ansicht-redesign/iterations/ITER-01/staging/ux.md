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
- Questions: Q-ux-01, Q-ux-02, Q-ux-03, Q-ux-04, Q-ux-05, Q-ux-06, S01, S02, S03, S04, S05, S06, S07, S08
- Queries:
  - Q-ux-01 | repo | src/renderer/src/components/sessions/{WorktreeTop,WorktreeMeta,WorktreeFacts,WorktreeDetails,WorktreeEnded,SessionOverview}.vue @abb81a62a | 2026-12-14 | read 6, relevant 6 | answered
  - Q-ux-01 | repo | src/renderer/src/components/sessions/{WorktreeList,WorktreeItem,WorktreeMainRow,WorktreeCommitList,WorktreeFileList}.vue @abb81a62a | 2026-12-14 | read 5, relevant 4 | answered
  - Q-ux-01 | repo | src/shared/i18n/de/environment.ts, de/sidebar.ts, en/environment.ts (worktree.states, details, worktreeList) | 2026-12-14 | read 3, relevant 3 | answered
  - Q-ux-01 | repo | .scratch/worktree-management/prototype/worktrees/{README.md,clickdummy.html} (grep wt-view, Zeilen 1080-1125) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-ux-02 | repo | src/shared/git/worktrees.ts (worktreeState), worktree-cleanup.ts (cleanUpOffer), worktree-remove.ts (removeOffer), worktree-preselect.ts (ticketDone) | 2026-12-14 | read 4, relevant 4 | answered
  - Q-ux-02 | repo | src/renderer/src/sessions/{worktree-facts,worktree-offers,worktree-list,worktree-details}.ts, src/shared/worktree-menu-commands.ts | 2026-12-14 | read 5, relevant 5 | answered
  - Q-ux-02 | repo | .scratch/worktree-management/spec.md (Entscheidungen Q1-Q42), GLOSSARY.md (Worktree, Basis, Autopilot) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-ux-03 | web | https://www.nngroup.com/articles/progressive-disclosure/ | 2026-12-14 | read 1, relevant 1 | answered
  - Q-ux-03 | web | https://www.nngroup.com/articles/visual-hierarchy-ux-definition/ | 2026-12-14 | read 1, relevant 1 | answered
  - Q-ux-03 | web search | "nngroup disabled buttons explain why disabled state" | 2026-12-14 | read 1, relevant 1 | answered
  - Q-ux-03 | web | https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/merging-a-pull-request (Gegenprobe: zeigt GitHub den Sperrgrund am Knopf?) | 2026-12-14 | read 1, relevant 0 | no result
  - Q-ux-03 | web search | "GitHub changelog new merge experience pull request merge box generally available" | 2026-12-14 | read 2, relevant 2 | answered
  - Q-ux-04 | repo | src/main/git/worktree-details.ts (mainFolderDetails), WorktreeMainRow.vue, spec.md Q29, Q39 | 2026-12-14 | read 3, relevant 3 | answered
  - Q-ux-05 | repo | WorktreeList.vue, WorktreeItem.vue, WorktreeTop.vue (trail), SessionOverview.vue (Rückweg, Fokus) | 2026-12-14 | read 4, relevant 4 | answered
  - Q-ux-05 | web | https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/ | 2026-12-14 | read 1, relevant 1 | answered
  - Q-ux-06 | repo | SessionOverview.vue (Raster, NewSessionCard, WorktreeEnded), WorktreeEnded.vue, worktree-list.ts (sessionPreview) | 2026-12-14 | read 3, relevant 3 | answered
  - S01 | repo | GLOSSARY.md (Autopilot, Prüfspalte), worktree-preselect.ts | 2026-12-14 | read 2, relevant 2 | answered
  - S02 | repo | WorktreeList.vue, WorktreeTop.vue, worktree-menu-commands.ts | 2026-12-14 | read 3, relevant 3 | answered
  - S03 | repo | .scratch/worktree-management/research/seitenleiste-ux-2026-12-10.md (E-010) | 2026-12-14 | read 1, relevant 1 | answered
  - S04 | repo | GLOSSARY.md, i18n states | 2026-12-14 | read 2, relevant 2 | answered
  - S05 | repo | WorktreeDetails.vue (reading/failed), worktree-details.ts (main), worktree-offers.ts | 2026-12-14 | read 3, relevant 3 | answered
  - S06 | web | https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html | 2026-12-14 | read 1, relevant 1 | answered
  - S06 | web | https://www.nngroup.com/articles/button-states-communicate-interaction/ | 2026-12-14 | read 1, relevant 1 | answered
  - S07 | repo | WorktreeTop.vue, WorktreeFacts.vue, WorktreeMeta.vue | 2026-12-14 | read 3, relevant 3 | answered
  - S08 | repo | worktree-offers.ts (withHeld, headerActions), WorktreeTop.vue Kommentar "höchstens einer je Ansicht" | 2026-12-14 | read 2, relevant 2 | answered
- Sources read: Repository @abb81a62a (Komponenten, Stores-Logik, i18n, spec.md, GLOSSARY.md, Clickdummy, frühere Recherche, Evidence-Register E-001..E-011); NN/g (3 Seiten); GitHub Docs (1); GitHub Changelog (2); W3C WAI (2). Rund 30 Quellen gelesen.
- Negative results: GitHub-Doku "Merging a pull request" sagt nicht, wie ein gesperrter Merge-Knopf seinen Grund zeigt (2026-12-14). Das NN/g-Video "Why Disabled Buttons Hurt UX" nur als Suchtreffer gesehen, Transkript nicht gelesen; nicht als Beleg verwendet. Keine Nutzerforschung, Analytics oder Usability-Tests zur Worktree-Ansicht in docs.paths gefunden (README.md, PRODUCT.md, GLOSSARY.md, docs/, .scratch/worktree-management/ durchgesehen nach "Usability", "Test mit Nutzern", "Interview", 2026-12-14). App nicht selbst gestartet (Regel: nichts aus dem Repo installieren oder bauen).
- Stop: budget spent (rund 30 Quellen gelesen, 2 Websuchen, rund 20 Minuten); alle Fragen beantwortet oder als [unknown]/[hypothesis] markiert.

## Findings

### UX-F01 Inhaltsinventar der heutigen Worktree-Ansicht (oben nach unten)
- kind: ux
- statement: [observation] Die Ansicht eines Worktrees (implemented-unreleased, Basis repo @abb81a62a, Stand 2026-12-14) zeigt von oben nach unten neun Blöcke, die alle als gleichrangige Folge gestapelt sind: (1) Rückweg „Alle Sessions › Name“ (klein, gedämpft); (2) H1 mit Zeichen und Name, rechts daneben eine Knopfreihe in einheitlichem `.button`-Gewicht: „Zusammenführen …“, „Im Explorer öffnen“, „Im Terminal öffnen“, dann je nach Zustand „Vorbereiten“, „Aufräumen“, „Worktree entfernen …“, „Eintrag entfernen …“; (3) Zeile WorktreeMeta „Zustand · Besitzer #nr · Branch ← Basis“ (Text M, gedämpft, nur das Zustandswort fett, bei „fehlt“ rot); (4) Zeile WorktreeFacts „Commit · Zeit des neuesten Commits · n Commits zurück · gesperrt · Ordner Pfad kopieren“ (Text S, schwächste Farbe `--hidden`); (5) Statuszähler der Sessions als Filter; (6) Raster mit Karte „Neue Session“, Kacheln mit eingebettetem Terminal und Shell-Kacheln; (7) „Commits (n)“, höchstens 10; (8) „Geänderte Dateien (n)“, höchstens 20; (9) „Offene Änderungen (n)“; zuletzt „n beendet“. Die Git-Inhalte, die für das Prüfen zählen, stehen unter dem Raster. Vollständige Tabelle je Zustand siehe UX-F02.
- evidence: UX-E01, E-004, E-005, E-006, UX-E15, E-009
- confidence: high
- notes: answers: Q-ux-01; assumption: A-02 supports; Primärquelle Code, zwei Ursprünge (Code und Spec E-003) stimmen überein.

### UX-F02 Tabelle: Was Ansicht und Reiter je Zustand zeigen
- kind: ux
- statement: [observation] Stand main @abb81a62a, 2026-12-14, implemented-unreleased. Spalten: sauber (ohne Commits) | offene Änderungen | n Commits voraus | Ticket erledigt + voraus | zusammengeführt (Basis im Hauptordner) | zusammengeführt, Hauptordner auf anderem Branch | zusammengeführt (Squash) | fehlt | fehlt · fremd gesperrt | nicht vorbereitet (Zusatz) | gesperrt (fremde Sperre, Ordner da) | Hauptordner.

| Element (Gewicht) | sauber | offene Änd. | n voraus | Ticket erl. + voraus | zusammengef. | zusammengef. anderswo | Squash | fehlt | fehlt · fremd gesperrt | + nicht vorbereitet | gesperrt | Hauptordner |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Ansicht: Zustandswort in Meta (fett) | „sauber“ (+ „Basis n neuer“ entfernt) | „offene Änderungen“; Commits voraus werden nicht genannt | „n Commits voraus“ | „Ticket erledigt · n Commits voraus“ | „zusammengeführt“ | „zusammengeführt in main · Hauptordner auf x“ | „zusammengeführt (Squash)“ | „fehlt“ (rot) | „fehlt · fremd gesperrt“ (rot) | „… · nicht vorbereitet“ | Zustand wie sonst | kein Zustand, nur Branch |
| Ansicht: Knopf „Zusammenführen …“ | ja | ja | ja | ja, hervorgehoben (`emphasised`) | nein | nein | nein | nein | nein | wie Zustand | ja | nein |
| Ansicht: Explorer / Terminal | ja | ja | ja | ja | ja | ja | ja | gesperrt, ohne Wort | gesperrt, ohne Wort | ja | ja | ja |
| Ansicht: Lebenszyklus-Knopf | „Worktree entfernen …“ wenn nichts läuft | keiner | „Worktree entfernen …“ wenn nichts läuft | dto. | „Aufräumen“ oder „Aufräumen · 1 Session läuft“ (gesperrt) | „Worktree entfernen …“ oder gesperrt mit Wort | „Aufräumen“ (löscht Branch mit -D) | „Eintrag entfernen …“ | keiner | „Vorbereiten“ oder „Vorbereiten · 1 Session läuft“ | wie Zustand | keiner |
| Ansicht: Faktenzeile (schwach) | Commit · Zeit · n zurück · Ordner | dto. | dto. | dto. | dto. ohne „zurück“-Wort im Zustand | dto. | dto. | Ordner | Ordner | dto. | + „gesperrt“ | Commit · Ordner (keine Zeit, kein Abstand) |
| Ansicht: Commits / Geänderte Dateien | „Keine Commits“ / „Keine Änderungen“ | Listen | Listen | Listen | Listen (leer, da 0 voraus) | dto. | Listen | Teile mit Basis bleiben, Inhalt je nach Lesen | dto. | wie Zustand | wie Zustand | fehlen |
| Ansicht: Offene Änderungen | „Keine Änderungen“ | Liste | „Keine Änderungen“ | dto. | dto. | dto. | dto. | fehlt | fehlt | wie Zustand | wie Zustand | Liste |
| Ansicht: Raster + „Neue Session“ | ja | ja | ja | ja | ja | ja | ja | Start gesperrt (Q28) | dto. | ja | ja | ja, startet ohne Worktree |
| Reiter: Zeile Zustand · Besitzer | wie Ansicht, plus „Basis n neuer“ | dto. | dto. | dto. | unter „Zusammengeführt (n)“ | dto. | dto. | rot | rot | Zusatz | kein Wort | schmale Zeile „Hauptordner · Branch · Zahl“ |
| Reiter: Knopf in der Zeile | keiner | keiner | keiner | keiner (kein Zusammenführen) | „Aufräumen“ / gesperrt mit Wort | keiner | „Aufräumen“ | keiner | keiner | keiner | keiner | keiner, kein Menü |
| Reiter: Sessions | bis 2, dringendste zuerst, „+n“ | dto. | dto. | dto. | dto. | dto. | dto. | dto. | dto. | dto. | dto. | nur Zahl |

Visuelles Gewicht in der Ansicht: H1 > Knopfreihe (alle gleich, eine Ausnahme bei Ticket erledigt) > Zustandswort (fett, Text M) > Rest der Meta-Zeile > Faktenzeile (Text S, schwächste Farbe) > Zähler > Raster (flächenmäßig dominierend) > drei Listen > „n beendet“.
- evidence: UX-E01, UX-E02, UX-E04, UX-E05, UX-E06, UX-E07, UX-E08, UX-E09, UX-E10, UX-E11, E-005, E-006
- confidence: high
- notes: answers: Q-ux-01; assumption: A-02 supports; Zellen mit „dto.“ wiederholen die linke Zelle. „sauber“ mit „Basis n neuer“ steht so nur im Reiter; die Ansicht streicht den Teil in WorktreeMeta und nennt ihn in der Faktenzeile „n Commits zurück“. Nicht am laufenden Programm geprüft, nur am Code.

### UX-F03 Der Clickdummy kennt die heutige Ansicht nur halb
- kind: ux
- statement: [observation] Der Clickdummy `.scratch/worktree-management/prototype/worktrees/clickdummy.html` (Stand 2026-12-10) zeigt in der Worktree-Ansicht nur Titel, Knöpfe (Zusammenführen …, Explorer, Terminal, Aufräumen), Meta-Zeile, Zähler und Raster; Faktenzeile, Commits, Geänderte Dateien und Offene Änderungen fehlen. Die Git-Inhalte kamen mit Ticket 16 (Q35) nach dem Clickdummy dazu und wurden unter das Raster gehängt, ohne dass die Ansicht neu geordnet wurde.
- evidence: UX-E12, E-003, E-007
- confidence: high
- notes: answers: Q-ux-01, S08; assumption: A-02 supports; stützt die Lesart, dass die Unordnung aus Anbau entstand.

### UX-F04 Ein Zustandswort verdeckt Commits voraus
- kind: ux
- statement: [observation] `worktreeState` gibt bei offenen Änderungen immer „offene Änderungen“ zurück, bevor es Commits voraus prüft. Ein Worktree mit 5 Commits und einer nicht committeten Datei heißt in Reiter und Kopf nur „offene Änderungen“; die 5 Commits stehen erst in der Überschrift „Commits (5)“ unter dem Raster. [inference] Für „Arbeit prüfen“ ist genau diese Kombination wichtig (Arbeit fast fertig, Rest nicht committet). Nach Nielsens Heuristik 1 (Sichtbarkeit des Systemstatus) ist der Zustand damit unvollständig sichtbar; Schwere: mittel.
- evidence: UX-E06, UX-E05, E-005
- confidence: high
- notes: answers: Q-ux-01, Q-ux-02, S05; assumption: A-02 supports; assumption: A-05 supports (beide Zahlen werden heute gelesen: `changes`, `ahead`, Details `ahead`).

### UX-F05 Dieselbe Tatsache trägt zwei Wörter
- kind: ux
- statement: [observation] Der Abstand zur weitergelaufenen Basis heißt im Reiter „Basis n neuer“ (Teil des Zustandstexts), in der Ansicht dagegen „n Commits zurück“ in der Faktenzeile; WorktreeMeta streicht `behind` ausdrücklich. [inference] Verstößt gegen Nielsens Heuristik 4 (Konsistenz und Standards) zwischen Index und Detail; Schwere: niedrig bis mittel, weil der Wechsel beim Übergang Reiter → Ansicht geschieht.
- evidence: UX-E05, E-006, UX-E09
- confidence: high
- notes: answers: Q-ux-01, Q-ux-05, S08; assumption: A-04 supports.

### UX-F06 Der nächste Schritt ist nur in einem Fall hervorgehoben
- kind: ux
- statement: [observation] Die Knopfreihe beginnt immer mit „Zusammenführen …“ (wenn vorhanden), dann Explorer und Terminal, dann die Lebenszyklus-Aktionen; alle in gleichem Gewicht. Hervorgehoben wird nur „Zusammenführen …“, und nur wenn das Ticket geschlossen ist und Commits voraus sind (`mergeNext`). „Aufräumen“ bei „zusammengeführt“, „Vorbereiten“ bei „nicht vorbereitet“ und „Eintrag entfernen …“ bei „fehlt“ stehen als letzte Knöpfe hinter den Öffnen-Knöpfen. „Zusammenführen …“ ist auch bei „sauber“ ohne Commits und bei „offene Änderungen“ aktiv. [inference] Nach Nielsens Heuristik 8 (ästhetisches, minimalistisches Design) und der NN/g-Definition visueller Hierarchie („in the order of intended importance“) fehlt eine Rangfolge: Der Schritt, der den Lebenszyklus weiterbringt, ist nicht vom Werkzeugzugriff (Explorer, Terminal) unterscheidbar. Schwere: hoch für das Ziel „nächster Schritt erkennbar“.
- evidence: UX-E01, UX-E07, UX-E08, UX-E17
- confidence: high
- notes: answers: Q-ux-01, Q-ux-03; assumption: A-06 neutral; related: UX-F11.

### UX-F07 Gesperrte Knöpfe sagen nicht immer, warum
- kind: ux
- statement: [observation] Das Muster „Name · Wort“ (`withHeld`: „Aufräumen · 1 Session läuft“) gilt für Vorbereiten, Aufräumen und Worktree entfernen. „Im Explorer öffnen“ und „Im Terminal öffnen“ sind bei „fehlt“ ohne Wort gesperrt; „Zusammenführen …“ ist gesperrt, wenn `store.offers.merge` fehlt, ebenfalls ohne Wort. Die Knöpfe nutzen natives `disabled` und sind damit nicht fokussierbar; im Reiter sind alle inneren Knöpfe `tabindex="-1"`, die Tastatur erreicht die Aktionen über Enter und das Menü ⋯, wo das Wort im Eintragsnamen steht. [inference] Gegen Nielsens Heuristik 9 (Fehler erkennen und beheben helfen) bei den stummen Fällen; NN/g (Button States, 2025) empfiehlt `aria-disabled`, damit ein gesperrter Knopf fokussierbar bleibt und als inaktiv angesagt wird. Schwere: niedrig (die stummen Fälle sind selten und „fehlt“ steht rot im Zustand).
- evidence: UX-E07, UX-E08, UX-E01, UX-E02, UX-E18
- confidence: medium
- notes: answers: Q-ux-03, S05, S06; related: UX-F06.

### UX-F08 Was „Arbeit prüfen“ braucht
- kind: ux
- statement: [inference] Aus Glossar, Spec und gelesenen Daten: Wer beurteilt, ob die Arbeit zurück darf, braucht (a) ob noch eine Session arbeitet oder dich braucht (sonst ist die Arbeit nicht fertig), (b) den Zustand des Tickets (Prüfspalte, erledigt), (c) Commits seit der Abzweigung mit Betreff, (d) geänderte Dateien mit Zeilen dazu/weg, (e) ob etwas nicht committet ist, (f) ob die Basis weitergelaufen ist (n zurück, Konfliktrisiko). Rauschen für diese Aufgabe: kurzer Commit-Hash des HEAD, Ordnerpfad, „Pfad kopieren“, Statuszähler als Filter, Shell-Kacheln, „n beendet“ (außer zum Nachlesen), „Im Explorer/Terminal öffnen“ als gleichrangige Knöpfe. Alle (a)–(f) liegen heute vor, aber (c)–(e) unter dem Raster und (b) nur als „Ticket erledigt“, nicht als „in Prüfung“.
- evidence: UX-E13, UX-E14, E-005, E-006, E-003, UX-E16
- confidence: medium
- notes: answers: Q-ux-02; assumption: A-01 neutral; assumption: A-05 supports; Ableitung aus Produktunterlagen, keine Nutzerbeobachtung.

### UX-F09 Der Prüfmoment des Autopiloten ist im Worktree nicht sichtbar
- kind: ux
- statement: [observation] Laut Glossar endet ein Autopilot-Lauf „in der Prüfspalte, ohne Merge“. Reiter und Ansicht kennen vom Ticket nur `ticketDone` (geschlossen) und zeigen dann „Ticket erledigt · n Commits voraus“; ein Ticket in der Prüfspalte erzeugt kein Wort. [inference] Gerade der Moment „Agent fertig, Ticket in Prüfung, Commits voraus“ ist der Einstieg in „Arbeit prüfen“ (S01). Die Information liegt im Workflow-Store, nicht in Git; A-05 bleibt damit gewahrt. Schwere: hoch für die Zielgruppe mit Autopilot.
- evidence: UX-E13, UX-E14, UX-E05
- confidence: medium
- notes: answers: Q-ux-02, S01; assumption: A-05 supports; ob die Prüfspalte je Ordner sicher erkennbar ist, prüft die Technik-Perspektive.

### UX-F10 Was „Lebenszyklus steuern“ je Zustand braucht
- kind: ux
- statement: [inference] Aus den Angebotsregeln (`cleanUpOffer`, `removeOffer`, `prepareOffer`, Menübefehle): Je Zustand gibt es genau einen Schritt, der den Lebenszyklus weiterbringt: nicht vorbereitet → „Vorbereiten“; n voraus (Arbeit fertig) → „Zusammenführen …“; zusammengeführt mit Basis im Hauptordner → „Aufräumen“; zusammengeführt anderswo → „Worktree entfernen …“; Squash → „Aufräumen“ (Branch -D nach Rückfrage); fehlt → „Eintrag entfernen …“; fehlt · fremd gesperrt → keiner; offene Änderungen → keiner (erst committen, im Worktree, also in einer Session); sauber ohne Commits → keiner oder „Worktree entfernen …“ (aufgegeben). Der einzige Sperrgrund, den die Regeln kennen, sind laufende Sessions und offene Terminals (als Wort). Dazu braucht diese Aufgabe: Zustandswort, Besitzer, Branch ← Basis, die Sperre als Wort. Rauschen: Commit-Listen und Dateien (das gehört zum Prüfen), Statuszähler.
- evidence: UX-E07, UX-E08, UX-E06, E-003
- confidence: high
- notes: answers: Q-ux-02, S05; assumption: A-06 supports (der Schritt ist aus heutigen Daten eindeutig ableitbar); assumption: A-08 supports (alle destruktiven Schritte tragen „…“ und Rückfrage).

### UX-F11 Empfehlung: ein Feld „Stand und nächster Schritt“ direkt unter dem Namen
- kind: ux
- statement: [recommendation] Unter H1 ein Block in drei Teilen, ohne Satz: (1) Zustandswort groß, mit allen Teilen, die heute getrennt stehen („3 Commits voraus · 1 offene Änderung · Basis 2 neuer“, Wörter aus dem Katalog); (2) genau ein hervorgehobener Knopf mit dem Schritt aus UX-F10; ist er gesperrt, steht er gesperrt mit dem Wort („Aufräumen · 1 Session läuft“), wie heute schon im Menü; gibt es keinen Schritt, fehlt der Knopf, und das Zustandswort trägt die Botschaft; (3) Explorer, Terminal, Pfad kopieren und die übrigen Menüeinträge leise in einem Menü ⋯ oder als Symbolknöpfe, dieselben wie im Reiter. Damit folgt die Ansicht der NN/g-Regel des progressiven Offenlegens: das Häufige oben, Seltenes eine Ebene tiefer. Gesperrte Knöpfe mit `aria-disabled` statt `disabled`, damit das Wort per Tastatur erreichbar bleibt.
- evidence: UX-E16, UX-E17, UX-E18, UX-E07, UX-E19
- confidence: medium
- notes: answers: Q-ux-03; related: UX-F06, UX-F07, UX-F10; assumption: A-06 supports; Konflikt mit der Regel „höchstens ein Primärknopf je Ansicht“ siehe UX-F12.

### UX-F12 Primärknopf: Lebenszyklus-Schritt und „Neue Session“ konkurrieren
- kind: risk
- statement: [observation] WorktreeTop.vue begründet die Hervorhebung von „Zusammenführen …“ mit „ohne Primärknopf (höchstens einer je Ansicht)“; der eine Primärknopf der Ansicht ist die Karte „Neue Session“ im Raster. [inference] Ein Lebenszyklus-Schritt als Primärelement (A-06) verlangt, dass „Neue Session“ in der Worktree-Ansicht zurücktritt, oder dass der Schritt eine eigene, nicht primäre Hervorhebung bekommt. Das ist eine Designentscheidung für den Clickdummy, keine Frage der Daten.
- evidence: UX-E01, E-004
- confidence: high
- notes: answers: Q-ux-03, Q-ux-06, S08; assumption: A-06 neutral; assumption: A-07 supports.

### UX-F13 Vergleich: GitHub stellt Bereitschaft und nächste Aktion nach oben
- kind: ux
- statement: [fact] GitHub stellt seit dem allgemein verfügbaren Merge-Erlebnis (2025-03-04, `available`) fehlschlagende Prüfungen an den Anfang („checks are now grouped by status with failing checks prioritized at the top of the list“) und testet seit 2026-11-05 eine Übersichtsseite (`partially-available`: opt-in public preview), die „merge status and next available actions to the top of the page in a compact readiness summary“ bringt, mit einer Merge-Box in „less than half the space“. [inference] Ein vergleichbares Produkt bewegt sich für dieselbe Aufgabe (darf das zurück, was ist der nächste Schritt) zu einer kompakten Bereitschaftszusammenfassung oben; das stützt die Richtung von UX-F11, ist aber kein Nutzerbeleg für Minimap. Die GitHub-Doku zum Mergen sagt nicht, wie ein gesperrter Knopf seinen Grund zeigt.
- evidence: UX-E19, UX-E20, UX-E21
- confidence: medium
- notes: answers: Q-ux-03, S03; assumption: A-06 supports; related: UX-F11.

### UX-F14 Der Hauptordner ist heute ein Worktree mit Lücken
- kind: ux
- statement: [observation] Der Hauptordner öffnet dieselbe Ansicht: H1 „Hauptordner“ mit Ordner-Zeichen, Knöpfe nur Explorer und Terminal, Meta-Zeile nur der Branch, Faktenzeile nur HEAD-Commit und Ordner (der Hauptprozess liefert `commits: null`, `behind: null`, daher keine Zeit und kein Abstand), Statuszähler, Raster mit „Neue Session“ ohne Worktree, nur „Offene Änderungen“, „n beendet“. Im Reiter ist er eine schmale erste Zeile „Hauptordner · Branch · Zahl“ ohne Menü. [inference] Die Ansicht definiert ihn über das, was ihm fehlt (keine Basis, kein Zustand, kein Zusammenführen); nach Heuristik 2 (Übereinstimmung mit der realen Welt) ist er ein anderes Objekt: das Ziel, in das die Worktrees zurückgehen.
- evidence: UX-E11, UX-E04, E-005, E-003
- confidence: high
- notes: answers: Q-ux-04; assumption: A-03 supports.

### UX-F15 Empfehlung: eigene Gestalt des Hauptordners als Ziel
- kind: ux
- statement: [recommendation] Der Hauptordner zeigt, wofür er da ist: (1) ausgecheckter Branch und ob er die Basis der Worktrees ist; ist er es für einen zusammengeführten Worktree nicht, steht dort dasselbe Wort wie beim Worktree („Hauptordner auf x“), denn davon hängt „Aufräumen“ ab (Q39); (2) offene Änderungen im Hauptordner als Liste (heute schon gelesen; sie bleiben beim Start eines Worktrees zurück, Q15); (3) Sessions, die im Hauptordner arbeiten; (4) eine kompakte Liste der Worktrees, die von ihm abzweigen, mit Zustandswort, insbesondere die zum Zusammenführen oder Aufräumen bereiten. Kein Zustandswort aus der Worktree-Reihe, keine Commits seit Abzweigung, keine Lebenszyklus-Knöpfe. Alles aus heute gelesenen Daten (`gitBranch`, `offBase`, Worktree-Liste).
- evidence: UX-E11, UX-E07, E-003, UX-E10
- confidence: medium
- notes: answers: Q-ux-04; related: UX-F14; assumption: A-03 supports; assumption: A-05 supports; Teil (4) ist ein [hypothesis]-Nutzen, zu prüfen im Clickdummy.

### UX-F16 Reiter und Ansicht folgen heute zwei Ordnungen
- kind: ux
- statement: [observation] Der Reiter ordnet Worktrees nach Anlage (neueste zuerst, `since`), teilt sie in offen und „Zusammengeführt (n)“ und zeigt je Eintrag Name, Zustand · Besitzer, Branch ← Basis, bis zu zwei Sessions (dringendste zuerst) und ggf. „Aufräumen“. Die Ansicht ordnet nach Bausteinen (Kopf, Fakten, Raster, Listen). Im Reiter fehlt „Zusammenführen …“ als Knopf; in der Ansicht fehlt das Wort „Basis n neuer“. Der Reiter zeigt Sessions; die Ansicht zeigt sie als volles Raster. [inference] Index und Detail teilen weder Felder noch Reihenfolge; Heuristik 4 (Konsistenz). Die Zeile im Reiter trägt bereits die Kurzform des Kopfs der Ansicht und eignet sich als Index.
- evidence: UX-E02, UX-E03, UX-E23, UX-E01, E-010
- confidence: high
- notes: answers: Q-ux-05; assumption: A-04 supports.

### UX-F17 Empfehlung: Reiter als Index, Ansicht als Detail, gleiche Reihenfolge der Felder
- kind: ux
- statement: [recommendation] Jede Reiterzeile zeigt dieselben Felder in derselben Reihenfolge wie der Stand-Block der Ansicht (Name, Zustandswort, nächster Schritt als einziger Knopf, gesperrt mit Wort), kürzer: Besitzer und Branch ← Basis bleiben, Sessions höchstens als Zahl mit Statuswort der dringendsten. Was nur in der Ansicht lebt: Commits, Dateien, offene Änderungen, Raster, beendete Sessions, Fakten (Ordner, Commit). Was nur im Reiter lebt: die Gruppierung offen/zusammengeführt und die Anzahl. Der Rückweg „Alle Sessions › Name“ bleibt; die Reiterzeile trägt `aria-current="page"` wie heute. Der Fokus landet beim Öffnen auf der H1 (heute so) und Esc/Rückweg führt in den Reiter zurück auf dieselbe Zeile (zu prüfen, heute nur ins Raster).
- evidence: UX-E02, UX-E03, UX-E01, UX-E22
- confidence: medium
- notes: answers: Q-ux-05, S02; related: UX-F16; assumption: A-04 supports.

### UX-F18 Sessions in einer Prüf- und Lebenszyklus-Ansicht
- kind: ux
- statement: [observation] Heute nimmt das Raster mit Kacheln samt Terminal den größten Teil der Ansicht ein, beendete Sessions stehen als Zeilen ganz unten, „Neue Session“ startet direkt im Worktree (bei „fehlt“ gesperrt). Laufende Sessions sind zugleich der einzige Sperrgrund für Aufräumen, Entfernen und Vorbereiten. [recommendation] Sessions bleiben in der Ansicht, aber als Teil des Stands: eine kompakte Zeile je laufender Session mit Statuswort (wie im Reiter und in „n beendet“), sortiert dringendste zuerst; „braucht dich“ führt dann vor dem Lebenszyklus-Schritt (die Arbeit ist nicht fertig). „Neue Session hier“ bleibt als sekundärer Knopf. Das volle Raster mit Terminals bleibt über „Alle Sessions“ erreichbar. [hypothesis] Nutzer vermissen das Kachelraster in der Worktree-Ansicht nicht; Test: Clickdummy-Durchgang mit 3–5 Nutzern, die einen laufenden Worktree prüfen sollen, gemessen, ob sie die Session-Kachel öffnen wollen.
- evidence: E-004, UX-E15, UX-E07, UX-E23
- confidence: medium
- notes: answers: Q-ux-06; assumption: A-07 supports; assumption: A-01 neutral; Technisch bleiben Kacheln heute gemountet (E-004); ob ein Wegfall in der Worktree-Ansicht Terminals stört, prüft die Technik-Perspektive.

### UX-F19 Hypothese: Prüfen und Steuern sind die Hauptzwecke
- kind: ux
- statement: [hypothesis] Entwickler öffnen die Worktree-Ansicht vor allem, um zu beurteilen, ob die Arbeit zurück darf, und den nächsten Schritt zu tun; Session-Überwachung geschieht in „Alle Sessions“. Einzige Quelle ist die vorgeprägte Auswahl des PO (E-002). Test: Protokoll der Einstiege in die Ansicht (lokal, mit Zustimmung) über eine Woche oder 5 Kontextinterviews mit Nutzern mit mehreren Worktrees: Was wollten Sie beim letzten Öffnen tun?
- evidence: E-002, E-011
- confidence: low
- notes: answers: Q-ux-02, S01; assumption: A-01 neutral; keine Nutzerforschung in docs.paths gefunden.

### UX-F20 Hypothese: ein Primärschritt bleibt ruhig
- kind: ux
- statement: [hypothesis] Ein einzelner hervorgehobener Schritt mit Sperrwort wird als ruhig erlebt und nicht als Aufforderung, solange er nur in der Ansicht und in der Reiterzeile steht, nie als Meldung. Gestützt nur durch PRODUCT.md (ruhig, Status als Wort) und das bestehende Muster „Aufräumen · 1 Session läuft“. Test: Clickdummy mit zwei Varianten (Schritt hervorgehoben vs. nur Wort), Nutzer bewerten nach je drei Aufgaben, ob die Ansicht drängt; Zeit bis zum richtigen Schritt messen.
- evidence: E-011, UX-E07
- confidence: low
- notes: answers: Q-ux-03, S07; assumption: A-06 neutral.

### UX-F21 Einstiege und Workflow-Stelle
- kind: ux
- statement: [observation] Einstiege in die Ansicht heute: Klick oder Enter auf eine Zeile im Reiter „Worktrees“, „+n“ in der Zeile; Aktionen auch per Rechtsklick und Umschalt+F10 im Reiter (Menü ⋯). Der Worktree-Name steht auf jeder Session-Kachel und in der Kopfzeile der Session. [inference] Der Job „Arbeit prüfen“ entsteht, wenn eine Session in einem Worktree endet oder das Ticket in die Prüfspalte rückt (S01); heute gibt es von dort keinen direkten Weg in die Worktree-Ansicht außer über den Reiter. Ob Kachel oder Kopfzeile auf die Ansicht verlinken, ist in den gelesenen Dateien nicht belegt.
- evidence: UX-E03, UX-E02, E-003, UX-E13
- confidence: medium
- notes: answers: S01, S02; Ticket worktree-management/22 („Wege zum Worktree“, stage verify) nicht gelesen.

### UX-F22 Auffindbarkeit und Lernen
- kind: ux
- statement: [observation] Die Ansicht ist nur über den Reiter „Worktrees“ zu finden; ohne Git steht dort „Kein Git“. Die Zustandswörter sind ein geschlossener Satz aus dem Glossar (sauber, offene Änderungen, n Commits voraus, zusammengeführt, zusammengeführt (Squash), fehlt, nicht vorbereitet), ergänzt um Zusammensetzungen („Ticket erledigt · …“, „zusammengeführt in main · Hauptordner auf x“, „fehlt · fremd gesperrt“). Die frühere Recherche (E-010) zeigt, dass Conductor in der Seitenleiste Zustände wie „merged, failing CI, conflicts“ „at a glance“ zeigt. [inference] Neue Konzepte braucht die neue IA nicht; die Last liegt im Lesen zusammengesetzter Wörter. Ein „nächster Schritt“ macht die Bedeutung des Zustands ohne Erklärsatz lernbar (Heuristik 6, Wiedererkennen statt Erinnern).
- evidence: UX-E03, UX-E09, UX-E13, E-010
- confidence: medium
- notes: answers: S03, S04.

### UX-F23 Zustände, Fehler und Wiederherstellung der Ansicht
- kind: ux
- statement: [observation] Die Ansicht kennt: Lesen („Wird gelesen …“ mit `role="status"`), Lesefehler („Worktree unbekannt“, „Git nicht lesbar“ mit `role="alert"`), Zustand noch unbekannt (Zustandswort leer, „fehlt still“), Worktree verschwindet (aufgeräumt, Git weg): die Ansicht springt ins ganze Raster. Gesperrte Lebenszyklus-Schritte nennen die Sperre als Wort; die Rückfragen „Aufräumen“ und „Worktree entfernen …“ nennen Ordner, Branch, Sessions und Dateien und melden „Nichts wurde entfernt“ bei Änderungen dazwischen. [inference] Für die neue IA fehlen keine Zustände; neu wäre nur der Fall „Schritt unbekannt, weil Zustand noch gelesen wird“: dann darf kein Knopf springen (Heuristik 1, WCAG 2.2 SC 3.2.2 sinngemäß: keine unerwartete Änderung).
- evidence: E-005, UX-E09, UX-E10, E-004, UX-E07
- confidence: high
- notes: answers: S05; assumption: A-08 supports.

### UX-F24 Barrierefreiheit (WCAG 2.2 AA)
- kind: ux
- statement: [inference] Betroffene Kriterien und heutiger Stand (Code @abb81a62a): SC 1.4.1 (Farbe): erfüllt, Zustand ist immer Wort, „fehlt“ zusätzlich rot. SC 1.3.1 (Info und Beziehungen): Listen haben Überschriften (h2), die Reiterzeilen sind interaktive `<li>` mit `tabindex` und `aria-label`, aber ohne Rolle; SC 4.1.2 (Name, Rolle, Wert) daher teilweise. SC 2.1.1 (Tastatur): erfüllt über Enter und Menü ⋯ im Reiter, auch wenn innere Knöpfe `tabindex="-1"` haben. SC 2.4.3 (Fokusreihenfolge): Fokus auf H1 beim Öffnen, Rückkehr in das Raster mit gemerktem Fokus. SC 4.1.3 (Statusmeldungen): „Wird gelesen …“ ist `role="status"`; ein neuer Stand-Block, dessen nächster Schritt sich bei einer Beobachter-Meldung ändert, wäre eine Statusmeldung und bräuchte eine ruhige Live-Region (W3C: Änderung ohne Kontextwechsel). Gesperrte Knöpfe mit nativem `disabled` sind nicht fokussierbar, ihr Sperrwort ist daher für Tastaturnutzer in der Ansicht nicht erreichbar (NN/g empfiehlt `aria-disabled`). Rückweg „Alle Sessions › Name“ steht in einem `<p>`, nicht in einer benannten `nav`-Region (APG Breadcrumb); kein AA-Verstoß, aber eine Lücke.
- evidence: UX-E01, UX-E02, E-005, UX-E15, UX-E18, UX-E24, UX-E22
- confidence: medium
- notes: answers: S06, Q-ux-05; related: UX-F07; nicht mit Screenreader am laufenden Programm geprüft, nur am Code; Kontraste nicht gemessen.

### UX-F25 Kognitive Last
- kind: ux
- statement: [inference] Heute muss man für das Urteil vier Stellen verbinden: Zustandswort (Meta), Abstand zur Basis (Faktenzeile, schwächste Farbe), Commits und Dateien (unter dem Raster, oft unter dem Falz) und laufende Sessions (Raster oder Zähler). Nach Nielsens Heuristik 6 (Wiedererkennen statt Erinnern) und dem NN/g-Prinzip des progressiven Offenlegens sollte ein Block alles für Urteil und Schritt bündeln; Ordnerpfad, HEAD-Hash und „Pfad kopieren“ gehören eine Ebene tiefer. Voreinstellungen, die die Last klein halten: Commits und Dateien zugeklappt mit Zahl im Kopf, solange Sessions laufen; aufgeklappt, sobald keine mehr läuft (Hypothese, im Clickdummy zu prüfen).
- evidence: E-006, E-005, UX-E16, UX-E17
- confidence: medium
- notes: answers: S07, Q-ux-02; assumption: A-02 supports.

### UX-F26 Konsistenz mit bestehenden Mustern
- kind: ux
- statement: [observation] Die Ansicht nutzt dieselben Muster wie „Alle Sessions“ (`.raster-top`, `OverviewTop.vue`, Statuszähler, Raster) und für Aktionen eine Regel für Menü ⋯, Reiter und Kopf (`heldLabels`, `headerActions`: „Die eine Regel ‚gesperrt → Name mit Wort‘“). [recommendation] Die neue IA übernimmt diese eine Regel unverändert für den nächsten Schritt und das Wort aus dem Katalog; sie bricht bewusst mit dem Raster-Kopf von „Alle Sessions“, weil die Ansicht ein anderes Objekt zeigt (Worktree statt Sessionmenge). Neue UI-Wörter nur aus `src/shared/i18n/de/` und `en/`; keine Erklärsätze.
- evidence: UX-E07, UX-E01, E-004, E-011
- confidence: high
- notes: answers: S08; related: UX-F11.

## Evidence candidates

### UX-E01
- title: WorktreeTop.vue: Kopf der Worktree-Ansicht
- source_url: repo:src/renderer/src/components/sessions/WorktreeTop.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeTop.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Template-Reihenfolge: `p.trail` („Alle Sessions › Name“), `h1` mit Icon und Name, `div.list-buttons` mit Merge (`:class="{ emphasised: mergeIsNext }"`, `:disabled="!store.offers.merge"`), Explorer (`:disabled="missing"`), Terminal (`:disabled="missing || !store.offers.shell"`), `actionsOf`; dann WorktreeMeta, WorktreeFacts, StatusCounts. Kommentar: „ist ‚Zusammenführen …‘ hervorgehoben, ohne Primärknopf (höchstens einer je Ansicht)“; „Der Fokus landet auf der Überschrift, wenn die Ansicht kommt.“
- interpretation: Gleichrangige Knopfreihe, eine Hervorhebung, H1 als Fokusziel.
- limitations: Code-Lesung, nicht am laufenden Programm; Stand main, implemented-unreleased (E-009).

### UX-E02
- title: WorktreeItem.vue: Eintrag im Reiter
- source_url: repo:src/renderer/src/components/sessions/WorktreeItem.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeItem.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Name mit ⋯, Zustand · Besitzer, `Branch ← Basis`, höchstens zwei Sessions … und ‚+n‘“; `<li class="worktree-item side-row" :tabindex="active ? 0 : -1" :aria-label="label" :aria-current="current ? 'page' : undefined">`; innere Knöpfe `tabindex="-1"`; Knopf „Aufräumen“ mit `:disabled="offer.held"`.
- interpretation: Index-Zeile mit Kurzform des Kopfs; Aktion nur Aufräumen; `li` ohne Rolle.
- limitations: Code-Lesung; implemented-unreleased.

### UX-E03
- title: WorktreeList.vue: Reiter „Worktrees“
- source_url: repo:src/renderer/src/components/sessions/WorktreeList.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeList.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „die Anzahl, dann der Hauptordner als schmale Zeile (zählt nicht mit, ohne Menü, Q29), die Worktrees neueste zuerst und darunter ‚Zusammengeführt (n)‘“; „Die Liste ist eine Tab-Stelle: ↑/↓, Pos1/Ende wandern, Enter öffnet die Ansicht, Umschalt+F10 oder die Kontextmenü-Taste das Menü ⋯, ebenso Rechtsklick“.
- interpretation: Index mit Tastaturbedienung; Ordnung nach Anlage.
- limitations: Code-Lesung; implemented-unreleased.

### UX-E04
- title: WorktreeMainRow.vue: Hauptordner im Reiter
- source_url: repo:src/renderer/src/components/sessions/WorktreeMainRow.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeMainRow.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „eine schmale Zeile mit Branch und Zahl der Sessions, ohne Menü“; Inhalt: Ordner-Icon, „Hauptordner“, Branch, Zahl (`aria-hidden`), `aria-label` „Hauptordner, <branch>, n Sessions“.
- interpretation: Hauptordner hat im Reiter schon eine eigene, knappe Gestalt.
- limitations: Code-Lesung; implemented-unreleased.

### UX-E05
- title: worktree-facts.ts: Zustandstext für Reiter und Kopf
- source_url: repo:src/renderer/src/sessions/worktree-facts.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/worktree-facts.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `worktreeStateText`: „bei Commits voraus und erledigtem Ticket ‚Ticket erledigt · n Commits voraus‘ (Q17), dazu ‚Basis n neuer‘ … bei ‚fehlt‘ mit fremder Sperre ‚fehlt · fremd gesperrt‘; zusammengeführt, aber der Hauptordner steht nicht auf der Basis … ‚zusammengeführt in main · Hauptordner auf feature-x‘ … dahinter ‚nicht vorbereitet‘“. WorktreeMeta.vue entfernt `behind` („Ohne ‚Basis n neuer‘: Den Abstand zur Basis nennt die Zeile darunter als ‚n Commits zurück‘“).
- interpretation: Zusammengesetzte Zustandswörter; Abstand zur Basis zweifach benannt.
- limitations: Code-Lesung; implemented-unreleased.

### UX-E06
- title: worktrees.ts: Rangfolge der Zustände
- source_url: repo:src/shared/git/worktrees.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/git/worktrees.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 128-135: `if (!folder) return { kind: 'missing' }` … `if (changes > 0) return { kind: 'dirty' }` … `if (ahead > 0) return squash ? { kind: 'merged', squash: true } : { kind: 'ahead', commits: ahead }`.
- interpretation: „offene Änderungen“ verdrängt „n Commits voraus“ im Zustandswort.
- limitations: Code-Lesung; implemented-unreleased.

### UX-E07
- title: worktree-offers.ts: Angebote, Sperrwort, Kopf-Aktionen
- source_url: repo:src/renderer/src/sessions/worktree-offers.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/worktree-offers.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Die eine Regel ‚gesperrt → Name mit Wort‘ für Menü ⋯, Reiter und Kopf der Ansicht“; `withHeld` → „Aufräumen · 1 Session läuft“; `mergeNext`: `state?.kind === 'ahead' && ticketDone(...)`; `headerActions`: „Ein gesperrter Eintrag steht nur da, wenn ein Wort sagt, warum“; Sperrgründe aus `worktreeHolds(running, openShells)` (Sessions, Terminals). Dazu `cleanUpOffer` (shared/git/worktree-cleanup.ts): nur bei `merged`, `elsewhere` ohne Basis im Hauptordner; `removeOffer` (worktree-remove.ts): `REMOVABLE = ['clean', 'ahead']`, bei `merged` nur ohne Basis im Hauptordner.
- interpretation: Der nächste Schritt und sein Sperrgrund sind aus vorhandenen Regeln eindeutig ableitbar.
- limitations: Code-Lesung; implemented-unreleased.

### UX-E08
- title: worktree-menu-commands.ts: Menü ⋯ und Sichtbarkeit
- source_url: repo:src/shared/worktree-menu-commands.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/worktree-menu-commands.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Einträge in Reihenfolge: open-folder, open-terminal, prepare, copy-path, merge (`enabled: mergeable(s) && s.offers.merge`), clean-up (`danger: true`), remove („Nie stumm gesperrt“), remove-entry; `mergeable = present(s) && !s.merged`.
- interpretation: „Zusammenführen …“ ist bei sauber und offene Änderungen aktiv; destruktive Einträge markiert.
- limitations: Code-Lesung; implemented-unreleased.

### UX-E09
- title: i18n de/environment.ts: Zustands- und Detailwörter
- source_url: repo:src/shared/i18n/de/environment.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/i18n/de/environment.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: states: „sauber“, „offene Änderungen“, „n Commits voraus“, „Ticket erledigt · n Commits voraus“, „Basis n neuer“, „zusammengeführt“, „zusammengeführt (Squash)“, „fehlt“, „fehlt · fremd gesperrt“, „nicht vorbereitet“; details: „Wird gelesen …“, „Worktree unbekannt“, „Git nicht lesbar“, „Commits“, „Geänderte Dateien“, „Offene Änderungen“, „Keine Commits“, „Keine Änderungen“, „n Commits zurück“, „gesperrt“; view: „n beendet“. Englisch entsprechend in en/environment.ts („uncommitted changes“, „base n ahead“ …).
- interpretation: Geschlossener Wortschatz; zwei Wörter für den Basisabstand.
- limitations: Code-Lesung.

### UX-E10
- title: i18n de/sidebar.ts: Reiter, Menü, Rückfragen
- source_url: repo:src/shared/i18n/de/sidebar.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/i18n/de/sidebar.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: worktreeList: „Hauptordner“, „Kein Git“, „Keine Worktrees“, „Zusammengeführt (n)“, „ohne Besitzer“, „+n“, held „1 Session läuft“, „1 Terminal offen“; menu „Zusammenführen …“, „Aufräumen“, „Eintrag entfernen …“, „Worktree entfernen …“, „Vorbereiten“; cleanUpDialog failed „Der Hauptordner steht nicht auf der Basis. Nichts wurde entfernt.“
- interpretation: Sperrwörter und Rückfragen vorhanden; Basis im Hauptordner ist ein Aufräum-Kriterium.
- limitations: Code-Lesung.

### UX-E11
- title: main/git/worktree-details.ts: Details des Hauptordners
- source_url: repo:src/main/git/worktree-details.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/git/worktree-details.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Der Hauptordner (Q29): Er hat keine Basis, also nur seinen Commit und was offen ist.“ Rückgabe: `head`, `locked: false`, `ahead: null`, `behind: null`, `commits: null`, `files: null`, `uncommitted: status.files`.
- interpretation: Faktenzeile des Hauptordners zeigt nur HEAD und Ordner.
- limitations: Code-Lesung; implemented-unreleased.

### UX-E12
- title: Clickdummy Worktrees: Worktree-Ansicht
- source_url: repo:.scratch/worktree-management/prototype/worktrees/clickdummy.html@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:.scratch/worktree-management/prototype/worktrees/clickdummy.html@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 1080-1105: actions Merge, Explorer, Terminal, Aufräumen; `p.wt-view-meta` mit Zustand · Besitzer · Branch ← Basis (Hauptordner nur Branch); `ul.counts`; `div.raster`. Keine Faktenzeile, keine Commit- oder Dateilisten. README: „Ein Klick auf einen Worktree im Reiter öffnet rechts seine Ansicht: seine Sessions, Kopf mit Zustand, Besitzer und Branch, Aktionen und ‚Neue Session‘ in diesem Worktree.“
- interpretation: Die Ansicht war als Session-Ansicht entworfen; Git-Inhalte später angebaut.
- limitations: Prototyp, nicht im Browser geöffnet, nur Quelltext gelesen.

### UX-E13
- title: GLOSSARY.md: Worktree, Basis, Autopilot
- source_url: repo:GLOSSARY.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:GLOSSARY.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Basis: „Der Branch, von dem ein Worktree abzweigt und in den seine Arbeit zurückgeht; ab Werk der im Hauptordner ausgecheckte.“ Autopilot: „Minimap legt je Ticket einen Worktree an und startet darin einen Orchestrator; der Lauf endet in der Prüfspalte, ohne Merge.“
- interpretation: Prüfspalte ist der Einstieg in „Arbeit prüfen“; Hauptordner ist das Ziel der Rückkehr.
- limitations: Glossar beschreibt Absicht.

### UX-E14
- title: worktree-preselect.ts: ticketDone
- source_url: repo:src/shared/git/worktree-preselect.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/git/worktree-preselect.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `export function ticketDone(owner, tickets): boolean { const own = tickets.find(...); return !!own && isClosed(own) }`
- interpretation: Nur „geschlossen“ zählt, nicht „in Prüfung“.
- limitations: Code-Lesung; `isClosed` nicht im Detail gelesen.

### UX-E15
- title: WorktreeEnded.vue: beendete Sessions unter dem Raster
- source_url: repo:src/renderer/src/components/sessions/WorktreeEnded.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeEnded.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Das Raster zeigt wie ‚Alle Sessions‘ nur, was läuft; ein zusammengeführter Worktree hat oft nur noch beendete. Zeilen wie im Session-Baum, das Statuswort im zugänglichen Namen (Q32).“ `<section aria-labelledby>` mit `h2` „n beendet“.
- interpretation: Kompakte Session-Zeilen existieren bereits als Muster.
- limitations: Code-Lesung.

### UX-E16
- title: NN/g: Progressive Disclosure
- source_url: https://www.nngroup.com/articles/progressive-disclosure/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2006-12-03
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://nngroup.com/articles/progressive-disclosure/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Progressive disclosure defers advanced or rarely used features to a secondary screen.“ Sinngemäß: Häufig Gebrauchtes gehört auf die erste Ebene, die Liste soll nicht so lang sein, dass sie den Fokus verwässert.
- interpretation: Stützt einen Stand-Block oben und Werkzeugaktionen eine Ebene tiefer.
- limitations: Gelesen über eine Zusammenfassung des Abrufwerkzeugs; nur der Satz in Anführungszeichen ist wörtlich. Allgemeine Leitlinie, älter als das Zeitfenster, aber zeitlos (Prinzip, keine Fähigkeit).

### UX-E17
- title: NN/g: Visual Hierarchy in UX
- source_url: https://www.nngroup.com/articles/visual-hierarchy-ux-definition/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2021-01-17
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://nngroup.com/articles/visual-hierarchy-ux-definition/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Visuelle Hierarchie ordnet Elemente so, dass das Auge sie „in the order of intended importance“ aufnimmt; zu gleichgewichteten Seiten: „Few users will be willing to spend time parsing through this visual clutter.“
- interpretation: Gleichgewichtete Knopfreihe und gestapelte Blöcke widersprechen dem.
- limitations: Zusammenfassung des Abrufwerkzeugs; nur Anführungszeichen wörtlich.

### UX-E18
- title: NN/g: Button States Communicate Interaction
- source_url: https://www.nngroup.com/articles/button-states-communicate-interaction/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2025-04-25
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://nngroup.com/articles/button-states-communicate-interaction/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „This state indicates that the button's action is unavailable — the button can't currently be clicked or tapped.“ „Disabled button states should also have the ARIA-disabled: true attribute added to the code. This attribute will allow the button to still receive tab focus but will indicate to screen readers that the button is inactive.“
- interpretation: Gesperrter Knopf mit Sperrwort sollte fokussierbar bleiben. Die Seite sagt nichts dazu, den Grund zu nennen; das Muster „Name · Wort“ ist Minimaps eigenes.
- limitations: Zusammenfassung des Abrufwerkzeugs; Anführungszeichen wörtlich.

### UX-E19
- title: GitHub Changelog: New pull request Overview page (public preview)
- source_url: https://github.blog/changelog/2026-11-05-new-pull-request-overview-page-in-public-preview/
- source_type: release-notes
- publisher: GitHub
- published: 2026-11-05
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2026-11-05-new-pull-request-overview-page-in-public-preview
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Today, we’re introducing the Overview page as an opt-in public preview“; „brings merge status and next available actions to the top of the page in a compact readiness summary“; Merge-Box neu gestaltet, „show the same information in less than half the space“; „Address what’s blocking: Take action to move the pull request forward, such as updating your branch.“
- interpretation: Vergleichsprodukt rückt Bereitschaft und nächsten Schritt nach oben; Fähigkeit `partially-available` (opt-in Vorschau), Stand 2026-12-14.
- limitations: Abgerufen über Weiterleitung auf blog.github.com; Zusammenfassung des Abrufwerkzeugs, Anführungszeichen wörtlich; Vorschau, nicht allgemein verfügbar; kein Screenshot ausgewertet.

### UX-E20
- title: GitHub Changelog: Improved pull request merge experience GA
- source_url: https://github.blog/changelog/2025-03-04-improved-pull-request-merge-experience-is-now-generally-available/
- source_type: release-notes
- publisher: GitHub
- published: 2025-03-04
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2025-03-04-improved-pull-request-merge-experience-is-now-generally-available
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „checks are now grouped by status with failing checks prioritized at the top of the list“.
- interpretation: Sperrendes zuerst; Fähigkeit `available` seit 2025-03-04.
- limitations: Zusammenfassung des Abrufwerkzeugs; die Seite beschreibt die Darstellung der Sperre am Knopf nicht.

### UX-E21
- title: GitHub Docs: Merging a pull request (Gegenprobe)
- source_url: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/merging-a-pull-request
- source_type: first-party-docs
- publisher: GitHub
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/merging-a-pull-request
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Merge-Steuerung „at the bottom of the pull request“; „You can't merge a draft pull request.“ Die Seite beschreibt keinen gesperrten Zustand und kein Sperrwort am Knopf.
- interpretation: Gegenprobe ohne Befund: Die Doku belegt das Muster „gesperrt mit Grund“ bei GitHub nicht; ältere Lage der Merge-Box unten, die neue Übersicht (UX-E19) rückt sie nach oben.
- limitations: Zusammenfassung des Abrufwerkzeugs; Seite ohne Datum.

### UX-E22
- title: W3C WAI-ARIA APG: Breadcrumb Pattern
- source_url: https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/ARIA/apg/patterns/breadcrumb/
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Breadcrumb trail is contained within a navigation landmark region.“ „The landmark region is labelled via aria-label or aria-labelledby.“ „The link to the current page has aria-current set to page. If the element representing the current page is not a link, aria-current is optional.“
- interpretation: Rückweg der Ansicht ist ein `<p>`, keine benannte Navigation.
- limitations: Zusammenfassung des Abrufwerkzeugs; Anführungszeichen wörtlich.

### UX-E23
- title: worktree-list.ts: Ordnung und Session-Vorschau im Reiter
- source_url: repo:src/renderer/src/sessions/worktree-list.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/worktree-list.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `worktreeSections`: `toSorted((a, b) => b.since - a.since)`, `open` ohne `merged`, `merged` getrennt; `sessionPreview`: nach `rasterRank(status)` und `lastActivity`, `PREVIEW_SESSIONS`; `sessionsIn` ohne archivierte und ohne entfernte Worktrees.
- interpretation: Reiter ordnet nach Anlage, Sessions nach Dringlichkeit.
- limitations: Code-Lesung.

### UX-E24
- title: W3C Understanding SC 4.1.3 Status Messages
- source_url: https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/WCAG22/Understanding/status-messages.html
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „status messages can be programmatically determined through role or properties such that they can be presented to the user by assistive technologies without receiving focus“; Statusmeldung ist eine „change in content that is not a change of context“.
- interpretation: Ein Stand-Block, der sich durch Beobachter-Meldungen ändert, fällt darunter; das Öffnen der Ansicht nicht.
- limitations: Zusammenfassung des Abrufwerkzeugs; Anführungszeichen wörtlich.

## Assumptions spotted
- [hypothesis] A-01: In der Worktree-Ansicht wollen Nutzer vor allem beurteilen, ob die Arbeit zurück darf, und den nächsten Schritt tun; Sessions sind zweitrangig. - neutral, nur durch E-002 gestützt; UX-F19 nennt den Test
- [hypothesis] A-02: Die Unordnung kommt von gestapelten Blöcken ohne Rang; Ordnen nach Zustand und nächstem Schritt behebt sie. - supported by UX-F01, UX-F02, UX-F03, UX-F06 (Ursache belegt; dass Ordnen sie behebt, ist ungetestet)
- [hypothesis] A-03: Der Hauptordner ist ein anderes Objekt und braucht eine eigene Gestalt. - supported by UX-F14
- [hypothesis] A-04: Reiter = Index, Ansicht = Detail. - supported by UX-F16, UX-F05
- [hypothesis] A-05: Die neue IA kommt mit den heute gelesenen Git-Daten aus. - supported by UX-F04, UX-F09, UX-F15 (UX-Sicht; technisch nicht verifiziert)
- [hypothesis] A-06: Der nächste Schritt oder sein Sperrgrund als Primärelement ist gewünscht und bleibt ruhig. - ableitbar laut UX-F10, Richtung gestützt durch UX-F13; Wunsch und Ruhe ungetestet (UX-F20); Konflikt mit der Primärknopf-Regel UX-F12
- [hypothesis] A-07: Sessions bleiben nötig, dürfen tiefer stehen. - supported by UX-F18, UX-F12 (laufende Sessions sind der einzige Sperrgrund, also gehören sie zum Stand)
- [hypothesis] A-08: Die neue IA wahrt „Minimap merged nie“ und Rückfragen vor Destruktivem. - supported by UX-F10, UX-F23
- [hypothesis] new: Der Prüfmoment ist „Ticket in der Prüfspalte, keine Session läuft, Commits voraus“; ohne Prüfspalten-Wort fehlt der wichtigste Auslöser. - kind: usability - importance: high - evidence: UX-E13, UX-E14
- [hypothesis] new: Das Kachelraster mit Terminals wird in der Worktree-Ansicht nicht gebraucht, wenn laufende Sessions als Zeilen mit Statuswort dastehen. - kind: usability - importance: medium - evidence: none
- [hypothesis] new: „Zusammenführen …“ sollte bei „offene Änderungen“ oder ohne Commits nicht der nächste Schritt sein, auch wenn es heute aktiv ist. - kind: usability - importance: medium - evidence: UX-E08

## Open questions
- Was wollen Nutzer beim Öffnen der Worktree-Ansicht tun (A-01)? - would be answered by: 5 Kontextinterviews oder lokales Einstiegsprotokoll
- Wird ein hervorgehobener Schritt als ruhig erlebt (A-06)? - would be answered by: Clickdummy mit zwei Varianten, Aufgabentest
- Welcher Primärknopf gilt in der Worktree-Ansicht, Lebenszyklus-Schritt oder „Neue Session“? - would be answered by: Entscheidung des PO im Clickdummy
- Gibt es Wege von Session-Kachel oder Kopfzeile in die Worktree-Ansicht (Ticket 22)? - would be answered by: Lesen von `.scratch/worktree-management/issues/22-*.md` und SessionHeader.vue
- Ist die Prüfspalte je Ordner sicher aus dem Workflow-Store erkennbar? - would be answered by: Technik-Perspektive, `src/shared/workflow/`
- Wie verhält sich die Ansicht am laufenden Programm (Falz, Kontraste, Screenreader)? - would be answered by: Inspektion mit `npm run dev` und NVDA/VoiceOver (nicht erlaubt in dieser Rolle)
- Sperrt eine laufende Session „Zusammenführen …“? Heute nicht; ob es soll, ist offen. - would be answered by: PO-Entscheidung

## Sources unavailable
- NN/g Video „Why Disabled Buttons Hurt UX (and How to Fix Them)“ (https://www.nngroup.com/videos/why-disabled-buttons-hurt-ux-and-how-to-fix-them/): nicht gelesen, nur Suchtreffer; Budget.
- Laufende App (product-inspection): nicht gestartet, die Rolle verbietet Bauen und Installieren aus dem Repo.
