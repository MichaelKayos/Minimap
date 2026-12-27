# Job 14: Abläufe für Agenten entwerfen

> Wenn Agenten eine Arbeit immer gleich erledigen sollen, will ich den Ablauf einmal entwerfen, durchspielen und freigeben, damit jeder Lauf ihm folgt.

`describe` je Use Case: `Abläufe für Agenten entwerfen › <Use Case>`. Bestand und Herkunft der Fälle: testing/57, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht ohne `.minimap/workflows/`.

`ausgangslage.mjs` löscht `.minimap/workflows/` vor und nach jeder Journey, mit allem, was sie dort von außen oder über die App angelegt hat (Entwurf, veröffentlichte Fassung), und stellt die Seitenleiste wieder auf „Dateien“. `placeApproval()` legt den Ablauf „E2E Review“ aus `fixtures/workflows/human-approval.bpmn` von außen an: Start, die Aufgabe „Review“ für einen Menschen mit Abschluss „Bestätigung“, Ende.

Was im Profil der App bleibt: das Journal der Läufe (`workflow-runs.json`). Ein abgeschlossener Lauf stört keine andere Journey.

## 1. Ablauf entwerfen und durchspielen

Datei: `ablauf-entwerfen-und-durchspielen.e2e.mjs`

- **Auslöser:** „Neuer Workflow“ auf der Seite Workflows, Elemente aus der Palette anfügen, „Speichern“, dann „Simulieren“ mit „Schritt“ und „Überarbeiten“.
- **Ergebnis:** Der Ablauf liegt als BPMN unter `.minimap/workflows/`; die Simulation spielt ihn mit Testdaten durch und schreibt nichts in die Datei.
- **Grenzen:** Dialog und Zeichenfläche im Fenster, IPC, Dateisystem.

### Journey: Der neue Ablauf liegt als BPMN im Projekt, und die Simulation lässt die Datei unverändert

1. Umgebung Nordlicht öffnen, Workflows im Ribbon, „Neuer Workflow“ → Dialog „Neuer Workflow“.
2. Name „E2E-Revision“, „Entwurf anlegen“ → Überschrift „E2E-Revision“.
3. „Start“ aus der Palette → „Element anfügen“ im Inspektor.
4. Prompt anfügen, Abschluss „Bestätigung“ → Sequenzfluss Start → Prompt, Haken gesetzt.
5. Aufgabe für einen Menschen anfügen, Abschluss „Bestätigung“ → Sequenzfluss Prompt → Mensch, Haken gesetzt.
6. Ende anfügen → Sequenzfluss Mensch → Ende.
7. „Speichern“ → „Speichern“ gesperrt, „Veröffentlichen“ frei.
8. `.minimap/workflows/E2E-Revision.bpmn` → Start, Prompt und `userTask` mit Abschluss `confirmation`, Ende, drei Sequenzflüsse.
9. „Simulieren“ → „Prompt · Läuft“ unter den aktiven Aufgaben.
10. „Schritt“ → „Mensch · Läuft“.
11. „Überarbeiten · Prompt“ → „Revision 1“, wieder „Prompt · Läuft“.
12. „Entwurf“ → die Datei ist Zeichen für Zeichen unverändert.

## 2. Ablauf freigeben und ausführen

Datei: `ablauf-freigeben-und-ausfuehren.e2e.mjs`

- **Auslöser:** Ein Ablauf liegt in `.minimap/workflows/`; „Veröffentlichen“, „Lauf starten“ mit Freigabe der Rechte, im Laufmonitor die Entscheidung des Menschen abgeben.
- **Ergebnis:** Die veröffentlichte Fassung liegt unveränderlich neben dem Entwurf; der Lauf folgt ihr, wartet auf die Bestätigung und schließt danach ab, mit Laufbericht und Eintrag im Journal.
- **Grenzen:** Dateisystem (Ablauf von außen, veröffentlichte Fassung), IPC, Ablaufsteuerung im Hauptprozess, Journal der Läufe im Profil.

### Journey: Die veröffentlichte Fassung liegt im Projekt, und der Lauf schließt nach der Bestätigung im Monitor ab

