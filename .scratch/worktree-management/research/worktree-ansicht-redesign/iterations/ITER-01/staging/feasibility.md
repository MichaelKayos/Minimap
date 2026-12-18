---
id: STG-ITER-01-feasibility
type: staging
title: "Staging ITER-01: feasibility"
status: complete
agent: feasibility
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: feasibility

## Scope covered
- Questions: Q-feasibility-01, Q-feasibility-02, Q-feasibility-03, S01, S02, S03, S04, S06, S07, S08 (S05 not covered as own search: die Ansicht braucht keine neue Bibliothek, siehe FEASIBILITY-F12)
- Queries:
  - Q-feasibility-01 | repo | src/shared/git/worktrees.ts (WorktreeView, WorktreeState, worktreeState) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-feasibility-01 | repo | src/renderer/src/sessions/worktree-offers.ts, src/renderer/src/composables/use-worktree-offers.ts | 2026-12-14 | read 2, relevant 2 | answered
  - Q-feasibility-01 | repo | src/shared/git/worktree-cleanup.ts (cleanUpOffer), src/shared/git/worktree-remove.ts (removeOffer), src/shared/git/worktree-preselect.ts (ticketDone) | 2026-12-14 | read 3, relevant 3 | answered
  - Q-feasibility-01 | repo | src/shared/git/worktree-details.ts, src/renderer/src/stores/worktree-details.ts, src/main/git/worktree-details.ts (grep uncommitted) | 2026-12-14 | read 3, relevant 3 | answered
  - Q-feasibility-01 | repo | docs/adr/0016-git-nur-fuer-worktrees.md | 2026-12-14 | read 1, relevant 1 | answered
  - Q-feasibility-01 | repo | src/renderer/src/components/sessions/WorktreeTop.vue, WorktreeMainRow.vue (Skript) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-feasibility-02 | repo | src/renderer/src/components/sessions/SessionOverview.vue | 2026-12-14 | read 1, relevant 1 | answered
  - Q-feasibility-02 | repo | grep "slot|SessionOverview|hidden" src/renderer/src/components/frame/EnvironmentView.vue; EnvironmentTerminals.vue | 2026-12-14 | read 2, relevant 2 | answered
  - Q-feasibility-02 | repo | grep "target|resize|fit" TerminalPane.vue; use-session-terminal-fit.ts | 2026-12-14 | read 2, relevant 1 | answered
  - Q-feasibility-02 | repo | SessionTile.vue Zeilen 74-106 (Slot, IntersectionObserver) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-feasibility-02 | repo | grep worktree src/renderer/src/components/sessions/RasterTop.vue, src/renderer/src/stores/view.ts | 2026-12-14 | read 2, relevant 1 | answered
  - Q-feasibility-03 | git | git show --stat 30a4e1a61; git show --stat d9447363d; git diff --shortstat 30a4e1a61^ fc747861e | 2026-12-14 | read 3, relevant 3 | answered
  - Q-feasibility-03 | git | git log -- WorktreeTop.vue WorktreeList.vue WorktreeItem.vue WorktreeDetails.vue; git log --oneline -- Worktree*.vue | wc -l | 2026-12-14 | read 1, relevant 1 | answered
  - Q-feasibility-03 | repo | wc -l der Komponenten, reinen Module, Tests; grep test( tests/e2e/fake/23-worktrees.e2e.mjs; grep worktree src/shared/i18n/de/*.ts | 2026-12-14 | read 4, relevant 4 | answered
  - Q-feasibility-03 | repo | docs/architecture.md (grep Überschriften, max-lines, fallow) | 2026-12-14 | read 1, relevant 1 | answered
  - S07 | skill | references/scoping-and-stories.md (Größen) | 2026-12-14 | read 1, relevant 1 | answered
- Sources read: 24 Dateien des Repos und der Historie @abb81a62a, ADR 0016, docs/architecture.md
- Negative results: Keine Daten über Konflikte mit der Basis (merge-tree o. ä.), über Remote/Upstream, Push, Pull Request oder CI in WorktreeView, WorktreeDetails oder den Ports (geprüft: src/shared/git/worktrees.ts, src/shared/git/worktree-details.ts, Befehlsliste in ADR 0016, alle @abb81a62a, 2026-12-14). Keine Definition der Größen xs..xl als Zahl im Skill (scoping-and-stories.md nennt nur die Regel „nur mit Evidenz“).
- Stop: answered; 16 Suchen, 24 Quellen, etwa 20 Minuten.

## Findings

### FEASIBILITY-F01 Zustand, Angebote und Sperrgründe liegen schon im Renderer
- kind: feasibility
- statement: [observation] Der Renderer hat je Worktree aus dem Ereignis `git.worktrees` (`WorktreeView`, Stand implemented-unreleased, repo @abb81a62a, 2026-12-14): Zustand als Wort (`clean`, `dirty`, `ahead` mit Zahl, `merged` mit `squash`, `missing`, `null` = unbekannt), Besitzer (Ticket/Feature/keiner), Branch und Basis, `since`, `behind`, `head`, `offBase` (Hauptordner nicht auf der Basis), `unprepared`, `lockedByOther`. Daraus rechnet `worktreeOffers` rein: `cleanUp` (`offered`/`blocked`/`elsewhere`/`none`), `remove`, `prepare`, `holds` und das Sperrwort `held` („1 Session läuft · 1 Terminal offen“); `mergeNext` sagt „Zusammenführen … ist der nächste Schritt“ (Commits voraus und Ticket erledigt, aus dem Board-Store, nicht aus Git).
- evidence: FEASIBILITY-E01, FEASIBILITY-E02, FEASIBILITY-E03, FEASIBILITY-E06
- confidence: high
- notes: answers: Q-feasibility-01; assumption: A-05 supports; Primärquelle Code plus ADR 0016 als zweite Herkunft für die Befehle hinter den Feldern.

### FEASIBILITY-F02 „Nächster Schritt und warum gesperrt“ ist als reine Funktion ohne neuen Git-Befehl ableitbar
- kind: feasibility
- statement: [inference] Eine reine Funktion `nextStep(worktree, offers, ticketDone, details?)` in `src/renderer/src/sessions/` kann jeden Lebenszyklus-Schritt aus vorhandenen Daten bestimmen: fehlt → „Eintrag entfernen …“ (außer `lockedByOther`); nicht vorbereitet → „Vorbereiten“ (gesperrt mit `prepareHeld`); offene Änderungen → kein Schritt von Minimap (die Session muss committen; Konflikte zählt `uncommitted` mit `change: 'conflict'`); n voraus + Ticket erledigt → „Zusammenführen …“; n voraus, Ticket offen → Arbeit läuft; zusammengeführt + Basis im Hauptordner → „Aufräumen“ (gesperrt mit `held`); zusammengeführt, Hauptordner woanders → „Worktree entfernen …“ mit `offBase.mainBranch`; `behind` → Basis ist weitergelaufen. Die heutigen Regeln (`headerActions`, `heldLabels`, `mergeNext`) decken das schon verteilt ab; neu wäre nur ihre Zusammenfassung zu einem Schritt mit Rang. Die vorhandene Funktion `nextStep` in `worktree-cleanup.ts` meint etwas anderes (Knopf der Rückfrage) – Namenskonflikt beachten.
- evidence: FEASIBILITY-E02, FEASIBILITY-E03, FEASIBILITY-E04, FEASIBILITY-E06
- confidence: high
- notes: answers: Q-feasibility-01; assumption: A-05 supports; Regel „Zusammenführen bei offenen Änderungen gesperrt“ wäre eine neue Produktregel, keine neuen Git-Daten (`mergeable` prüft heute nur fehlend/zusammengeführt).

### FEASIBILITY-F03 Elemente, die neue Git-Daten oder ein neues ADR bräuchten
- kind: dependency
- statement: [observation] Nicht vorhanden sind (geprüft @abb81a62a): (a) Vorschau auf Konflikte mit der Basis vor dem Zusammenführen (bräuchte z. B. `merge-tree`; lesend, nach ADR 0016 „Folgen“ als Befehl für denselben Zweck mit Grund unter „Umsetzung“ zulässig, aber ein neuer Befehl); (b) Remote-Stand, Push, Pull Request, CI (neuer Zweck → neues ADR; gehört zu verified-delivery); (c) für den Hauptordner Abstand zu `origin` – die Ansicht liest für ihn nur `status`. Commits seit der Abzweigung, Dateien mit Zeilen, offene Änderungen mit Vormerkung, voraus/zurück, Zeit des neuesten Commits sind dagegen vorhanden.
- evidence: FEASIBILITY-E03, FEASIBILITY-E05, FEASIBILITY-E15
- confidence: high
- notes: answers: Q-feasibility-01; assumption: A-05 supports (für eine IA ohne a–c), contradicts (falls die IA Konfliktvorschau oder PR-Status als Teil des Urteils „darf zurück“ zeigt).

### FEASIBILITY-F04 Details gibt es nur für den gezeigten Worktree, der Reiter kann sie nicht je Zeile zeigen
- kind: risk
- statement: [observation] `useWorktreeDetailsStore` hält genau einen Worktree (`shown`), und ADR 0016 legt fest: die Befehle der Ansicht laufen „nur, wenn die Ansicht offen ist und der Beobachter eine Änderung meldet, nie in einem eigenen Abstand“. Ein Reiter als Index kann also Zustand, Besitzer, Sperrwort, voraus/zurück und Sessions je Zeile zeigen, aber nicht Commit-Listen, Dateizahlen oder Zeilen je Worktree, ohne gegen den Wortlaut von ADR 0016 zu gehen.
- evidence: FEASIBILITY-E04, FEASIBILITY-E05
- confidence: high
- notes: answers: Q-feasibility-01; assumption: A-04 neutral (Index = Detail geht, wenn der Index nur `WorktreeView`-Felder zeigt).

### FEASIBILITY-F05 Die Ansicht ist ein Modus des Rasters, die Terminals hängen an Kachel-Slots
- kind: feasibility
- statement: [observation] Die Worktree-Ansicht ist `SessionOverview.vue` mit `mainView.worktree` gesetzt: dasselbe Raster blendet Kacheln anderer Worktrees mit `display: none` aus (`.filtered-out`), `RasterTop` tauscht den Kopf gegen `WorktreeTop`, darunter folgen `WorktreeDetails` und `WorktreeEnded`. Die Terminals gehören nicht den Kacheln: `EnvironmentTerminals.vue` rendert alle `TerminalPane` in einem `.parking`-Bereich und teleportiert sie in das Element, das eine `SessionTile` per `slot`-Ereignis in die Map `tileSlots` (Schlüssel: Session-ID) meldet; beim Unmount meldet die Kachel `undefined`, das Terminal fällt in den Parkplatz (0 × 0).
- evidence: FEASIBILITY-E07, FEASIBILITY-E08, FEASIBILITY-E09
- confidence: high
- notes: answers: Q-feasibility-02; assumption: A-07 neutral.

### FEASIBILITY-F06 Sessions tiefer stellen ist im selben Bauteil billig
- kind: scope
- statement: [inference] Solange die Ansicht in `SessionOverview.vue` bleibt, ist „Sessions weiter unten“ eine Umstellung der Vorlage (Kopf/Urteil/Details vor `.raster`), ohne Änderung an Slots oder Terminals; das Raster mit allen Kacheln bleibt eine Instanz. Einschränkungen: (1) das `.raster`-Element muss alle Kacheln aller Worktrees weiter enthalten, nur ausgeblendet; (2) `SessionTile` meldet Sichtbarkeit per `IntersectionObserver`, sichtbare Kacheln hängen zuerst an – Kacheln unter dem Falz hängen beim Öffnen später an; (3) Tastaturnavigation (`moveInRaster`), Fokus-Rückkehr und der Filter der Zähler hängen am Raster; (4) `.overview.hidden` nutzt `visibility: hidden`, damit Größen bleiben; (5) `SessionOverview.vue` hat 350 Zeilen, die Grenze ist 400 Codezeilen – neue Abschnitte gehören in Kindkomponenten.
- evidence: FEASIBILITY-E07, FEASIBILITY-E09, FEASIBILITY-E12
- confidence: medium
- notes: answers: Q-feasibility-02; assumption: A-07 supports; nicht im laufenden Programm geprüft.

### FEASIBILITY-F07 Die Ansicht als eigene Seite zu lösen kostet einen Umbau der Slot-Zuordnung
- kind: risk
- statement: [inference] Würde die Worktree-Ansicht eine eigene Seite (etwa in `MainPages`), wäre `SessionOverview` per `hidden` unsichtbar, und die Seite bräuchte eigene Kacheln für dieselben Sessions. Zwei `SessionTile` mit derselben ID schreiben in denselben Schlüssel von `tileSlots`: wer zuletzt meldet, gewinnt, und das Unmount der einen löscht den Slot der anderen (Terminal fällt in den 0 × 0-Parkplatz, Neuanpassung der Größe, PTY-Resize). Nötig wären ein Besitzer je Slot oder eine Regel „Ansicht vor Raster“ in `EnvironmentTerminals.targetOf` (wie heute Feld und Seitenleiste vor der Kachel). Das Umziehen eines Terminals zwischen Zielen ist ein bestehendes Muster (Kachel ↔ Feld ↔ Seitenleiste), aber jede Navigation zwischen Raster und Ansicht würde dann alle Terminals des Worktrees umziehen.
- evidence: FEASIBILITY-E07, FEASIBILITY-E08, FEASIBILITY-E09, FEASIBILITY-E10
- confidence: medium
- notes: answers: Q-feasibility-02; assumption: A-07 neutral; Kosten ohne Spike nicht bezifferbar, siehe FEASIBILITY-F11.

### FEASIBILITY-F08 Größe des Umbaus: l, gestützt auf zwei vergleichbare Tickets
- kind: feasibility
- statement: [inference] Größe `l` (geringe bis mittlere Sicherheit). Basis: worktree-management/09 (Reiter + Ansicht im Raster, 30a4e1a61 bis fc747861e, 22 Minuten Commit-Spanne am 2026-12-10): 16 Dateien, +1747/−18; worktree-management/16 (Details unter dem Raster, d9447363d): 23 Dateien, +1245/−81, inkl. Hauptprozess und i18n. Ein Neubau von Ansicht + Reiter ersetzt etwa den Umfang beider Renderer-Teile: heute 10 Komponenten mit 1656 Zeilen (WorktreeTop/Meta/Facts/Details/List/Item/MainRow/ListSection/Ended, SessionOverview), 8 reine Module mit 767 Zeilen (meist weiterverwendbar), 5 Komponenten-Tests mit 823 Zeilen, 7 Modul-Tests, E2E `23-worktrees.e2e.mjs` mit 471 Zeilen/11 Fällen (davon 4 direkt zur Ansicht/zum Reiter), i18n in `environment.ts` und `sidebar.ts` (de/en). Kein Hauptprozess, kein IPC-Vertrag, wenn die IA ohne FEASIBILITY-F03 a–c auskommt → kleiner als 09+16 zusammen (~3000 Zeilen), größer als eines allein. Mit Lösen der Ansicht vom Raster (FEASIBILITY-F07) eher `xl`. Achtung: 50 Commits an `Worktree*.vue` in vier Tagen (Q-Nachbesserungen 17, 18, 20, 22, 24, fallow) – die Folgearbeit war mehrfach so groß wie die Erstcommits.
- evidence: FEASIBILITY-E11, FEASIBILITY-E12, FEASIBILITY-E13, FEASIBILITY-E14
- confidence: low
- notes: answers: Q-feasibility-03; assumption: A-05 neutral; Größenstufen sind im Skill nicht als Zahl definiert, „l“ heißt hier: zwischen einem Ticket (~1,2–1,7 k Zeilen) und zwei.

### FEASIBILITY-F09 Architektur: passt in die Schichten der Oberfläche, Grenzen sind Zeilen- und Komplexitätsschwellen
- kind: feasibility
- statement: [observation] Die Regeln liegen als reine Funktionen in `src/shared/git/` bzw. `src/renderer/src/sessions/` (ohne vue/pinia), Stores und Composables ohne Komponenten, geprüft von fallow und ESLint; jede Komplexitäts- oder CRAP-Überschreitung blockiert `npm run check`, `max-lines` 400 Codezeilen je Datei unter `src/`. Ein Redesign ohne neue Git-Daten bleibt in Oberfläche + i18n und braucht keine neue Schicht und kein ADR.
- evidence: FEASIBILITY-E12, FEASIBILITY-E05
- confidence: high
- notes: answers: S01, S02; Komponenten berührt (Pfade @abb81a62a): src/renderer/src/components/sessions/{SessionOverview,RasterTop,WorktreeTop,WorktreeMeta,WorktreeFacts,WorktreeDetails,WorktreeEnded,WorktreeList,WorktreeItem,WorktreeMainRow,WorktreeListSection}.vue (ersetzt/umgebaut), src/renderer/src/sessions/worktree-offers.ts (erweitert um den nächsten Schritt), src/shared/i18n/{de,en}/environment.ts und sidebar.ts (erweitert), tests/unit/renderer/src/components/sessions/Worktree*.test.ts, tests/e2e/fake/23-worktrees.e2e.mjs.

### FEASIBILITY-F10 Qualitätsmerkmale
- kind: feasibility
- statement: [inference] Interaktionsfähigkeit: ein gerankter nächster Schritt mit Sperrwort ändert Erkennbarkeit, Mechanismus ist die Rangordnung in der Vorlage, nicht neue Daten. Performance: keine zusätzlichen Git-Läufe, solange FEASIBILITY-F04 eingehalten ist; Kacheln unter dem Falz hängen später an (FEASIBILITY-F06). Zuverlässigkeit: bei Lösung als eigene Seite Risiko von Terminal-Resize und verlorenem Slot (FEASIBILITY-F07). Wartbarkeit: die Regel steht heute verteilt in `headerActions`, `heldLabels`, `mergeNext`, `cleanUpOffer`; eine zentrale Funktion senkt Doppelungen zwischen Reiter, Menü ⋯ und Kopf. Sicherheit/Safety: unverändert, solange alle Aktionen über dieselben Rückfragen laufen (A-08).
- evidence: FEASIBILITY-E02, FEASIBILITY-E09, FEASIBILITY-E10
- confidence: medium
- notes: answers: S03; assumption: A-08 supports.

### FEASIBILITY-F11 Spike: Ansicht als eigene Seite mit umziehenden Terminals
- kind: feasibility
- statement: [recommendation] Nur falls die IA die Ansicht vom Raster löst: Spike (Zeitbox 0,5 Tag) mit der Frage „Kann `EnvironmentTerminals.targetOf` einer Worktree-Seite Vorrang vor der Rasterkachel geben, ohne dass Terminals beim Wechsel Raster ↔ Ansicht ihre Größe verlieren oder neu anhängen?“ Beantwortet, wenn im E2E-Fake ein Terminal nach fünf Wechseln dieselben Spalten/Zeilen hat und kein neuer Attach-Versuch (`attempts`) entsteht. Sonst bei der billigen Variante FEASIBILITY-F06 bleiben.
- evidence: FEASIBILITY-E08, FEASIBILITY-E09
- confidence: medium
- notes: answers: S06, Q-feasibility-02; assumption: A-07 neutral.

### FEASIBILITY-F12 Billigere Kandidaten und externe Abhängigkeiten
- kind: scope
- statement: [recommendation] Billigster Schnitt: (1) reine Funktion „nächster Schritt“ + eine Zeile im Kopf mit Rang vor den Listen, (2) Reihenfolge in `SessionOverview` umstellen (Urteil/Details vor dem Raster), (3) eigene Form des Hauptordners aus vorhandenen `WorktreeView`-Einträgen (Übersicht der Worktrees statt fehlender Teile). Gibt auf: eine vom Raster gelöste Seite und jede Konflikt- oder PR-Angabe. Keine neue Bibliothek nötig; alles mit Vue 3/Pinia im Bestand.
- evidence: FEASIBILITY-E07, FEASIBILITY-E01, FEASIBILITY-E06
- confidence: medium
- notes: answers: S08, S05; assumption: A-03 supports (technisch: der Hauptordner hat keinen `WorktreeView`, nur Branch und offene Änderungen), A-05 supports.

## Evidence candidates

### FEASIBILITY-E01
- title: WorktreeView, WorktreeState und worktreeState
- source_url: repo:src/shared/git/worktrees.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/git/worktrees.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `WorktreeView` mit Feldern path, branch, base, owner, state, since, lockedByOther?, behind?, head?, offBase? { mainBranch }, unprepared?; `WorktreeState` = clean | dirty | ahead{commits} | merged{squash?} | missing; „`null`: nicht festgestellt“.
- interpretation: Die Daten für Zustand und Sperre je Worktree sind im Renderer vorhanden.
- limitations: Typen, kein Laufzeitstand geprüft.

### FEASIBILITY-E02
- title: Angebote und Sperrwörter je Worktree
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
- observed: `WorktreeOffers { cleanUp, remove, holds, held, prepare, prepareHeld }`; `mergeNext`: „Ticket erledigt, Commits nicht zusammengeführt (Q17): „Zusammenführen …“ ist der nächste Schritt.“; `headerActions` filtert gesperrte Einträge ohne Wort.
- interpretation: Sperrgründe als Wort und Teile des nächsten Schritts sind schon reine Funktionen.
- limitations: Verteilte Regeln, kein einzelner „nächster Schritt“.

### FEASIBILITY-E03
- title: cleanUpOffer, removeOffer, ticketDone
- source_url: repo:src/shared/git/worktree-cleanup.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/git/worktree-cleanup.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `cleanUpOffer`: „if (state?.kind !== 'merged') return 'none'; if (!baseCheckedOut) return 'elsewhere'; return sessions > 0 || terminals > 0 ? 'blocked' : 'offered'“. Ebenso gelesen: src/shared/git/worktree-remove.ts (`removeOffer`), src/shared/git/worktree-preselect.ts (`ticketDone`).
- interpretation: Die Sperrgründe sind eine geschlossene Menge (Sessions, Terminals, Basis woanders).
- limitations: Drei Dateien unter einer Kandidatur zusammengefasst.

### FEASIBILITY-E04
- title: WorktreeDetails und Store der Ansicht
- source_url: repo:src/renderer/src/stores/worktree-details.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/worktree-details.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Store hält `shown: { path: string | null; read }`, „einmal gelesen, beide lesen es hier“; `WorktreeDetails` (src/shared/git/worktree-details.ts) mit head, locked, ahead, behind, commits (≤100), files (≤500, mit added/deleted), fileCount, uncommitted (change inkl. 'conflict', staging).
- interpretation: Details gibt es für genau einen Worktree; Konflikte im Ordner sind erkennbar.
- limitations: keine.

### FEASIBILITY-E05
- title: ADR 0016 Git nur für Worktrees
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
- observed: „Neue Git-Befehle für einen neuen Zweck brauchen ein neues ADR.“; zur Ansicht: „Sie läuft nur, wenn die Ansicht offen ist und der Beobachter eine Änderung meldet, nie in einem eigenen Abstand“; „Kein Commit, kein Merge, kein Push, kein Rebase“.
- interpretation: Konfliktvorschau wäre ein neuer Befehl, PR/Remote ein neuer Zweck; Details je Reiterzeile widersprächen dem Wortlaut.
- limitations: Entscheidung vom 10. Dezember 2026.

### FEASIBILITY-E06
- title: WorktreeTop.vue: Kopf mit Aktionen und mergeIsNext
- source_url: repo:src/renderer/src/components/sessions/WorktreeTop.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeTop.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `showMerge` über `mergeable({ missing, merged })`; `actionsOf` aus `headerActions(heldLabels(...))`; `mergeIsNext` aus `mergeNext(worktree, workflow.tickets)`; beim Hauptordner (`path === null`) keine Aktionen, Branch aus `useGitBranchStore`. WorktreeMainRow.vue zeigt nur Branch und Zahl der Sessions.
- interpretation: Der Hauptordner hat keinen `WorktreeView`; seine Form muss aus Branch, offenen Änderungen und der Liste der Worktrees kommen.
- limitations: keine.

### FEASIBILITY-E07
- title: SessionOverview.vue: Worktree-Ansicht als Modus des Rasters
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
- observed: Z. 101-108 „In der Ansicht eines Worktrees bleiben die Kacheln der anderen nur unsichtbar, samt Terminal.“; Z. 301-304 `.raster > .filtered-out { display: none; }`; Z. 268-274 `WorktreeDetails` und `WorktreeEnded` nach `.raster`; Z. 289-292 `.overview.hidden { visibility: hidden; }`; 350 Zeilen.
- interpretation: Umordnen in der Vorlage ist billig; das Raster muss eine Instanz bleiben.
- limitations: Nicht im laufenden Programm geprüft.

### FEASIBILITY-E08
- title: EnvironmentTerminals.vue: Terminals im Parkplatz, Teleport ans Ziel
- source_url: repo:src/renderer/src/components/frame/EnvironmentTerminals.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/EnvironmentTerminals.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `targetOf(id)`: Seitenleiste, sonst Feld, sonst `props.tileSlots.get(id)`; „Dasselbe Terminal zieht zwischen Kachel, Feld und Seitenleiste um.“; `.parking { width: 0; height: 0; visibility: hidden }`. EnvironmentView.vue Z. 94-96 `setSlot`: setzt oder löscht je Schlüssel.
- interpretation: Ein Slot je Session-ID; ein zweiter Ort braucht eine Vorrangregel.
- limitations: keine.

### FEASIBILITY-E09
- title: SessionTile.vue: Slot-Meldung und Sichtbarkeit
- source_url: repo:src/renderer/src/components/sessions/SessionTile.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/SessionTile.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 78-88 `watch([slot, id]) → emit('slot', id, element)`, `onUnmounted → emit('slot', id, undefined)`; Z. 90-94 „Sichtbare Kacheln hängen vor den übrigen an (`attach-queue.ts`)“ mit `IntersectionObserver`.
- interpretation: Zwei Kacheln derselben Session kollidieren; Kacheln unter dem Falz hängen später an.
- limitations: Verhalten bei Kollision abgeleitet, nicht getestet.

### FEASIBILITY-E10
- title: TerminalPane.vue und use-session-terminal-fit.ts: Anpassen beim Umzug
- source_url: repo:src/renderer/src/components/terminal/TerminalPane.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/terminal/TerminalPane.vue@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 478 `<Teleport :to="target" :disabled="!target">`; `props.target` in `useTerminalFocus`; `fit()` und `resizes.request` → `api.terminal.resize`.
- interpretation: Jeder Umzug führt zu fit und ggf. PTY-Resize.
- limitations: Nur per grep gelesen.

### FEASIBILITY-E11
- title: Commit worktree-management/09 (Reiter + Ansicht im Raster)
- source_url: repo:30a4e1a61@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:30a4e1a61@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 11 Dateien, +1654/−14; mit Folgecommits bis fc747861e (09:10–09:32): 16 Dateien, +1747/−18.
- interpretation: Vergleichsgröße für Reiter + Ansicht.
- limitations: Commit-Zeiten zeigen nicht den Beginn der Arbeit.

### FEASIBILITY-E12
- title: docs/architecture.md: Schichten, fallow, max-lines
- source_url: repo:docs/architecture.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/architecture.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 84 reine Module ohne vue/pinia; Z. 145 „jede Funktion über einer Schwelle für Komplexität oder CRAP“ blockiert; Z. 147 „mehr als 400 Codezeilen je Datei unter `src/` … als Fehler“.
- interpretation: Neubau muss entlang von Kindkomponenten und reinen Modulen geschnitten werden.
- limitations: keine.

### FEASIBILITY-E13
- title: Commit worktree-management/16 (Details der Ansicht)
- source_url: repo:d9447363d@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:d9447363d@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 23 Dateien, +1245/−81: Hauptprozess (worktree-details.ts, worktree-watch.ts), Vertrag, 7 Komponenten, Store, Composable, i18n de/en, E2E +48, zwei Unit-Tests (177 + 122 Zeilen).
- interpretation: Zweite Vergleichsgröße; enthält Hauptprozess-Anteil, den ein reiner UI-Neubau nicht hat.
- limitations: keine.

### FEASIBILITY-E14
- title: Bestand und Churn der Worktree-Oberfläche
- source_url: repo:src/renderer/src/components/sessions@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/sessions@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: wc -l: SessionOverview 350, WorktreeTop 186, WorktreeMeta 93, WorktreeFacts 113, WorktreeDetails 98, WorktreeList 282, WorktreeItem 312, WorktreeMainRow 84, WorktreeListSection 44, WorktreeEnded 94; src/renderer/src/sessions/worktree-*.ts 767 Zeilen; Tests WorktreeDetails 179, WorktreeList 383, WorktreeMergePicker 75, WorktreeSwitch 69, WorktreeTop 117; tests/e2e/fake/23-worktrees.e2e.mjs 471 Zeilen, 11 Fälle; `git log --oneline -- Worktree*.vue` = 50 Commits zwischen 2026-12-10 und 2026-12-13.
- interpretation: Hoher Churn; der Neubau ersetzt einen frischen, oft nachgebesserten Bestand.
- limitations: Zeilen inkl. Kommentare und Stile.

### FEASIBILITY-E15
- title: Negativbefund: keine Daten zu Konflikten, Remote, PR, CI
- source_url: repo:src/shared/git/worktree-details.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/shared/git/worktree-details.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Geprüft am 2026-12-14 @abb81a62a: `WorktreeDetails`, `WorktreeView` (src/shared/git/worktrees.ts) und die Befehlsliste in ADR 0016 nennen weder `merge-tree`, Upstream, `origin`, Push, Pull Request noch CI.
- interpretation: Solche IA-Elemente bräuchten neue Git-Daten oder einen neuen Zweck.
- limitations: Andere Bereiche (verified-delivery) nicht durchsucht.

## Assumptions spotted
- [hypothesis] A-05: The new IA works with the git data read today (ADR 0016), no new git commands. - supported by FEASIBILITY-F01, FEASIBILITY-F02; limited by FEASIBILITY-F03, FEASIBILITY-F04
- [hypothesis] A-07: Sessions stay needed in the view but may rank lower. - supported technically by FEASIBILITY-F06; risk in FEASIBILITY-F07
- [hypothesis] A-04: Tab and view should follow one object model: tab = index, view = detail. - constrained by FEASIBILITY-F04
- [hypothesis] A-03: The main folder is a different object than a worktree and needs its own shape. - supported technically by FEASIBILITY-F12 (kein WorktreeView für den Hauptordner)
- [hypothesis] A-08: The new IA keeps "Minimap never merges itself" and confirmations. - supported by FEASIBILITY-F10
- [hypothesis] new: Ein gerankter „nächster Schritt“ braucht eine neue Produktregel für offene Änderungen vor dem Zusammenführen (heute nicht gesperrt). - kind: usability - importance: medium - evidence: FEASIBILITY-E06
- [hypothesis] new: Die Ansicht bleibt ein Modus von SessionOverview; nur so bleibt der Umbau ohne Eingriff in die Terminal-Slots. - kind: feasibility - importance: high - evidence: FEASIBILITY-E07, FEASIBILITY-E08

## Open questions
- Verträgt der Wechsel Raster ↔ eigene Worktree-Seite das Umziehen der Terminals ohne Resize/Neuanhängen? - would be answered by: Spike FEASIBILITY-F11
- Soll die IA eine Konfliktvorschau oder PR/CI-Status zeigen? Dann neue Befehle bzw. neues ADR. - would be answered by: Entscheidung PO nach dem Clickdummy
- Wie verhält sich das Anhängen, wenn alle Kacheln des Worktrees unter dem Falz liegen (Wartezeit)? - would be answered by: Messung im E2E-Fake mit mehreren Sessions

## Sources unavailable
None.
