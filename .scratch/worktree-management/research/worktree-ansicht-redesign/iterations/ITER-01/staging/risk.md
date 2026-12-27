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
- Questions: Q-risk-01, Q-risk-02, Q-risk-03, S01, S02, S03, S04, S05, S06 (mit Q-risk-01/02 abgedeckt), S07, S08, S09
- Queries:
  - Q-risk-01 | repo | docs/adr/0016-git-nur-fuer-worktrees.md | 2026-12-14 | read 1, relevant 1 | answered
  - Q-risk-01 | tracker | .scratch/worktree-management/issues/17-worktree-entfernen-und-squash.md, 18-aufraeumen-sperre-sichtbar.md, 26-nicht-verfolgte-dateien-beim-entfernen.md, 10-worktree-zusammenfuehren.md | 2026-12-14 | read 4, relevant 4 | answered
  - Q-risk-01 | repo | .scratch/worktree-management/spec.md (grep Q17, Q30, Q31, Q36, Q38, Q39) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-risk-01 | repo | src/renderer/src/sessions/worktree-offers.ts (mergeNext, headerActions, heldOf); src/renderer/src/components/dialogs/WorktreeCleanUpDialog.vue (grep ignored/untracked); src/renderer/src/sessions/worktree-cleanup.ts (ignoredPreview) | 2026-12-14 | read 3, relevant 3 | answered
  - Q-risk-01 | repo | src/main/git/worktree-cleanup.ts, worktree-remove.ts (grep "frisch"/freshState) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-risk-01 | web | https://git-scm.com/docs/git-worktree ("remove", "lock") | 2026-12-14 | read 1, relevant 1 | answered
  - Q-risk-02 | repo | src/main/git/worktree-watch.ts (Kopf, CHECK_MS, poll), src/main/git/worktree-triggers.ts, src/shared/util/follow.ts (poll) | 2026-12-14 | read 3, relevant 3 | answered
  - Q-risk-02 | repo | src/main/git/worktree-details.ts, src/renderer/src/composables/use-worktree-details.ts | 2026-12-14 | read 2, relevant 2 | answered
  - Q-risk-02 | repo | grep "fetch" src/main/ports/git-cli.ts | 2026-12-14 | read 1, relevant 1 (kein Treffer) | answered
  - Q-risk-02 | web search | "git branch merged on GitHub squash local worktree still shows ahead commits stale until fetch" | 2026-12-14 | read 1 (Ergebnisliste), relevant 1 | answered
  - Q-risk-02 | web | https://support.atlassian.com/bitbucket-data-center/kb/bitbucket-server-data-center-shows-diff-between-branches-even-after-they-are-merged-using-squash-commit/ | 2026-12-14 | read 1, relevant 1 | answered
  - Q-risk-03 | repo | src/renderer/src/components/sessions/WorktreeList.vue, WorktreeItem.vue, WorktreeMainRow.vue, WorktreeListSection.vue, WorktreeTop.vue (grep role/aria/tabindex/keydown) | 2026-12-14 | read 5, relevant 3 | answered
  - Q-risk-03 | repo | src/renderer/src/components/sessions/SessionOverview.vue (Template, Stil .filtered-out), src/renderer/src/components/terminal/TerminalPane.vue (Kopf, Teleport) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-risk-03 | repo | git log --grep "unsichtbar|gemountet|filtered-out|samt Terminal"; grep tests/ nach Worktree-Komponenten | 2026-12-14 | read 2, relevant 2 | answered
  - Q-risk-03 | web | https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/ | 2026-12-14 | read 1, relevant 1 | answered
  - S01/S02/S03/S04/S05 | repo | ADR 0016 (Befehlsliste, "Neue Git-Befehle ... brauchen ein neues ADR"), PRODUCT.md (grep merge), src/renderer/src/sessions/worktree-details.ts (fileTarget, startsProgram) | 2026-12-14 | read 3, relevant 2 | answered
  - S07/S08/S09 | repo | Ticket 10 (Vorlage "Worktree zusammenführen"), Tickets 09/16 stage, git tag (über E-009) | 2026-12-14 | read 2, relevant 2 | answered
- Sources read: ADR 0016, spec.md, Tickets 10/17/18/26, 12 Quelldateien unter src/, PRODUCT.md, Evidence-Register E-001..E-011, git-scm.com git-worktree, W3C WAI-ARIA APG Keyboard Interface, Atlassian KB Squash-Merge, eine Websuche
- Negative results: `git fetch` kommt im Port `GitCli` nicht vor (grep "fetch" in src/main/ports/git-cli.ts @abb81a62a, kein Treffer); keine Rechtsvorschrift mit Bezug auf rein lokale Anzeige von Git-Zuständen gefunden (keine Suche nach Regulierung durchgeführt, siehe RISK-F13); keine veröffentlichten Vorfälle zu Fehlklicks auf hervorgehobene Aufräumen-Knöpfe in vergleichbaren Worktree-Werkzeugen gesucht (Budget auf Repo-Belege gelegt).
- Stop: answered; Budget: 3 von 25 Websuchen/-abrufen extern plus Repo-Lesen, rund 26 von 30 Quellen, rund 20 Minuten.

## Findings