1. „E2E Review“ von außen anlegen, Umgebung Nordlicht öffnen, Workflows im Ribbon → Karte „E2E Review“ als Entwurf.
2. Entwurf öffnen → Überschrift „E2E Review“.
3. „Veröffentlichen“ → Dialog mit Zielfassung „v1“.
4. Im Dialog „Veröffentlichen“ → „Lauf starten“, der Dialog ist zu.
5. `.minimap/workflows/` → genau eine `*.published.bpmn` mit `E2E_Human_Approval`.
6. „Lauf starten“ → „Freigeben und starten“ gesperrt.
7. Recht „Mensch · …“ ankreuzen, „Freigeben und starten“ → die Laufwache wartet auf Freigabe. Das Journal zeigt den angehaltenen Lauf. „laufwache für diesen Lauf freigeben“ → Laufmonitor „Wartet“ auf die menschliche Entscheidung.
8. „Bestätigen“ wählen, Nachweis eintragen → „Entscheidung abgeben“ frei.
9. „Entscheidung abgeben“ → „Abgeschlossen“.
10. → Laufbericht als JSON und Markdown zum Herunterladen.
11. `workflow-runs.json` im Profil → der Lauf von `E2E_Human_Approval` mit dem Nachweis.

## 3. Ablauf als Skill speichern

Datei: `ablauf-als-skill-speichern.e2e.mjs` (workflows/32)

- **Auslöser:** Im Menü der neuesten veröffentlichten Fassung „Als Skill speichern …“, Ziele wählen, Diff ansehen, „Speichern“; nach einer neuen Fassung „Skill aktualisieren …“.
- **Ergebnis:** Der Skill liegt unter `.claude/skills/e2e-review/` und `.agents/skills/e2e-review/` mit dem Marker der Fassung; die Zeile zeigt den Zustand als Wort (*aktuell*, *veraltet*).
- **Grenzen:** Dialog im Fenster, IPC, Skill-Ordner im Projekt.

`ausgangslage.mjs` entfernt vor und nach jeder Journey nur `e2e-review` in beiden Zielen und danach die Ordner `skills/`, `.claude/` und `.agents/`, wenn sie leer sind.

### Journey: Der Skill liegt in beiden Zielen, wird nach einer neuen Fassung veraltet und nach dem Diff aktuell

1. „E2E Review“ von außen anlegen, Nordlicht öffnen, Workflows, „v1“ veröffentlichen, „Zurück zu Workflows“ → Karte „E2E Review“ in Fassung v1.
2. „Weitere Aktionen · E2E Review · v1“ → „Als Skill speichern …“, kein „Skill aktualisieren …“.
3. „Als Skill speichern …“ → Dialog mit Fokus auf „Deutsch“, „nicht eingerichtet“ und dem Diff von `SKILL.md`.
4. Beide Ziele ankreuzen, „Speichern“ → Dialog zu, Fokus wieder auf dem Menüknopf.
5. → Zeile „Skill · aktuell“; beide `SKILL.md` tragen `minimap-version: "v1"`.
6. „v2“ veröffentlichen → Zeile der Fassung v2 „Skill · veraltet“.
7. „Weitere Aktionen · E2E Review · v2“ → „Skill entfernen …“ und „Skill aktualisieren …“.
8. „Skill aktualisieren …“ → „veraltet · installiert v1“, Diff mit `minimap-version: "v2"`, beide Ziele angekreuzt.
9. „Aktualisieren“ → Zeile „Skill · aktuell“; beide `SKILL.md` tragen `minimap-version: "v2"`.

## 4. Ablauf startet auf einen Commit

Datei: `ablauf-startet-auf-einen-commit.e2e.mjs` (architecture/133)

- **Auslöser:** Ein veröffentlichter Ablauf mit dem Startauslöser „Neuer Git-Stand“, „Automatik“ und „Lokal aktivieren“, danach Commits von außen, einer davon bei geschlossener App.
- **Ergebnis:** Ohne Aktivierung startet ein Commit nichts. Aktiviert startet jeder Commit genau einen Lauf, auch einer bei geschlossener App nach dem nächsten Öffnen (Vergleich mit dem Stempel), ohne zweiten aus dem Nachlesen. Eine Erweiterung hört `git.head-moved`, `workflow.run-started` und `workflow.run-ended`.
- **Grenzen:** Wächter des Checkouts (`git status`, nachgebaut aus `git-antworten.json`), Auslöser und Laufjournal im Hauptprozess, Aktivierung im Profil (`workflow-triggers.json`), Erweiterungs-Host mit dem Haupt-Teil der Probe (`fixtures/erweiterungen/workflow-probe`, schreibt ins Protokoll `main.log`), Neustart der App.

`useCommitTrigger()` aus `ausgangslage.mjs` macht Nordlicht zum Repo auf `main` (`.git/HEAD`, Antworten von git), legt „E2E Git-Review“ aus `fixtures/workflows/git-commit-review.bpmn` (Start auf neuen Git-Stand, Aufgabe „Review“ für einen Menschen, Ende) und die Probe in die Nutzerdaten. `afterEach` löscht Aktivierung, Probe, Repo und Antworten und stellt die Inbox im Profil zurück. Die beiden Läufe bleiben abgeschlossen im Journal. Ein Commit im Terminal ist hier ein Commit von außen: Im E2E fehlt git im Terminal; der Wächter sieht beides gleich.

