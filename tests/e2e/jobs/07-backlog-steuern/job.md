# Job 07: Backlog steuern

> Wenn ich Arbeit planen und verteilen will, will ich Features und Tickets anlegen, verschieben und daran Sessions starten.

`describe` je Use Case: `Backlog steuern › <Use Case>`. Bestand und Herkunft der Fälle: testing/48, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht mit `README.md`, die beendete Session „Startseite entwerfen“ (`…0003`).

`ausgangslage.mjs` legt vor jeder Journey neu an:

- **Feature Alpha** unter `.scratch/alpha/` mit `spec.md` (Beschreibung „Erstes Feature.“) und drei Tickets im alten Format ohne Frontmatter: `01-eins.md` (resolved), `02-zwei.md` (ready-for-agent „— mit Kommentar“, blockiert durch #01, Kriterien a und b), `03-drei.md` (needs-info, blockiert durch #09, das es nicht gibt). In der Vorgabe der Spalten: #01 in „Geschlossen“, #02 in „Bereit“, #03 in „Klären“.
- **Einstellungen:** „Nur offene“ aus, Ansicht „Board“, kein gemerkter Bereich der Seitenleiste (`sidebarTabs`). `afterEach` setzt `workflowOpenOnly`, `workflowLayout`, `workflowTicketSession`, `workflowBugSession` und `sidebarTabs` auf den Stand davor zurück (über die App, der Hauptprozess liest `settings.json` nur einmal).
- `afterEach` löscht `docs/features/` und die lokale Workflow-Konfiguration im Profil (`profile/workflow.json`); `afterAll` löscht `.scratch/` und `.minimap/`.

Einzelne Journeys ergänzen: `sessions:` mit der laufenden Session im Frontmatter von `02-zwei.md` (Use Case 8), `.minimap/workflow.json` mit dem ersten Auftrag „langsamer Start“ (`claude --bg` gelingt dann ohne Terminal), eine laufende Session in `agents.json` (der Rahmen `nordlicht()` schreibt sie zurück), `docs/features/gamma/`.

## 1. Backlog überblicken

Datei: `backlog-ueberblicken.e2e.mjs`

- **Auslöser:** „Feature Backlog“ im Ribbon, ein Feature in der Übersicht oder in der Liste der Seitenleiste öffnen, Filter und Ansicht wählen (die Liste der Seitenleiste übernommen aus dem Fall 22d-seitenleiste-listen, app-rahmen/70).
- **Ergebnis:** Die Tickets aus `.scratch/` stehen in ihren Spalten; die Seitenleiste listet die Features mit der Zahl ihrer Tickets und hebt das offene hervor; „Nur offene“ und „Liste“ gelten in jedem Board und stehen in den Einstellungen.
- **Grenzen:** Dateisystem und Dateiwächter (Feature von außen), IPC, `settings.json` im Hauptprozess.

### Journey: Die Tickets aus .scratch stehen in ihren Spalten, und „Nur offene“ und die Liste gelten in jedem Board

1. Umgebung Nordlicht öffnen, „Feature Backlog“ im Ribbon → Zeile Alpha mit „2 offen“, „1 blockiert“, „1 geschlossen“ (README-Bild `workflow-features`); in der Seitenleiste „Alpha, 3 Tickets“, nicht als offen markiert.
2. Feature Alpha öffnen → „Zwei“ in der Spalte „Bereit“.
3. „Nur offene“ einschalten → „2 von 3 Tickets · 1 geschlossen ausgeblendet“.
4. Feature Gamma von außen in `.scratch/` anlegen, „Zurück zu Feature Backlog“ in der Kopfzeile der Seitenleiste → Zeile Gamma.
5. Feature Gamma öffnen → „Nur offene“ ist an.
6. Ansicht „Liste“ wählen → Tabelle „Tickets als Liste“.
7. Alpha in der Seitenleiste öffnen → Alpha als offen markiert (`aria-current`), Gamma nicht; Liste mit #03 und #02, in der Reihenfolge der Spalten, ohne #01.
8. `settings.json` → `workflowOpenOnly: true`, `workflowLayout: "list"`.

## 2. Feature anlegen

Datei: `feature-anlegen.e2e.mjs`

- **Auslöser:** „Neues Feature“ im Feature Backlog, „Anlegen + Feature klären“.
- **Ergebnis:** Ordner mit `spec.md` und dem Ticket „Erstes Konzept“; eine Session klärt das Feature und hängt am Ticket.
- **Grenzen:** Dateisystem, Start im Terminal (nachgebautes `claude --bg` mit Rückfrage), IPC, Fenster (Vollbild und zurück).

### Journey: Das neue Feature liegt mit spec.md und erstem Ticket in .scratch, und eine Session hängt am Ticket

1. Umgebung Nordlicht öffnen, im Feature Backlog „Neues Feature“ → Dialog „Neues Feature“.
2. Name „Beta Ändern“ → „.scratch/beta-aendern/spec.md · issues/“.
3. „Anlegen + Feature klären“ → der Dialog schließt sich.
4. Dem Ordner vertrauen (j), ohne Rückfrage zur laufenden Terminal-Session (ADR 0024) → Session im Vollbild mit dem Chip „Ticket #01 aus Beta Ändern“.
5. Zurück → Board „Beta Ändern“, „Erstes Konzept“ im Eingang.
6. Dateien → `spec.md` mit `title: "Beta Ändern"`, `01-erstes-konzept.md` mit `sessions:`, ohne `stage`.

## 3. Ticket anlegen

Datei: `ticket-anlegen.e2e.mjs`

- **Auslöser:** „Neues Ticket“ im Board, mit Haken „Danach gleich eine Session am Ticket starten“.
- **Ergebnis:** Das Ticket liegt in `issues/` und steht im Eingang; die gestartete Session hängt daran.
- **Grenzen:** Dateisystem, `claude --bg` (nachgebaut), IPC, Fenster (Vollbild und zurück).

### Journey: Das neue Ticket liegt in issues/, und die gestartete Session hängt daran

1. Umgebung Nordlicht öffnen, Board Alpha → Spalte „Eingang“.
2. „Neues Ticket“, Haken für die Session → angehakt.
3. Titel „Direkt“, „Anlegen + Ticket bearbeiten“ → ohne Rückfrage Session im Vollbild mit dem Chip „Ticket #04 aus Alpha“.
4. Zurück → Board mit den Details „#04 Direkt“.
5. → „Direkt“ im Eingang.
6. `04-direkt.md` → `sessions: ["…0009"]`, `needs-triage`, ohne `stage`.

### Abzweig: Scheitert die Verknüpfung am schreibgeschützten Ticket, holt „Erneut verknüpfen“ sie nach

Andere Grenze: Schreibfehler des Dateisystems, dazu der Start im Terminal.

1. Umgebung Nordlicht öffnen, Board Alpha → Spalte „Eingang“.
2. Ticket „Vier“ mit Session anlegen → der Dialog schließt sich.
3. `04-vier.md` schreibschützen, dem Ordner vertrauen → im Kopf der Session „Die Verknüpfung mit Alpha #04 ist gescheitert“.
4. `04-vier.md` → ohne `sessions:`.
5. Schutz aufheben, zurück ins Board → „Erneut verknüpfen“ in den Details.
6. „Erneut verknüpfen“ → `04-vier.md` mit `sessions:`, ohne `stage`.

## 4. Ticket durch die Spalten bewegen

Datei: `ticket-weiterschieben.e2e.mjs`

- **Auslöser:** In den Details eines Tickets Spalte wählen, Kriterien abhaken, „Ticket schließen …“, „Wieder öffnen“.
- **Ergebnis:** Das Ticket steht in der gewählten Spalte; die Datei trägt `stage`, Kriterien und Status, der Rest bleibt.
- **Grenzen:** Dateisystem (Schreiben über eine Temp-Datei), Dateiwächter, IPC.

### Journey: Das Ticket wandert nach „Bauen“, schließt sich und öffnet sich wieder, und die Datei folgt

1. Umgebung Nordlicht öffnen, Board Alpha → „Zwei“ in „Bereit“.
2. Ticket „Zwei“ öffnen → Details mit „mit Kommentar“ (README-Bild `workflow-ticket`).
3. Spalte „Bauen“ wählen → „Zwei“ in „Bauen“.
4. `02-zwei.md` → Frontmatter `stage: build` vorn, der Rest Zeichen für Zeichen unverändert.
5. Kriterien a und b abhaken → „Ticket schließen …“ ist frei.
6. „Ticket schließen …“ → Rückfrage „#02 schließen?“.
7. Schließen bestätigen → „Zwei“ in „Geschlossen“.
8. `02-zwei.md` → `**Status:** resolved`, `resolved_from:`, `- [x] b`.
9. „Wieder öffnen“ → „Zwei“ in „Bauen“.
10. `02-zwei.md` → `**Status:** ready-for-agent — mit Kommentar`, ohne `resolved_from`.

### Abzweig: Ist das Ticket schreibgeschützt, bleibt die Datei, und das Ticket nennt den Grund

Andere Grenze: Schreibfehler des Dateisystems.

1. Umgebung Nordlicht öffnen, Ticket „Zwei“ im Board Alpha → Spalte „Bereit“ gewählt.
2. `02-zwei.md` schreibschützen, Spalte „Nachprüfen“ wählen → „Speichern gescheitert“.
3. → Die Auswahl zeigt wieder „Bereit“.
4. `02-zwei.md` → unverändert, keine `.tmp` daneben.

### Abzweig: Hat sich die Datei von außen geändert, schreibt Minimap nichts und wendet die Änderung auf dem neuen Stand an

Andere Grenze: Änderung von außen über den Dateiwächter. Das Board hält neue Stände dafür an (`minimapHoldWorkflow`).

1. Umgebung Nordlicht öffnen, Ticket „Zwei“ im Board Alpha → Kriterium a offen.
2. `02-zwei.md` von außen ändern, Kriterium a abhaken → „… inzwischen geändert …“.
3. `02-zwei.md` → nur die Änderung von außen.
4. „Auf neuem Stand anwenden“ → `02-zwei.md` mit `- [x] a` und der Änderung von außen.

## 5. Datei an ein Ticket hängen

Datei: `datei-an-ticket-haengen.e2e.mjs`

- **Auslöser:** Eine Datei aus dem Explorer auf die Dateireferenzen eines Tickets ziehen oder einen Pfad eingeben.
- **Ergebnis:** Die Datei steht unter `references:` im Ticket und öffnet sich aus dem Ticket in der Vorschau.
- **Grenzen:** Ziehen im Fenster, Dateisystem, IPC, Vorschau.

### Journey: README.md hängt als Referenz am Ticket und öffnet sich in der Vorschau

1. Umgebung Nordlicht öffnen, Board Alpha, Bereich „Dateien“ im Ribbon → `README.md` im Explorer.
2. Ticket „Zwei“ öffnen → „0 verknüpft“.
3. `README.md` aufs Ticket ziehen → „1 verknüpft“.
4. `02-zwei.md` → `references: ["README.md"]`.
5. „Pfad eingeben …“, `docs/fehlt.md` hinzufügen → die Referenz trägt „fehlt“.
6. Referenz `docs/fehlt.md` entfernen → `02-zwei.md` wieder nur mit `README.md`.
7. Referenz `README.md` öffnen → Vorschau der Datei.

## 6. Session an einem Ticket starten

Datei: `session-am-ticket-starten.e2e.mjs`

- **Auslöser:** Start oder „Vorlage wählen …“ an der Karte eines Tickets.
- **Ergebnis:** Eine Session läuft am Ticket, das Ticket rückt in die Zielspalte; läuft schon eine, führt die Rückfrage zu ihr. Zurück führt ins Board.
- **Grenzen:** `claude --bg` und `claude agents` (nachgebaut), Dateisystem, IPC, Fenster (Vollbild und zurück).

### Journey: Die Session startet mit eigenem Auftrag am Ticket, und das Ticket rückt nach „Bauen“

1. Umgebung Nordlicht öffnen, Board Alpha → „Zwei“ in „Bereit“.
2. An „Zwei“ „Vorlage wählen …“ → „Session mit Vorlage starten“, „Für #02 Zwei“.
3. Den Auftrag durch „langsamer Start“ ersetzen → im Feld „Prompt“.
4. „Session starten“ → ohne Rückfrage Session im Vollbild mit dem Chip „Ticket #02 aus Alpha“.
5. Zurück → Board Alpha, nicht das Raster (workflow-board/38).
6. → „Zwei“ in „Bauen“.
7. `02-zwei.md` → `sessions: ["…0009"]` und `stage: build`.

### Abzweig: Läuft schon eine Session am Ticket, führt die Rückfrage zu ihr und Zurück wieder ins Board

Andere Grenze: eine Session von außen (`claude agents`) und ihr Zustand nach fünf Sekunden.

1. Session „Startseite entwerfen“ im Hintergrund an #02 hängen, Board Alpha öffnen → „frei“ an „Zwei“.
2. Session an „Zwei“ starten → Rückfrage „#02 hat schon eine laufende Session“, Fokus auf „Zur Session wechseln“.
3. „Zur Session wechseln“ → Session im Vollbild mit dem Chip „Ticket #02 aus Alpha“.
4. Zurück → Board Alpha.
5. `02-zwei.md` → unverändert, keine zweite Session.

## 7. Workflow einrichten

Datei: `workflow-einrichten.e2e.mjs`

- **Auslöser:** „Workflow konfigurieren“ im Feature Backlog öffnet Einstellungen › Workflow › Board (app-rahmen/90): Basisordner und Spalten ändern; ohne Speichern gilt die Änderung kurz danach.
- **Ergebnis:** Das Feature Backlog liest Features aus dem neuen Basisordner, die Spalte trägt den neuen Namen, auch nach dem Wiederöffnen der Umgebung.
- **Grenzen:** Dateisystem (Basisordner, Konfiguration im Profil), IPC, Fenster schließen und wieder öffnen.

### Journey: Tickets aus dem eigenen Basisordner stehen in der umbenannten Spalte, auch nach dem Wiederöffnen

1. `docs/features/gamma/issues/01-g.md` (claimed) anlegen, Umgebung Nordlicht öffnen, „Workflow konfigurieren“ → Abschnitt „Workflow / Board“ der Seite Einstellungen.
2. Basisordner `docs/features`, Enter → „Ordner gefunden.“.
3. Spalte 4 in „Umsetzen“ umbenennen → im Feld.
4. Ohne Speichern → `profile/workflow.json` mit `docs/features` und „Umsetzen“.
5. Feature Backlog im Ribbon → Zeile Gamma.
6. Feature Gamma öffnen → „G“ in „Umsetzen“.
7. Fenster schließen, Nordlicht wieder öffnen, Board Gamma → „G“ in „Umsetzen“.
8. `profile/workflow.json` → `docs/features`.

## 8. Ticket aus dem Session-Baum öffnen

Datei: `ticket-aus-dem-session-baum-oeffnen.e2e.mjs` (übernommen von testing/54, Fall 22b-b aus dem alten Fall 22b-session-baum-menue)

- **Auslöser:** Im Session-Baum (Bereich „Sessions“) Klick auf den Titel eines Tickets, „Ticket öffnen“ im Menü des Tickets oder seiner Session.
- **Ergebnis:** Das Board des Features zeigt die Details des Tickets.
- **Grenzen:** Dateisystem und Dateiwächter (`sessions:` im Ticket unter `.scratch/`), Sessions aus dem Hauptprozess, Menü „Gehe zu“ im Hauptprozess.

### Journey: Titel und „Ticket öffnen“ führen aus dem Session-Baum zu den Details des Tickets im Board

1. `02-zwei.md` nennt die laufende Session „Dateiliste überarbeiten“, Umgebung Nordlicht öffnen, Bereich „Sessions“ → Überschrift „Alpha › 02 Zwei“ im Baum.
2. Titel der Überschrift anklicken → Board Alpha mit den Details „#02 Zwei“; das Ribbon zeigt den Bereich Feature Backlog.
3. **Gehe zu › Zurück zu den Sessions** → der Baum steht wieder da, die Überschrift bleibt aufgeklappt.
4. Rechtsklick auf die Überschrift → Menü „Ticket öffnen“, „Neue Session hier starten“, „Zuklappen“.
5. „Ticket öffnen“ → die Details „#02 Zwei“.
6. Zurück zu den Sessions, Rechtsklick auf die Session → „Ticket öffnen“ im Menü.
7. „Ticket öffnen“ → die Details „#02 Zwei“.

## 9. Tickets ohne Klick starten lassen

Datei: `tickets-ohne-klick-starten.e2e.mjs` (übernommen von testing/58, Fälle aus `30-autopilot-start`, `31-autopilot-waechter`, `32-autopilot-dialog`)

- **Auslöser:** „Autopilot“ im Kopf von „Sessions“, „Einschalten“; oder die Umgebung öffnen, während der Autopilot für sie an ist.
- **Ergebnis:** Der Autopilot holt das abholbare Ticket aus „Bereit“: eine Session im neuen Worktree `alpha-02`, ihre Kachel trägt „automatisch“, `stage` und `sessions:` stehen nur in der Kopie im Worktree.
- **Grenzen:** App-Daten im Hauptprozess (`autopilot.json`, `autopilot-runs.json`), git (nachgebaut, `git-antworten.json`), `claude --bg` (nachgebaut, Vorlage „Autopilot-Ersatz“ des Einstiegs `auto-ticket` in `.minimap/templates/`), Dateisystem, IPC.

`useAutopilot()` aus `ausgangslage.mjs` markiert Alpha mit `autopilot: true` in seiner `spec.md` (always-on-agents/20: Der Wächter holt nur Tickets markierter Features), legt Antworten von git und die Vorlage an; `afterEach` schaltet den Autopilot über die App aus und löscht App-Daten, Antworten, Worktrees und Sessions aus `agents.json`.

### Journey: Eingeschaltet holt der Autopilot „Zwei“ aus „Bereit“ in einen eigenen Worktree

1. Umgebung Nordlicht öffnen → Knopf „Autopilot aus“.
2. „Autopilot aus“ → Dialog „Autopilot“.
3. „Einschalten“ → `autopilot.json` mit `on: true`.
4. → „Zwei“ unter „In Arbeit“.
5. Dateien → die Kopie im Worktree mit `stage: build` und der Session, `02-zwei.md` im Hauptordner unverändert.
6. „Ausschalten“ → `autopilot.json` mit `on: false`.
7. „Schließen“ → Knopf „Autopilot aus“.
8. → Die Kachel „#02 Zwei“ nennt „Worktree alpha-02“ und „automatisch“.

### Abzweig: Ist der Autopilot an, holt schon das Öffnen der Umgebung das Ticket, und der Verlauf hält den Lauf fest

Andere Grenze: der gespeicherte Schalter in den App-Daten, gelesen beim Öffnen der Umgebung, und der Verlauf `autopilot-runs.json`.

1. `autopilot.json` mit `on: true` für Nordlicht, Umgebung Nordlicht öffnen → die Kachel „#02 Zwei“ nennt „Worktree alpha-02“.
2. → die Kopie im Worktree mit `stage: build` und der Session.
3. → `02-zwei.md` im Hauptordner unverändert.
4. `autopilot-runs.json` → ein Lauf für #02 mit der Session, „läuft“.

### Abzweig: Ein Lauf über der Zeitgrenze wird gestoppt und wartet unter „Hängengeblieben“ auf „Erneut starten“

Andere Grenze: `claude stop` durch den Wächter (laufgrenzen/05). `autopilotRunOverLimit()` baut einen Lauf nach, der seit drei Stunden arbeitet: Worktree, Kopie, Session und Verlauf mit laufender Uhr (`clock`).

1. `autopilot.json` mit `on: true`, Minimap neu starten, Umgebung Nordlicht öffnen → der Knopf „Autopilot · …“ steht da.
2. `autopilot-runs.json` → der Lauf mit `limit-stopped`, `limit: time` und Ende.
3. Dateien → die Kopie im Worktree mit „An Grenze gestoppt: Zeit, 120 Minuten“, `02-zwei.md` im Hauptordner unverändert.
4. Knopf „Autopilot“ → „Zwei“ unter „Hängengeblieben“, „an Grenze gestoppt · Zeit“, „Erneut starten“.

### Abzweig: Am Limit ohne Zeitpunkt wartet der Autopilot über den Neustart, bis „Fortsetzen“ ihn weiterholen lässt

Andere Grenze: das gemerkte Limit des Kontos in `autopilot.json` (mehrere-konten/10). Einen Zeitpunkt und den Wecker prüft `watcher-limit.test.ts`.

1. `autopilot.json` mit `on: true` und `limit` ohne Zeitpunkt, Minimap neu starten, Umgebung Nordlicht öffnen → Knopf „Autopilot · wartet · Limit erreicht“.
2. Knopf → Dialog mit „wartet · Limit erreicht“, „Zwei“ unter „Als Nächstes“, kein Lauf in `autopilot-runs.json`.
3. „Fortsetzen“ → „Zwei“ unter „In Arbeit“, die Kopie im Worktree mit `stage: build` und der Session.

## 10. Anforderungen importieren

Datei: `anforderungen-importieren.e2e.mjs` (workflow-board/62)

- **Auslöser:** „⋯“ in der Kopfzeile des Feature Backlogs, „Anforderungen importieren …“, Quelle im Ordnerdialog des Systems wählen, „Vorschau“, „Importieren“.
- **Ergebnis:** Epics, Features und Tickets aus der Quelle `fixtures/workflow-board/import/quelle/` stehen ohne Neuladen im Feature Backlog und im Board; die Zuordnung ist je Ordner gemerkt.
- **Grenzen:** Ordnerdialog des Systems (ersetzt mit `withDialogs`), Lesen der Quelle außerhalb der Umgebung im Hauptprozess, Dateisystem (`.scratch/`, Konfiguration im Profil), Fortschritt als Ereignis, `settings.json`.

`afterEach` setzt `requirementsImport` mit den übrigen Einstellungen zurück; `.scratch/` legt `beforeEach` neu an, die lokale Konfiguration mit den Epics löscht `afterEach`.

### Journey: Die Anforderungen aus dem gewählten Ordner stehen als Epics, Features und Tickets im Feature Backlog

1. Umgebung Nordlicht öffnen, im Feature Backlog „⋯“ und „Anforderungen importieren …“ → Dialog, „Importieren“ aus.
2. „Ordner wählen …“, im Ordnerdialog die Quelle → „39 Dateien gelesen“, Zeile „PBI“ unter den Typen.
3. „Vorschau“ → „3 Epics“, „7 Features“.
4. „Importieren“ → „n Dateien angelegt“, „3 Epics“.
5. „Zum Feature Backlog“ → der Dialog schließt sich, die Epics „Ausleihe digital“ und „Veranstaltungen“ stehen da.
6. Feature „Online-Verlängerung“ in der Seitenleiste öffnen → Board mit der Karte „PBI-101 Verlängerung im Konto“.
7. Dateien → `spec.md` mit `imported_from`, Ticket `02-…` mit `imported_from` und `## Herkunft`; `settings.json` → `requirementsImport` mit der Zuordnung von „PBI“.

## 11. Kosten überblicken

Datei: `kosten-ueberblicken.e2e.mjs`

- **Auslöser:** „Kosten“ im Kopf der Feature-Liste, Zeitraum „Alles“, „CSV exportieren“ (kosten/06); eine Zeile der Übersicht, eines Features und eines Tickets bis zur Session und mit Alt+← zurück (kosten/07); „Für das Team speichern“ (kosten/09).
- **Ergebnis:** Die Seite „Kosten“ zeigt die Summe (geschätzt und gemeldet), das Feature mit Anteil am Ordner und unter „Teuerste Sessions“ nur die Session mit Verbrauch an ihrem Ticket; die CSV-Datei liegt am gewählten Ort; die Momentaufnahme dieses Rechners liegt unter `.minimap/usage/` im Ordner; die Seiten für Feature, Ticket und Session führen hin und im Verlauf zurück, die Überschrift hat jedes Mal den Fokus.
- **Grenzen:** Transkript auf der Platte (Fixture `fixtures/kosten/transkript-mit-verbrauch.jsonl`, Session `…0061` an #02, mit dem Arbeitsordner Nordlicht als `cwd`), Session-Liste und Kostenbuch im Hauptprozess, Abo und Stand über IPC, Speichern-Dialog des Systems (`host.mockDialog('chooseSaveFile')`), CSV-Datei und `.minimap/usage/e2e-rechner.json` auf der Platte, Verlauf über die Tastatur.

### Journey: Die Kosten des Ordners stehen nach Feature und Session da und landen als CSV auf der Platte

1. Umgebung Nordlicht öffnen, Feature Backlog, „Kosten“ → Überschrift „Kosten“ mit Fokus, „Sessions dieses Rechners“.
2. Zeitraum „Alles“ → „0,07 $ geschätzt“, „0,12 $ gemeldet“, Zeile Alpha mit „100 % des Ordners“.
3. Teuerste Sessions → „Kosten ansehen“ an „#02 · Alpha“, ohne die Sessions der Vorlage ohne Verbrauch.
4. „CSV exportieren“, im Dialog des Systems einen Ort wählen → „CSV gespeichert.“
5. Die Datei: Kopfzeile und eine Zeile der Session mit „#02 Zwei“, ohne `.scratch`.
6. „Für das Team speichern“ → „Für das Team gespeichert unter .minimap/usage/e2e-rechner.json.“; die Datei im Ordner nennt die Session mit #02, ohne Pfade.
7. Zeile „Alpha“ → Seite des Features mit „Feature, jede Session einmal“ und „CSV des Features“, ohne „Preise konfigurieren“; „Zwei“ → Seite des Tickets mit „Ticket öffnen“; „Kosten ansehen“ → Seite der Session mit Kennung, gemeldetem Betrag und Kennzahlen. Dreimal Alt+← → Ticket, Feature, wieder die Übersicht; die Überschrift hat jedes Mal den Fokus.
8. Zurück-Link „Feature Backlog“ → die Übersicht der Features.

`beforeEach` schreibt das Transkript (das Fixture mit `cwd` in jeder Nachricht) und hängt die Session an #02; `afterEach` löscht Transkript, CSV und die Momentaufnahme fürs Team, samt `.minimap/usage/` (oder `.minimap/`), wenn der Test den Ordner angelegt hat. Das Kostenbuch im Profil behält die Summen der Session (so gewollt, kosten/05); nur die Seite „Kosten“ zeigt sie.

## 12. Backlog ordnen

Datei: `backlog-ordnen.e2e.mjs` (workflow-board/61)

- **Auslöser:** eine Epic-Karte im Feature Backlog ziehen.
- **Ergebnis:** Die Karte steht an der neuen Stelle, und die Liste `epics` in `.minimap/workflow.json` hat die neue Reihenfolge.
- **Grenzen:** Ziehen im Fenster (HTML5), IPC, `.minimap/workflow.json` auf der Platte.

### Journey: Die gezogene Reihenfolge der Epics steht in .minimap/workflow.json

1. `.minimap/workflow.json` mit den Epics „Wegenetz“ und „Dorfleben“, Umgebung Nordlicht öffnen, „Feature Backlog“ → Wegenetz vor Dorfleben.
2. „Dorfleben“ auf die obere Hälfte von „Wegenetz“ ziehen → Dorfleben vor Wegenetz.
3. `workflow.json` → `epics` in der neuen Reihenfolge.

## 13. Features dem Autopilot geben

Datei: `features-dem-autopilot-geben.e2e.mjs` (workflow-board/62)

- **Auslöser:** der Schalter „Autopilot“ neben einer Epic-Karte im Feature Backlog.
- **Ergebnis:** Der Schalter ist an, die `spec.md` jedes Features des Epics trägt `autopilot: true`, und im Epic sind die Schalter der Features an.
- **Grenzen:** Klick im Fenster, IPC, die `spec.md` der Features auf der Platte und der Dateiwächter.

### Journey: Der Schalter am Epic markiert alle seine Features in ihrer spec.md

1. `.minimap/workflow.json` mit dem Epic „Wegenetz“, zwei Features mit `epic: wegenetz`, Umgebung Nordlicht öffnen, „Feature Backlog“ → Schalter „Autopilot Wegenetz“ aus.
2. Schalter „Autopilot Wegenetz“ klicken → an.
3. Die `spec.md` beider Features → `autopilot: true`.
4. Epic „Wegenetz“ öffnen → die Schalter „Autopilot Pfade“ und „Autopilot Brücken“ an.

## 14. Ein Inkrement planen

Datei: `inkrement-planen.e2e.mjs`

- **Auslöser:** Im Feature Backlog ein Arbeitspaket anlegen.
- **Ergebnis:** Ein unveröffentlichter Draft auf dem Paket-Branch und nur die bestätigte Teilmenge in der lokalen Autopilot-Auswahl.
- **Grenzen:** Fenster, IPC, Projektbindung einer nachgebildeten Git-Arbeitskopie, PR-Datei und persistierte Auswahl. Der Autopilot bleibt ausgeschaltet.

### Journey: Das Arbeitspaket erhält einen lokalen Draft und merkt nur die gewählten Tickets vor

1. Im Backlog ein Paket beginnen.
2. Alpha als Paket „Lieferung“ speichern und die PR-Datei im zugehörigen Worktree prüfen.
3. Das Paket vormerken und die beiden offenen Tickets in der Auswahl prüfen.
4. Drei abwählen. Nur Zwei bleibt vorgemerkt. Kein Lauf hat begonnen.

## 15. Release anlegen

Datei: `release-anlegen.e2e.mjs`

- **Auslöser:** Im Feature Backlog zu „Releases“ wechseln und „Neues Release …“ wählen, danach ein Feature im Backlog daneben einplanen, auf der Bahn „Neues Ticket …“ und auf der Seite „Veröffentlichen …“ wählen.
- **Ergebnis:** Das Release steht als Bahn mit dem Feature und seinem Fortschritt da, und `.scratch/releases/plan/<version>.md` liegt im Ordner; veröffentlicht nennt sie die ausgelieferten Tickets.
- **Grenzen:** IPC, Dateisystem (Ordner und Datei neu) und der Wächter, der die Datei meldet.

### Journey: Das neue Release steht als Bahn da, nimmt ein Feature auf und lässt sich veröffentlichen

1. Umgebung Nordlicht öffnen, im Feature Backlog zu „Releases“ wechseln.
2. „Neues Release …“ mit Version, Name und Zieldatum ausfüllen; der Dialog nennt die Datei.
3. Den Diff der neuen Datei ansehen.
4. „Release anlegen“: Die Bahn erscheint mit Status und Zieldatum.
5. Die Datei liegt im Ordner.
6. Alpha im Backlog über das Menü ⋯ einplanen; geschrieben ist noch nichts.
7. „Neues Ticket …“ ohne Feature: Die Datei liegt unter „Ohne Feature“, die Karte ist ungespeichert.
8. „Speichern …“ zeigt den Diff, „Speichern“ schreibt ihn.
9. Die Bahn zeigt den Fortschritt als Wort.
10. „Veröffentlichen …“ auf der Seite nennt die drei offenen Tickets und das Datum.
11. Der Diff zeigt das erledigte Ticket als ausgeliefert; geschrieben ist noch nichts.
12. „Veröffentlichen“: Die Datei hält den Stand fest, die Seite bietet kein Ändern mehr.

## 16. Backlog aus Azure DevOps abrufen

Datei: `backlog-aus-azure-devops-abrufen.e2e.mjs` (azure-devops/03, 04, 05, 14)

- **Auslöser:** „Azure DevOps“ im Ribbon, „Verbinden“, dann „Abrufen“.
- **Ergebnis:** Jedes offene Work Item liegt als `.minimap/azure-devops/backlog/<id>.md` im Projekt, erledigte sind weg, und von Hand Geändertes bleibt auf Wunsch.
- **Grenzen:** Klick im Fenster, IPC, der Adapter mit einem Prozess an Stelle von `az` (`tests/fakes/azure-cli.mjs`, Antworten in `azure-cli/az.json` im Testprofil), Dateien auf der Platte. Das echte `az` startet nie. `afterEach` trennt die Verbindung und löscht `.minimap/azure-devops/` und die Antworten.

### Journey: Die Dateien folgen den offenen Work Items, von Hand Geändertes bleibt

1. Umgebung Nordlicht öffnen, „Azure DevOps“ im Ribbon → Formular mit „Verbinden“.
2. Organisation und Projekt eintragen, verbinden, Rückfrage bestätigen → „Noch nicht abgerufen“.
3. „Abrufen“ → „2 offen“; 8 steht unter 7, mit Typ und Status als Wort.
4. `7.md` und `8.md` liegen im Projekt, mit Herkunft, als Markdown und ohne Mailadresse; `az` bekam nur lesende Aufrufe. Das Team „Portal“ wählen → „1 offen“, 7 steht als „Nicht im Team“ darüber; „Alle“ → „2 offen“, ohne Aufruf von `az`.
5. `7.md` außerhalb ergänzen → die Liste nennt sie „Von Hand geändert“, ohne Abruf.
6. Nach „Import“ filtern, mit den Tasten zu 8, Enter → `8.md` ist offen; „Zurück“ → der Fokus steht wieder auf 8.
7. „Abrufen“, dann „Abbrechen“ → „Abruf abgebrochen“; `az` ist beendet, und keine Datei ist geändert.
8. In Azure DevOps ist 7 umbenannt, 8 erledigt und 9 neu. „Abrufen“ → Rückfrage nennt `7.md`.
9. „Behalten“ → „Stehen gelassen“ nennt `7.md`; sie ist unverändert, `8.md` ist weg, `9.md` da.
10. Noch einmal „Abrufen“ → keine Frage zum selben Stand, `7.md` bleibt und ist weiter genannt.

## Projektbezug im Studio nachlesen

Auf der Projektkarte führt eine verknüpfte Aufgabe zur Regel im Produktmodell. Der Rückweg erhält die Auswahl. Eine Aufgabe ohne Bezug bleibt ohne Schreibwirkung auf der Karte.

### Journey: Eine Regel über Feature und Ticket öffnen und zur Auswahl zurückkehren

1. Über das Ribbon die Projektkarte öffnen und Alpha auswählen.
2. Der Verknüpfung ins Studio folgen und zum Feature zurückkehren.
3. In der Nahansicht die gleiche Regel am Ticket öffnen und die Auswahl wiederherstellen.
4. Zu einer Aufgabe ohne Bezug wechseln und prüfen, dass die Dateien unverändert sind.