### RISK-F01 Hervorgehobener nächster Schritt senkt die Hürde vor Aufräumen und Entfernen; ignorierte Dateien (.env) gehen verloren
- kind: risk
- statement: [inference] Wird „Aufräumen“ oder „Worktree entfernen …“ als primärer nächster Schritt hervorgehoben, steigt die Zahl der Bestätigungen ohne genaues Lesen; verloren gehen dabei nicht Commits oder nicht verfolgte Dateien (beides ist heute gesperrt bzw. verweigert), sondern die ignorierten Dateien im Worktree, etwa ein dort geändertes `.env`, die die Rückfrage unter „Geht verloren“ nur als gekürzte Liste nennt.
- evidence: RISK-E01, RISK-E02, RISK-E03, RISK-E04, RISK-E05
- confidence: medium
- notes: answers: Q-risk-01; assumption: A-08 supports (Schutz besteht im Hauptprozess, unabhängig vom Layout); mechanism: Rückfrage wird zur Routine, wenn der Knopf am ersten Platz steht; `git worktree remove` ohne `--force` entfernt ignorierte Dateien, nur nicht verfolgte und geänderte sperren (git-Doku nennt ignorierte nicht, Minimap listet sie darum selbst); likelihood: medium (Vorbereitung kopiert `.env` per `.worktreeinclude`, Agenten ändern Konfiguration im Worktree; Häufigkeit unbekannt); impact: medium (lokale Geheimnisse/Einstellungen weg, meist eine Kopie aus dem Hauptordner, Änderungen darin nicht); control: vorhanden: Rückfrage mit „Geht verloren“ (WorktreeCleanUpDialog.vue), frische Prüfung `freshState` im Hauptprozess, kein `--force` (ADR 0016), keine Sammelaktion (Q31); neu vorgeschlagen: destruktive Schritte nie als Primärknopf, sondern als Wort mit Rückfrage; ignorierte Dateien, die im Worktree neuer sind als im Hauptordner, in der Rückfrage zuerst nennen (bräuchte Prüfung, ob mit vorhandenen Befehlen machbar)

### RISK-F02 Schutz vor Datenverlust liegt im Hauptprozess, nicht in der Oberfläche; ein Redesign verschiebt ihn nicht
- kind: risk
- statement: [fact] Aufräumen und „Worktree entfernen …“ prüfen unmittelbar vor jedem Git-Schritt frisch (`git worktree list`, `freshState`, `--untracked-files=all`, `stopIfFree`), verweigern bei offenen Änderungen, nicht verfolgten Dateien, laufenden Sessions und Basis anderswo, und Git selbst entfernt ohne `--force` keinen unsauberen Worktree; ein Umbau von Ansicht und Reiter ändert diese Schranken nicht, solange er dieselben Store-Aktionen ruft.
- evidence: RISK-E01, RISK-E03, RISK-E04, RISK-E06
- confidence: high
- notes: answers: Q-risk-01; assumption: A-08 supports; mechanism: Regression entsteht nur, wenn ein neuer Knopf an der Store-Aktion vorbei einen eigenen Weg baut oder die Rückfrage überspringt; likelihood: low; impact: high (Datenverlust); control: vorhanden (Hauptprozess-Prüfungen, Tests mit echtem Git aus Ticket 26); neu: Redesign darf nur `store.cleanUp`/`store.removeWorktree`/`store.removeEntry` aufrufen, Abnahmekriterium „jede destruktive Aktion öffnet dieselbe Rückfrage“; Restrisiko laut Ticket 26: kein atomarer Schutz gegen externes Schreiben nach dem letzten Status

### RISK-F03 „Zusammenführen“ als Primärknopf kann wie „Minimap führt zusammen“ gelesen werden
- kind: risk
- statement: [inference] Heute öffnet „Zusammenführen …“ die Vorlagenauswahl und startet eine Claude-Code-Session im Worktree, die den Merge oder PR erledigt; Minimap selbst merged nie (ADR 0016, Ticket 10). Rückt der Knopf als „nächster Schritt“ an die erste Stelle und heißt er nur „Zusammenführen“, liegt die Erwartung nahe, ein Klick führe sofort zusammen; die Ellipse „…“ ist das einzige Zeichen dafür, dass erst eine Auswahl kommt.
- evidence: RISK-E01, RISK-E07, RISK-E05
- confidence: medium
- notes: answers: Q-risk-01, S06; assumption: A-08 supports (Verhalten bleibt), A-06 partially contradicts (ruhige Darstellung ohne erklärende Sätze erschwert das Klarstellen); mechanism: Wortwahl + Rang erzeugen eine Erwartung, die der Ablauf (Agent-Session, Konflikte, Prüfen) nicht einlöst; likelihood: medium; impact: medium (Vertrauen, ein Agent arbeitet unerwartet im Worktree); control: vorhanden: Vorlagenauswahl als Zwischenschritt, „…“-Konvention; neu: Ellipse und Vorlagenauswahl beibehalten, Bezeichnung prüfen (etwa Verb, das den Start einer Session sagt), im Clickdummy testen; kein Hinweissatz (PO-Regel)

### RISK-F04 Der heutige „nächste Schritt“ beruht auf Ticket-Status, nicht auf Prüfung der Arbeit
- kind: risk
- statement: [fact] `mergeNext` hebt „Zusammenführen …“ hervor, wenn der Zustand `ahead` ist und das Ticket des Besitzers erledigt ist; Konflikte mit der Basis, Tests oder CI fließen nicht ein (verified-delivery ist geplant, nicht gebaut). Ein Label wie „bereit zum Zusammenführen“ verspräche eine Prüfung, die es nicht gibt.
- evidence: RISK-E05, RISK-E08
- confidence: high
- notes: answers: Q-risk-02, Q-risk-01; assumption: A-05 supports (mit heutigen Daten machbar) aber nur ohne Bereitschafts-Versprechen; A-06 contradicts teilweise; mechanism: Wort „bereit“ wird als Qualitätsurteil gelesen; der Ticket-Status kann vom Agenten selbst im Worktree gesetzt sein (das Board liest die Fassung aus dem Worktree, Ticket 12); likelihood: medium; impact: medium (ungeprüfte Arbeit geht in die Basis; die zusammenführende Session prüft laut Vorlage, das mildert); control: vorhanden: Vorlage „Worktree zusammenführen“ sagt „prüfen“; neu: Zustand als Tatsachenwort („3 Commits voraus · Ticket erledigt“) statt Urteil; „n Commits zurück“ neben den nächsten Schritt stellen