### Journey: Ein Commit startet den lokal aktivierten Ablauf genau einmal, auch bei geschlossener App, und die Probe hört Beginn und Ende

1. Nordlicht als Repo, „E2E Git-Review“ und die Probe von außen, Nordlicht öffnen, Workflows im Ribbon → Karte „E2E Git-Review“ als Entwurf, die Probe meldet „bereit“.
2. Entwurf öffnen, „Veröffentlichen“ bestätigen → „Automatik · Nicht aktiviert“.
3. Commit von außen → die Probe hört `git.head-moved` zu ihm; im Journal kein Lauf, die Probe hört keinen Beginn.
4. „Automatik · Nicht aktiviert“, Recht „Mensch · …“ ankreuzen, „Lokal aktivieren“ → „Automatik · Aktiv“.
5. Commit von außen → genau ein Lauf im Journal; die Probe hört `workflow.run-started` für ihn.
6. „Zurück zu Workflows“, „Läufe“, den wartenden Lauf öffnen → „Wartet“.
7. „Bestätigen“, Nachweis, „Entscheidung abgeben“ → „Abgeschlossen“; die Probe hört `workflow.run-ended` mit `completed`.
8. Dateien in der Seitenleiste, Minimap beenden, Commit bei geschlossener App, Minimap starten, Nordlicht öffnen → ein zweiter Lauf im Journal.
9. → Die Aktivierung hat den Commit als Stempel, nach dem längsten Abstand der Blicke des Wächters bleibt es bei zwei Läufen, die Aktivierung ist aktiv.
10. Workflows, „Läufe“, den wartenden Lauf öffnen und bestätigen → im Journal zwei abgeschlossene Läufe, je Commit einer.

## 5. Autopilot einrichten

Datei: `autopilot-einrichten.e2e.mjs` (workflows/76)

- **Auslöser:** Im Reiter „Autopiloten“ der Seite Workflows „Eigener Workflow“, Name und veröffentlichten Ablauf wählen, oder eine Vorlage einrichten, „Einschalten“; danach der Schalter der Zeile und „Entfernen“ im Dialog.
- **Ergebnis:** Ein eigener Ablauf mit Auslöser liegt veröffentlicht im Projekt und ist lokal aktiviert. Der Schalter nimmt nur diese Aktivierung heraus und setzt sie nach dem Blick auf die Rechte wieder ein. Entfernen schaltet aus und archiviert den Entwurf.
- **Grenzen:** Dialog im Fenster, IPC, Dateisystem, Aktivierung im Profil (`workflow-triggers.json`).

`useActivations()` aus `ausgangslage.mjs` löscht nach der Journey die Aktivierungen.

### Journey: Ein eigener Autopilot ist eingeschaltet, geht aus und wieder an und ist nach dem Entfernen archiviert

1. „E2E Review“ von außen, Nordlicht öffnen, Workflows, den Entwurf veröffentlichen, zurück zur Bibliothek.
2. Reiter „Autopiloten“ → nur „Ticket-Autopilot“ in der Liste.
3. „Eigener Workflow“, Name „E2E Wache“, Workflow „E2E Review“ → „Darf ohne Rückfrage“ mit dem Recht des Schritts; im Profil keine Aktivierung.
4. „Einschalten“ → Zeile „E2E Wache“ „wartet“; im Projekt `E2E Wache.bpmn` und eine zweite Fassung, im Profil eine aktive Aktivierung.
5. Schalter der Zeile → „aus“, im Profil keine Aktivierung.
6. Schalter der Zeile → Dialog mit den Rechten, „Einschalten“ → „wartet“, wieder eine Aktivierung.
7. Zeile öffnen, „Entfernen“ → Zeile weg, keine Aktivierung, der Entwurf ist archiviert.

### Journey: Aus dem leeren Zustand ist eine Vorlage mit zwei Klicks eingeschaltet

Die Vorlage bringt die Erweiterung Pull Requests mit, den Anbieter der Fake Claude.

1. Nordlicht ohne Abläufe öffnen, Workflows, Reiter „Autopiloten“ → Vorlage „Umsetzen“, keine Fassung im Projekt.
2. „Umsetzen einrichten“ → „Fertig, wenn“ mit „CI grün“ und „Darf ohne Rückfrage“ mit den Rechten; im Profil keine Aktivierung.
3. „Einschalten“ → Zeile „Umsetzen“ „wartet“; im Projekt `Umsetzen.bpmn` und eine Fassung, im Profil eine aktive Aktivierung.
4. Zeile öffnen, „Entfernen“ → Zeile weg, keine Aktivierung, der Entwurf ist archiviert.