### RISK-F05 Zustand ist abgefragt und lokal, nicht „nie abgefragt“ und nicht remote
- kind: risk
- statement: [fact] Anders als im Paket angenommen fragt der Beobachter der Worktrees den Zustand im Takt ab (`poll`, 5 s, ohne Änderung 10 s, nach 30 s 20 s) und holt das Nachsehen bei Reflog-Bewegung vor; nur die Details der Ansicht (Commits, Dateien) lesen beim Öffnen und bei jeder Meldung des Beobachters neu. Alle Zahlen messen gegen den lokalen Basis-Branch; `git fetch` startet Minimap nie (ADR 0016 erlaubt es nicht). Ein auf dem Remote gemergter PR bleibt darum „n Commits voraus“, bis jemand lokal zieht, und ein Squash-Merge wird nur erkannt, wenn die lokale Basis ihn enthält.
- evidence: RISK-E09, RISK-E10, RISK-E11, RISK-E01, RISK-E12
- confidence: high
- notes: answers: Q-risk-02; assumption: A-05 supports (keine neuen Befehle nötig) mit Einschränkung; new assumption zu „nie gepollt“ siehe unten; mechanism: Primärurteil auf veralteter lokaler Basis → Nutzer startet „Zusammenführen“ für bereits Gemergtes oder hält Aufräumen für unmöglich; likelihood: high bei PR-Workflow (Ticket 17 nennt „Merge nur auf dem Remote“ als häufigen Fall); impact: medium (verschwendete Agent-Session, Verwirrung; kein Datenverlust, weil Aufräumen frisch prüft); control: vorhanden: frische Prüfung vor jeder destruktiven Aktion, „Worktree entfernen …“ für nie Gemergtes (Q36); neu: im Urteil sagen, wogegen gemessen wird („voraus gegenüber main (lokal)“ bzw. Zeit des letzten Lesens), kein Remote-Status ohne neues ADR

### RISK-F06 Zwischen Anzeige und Klick kann der Zustand kippen; die Oberfläche hinkt bis zu 20 s
- kind: risk
- statement: [inference] Weil der Takt ohne Änderung auf 20 s wächst und Änderungen in offenen Dateien (ohne Reflog-Bewegung) erst beim nächsten Takt erscheinen, kann ein Primärelement einige Sekunden lang einen veralteten Schritt zeigen, etwa „Worktree entfernen …“ angeboten, während ein Agent gerade eine Datei schreibt; der Hauptprozess verweigert dann mit einem Grund.
- evidence: RISK-E09, RISK-E10, RISK-E03
- confidence: medium
- notes: answers: Q-risk-02; assumption: A-06 (ruhig) supports das Nicht-Pollen der Details; mechanism: Verweigerung nach Klick auf einen prominent angebotenen Schritt wirkt wie ein Fehler der App; likelihood: medium (laufende Agenten schreiben ständig, Sessions halten den Worktree aber ohnehin und sperren das Angebot); impact: low (keine Datenänderung, nur Verweigerung mit Wort); control: vorhanden: Verweigerung mit Grund als Wort (Ticket 18), Session-Halten sperrt Angebot; neu: beim Öffnen der Rückfrage frisch lesen (geschieht für Vorschau bereits), Verweigerung im selben Ort zeigen, wo der Schritt stand

### RISK-F07 Unsichtbar gemountete Kacheln mit Terminals sind eine tragende Eigenschaft; ein eigener Ansichts-Baum gefährdet sie
- kind: risk
- statement: [fact] Die Ansicht eines Worktrees ist heute ein Modus des Rasters: Kacheln anderer Ordner bleiben mit `display: none` samt angehängtem Terminal im DOM, und dasselbe Terminal zieht per Teleport zwischen Kachel und Vollbild um. [inference] Baut das Redesign die Ansicht als eigene Komponente mit eigener Session-Liste, werden Kacheln und Terminals beim Wechsel zwischen Worktree und „Alle Sessions“ aus- und eingehängt; das kostet Stand und Größe und berührt das Anhängen an laufende Sessions (terminal/24: Anhängen wartet auf das Ende eines vorigen attach).
- evidence: RISK-E13, RISK-E14, RISK-E15
- confidence: medium
- notes: answers: Q-risk-03; assumption: A-07 supports (Sessions bleiben nötig) und schränkt die Gestaltungsfreiheit ein; mechanism: Remount → neues attach je Wechsel, Flackern, verlorene Scroll-/Größenlage; Kernprinzip „nie zwei Prozesse schreiben in eine Session“ ist durch die Attach-Logik geschützt, aber Remount-Pfade sind die Stelle, an der es bricht; likelihood: medium (hängt am Entwurf); impact: high (Vertrauen in laufende Arbeit); control: vorhanden: ein Raster für alle Ansichten (SessionOverview.vue), Teleport; neu: Redesign ändert Rang und Anordnung, hält aber die Kacheln im selben Raster gemountet (Details/Kopf darum herum), E2E-Fall „Worktree-Ansicht ↔ Alle Sessions ohne neues attach“

### RISK-F08 Tastaturmodell des Reiters: eine Tab-Stelle, Knöpfe nur für die Maus; neue Primärknöpfe in Zeilen wären für Tastatur unerreichbar
- kind: risk
- statement: [fact] Der Reiter nutzt roving tabindex (eine Zeile mit `tabindex=0`, ↑/↓, Pos1/Ende, Enter öffnet, Kontextmenü-Taste/Umschalt+F10 öffnet das Menü); Knöpfe in einer Zeile („Aufräumen“, Sessions, „+n“) haben `tabindex=-1` und sind per Tastatur nur über das Menü erreichbar. [inference] Ein „nächster Schritt“ als Knopf in der Zeile ist für Tastatur- und Screenreader-Nutzer nur erreichbar, wenn derselbe Schritt im Menü steht und im zugänglichen Namen der Zeile genannt wird.
- evidence: RISK-E16, RISK-E17, RISK-E18
- confidence: high
- notes: answers: Q-risk-03; assumption: A-04 (Reiter = Index) supports, solange Aktionen im Menü bleiben; mechanism: sichtbarer Schritt ohne Tastaturweg; geänderte Tastenbelegung bricht Gewohnheit (APG: „similar pages have similar focus movement patterns“); likelihood: medium; impact: medium; control: vorhanden: `heldLabels`/`worktreeMenuState` teilen Regeln zwischen Menü und Kopf; neu: Regel „jede sichtbare Aktion steht auch im Menü“, Tastenmodell unverändert lassen, Unit-Tests der Tasten beibehalten

### RISK-F09 Zugänglicher Name der Zeile trägt Zustand, aber nicht Sessions oder nächsten Schritt; Status als Wort muss mitwandern
- kind: risk
- statement: [fact] Der zugängliche Name einer Worktree-Zeile ist „Name, Zustand, Besitzer, Branch ← Basis“; Session-Status stehen in eigenen Elementen mit `aria-label` (Titel, Statuswort), Punkte sind `aria-hidden`. [inference] Wenn das Redesign Zustand oder nächsten Schritt nur als Farbe, Icon oder Position ausdrückt oder den Namen umbaut, fällt „Status immer auch als Wort“ (PRODUCT.md) für Screenreader zuerst weg; `aria-label` an einem `li` ohne Rolle wird zudem je nach Screenreader unterschiedlich angesagt (nicht geprüft).
- evidence: RISK-E16, RISK-E19
- confidence: medium
- notes: answers: Q-risk-03; assumption: A-06 supports (Wort statt Erklärung passt); mechanism: neue Rangfolge über visuelle Mittel; likelihood: medium; impact: medium (Ausschluss von Screenreader-Nutzern, Verstoß gegen eigenen Grundsatz); control: vorhanden: `label`-computed in WorktreeItem.vue, Statuswort im Tooltip und Namen (Q32); neu: nächster Schritt bzw. Sperrgrund als Wort in den zugänglichen Namen; Screenreader-Prüfung (NVDA, VoiceOver) als Abnahmekriterium

### RISK-F10 Gewohnheits- und Regressionsrisiko ist klein bei Nutzern, groß bei Tests
- kind: risk
- statement: [fact] Reiter und Ansicht sind unveröffentlicht (Tickets 09 und 16 in `verify`, keine Release-Tags); [observation] sieben Testdateien unter tests/ (darunter E2E 23-worktrees, 24-board-worktrees, 25-worktree-aufraeumen) hängen an den Komponenten und Selektoren des Reiters und der Ansicht. [inference] Das Gewohnheitsrisiko betrifft vor allem den PO und frühe Tester; das Regressionsrisiko liegt in der Testabdeckung von Aufräum- und Squash-Pfaden, die beim Umbau mit umgeschrieben werden müssen.
- evidence: RISK-E20, RISK-E21
- confidence: medium
- notes: answers: Q-risk-03, S08; assumption: A-07 neutral; mechanism: Tests werden an neue Selektoren angepasst und verlieren dabei Fälle (Ticket 17: E2E-Squash-Fall war zeitweise rot); likelihood: medium; impact: medium; control: vorhanden: E2E fake 23–25, Unit-Tests der Angebotsregeln in shared/renderer; neu: Regeln (`worktree-offers.ts`, `worktree-cleanup.ts`) unverändert lassen und nur Darstellung tauschen; E2E-Fälle zuerst auf neue Selektoren heben, dann umbauen

### RISK-F11 Hauptordner als eigenes Objekt: Gefahr, Worktree-Aktionen dort anzubieten
- kind: risk
- statement: [fact] Der Hauptordner hat kein Menü und keine Basis (Q29); Git kann ihn nicht entfernen („The main worktree cannot be removed“). [inference] Gibt das Redesign dem Hauptordner eine eigene Form mit „nächstem Schritt“, darf kein Lebenszyklus-Schritt (Aufräumen, Entfernen, Zusammenführen) dort erscheinen; ein falsch zugeordneter Schritt würde bei Git scheitern oder in eine Session führen, die im Hauptordner merged.
- evidence: RISK-E02, RISK-E22
- confidence: medium
- notes: answers: Q-risk-01, S09; assumption: A-03 supports; mechanism: gemeinsame Komponente mit Bedingung, die beim Hauptordner falsch greift; likelihood: low; impact: medium; control: vorhanden: `MAIN`-Sonderfall in WorktreeList.vue (kein Menü), `mainFolderDetails`; neu: Hauptordner bekommt eigene Komponente ohne Lebenszyklus-Aktionen, Test dafür