## 6. Feature Vorrang geben

Datei: `feature-vorrang-geben.e2e.mjs` (workflows/87, workflows/90)

- **Auslöser:** Im Feature Backlog „Als Fastlane markieren“ am Feature; im Stapel unter „Autopiloten“ der Schalter „Fastlane“.
- **Ergebnis:** Die `spec.md` des Features trägt `fastlane: true`; das Feature steht mit seinem Lauf im Stapel des Rechners. Der Schalter nimmt beides zurück.
- **Grenzen:** Menü im Fenster, IPC, `spec.md` auf der Platte und ihr Wächter, Durchsicht der Fastlane im Hauptprozess.

`useTicketReview()` aus `ausgangslage.mjs` legt das Feature „Wegenetz“ mit einem Ticket und „E2E Ticket-Review“ aus `fixtures/workflows/ticket-review.bpmn` an (Start, sobald dieses Ticket „ready-for-agent“ wird, Aufgabe „Review“ für einen Menschen, Ende); `afterEach` löscht das Feature, `useActivations()` die Aktivierung. Der Lauf bleibt abgeschlossen im Journal.

Kein Fall hier: einen Anspruch freigeben. Ihn trägt ein Pull Request auf GitHub, und im E2E gibt es kein GitHub; Rückfrage, Fokus und Fehler prüfen die Komponententests `tests/unit/renderer/src/components/pull-requests/PrStack.test.ts` und `PrClaim.test.ts`, den Schreibweg `tests/unit/main/pull-requests/`. Ebenso fehlt die Fastlane an einem Pull Request. Den Rechner umbenennen ist kein eigener Weg, sondern ein Feld im Stapel (Komponententest `PrStack.test.ts`).

### Journey: Ein Feature mit Fastlane steht mit seinem Lauf im Stapel, und seine spec.md trägt die Markierung

1. Feature „Wegenetz“ und „E2E Ticket-Review“ von außen, Nordlicht öffnen, Workflows, den Entwurf veröffentlichen.
2. „Automatik · Nicht aktiviert“, Recht „Mensch · …“ ankreuzen, „Lokal aktivieren“ → „Automatik · Aktiv“.
3. Ticket von außen auf „ready-for-agent“ setzen → ein Lauf im Journal.
4. Feature Backlog, „Aktionen für Wegenetz“, „Als Fastlane markieren“ → „Fastlane“ in der Zeile.
5. `spec.md` → `fastlane: true`, der übrige Text bleibt.
6. Workflows, Reiter „Autopiloten“ → im Stapel „Wegenetz“ mit „braucht dich“, Schalter „Fastlane“ an.
7. Schalter aus → die Zeile ist weg, die `spec.md` ohne `fastlane`.
8. Den wartenden Lauf aus „Läufe“ bestätigen → „Abgeschlossen“.

## 7. Vorschlag einschalten

Datei: `vorschlag-einschalten.e2e.mjs` (workflows/78)

- **Auslöser:** Ein Agent ruft `autopilots_propose` am MCP-Endpunkt auf; im Reiter „Autopiloten“ „Prüfen“ am Vorschlag, „Einschalten“.
- **Ergebnis:** Vorher steht nur der Vorschlag in der Liste, danach liegt der Ablauf veröffentlicht im Projekt und ist lokal aktiviert.
- **Grenzen:** HTTP-Endpunkt und Token, Anfrage im Fenster, IPC, Dateisystem, Aktivierung im Profil.

Der Agent ist ein MCP-Client aus dem Testprozess (`callAsClient()` in `support/mcp-endpoint.mjs`).

### Journey: Der Vorschlag eines Agenten wirkt erst, nachdem ein Mensch ihn eingeschaltet hat

1. Nordlicht öffnen, Endpunkt starten, Client-Token „E2E-Agent“; der Agent schlägt vor → `access-pending`, er fragt im Fenster an.
2. „Erteilen“, der Agent schlägt „E2E Abnahme“ aus der Vorlage „Umsetzen“ vor → angenommen, im Profil keine Aktivierung.
3. Workflows, Reiter „Autopiloten“ → „Vorschlag von E2E-Agent“ in der Liste, keine Fassung im Projekt.
4. „Prüfen“ → Dialog mit dem Namen des Agenten und den Rechten; „Einschalten“ → „wartet“, eine Fassung, eine aktive Aktivierung.