### RISK-F12 Keine neue Angriffsfläche, solange keine neuen Git-Befehle und Dateiöffnungswege dazukommen
- kind: risk
- statement: [fact] ADR 0016 verlangt für neue Git-Befehle zu neuem Zweck ein neues ADR und schützt Lesebefehle der Ansicht mit `--no-ext-diff`, `--no-textconv`, `--literal-pathspecs`; Dateien aus Worktrees außerhalb der Umgebung, die ein Programm starten könnten, öffnen nur lesend in der Vorschau (`startsProgram`). [inference] Ein reines Redesign von Ansicht und Reiter bringt keine neue Eingabe, keinen Endpunkt, keine Zugangsdaten und keine neue Abhängigkeit; Risiko entsteht nur, wenn es neue Klickziele auf Dateien (etwa „Diff öffnen“) mit dem Systemprogramm baut oder Remote-Status (fetch, PR, CI) holt.
- evidence: RISK-E01, RISK-E23
- confidence: medium
- notes: answers: S01, S02, S03, S04; mechanism: Feature-Ausweitung über das Redesign hinaus; likelihood: low; impact: medium (Codeausführung über Git-Konfiguration oder Dateityp); control: vorhanden: ADR 0016, `fileTarget`/`startsProgram`, `ref-name.ts`; neu: jeder neue Datenpunkt im Redesign gegen ADR 0016 prüfen; S02: es werden nur lokale Pfade, Branch- und Autorennamen angezeigt, nichts gespeichert oder gesendet; S03: keine Systemrechte; S04: keine neue Abhängigkeit nötig

### RISK-F13 Compliance: keine einschlägige Vorschrift ermittelt
- kind: risk
- statement: [unknown] Ob eine Vorschrift die Anzeige lokaler Git-Daten (Autorennamen in Commits) in einer lokalen Desktop-App betrifft, wurde nicht recherchiert.
- evidence: none
- confidence: unknown
- notes: answers: S05; searched: keine Suche nach Regulierungstexten durchgeführt (Budget auf Q-risk-01..03), 2026-12-14, no relevant result; likelihood: unknown; impact: unknown; control: keine nötig nach heutigem Stand (Daten verlassen den Rechner nicht, RISK-F12)

### RISK-F14 KI-Kontrolle: Redesign nutzt keine KI, aber der hervorgehobene Schritt startet einen Agenten
- kind: risk
- statement: [fact] Das Redesign selbst nutzt keine KI; „Zusammenführen …“ startet eine Claude-Code-Session mit der Vorlage „Worktree zusammenführen“ (Basis übernehmen, Konflikte lösen, prüfen, lokal mergen oder PR öffnen). [inference] Je prominenter der Schritt, desto häufiger startet ein Agent mit Schreibrechten auf die Basis; Freigabe ist heute die Vorlagenauswahl, Aufsicht die Session-Kachel; Kosten des Agentenlaufs sind vor dem Start nicht sichtbar.
- evidence: RISK-E07, RISK-E05
- confidence: medium
- notes: answers: S07, Q-risk-01; mechanism: Ein-Klick-Weg zum autonomen Merge; likelihood: medium; impact: medium (Merge in die Basis durch Agenten, Projekt-Agenten-Datei bestimmt Ablauf); control: vorhanden: Vorlagenauswahl, Session sichtbar im Raster der Ansicht, Agenten-Datei des Projekts; neu: Vorlagenauswahl nicht überspringen, die gestartete Session in der Ansicht oben zeigen, solange sie läuft

### RISK-F15 Ausfall- und Grenzfälle: fehlender Zustand, kein Git, viele Worktrees
- kind: risk
- statement: [fact] Der Zustand kann fehlen (Git unlesbar, `state` null), „Kein Git“ schaltet die Funktion ab, Details fehlen einzeln als `null`, und Commit-Listen sind auf 100 bzw. zuerst 10 Einträge begrenzt. [inference] Ein IA mit Zustand als oberstem Element braucht einen eigenen Ausdruck für „Zustand unbekannt“, sonst zeigt es einen falschen nächsten Schritt oder springt; bei vielen Worktrees startet jeder Takt bis zu zwei `git` je Worktree (PARALLEL 4).
- evidence: RISK-E09, RISK-E11
- confidence: medium
- notes: answers: S09, Q-risk-02; mechanism: leerer oder `null`-Zustand wird wie „sauber“ behandelt; likelihood: low; impact: medium; control: vorhanden: `heldOf`/Angebote setzen lesbaren Zustand voraus (Ticket 17: ohne lesbaren Zustand kein „Worktree entfernen …“); neu: Wort für „unbekannt“ und kein nächster Schritt ohne Zustand

## Evidence candidates

### RISK-E01
- title: ADR 0016 Minimap führt git aus, nur für Worktrees
- source_url: repo:docs/adr/0016-git-nur-fuer-worktrees.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/adr/0016-git-nur-fuer-worktrees.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Kein Commit, kein Merge, kein Push, kein Rebase: Zusammenführen tut der Nutzer oder eine Session, die er startet."; "aufräumen (`worktree remove` ohne `--force`, `branch -d` ...)"; "Neue Git-Befehle für einen neuen Zweck brauchen ein neues ADR."; Ansicht: "Sie läuft nur, wenn die Ansicht offen ist und der Beobachter eine Änderung meldet, nie in einem eigenen Abstand"; `--no-ext-diff`, `--no-textconv`, `--literal-pathspecs`; kein `fetch` in der Liste.
- interpretation: Grenze und Schutz von Aktionen sind im ADR festgelegt, nicht im Layout; Remote-Zustand ist ausgeschlossen.
- limitations: Beschreibt Entscheidung; Umsetzung per Code geprüft nur stichprobenartig.

### RISK-E02
- title: git-worktree Dokumentation, remove und lock
- source_url: https://git-scm.com/docs/git-worktree
- source_type: first-party-docs
- publisher: Git project
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://git-scm.com/docs/git-worktree
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Only clean worktrees (no untracked files and no modification in tracked files) can be removed. Unclean worktrees or ones with submodules can be removed with `--force`. The main worktree cannot be removed."
- interpretation: Ignorierte Dateien machen einen Worktree nicht unsauber; sie gehen beim Entfernen ohne Warnung von Git verloren.
- limitations: Aussage zu ignorierten Dateien ist Schluss aus dem Schweigen der Doku plus Minimaps Rückfrage (RISK-E04); aktuelle Doku, Git-Version nicht angegeben.

### RISK-E03
- title: Ticket 26 nicht verfolgte Dateien beim Entfernen
- source_url: tracker:worktree-management/26
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: tracker:worktree-management/26
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Mit `status.showUntrackedFiles=no` ... löschen Aufräumen, „Worktree entfernen …“ und „Erneut versuchen“ nicht verfolgte Dateien ohne Warnung." (behoben, stage verify); "Git bietet weiterhin keine atomare Prüfung gegen einen externen Schreibzugriff nach dem letzten Status."
- interpretation: Datenverlust-Pfad ist geschlossen, ein Zeitfenster bleibt.
- limitations: stage verify, nicht von Hand mit Apple Git geprüft.

### RISK-E04
- title: WorktreeCleanUpDialog und ignoredPreview
- source_url: repo:src/renderer/src/components/dialogs/WorktreeCleanUpDialog.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/dialogs/WorktreeCleanUpDialog.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 36 `preview ... { branch; ignored: string[]; untracked: string[] }`; Z. 85-86 `ignoredPreview(... [...preview.value.untracked, ...preview.value.ignored])`; Z. 170-171 `<dt>{{ words.ignored }}</dt>` mit `ignored: 'Geht verloren'` (src/shared/i18n/de/sidebar.ts Z. 9); src/renderer/src/sessions/worktree-cleanup.ts Z. 21-24 "Die ersten ignorierten Dateien und wie viele danach noch kommen."
- interpretation: Die Rückfrage nennt ignorierte Dateien nur gekürzt; der Verlust ist sichtbar, aber leicht zu überlesen.
- limitations: Wert von IGNORED_SHOWN nicht gelesen.

### RISK-E05
- title: worktree-offers.ts mergeNext und gemeinsame Regeln von Menü und Kopf
- source_url: repo:src/renderer/src/sessions/worktree-offers.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/worktree-offers.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 71-77 "/** Ticket erledigt, Commits nicht zusammengeführt (Q17): „Zusammenführen …“ ist der nächste Schritt. */ export function mergeNext(...) { return worktree.state?.kind === 'ahead' && ticketDone(worktree.owner, tickets) }"; genutzt in WorktreeTop.vue Z. 75; `heldOf`, `heldLabels`, `headerActions`, `worktreeMenuState`.
- interpretation: Ein „nächster Schritt“ existiert schon und stützt sich nur auf Zustand + Ticket-Status.
- limitations: keine.

### RISK-E06
- title: worktree-cleanup.ts / worktree-remove.ts frische Prüfung im Hauptprozess
- source_url: repo:src/main/git/worktree-cleanup.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/git/worktree-cleanup.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 3 "Alles beginnt mit einem frischen `git worktree list`"; Z. 141-142 "Der Zustand des Worktrees wie im Beobachter (`stateOf`), aber frisch gezählt: ohne gemerkte Zahlen. export async function freshState("; worktree-remove.ts Z. 39 `const state = await freshState(...)`; Ticket 18: `stopIfFree` beendet nur frisch geprüft freie Sessions.
- interpretation: Aktionen hängen nicht an der (möglicherweise alten) Anzeige.
- limitations: Nur Kopf- und Grep-Stellen gelesen.

### RISK-E07
- title: Ticket 10 Worktree zusammenführen über eine Session
- source_url: tracker:worktree-management/10
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: tracker:worktree-management/10
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "„Zusammenführen …“ im Reiter „Worktrees“ öffnet die Vorlagenauswahl mit der neuen eingebauten Vorlage „Worktree zusammenführen“, die eine Session im Worktree startet; Minimap selbst merged nie."; Vorlage: "Stand des Basis-Branches übernehmen, Konflikte lösen, prüfen, dann lokal mergen oder einen PR öffnen".
- interpretation: Das Versprechen hängt an der Vorlagenauswahl als Zwischenschritt.
- limitations: stage verify, unveröffentlicht.

### RISK-E08
- title: Backlog verified-delivery (Integration, PR/CI-Status) nicht gebaut
- source_url: tracker:verified-delivery/01
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: tracker:verified-delivery/01
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `ls .scratch/verified-delivery/issues` @abb81a62a zeigt nur `01-umfang-klaeren.md`; Paket nennt verified-delivery als zugehöriges Backlog (Integration, PR/CI-Status).
- interpretation: Prüf-, PR- und CI-Status sind `planned`, nicht `released`; ein Bereitschaftsurteil hat heute keine Grundlage dafür.
- limitations: Ticketinhalt nicht gelesen, nur Ordnerinhalt.

### RISK-E09
- title: worktree-watch.ts Beobachter mit Abfrage-Takt
- source_url: repo:src/main/git/worktree-watch.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/git/worktree-watch.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 2-3 "je Fenster einer Umgebung ein `poll`, wie die Statusleiste (ADR 0017)"; Z. 50-56 "das nächste Nachsehen fünf Sekunden nach dem Ende des vorigen; ohne Änderung nach fünf Sekunden alle zehn, nach dreißig alle zwanzig"; `const CHECK_MS = 5_000`; `const PARALLEL = 4`; Z. 294 `followReflog(..., () => poller?.now())`.
- interpretation: Der Zustand im Reiter ist abgefragt mit wachsendem Abstand, Reflog holt vor.
- limitations: keine.

### RISK-E10
- title: worktree-triggers.ts Reflog-Wächter
- source_url: repo:src/main/git/worktree-triggers.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/git/worktree-triggers.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Ein Wächter über genau diese Dateien ersetzt kein Nachsehen, er holt es nur vor."; "Nicht beobachtet werden `index`, `objects`, `refs` und Sperrdateien"; "Ist `.git` kein Ordner ... beobachtet er nichts: Dann bleibt es beim Abfrage-Takt."
- interpretation: Neue offene Dateien ohne Commit erscheinen erst im nächsten Takt.
- limitations: keine.

### RISK-E11
- title: use-worktree-details.ts und main worktree-details.ts
- source_url: repo:src/renderer/src/composables/use-worktree-details.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/composables/use-worktree-details.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "liest beim Öffnen und immer dann neu, wenn ein Beobachter eine Änderung meldet, nie in einem eigenen Abstand ... Verborgen (Vollbild, Seite) liest sie nicht; wieder sichtbar liest sie neu."; src/main/git/worktree-details.ts: "Was Git zu einem Teil nicht lesbar sagt, fehlt einzeln (`null`)".
- interpretation: Details folgen dem Takt des Beobachters; Teile können fehlen.
- limitations: keine.

### RISK-E12
- title: Atlassian KB Squash-Merge zeigt weiter Unterschiede
- source_url: https://support.atlassian.com/bitbucket-data-center/kb/bitbucket-server-data-center-shows-diff-between-branches-even-after-they-are-merged-using-squash-commit/
- source_type: first-party-docs
- publisher: Atlassian
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: support.atlassian.com/bitbucket-data-center/kb/bitbucket-server-data-center-shows-diff-between-branches-even-after-they-are-merged-using-squash-commit
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "When a feature branch is merged to the target branch using squash commit, comparing the two branches post the squash commit merge still shows the diffs." "This is an expected behaviour when using squash merge strategy."
- interpretation: Ahead-Zählungen sind nach Squash und ohne aktuelle Basis kein verlässliches Bereitschaftssignal; auch etablierte Werkzeuge zeigen das.
- limitations: Anderes Produkt (Bitbucket), Datum unbekannt; Minimap erkennt Squash zusätzlich per Dateivergleich gegen die lokale Basis.

### RISK-E13
- title: SessionOverview.vue Kacheln bleiben unsichtbar samt Terminal
- source_url: repo:src/renderer/src/components/sessions/SessionOverview.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/SessionOverview.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 4-6 "Hinter Vollbild und Seiten bleibt sie stehen, nur unsichtbar: So behält das Raster seinen Stand, und die Kacheln samt Terminals behalten Platz und Größe."; Z. 101 "In der Ansicht eines Worktrees bleiben die Kacheln der anderen nur unsichtbar, samt Terminal."; Stil `.raster > .filtered-out { display: none; }` mit Kommentar "Nur unsichtbar: Die Kachel bleibt im Raster, ihr Terminal angehängt."
- interpretation: Gemountete, verborgene Terminals sind Absicht.
- limitations: keine (gleicher Ursprung wie E-004, hier mit Stil-Zeilen).

### RISK-E14
- title: TerminalPane.vue Terminal zieht per Teleport um
- source_url: repo:src/renderer/src/components/terminal/TerminalPane.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/terminal/TerminalPane.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Dasselbe Terminal zieht zwischen Kachel und Vollbild um und hat an beiden Orten dieselbe, volle Größe."; Z. 478 `<Teleport :to="target" :disabled="!target">`.
- interpretation: Das Terminal lebt an der Kachel; wer die Kachel aushängt, hängt das Terminal aus.
- limitations: Folgen eines Remounts nicht getestet.

### RISK-E15
- title: Commit terminal/24 Anhängen wartet auf das Ende eines vorigen attach
- source_url: repo:5a5eb08d2@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-08
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:5a5eb08d2@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Commit-Titel "terminal/24: Endendes attach läuft nach Grenze als verloren, Anhängen wartet auf das Ende, Zeitgeber stoppt beim Trennen" (src/main/terminals.ts, src/main/ipc/routes/terminal.ts).
- interpretation: Attach/Detach-Wechsel waren schon eine Fehlerquelle; häufigere Remounts belasten diesen Pfad.
- limitations: Nur Titel und Dateiliste gelesen.

### RISK-E16
- title: WorktreeItem.vue Zeile, zugänglicher Name, Knöpfe nur Maus
- source_url: repo:src/renderer/src/components/sessions/WorktreeItem.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeItem.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 7-8 "Knöpfe darin sind nur für die Maus (`tabindex="-1"`), die Tastatur erreicht alles über Enter und das Menü."; Z. 64-67 `label = [name, state, ownerText, branch ← base].join(', ')`; Z. 85-91 `<li ... :tabindex="active ? 0 : -1" :aria-label="label" :aria-current=...>`; Z. 136 Statuspunkt `aria-hidden="true"`; Z. 153 Knopf Aufräumen `tabindex="-1"`.
- interpretation: Tastaturweg zu Aktionen ist das Menü; zugänglicher Name ohne nächsten Schritt.
- limitations: Mit Screenreader nicht geprüft.

### RISK-E17
- title: WorktreeList.vue Tastenmodell
- source_url: repo:src/renderer/src/components/sessions/WorktreeList.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeList.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "↑/↓, Pos1/Ende, Enter und das Menü, nur am Eintrag selbst, nicht an Knöpfen darin."; `if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) return 'menu'`; "Das Menü am Eintrag; der Hauptordner hat keins (Q29)."; Menü-Einträge mit `heldLabels`.
- interpretation: Etabliertes roving-tabindex-Modell; Menü trägt alle Aktionen.
- limitations: keine.

### RISK-E18
- title: WAI-ARIA APG Developing a Keyboard Interface
- source_url: https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "the element that is to be included in the tab sequence has `tabindex="0"`" ... "all other focusable elements contained in the composite have `tabindex="-1"`"; "The keyboard experience is more predictable when similar pages have similar focus movement patterns."
- interpretation: Das heutige Modell entspricht der Empfehlung; Änderungen sollten es erhalten.
- limitations: Leitfaden, keine Norm.

### RISK-E19
- title: PRODUCT.md Status immer auch als Wort (lead-minted)
- source_url: repo:PRODUCT.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:PRODUCT.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: wie E-011: "Status is always also a word, never color alone."
- interpretation: Grundsatz, an dem jedes neue Rangmittel gemessen wird.
- limitations: Ursprung identisch mit E-011 (lead-minted); hier nur zur Verknüpfung, zählt nicht doppelt.

### RISK-E20
- title: Tickets 09/16 in verify, keine Release-Tags (lead-minted E-007..E-009)
- source_url: tracker:worktree-management/16
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: tracker:worktree-management/16
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "stage: verify" (E-007, E-008); "git tag liefert keine Tags" (E-009).
- interpretation: implemented-unreleased; Gewohnheit besteht nur bei wenigen Nutzern.
- limitations: Nutzerzahl unbekannt.

### RISK-E21
- title: Tests, die an Worktree-Komponenten hängen
- source_url: repo:tests@abb81a62a
- source_type: product-inspection
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:tests@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `grep -rl "WorktreeList|WorktreeTop|WorktreeItem|WorktreeDetails|worktree-offers|sidebar-worktree-list" tests | wc -l` → 7; E2E-Treffer: tests/e2e/fake/23-worktrees.e2e.mjs, 24-board-worktrees.e2e.mjs, 25-worktree-aufraeumen.e2e.mjs.
- interpretation: Umbau berührt E2E-Fälle zu Aufräumen und Squash.
- limitations: Grep nach Namen; Tests, die über Texte selektieren, nicht gezählt. Inspektion am Stand abb81a62a, 2026-12-14.

### RISK-E22
- title: Spec Worktree Management Q17, Q29, Q30, Q31, Q36
- source_url: repo:.scratch/worktree-management/spec.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/spec.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 78 "Ein Worktree mit offenen Änderungen wird nie gelöscht. ... Minimap löscht nichts von selbst und fragt nicht von selbst nach."; Z. 81 "Keine Sammelaktion (Q31): kein „Alle aufräumen …“."; Z. 80 "Branches löscht Minimap hier nie."
- interpretation: Grundsätze, die ein „nächster Schritt“ nicht aufweichen darf (insbesondere „fragt nicht von selbst nach“).
- limitations: Gleicher Ursprung wie E-003; zählt nicht als zweite unabhängige Quelle.

### RISK-E23
- title: worktree-details.ts fileTarget / startsProgram
- source_url: repo:src/renderer/src/sessions/worktree-details.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/worktree-details.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "ein Worktree daneben ... ein Dokument mit dem Programm des Systems und alles, was ein Programm starten könnte (Programmcode, `startsProgram` nach dem Namen), nur lesend in der Vorschau des Worktrees"
- interpretation: Bestehender Schutz beim Öffnen von Dateien aus fremdem Branch.
- limitations: keine.

## Assumptions spotted
- [hypothesis] A-05: The new IA works with the git data read today (ADR 0016), no new git commands. - supported by RISK-F05, RISK-F12, aber ohne Remote-Zustand; "bereit" lässt sich damit nicht belegen (RISK-F04)
- [hypothesis] A-06: Showing the next step or its blocking reason as a primary element is wanted and stays calm, without explanatory sentences. - partially contradicted by RISK-F03, RISK-F04 (ohne Erklärsatz muss das Wort selbst die Grenze tragen)
- [hypothesis] A-07: Sessions stay needed in the view but may rank lower. - constrained by RISK-F07 (Rang ja, eigener Baum nein)
- [hypothesis] A-08: The new IA keeps "Minimap never merges itself" and confirmations before destructive actions. - supported by RISK-F02, at risk by presentation per RISK-F01, RISK-F03
- [hypothesis] A-03: The main folder is a different object than a worktree and needs its own shape. - supported by RISK-F11
- [hypothesis] A-04: Tab and view should follow one object model: tab = index, view = detail. - supported by RISK-F08 with condition (Aktionen bleiben im Menü)
- [hypothesis] new: Der Git-Zustand wird "nie gepollt". - kind: feasibility - importance: medium - evidence: RISK-E09 (widerlegt: Zustand im Takt 5-20 s, nur Details ohne eigenen Abstand)
- [hypothesis] new: Nutzer verstehen "n Commits voraus" als gegenüber der lokalen Basis, nicht gegenüber dem Remote. - kind: usability - importance: high - evidence: none
- [hypothesis] new: Die Rückfrage mit "Geht verloren" wird auch dann gelesen, wenn der Schritt als Primärknopf angeboten wird. - kind: usability - importance: high - evidence: none

## Open questions
- Wie oft enthalten ignorierte Dateien eines Worktrees (etwa `.env`) Änderungen gegenüber dem Hauptordner? - would be answered by: Stichprobe in Autopilot-Worktrees oder Interview mit dem PO
- Lesen Nutzer „Zusammenführen …“ als Sofort-Merge? - would be answered by: 5-Sekunden-Test oder Klicktest im Clickdummy
- Wie sagen NVDA und VoiceOver das `aria-label` an `li` ohne Rolle an? - would be answered by: Screenreader-Test der heutigen Liste
- Hängt ein Remount einer Kachel ein laufendes Terminal sauber neu an, ohne Verlust und ohne Doppel-attach? - would be answered by: Spike/E2E mit Wechsel Worktree-Ansicht ↔ Alle Sessions
- Wie häufig ist der Fall „PR auf Remote gemergt, lokale Basis alt“ bei den Zielnutzern? - would be answered by: Interview, Nutzungsdaten (keine vorhanden)

## Sources unavailable
None.
