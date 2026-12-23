---
stage: verify
---
# 33: Klärung: Autopilot als Erweiterung?

**What to build:** Messen, wie eng der Autopilot an Sessions, Workflow und Worktrees hängt, und entscheiden lassen, ob er eine Kern-Erweiterung wird, welche Fähigkeiten oder Funktionen der API er dafür bräuchte und was dagegen spricht. Ergebnis ist eine Notiz, kein Umbau. Abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 8).

**Type:** research

**Blocked by:** 26

**Status:** ready-for-agent

Plan: [spec.md](../spec.md) (Q6, Q11, Q21, Q29), [26](26-faehigkeiten-statt-einzel-haken.md), Bereich `.scratch/always-on-agents/`, Vorbild für Form und Ablage: [Spike 02](02-spike-registries-aus-einer-liste.md) mit Ergebnis [research/spike-02.md](../research/spike-02.md).

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. Typ `research` wie Spike 02. Den Typ `spike` kennt der Tracker nicht (`docs/agents/issue-tracker.md`, Abschnitt Ticket).
2. Ausgangslage am Code:
   - fallow-Zone `autopilot` darf `sessions` und `workflow` importieren (`.fallowrc.main.jsonc:124`).
   - Verdrahtung: `routeAutopilot` in `src/main/ipc/routes/all.ts:402`, `autopilotWiring` in `src/main/app/compose.ts:51, 273-274` (Aufruf in Zeile 274), Feld `autopilot` in `RouteDependencies` (`all.ts:199-200`).
   - Etwa 46 Dateien unter `src/` mit „autopilot“ im Pfad.
3. Der wichtigste Widerspruch vorab: Der Autopilot startet Sessions ohne Klick (always-on-agents/03). Die API v1 startet eine Session nur über den Ablauf „Neue Session“, in dem der Nutzer startet (Q21, `SessionsApi.start`, `src/shared/extension-api/api.ts:99-106`). Eine Kern-Erweiterung Autopilot bräuchte also eine Fähigkeit oder Funktion, die die API v1 bewusst nicht hat. Q11 nennt den Autopilot weder als optional noch als festen Kern.
4. Die Klärung wägt drei Antworten ab:
   - (a) Autopilot wird Kern-Erweiterung mit einer Fähigkeit des Kerns „Session ohne Klick starten“, die nur Kern-Erweiterungen bekommen (bricht Q1/Q8 an einer Stelle, bewusst);
   - (b) Autopilot wird Kern-Erweiterung, die Sessions über den Ablauf „Neue Session“ des Kerns startet, mit vorheriger Zustimmung je Ordner als Teil des Ablaufs;
   - (c) Autopilot bleibt fester Kern; Q11 nennt ihn dann ausdrücklich.
   **Entschieden (Nutzer, 2026-12-18):** Die Klärung prüft zuerst (b), weil es Q1 hält; fällt die Messung schlecht aus, empfiehlt sie (c). (a) wird nicht verfolgt. Welche Antwort gilt, entscheidet der Nutzer nach der Notiz.
5. Antwort auf die Notiz ([research/spike-33.md](../research/spike-33.md)). **Entschieden (Nutzer, 2026-12-20):** Variante (c): Der Autopilot bleibt vorerst fester Kern; nach 27, 35 und 38 wird neu entschieden. Kein Umbau in diesem Lauf.
   - Q11 und Stufe 10 der Lieferstufen tragen den Wortlaut aus der Notiz (Nachtrag 2026-12-20 in [spec.md](../spec.md)).
   - Die offenen Fragen 1 bis 3 der Notiz sind damit beantwortet: keine neue Funktion `sessions.startTicket`, kein Umzug von Dialog und Knopf. Die fünf Folgetickets für (b) werden nicht angelegt.
   - Offene Frage 4 (Port `autopilotQuestions` der Inbox ohne Adapter) geht in [40](40-port-autopilot-questions-der-inbox-pruefen-oder-entfernen.md).

## Abnahmekriterien

- [x] Die Notiz `.scratch/erweiterungen/research/spike-33.md` zählt die Kopplung: Importe der Zone `autopilot` in andere Zonen und umgekehrt, Felder in `RouteDependencies` und `AppParts`, Stellen in `compose.ts`, Tests, die ihn kennen. Jede Zahl mit Befehl oder Grep, damit sie sich wiederholen lässt. Prüfweg: Review der Notiz; die Befehle darin laufen und liefern dieselben Zahlen.
- [x] Die Notiz nennt je Abhängigkeit (Sessions, Workflow, Worktrees, Einstellungen, Ereignisse), ob sie über die API v1, eine Fähigkeit aus 26, `uses` auf eine Kern-Erweiterung oder gar nicht abbildbar ist. Prüfweg: Review der Notiz gegen `src/shared/extension-api/api.ts` und `src/shared/capabilities/`.
- [x] Die Notiz empfiehlt nach Entscheidung 4 (b) oder (c), mit Begründung, und nennt die Folgetickets mit Schnitt, oder begründet (c) mit einem Vorschlag für den Wortlaut von Q11. Prüfweg: Review; Antwort des Nutzers unter `## Comments`.

## Plan

Stand 2026-12-18, Planungs-Subagent, am Code geprüft (Branch `worktree-erweiterungen-review-tickets`, vor 19 und 26). Kein Produktionscode, keine Tests. Das Ergebnis ist die Notiz `research/spike-33.md`, aufgebaut wie [spike-02](../research/spike-02.md): Entscheidung oben, dann Messungen, Tabellen und Abweichungen.

Die Pläne von 19 und 26 ändern den Maßstab:
- **19, Offen 1, entschieden (a):** Jede Kern-Erweiterung bekommt neben `api` einen internen Kontext `core` (`@internal`, nur `origin: 'core'`). Das ist eine benannte Ausnahme von Q8, weil keine Kern-Erweiterung mit Q21 allein auskommt; ein Test mit Erlaubnisliste begrenzt die Glieder je Kern-Erweiterung, und das Folgeticket 38 hebt sie in die API. Die Notiz misst darum gegen den Stand nach 19 und 26.
- **26** bringt `src/shared/capabilities/` mit `message-delivery`, `agent-directory` und `worktree-view`, den Mechanismus `capabilities.get/add/standIn` und das Feld `capabilities` in den Daten. Der Ordner existiert heute noch nicht.

### Befunde am Code, die den Plan tragen

Nur zur Orientierung; maßgeblich sind die Zahlen der Notiz am Commit nach 26.

- **Die Kopplung steckt in eingespritzten Teilen, kaum in Importen.**
  - Die Zone `src/main/autopilot/**` importiert `../sessions` einmal und `../workflow` zweimal. Alles Übrige reicht der Zusammenbau als `Pick<…>` herein.
  - Diese Teile stehen in `AutopilotParts`, `SharedParts` und `AutopilotOwners` (`src/main/app/autopilot-parts.ts`), in `UnattendedStartParts` (`src/main/app/unattended-start-parts.ts`) und in `UnattendedStartDependencies` (`src/main/autopilot/unattended-start.ts`).
  - Gefüllt werden sie im Objekt an `autopilotWiring` (`compose.ts:273-293`), unter anderem mit `cli`, `automaticTurns(providers, policy, ownership, own)`, `terminals`, `nativeFolders`, `worktrees.prepare`, `sessions.holdBackground`, `sessions.markAutomatic`, `board.watch.onSnapshot` und `tray.refresh`.
  - Eine reine Zählung der Importe unterschätzt die Kopplung also. Die Notiz zählt die Glieder dieser Typen.
- **Die Zählung über den Namen täuscht.** Die 46 Dateien mit „autopilot“ im Pfad sind nicht alle Teil des Autopilots:
  - Drei gehören der Inbox: `ports/autopilot-questions.ts`, `agent-inbox/autopilot-questions.ts` und `ipc/plugins/inbox/autopilot.ts`.
  - `app/unattended-start-parts.ts` gehört zum Autopilot, trägt den Namen aber nicht.
  - Die Notiz zählt darum über eine feste Liste von Mustern (unten, M0), wie 22 mit `plugin-removal.json`.
- **Kopplung in die Gegenrichtung.** Fremde Dateien, die Eigenes des Autopilots importieren (heute 20):
  - fester Kern: `shared/workflow/builtin-templates.ts` (→ `check-red`), `i18n/de/status.ts` (→ `runs`), `app/tray-parts.ts`, `OverviewTop.vue` (`AutopilotButton`), `stores/dialogs.ts` (`AutopilotTab`), `use-environment-followers.ts`, `contract/index.ts`, `i18n/*/index.ts`, `routes/all.ts`, `app/compose.ts`, `app/app-parts.ts` (`exposeUnattendedStart`);
  - Inbox, also eine optionale Erweiterung: die Fragen aus Läufen des Autopilots (`AutopilotQuestionRuns`, `question-actions.ts`, `attention.ts`, `inbox/parts.ts`, `inbox/resume.ts`).
- **K.-o.-Frage für (b).** `SessionsApi.start` (`src/shared/extension-api/api.ts:99-106`) liefert nur `{ asked: true }` oder `not-open | unknown-template`:
  - Es gibt keine Kennung der Session.
  - Ohne Fenster des Ordners gibt es keinen Start, der Dialog braucht eines.
  - Der Autopilot braucht beides: die Kennung für `markAutomatic`, den Eintrag `sessions:` im Ticket (`link-started.ts`) und die Läufe (`runs-store.ts`); den Start ohne Fenster für always-on-agents/09.
  - Dazu reserviert er einen Ordner mit `reserveAutomaticFolder` (`autopilot-parts.ts`), damit nie zwei Schreiber in einer Session sind.
- **Ereignisse.** Der Wächter hört auf `board.watch.onSnapshot`, `worktrees.onViewsChanged` und `activity.onListed` (Terminal- und native Liste).
  - Q29 hat heute `ticket.created/moved/changed`, `session.status-changed/ended` und `environment.opened/closed` (`src/shared/contract/events/*.ts`).
  - Ein Ereignis für Worktrees gibt es nicht.
- **Keine Zone im Renderer.** `.fallowrc.jsonc` hat keine Zone `autopilot`; nur `.fallowrc.main.jsonc:35-37, 124` kennt sie.

### Dateien

Neu:
- `.scratch/erweiterungen/research/spike-33.md`: die Notiz.

Geändert:
- dieses Ticket: Häkchen, Kommentar und Spalte (Schritt 8).

Kein Code, keine Tests, keine Doku außerhalb von `.scratch/erweiterungen/`. Die Probe in Schritt 6 läuft in einer Wegwerf-Kopie und wird nicht committet.

### Schritte

1. **Stand festhalten.** Commit nach dem Merge von 26 nennen (`git rev-parse --short HEAD`), dazu die Shell (Git Bash) und die Maschine. Die Befehle M0–M8 laufen gegen diesen Commit. Unterscheiden sich die Zahlen von den Befunden oben, gilt die Notiz.
2. **Eigentum festlegen (M0).**
   - Die Liste der Muster des Autopilots in die Notiz schreiben, mit Begründung je Grenzfall (die drei Dateien der Inbox, `unattended-start-parts.ts`).
   - Daraus `own33.txt` bauen; alle weiteren Zählungen lesen sie. (Kriterium 1)
3. **Kopplung zählen (M1–M6).** Für Kriterium 1:
   - Importe in beide Richtungen, getrennt nach Zone `src/main/autopilot`, `src/shared/autopilot` und Renderer; im Renderer ohne Zone der Ordner;
   - Felder in `RouteDependencies` und `AppParts`, Stellen in `compose.ts`;
   - die Glieder der eingespritzten Typen;
   - die Tests, die den Autopilot kennen, nach `unit`, `e2e`, `fakes` und `lint`.
4. **Abbildung je Abhängigkeit (M7).** Eine Tabelle mit einer Zeile je Glied aus Schritt 3, gruppiert nach Sessions, Workflow und Board, Worktrees, Einstellungen und Daten, Ereignisse, Rahmen (Tray, Dialog, Knopf, Folger) und Inbox (Gegenrichtung).
   - Je Zeile genau eine der fünf Klassen:
     - **v1:** Funktion oder Ereignis der API v1, mit Pfad in `api.ts` oder `contract/events/`;
     - **Fähigkeit:** eine aus 26 oder 27, oder eine neue mit Name und Regel;
     - **uses:** Dienst einer Kern-Erweiterung, etwa `worktrees`. Prüfen, was die Erweiterung Worktrees nach 19 wirklich bietet: Heute importiert der Autopilot `Worktrees` aus `../git`, also aus dem Kern, nicht aus der Erweiterung;
     - **nur `core`:** nur über den internen Kontext aus 19;
     - **nicht abbildbar.**
   - Für die Gegenrichtung je Zeile den Beitrag nennen, der sie trägt (`tray`, `followers`, `dialogs`, `statusItems`, `ownSessions`, `keepsAlive`), oder „neuer Haken für eine Erweiterung“. Solche Haken wollte 26 gerade abschaffen. (Kriterium 2)
5. **Den Schnitt von (b) skizzieren.** Welche Teile bleiben im Kern, welche ziehen in die Erweiterung, in Dateien und Zeilen (`wc -l`):
   - Im Kern bleibt mindestens der eigentliche Start (`start-ticket.ts`, `start-files.ts`, `start-selection.ts`, `link-started.ts`, `reserveAutomaticFolder`): Er hält die Invarianten nie zwei Schreiber, `claude --bg` und kein Schreiben in den Hauptordner.
   - Die Erweiterung behält Wächter, Läufe, Einstellungen, Dialog und Knopf.
   - Der Ablauf „Neue Session“ bekommt einen Modus mit vorheriger Zustimmung je Ordner. Ihn als Erweiterung von `SessionsApi.start` beschreiben: Eingabe, Ergebnis mit Kennung und geschlossener Menge von Gründen, Verhalten ohne Fenster, Zustimmung als Zustand des Kerns mit Wort. Er muss Nutzer-Erweiterungen genauso offenstehen (Q1, Q8), sonst ist es (a).
6. **Probe „Entfernen“ als Vergleich (M8, Teil der Notiz; Offen 1, entschieden a).**
   - In einer Wegwerf-Kopie die Dateien aus `own33.txt` und ihre Tests löschen und die Importe in den fremden Dateien entfernen.
   - Dann die drei Typprüfungen laufen lassen und die Dateien mit Fehlern nach eigen und fremd zählen.
   - Vergleichswert aus spike-02: Inbox 12 fremde Dateien unter `src/` und 13 fremde Tests; Systemmonitor 0.
   - Läuft das Skript `plugin-removal.mjs` aus 22 schon, lässt sich ein Eintrag `autopilot` in `plugin-removal.json` nur in der Kopie probieren: Der Autopilot steht nicht in `corePlugins`, das Skript braucht dann `--files own33.txt` oder Handarbeit.
   - Unter Windows vor `git worktree remove` die `node_modules`-Junction mit `rmdir` lösen.
7. **Notiz schreiben.** Sie beantwortet die Fragen F1–F8 (unten) und entscheidet nach den Kriterien E1–E5.
   - **Bei (b):** Folgetickets mit Schnitt, etwa:
     - „Start mit Zustimmung im Ablauf ‚Neue Session‘ (API v1.x)“;
     - „Ereignis `worktree.*` oder Fähigkeit“;
     - „Autopilot als Kern-Erweiterung (Daten, Teile, Zone im Renderer)“;
     - „Fragen der Läufe in der Inbox über `uses` oder Fähigkeit“;
     - je mit „Blocked by“ und groben Kriterien.
   - **Bei (c):** einen Wortlaut für Q11 und für die Zeile 11 der Lieferstufen, dazu den Hinweis, ob die Gegenrichtung (Inbox → Autopilot) trotzdem einen Schnitt braucht.

   Erfüllt die Kriterien 2 und 3.
8. **Abschluss.**
   - Häkchen für 1 und 2 nach eigenem Nachrechnen der Befehle; 3 bleibt offen bis zur Antwort des Nutzers.
   - Kommentar unter `## Comments` mit Commit, Empfehlung und Link auf die Notiz.
   - Danach in die Prüfspalte (`AGENTS.md`, „Closing implementation tickets“), nicht `resolved`: Die Antwort gibt der Nutzer.
   - `npm run check` entfällt, weil kein Code geändert ist; das steht im Kommentar. Ebenso `npm run quality:change`.

### Messungen (Prüfbefehle für den Umsetzer)

Alle Befehle in Git Bash im Wurzelordner, gegen den Commit aus Schritt 1. Die Notiz übernimmt sie wörtlich mit ihrer Ausgabe.

- **M0 Eigentum:**
  ```bash
  OWN=(':(glob)src/main/autopilot/**' ':(glob)src/shared/autopilot/**' ':(glob)src/renderer/src/autopilot/**' \
       ':(glob)src/renderer/src/components/autopilot/**' ':(glob)src/renderer/src/components/dialogs/Autopilot*.vue' \
       'src/renderer/src/stores/autopilot.ts' 'src/main/ipc/routes/autopilot.ts' 'src/shared/contract/autopilot.ts' \
       ':(glob)src/shared/i18n/*/autopilot.ts' 'src/main/app/autopilot-parts.ts' 'src/main/app/unattended-start-parts.ts')
  git ls-files -- "${OWN[@]}" > "$TEMP/own33.txt"; wc -l < "$TEMP/own33.txt"     # heute 43
  git ls-files src | grep -i autopilot | grep -vxF -f "$TEMP/own33.txt"           # Name, aber nicht eigen (heute 3, Inbox)
  ```
- **M1 Fremd → eigen** (Gegenrichtung, Kriterium 1 „umgekehrt“):
  ```bash
  git grep -lE "from '[^']*(autopilot|unattended-start-parts)[^']*'" -- src | grep -vxF -f "$TEMP/own33.txt"   # heute 20
  ```
  Je Treffer die importierten Namen (`git grep -nE "from '[^']*autopilot" -- <datei>`) und ob fester Kern oder Erweiterung.
- **M2 Eigen → fremd:**
  ```bash
  git grep -nE "from '\.[^']*'" -- $(cat "$TEMP/own33.txt")
  ```
  Ziele mit Node auf Pfade ab `src/` auflösen (`path.resolve(dirname(datei), ziel)`), nach Zone des Ordners zählen: Funktion im Hauptprozess, `ports`, `shared/<ordner>`, Renderer-Store oder Komponente.
  - Zum Gegenprüfen der Zone im Hauptprozess: `npx fallow architecture --config .fallowrc.main.jsonc` (grün) und `npx fallow guard src/main/autopilot/watcher.ts`.
- **M3 Felder und Stellen:**
  ```bash
  git grep -n -iE 'autopilot|unattended' -- src/main/ipc/routes/all.ts src/main/app/app-parts.ts src/main/app/compose.ts src/main/app/tray-parts.ts
  ```
  Dazu die Felder einzeln: `RouteDependencies.autopilot`, `AppParts.exposeUnattendedStart`, `AppParts.pluginPorts.autopilotQuestions` (Gegenrichtung, Inbox), das Feld `autopilot` an `composeContributions` (`compose.ts:162`, Tray), das Objekt an `autopilotWiring`.
- **M4 Eingespritzte Glieder:**
  - Die Glieder von `AutopilotParts`, `SharedParts`, `AutopilotOwners`, `UnattendedStartParts` und `UnattendedStartDependencies` auflisten. Je `Pick<X, 'a' | 'b'>` ist jedes Glied eine Zeile.
  - Quelle: die Typen selbst (`git grep -nE '^\s+[a-zA-Z]+[?]?[:(]' -- src/main/app/autopilot-parts.ts src/main/app/unattended-start-parts.ts src/main/autopilot/unattended-start.ts src/main/autopilot/start-ticket.ts`), von Hand bereinigt.
  - Die Zahl der Glieder ist die Hauptzahl der Kopplung.
- **M5 Ereignisse:**
  ```bash
  git grep -nE 'on(Snapshot|ViewsChanged|Listed|Changed)\(' -- $(cat "$TEMP/own33.txt")
  git grep -hoE "coreEvent\('[a-z.-]+'" -- src/shared/contract/events
  ```
  Je Abo: Gibt es das Ereignis in Q29?
- **M6 Tests:**
  ```bash
  git grep -li autopilot -- tests | cut -d/ -f2 | sort | uniq -c                          # heute unit 71, e2e 12, fakes 2, lint 1
  git grep -lE "from '[^']*(autopilot|unattended-start-parts)" -- tests | wc -l             # heute 47
  ```
  Getrennt nach eigenen Tests (spiegeln `own33.txt`) und fremden.
- **M7 Gegen die API:** `src/shared/extension-api/api.ts` (`SessionsApi`, `TicketsApi`, `SettingsApi`, `DataApi`, `EnvironmentApi`, `ExtensionEventsApi`), `src/shared/capabilities/` (nach 26) und das `core` aus 19 (`src/main/ipc/plugins/core-context.ts`). Je Zeile von Schritt 4 der Pfad mit Zeile.
- **M8 Probe:** die Zahl der Dateien mit Fehlern aus `npx tsc --noEmit -p tsconfig.node.json`, `npx vue-tsc --noEmit -p tsconfig.web.json` und `npx tsc --noEmit -p tests/e2e/tsconfig.e2e.json` in der Kopie, nach eigen und fremd.

### Fragen, die die Notiz beantwortet

- **F1** Welche Dateien gehören dem Autopilot (M0)? Welche Grenzfälle gibt es, und wem gehören die Fragen der Läufe: Inbox oder Autopilot?
- **F2** Wie groß ist die Kopplung in beide Richtungen (M1–M6), wie viele fremde Dateien bricht die Probe „Entfernen“ (M8), und wie steht beides neben der Inbox vor ihrem Umzug (spike-02)?
- **F3** Was braucht der Start ohne Klick, das `SessionsApi.start` nicht hat:
  - Kennung der Session, Start ohne Fenster, Worktree samt Vorbereitung, `claude --bg` mit Modell, Effort und Modus, Eintrag ins Ticket im Worktree, Markierung „automatisch“, Reservierung des Ordners?
  - Lässt sich das als Ablauf „Neue Session mit Zustimmung je Ordner“ fassen, den Nutzer-Erweiterungen genauso nutzen dürfen?
  - Was hieße das für Q6 (nie zwei Schreiber) und Q21?
- **F4** Welche Abos des Wächters deckt Q29? Fehlt ein Ereignis (Worktrees, Liste der Sessions), oder reicht `ticket.*` mit `session.*`?
- **F5** Worktrees: Nutzt der Autopilot die Kern-Erweiterung Worktrees oder den Kern (`src/main/git`)? Wird es `uses: ['worktrees']`, eine Fähigkeit, oder bleibt es Teil des Starts im Kern?
- **F6** Einstellungen und Daten: Lassen sich `autopilot-store` und `runs-store` (heute `AppData` je Ordner) auf `settings`/`data` der API abbilden, auch ohne Fenster (always-on-agents/09)?
- **F7** Gegenrichtung: Welche Stellen des festen Kerns (Tray, Knopf in `OverviewTop`, Dialog, Folger, `builtin-templates`, `status`) laufen über vorhandene Beiträge? Wo bräuchte es einen neuen Haken für genau eine Erweiterung? Wie hängt die Inbox an den Läufen?
- **F8** Was spricht gegen (b), auch wenn es technisch geht:
  - Der Autopilot wäre die einzige abschaltbare Funktion, die ohne Klick schreibt.
  - Status als Wort im Tray auch ohne die Erweiterung?
  - Kosten der Folgetickets.

### Entscheidungskriterien (b) gegen (c)

Vor dem Messen festgelegt; die Notiz wendet sie nur an. (b) gilt nur, wenn E1 und E2 halten und E3 bis E5 zusammen nicht dagegen sprechen.

- **E1 (K.-o.) Gleiche Rechte.** Der Start mit Zustimmung lässt sich als Ablauf des Kerns beschreiben, den eine Nutzer-Erweiterung mit denselben Rechten bekommt (Q1, Q8).
  - Braucht der Autopilot dafür das interne `core` aus 19, ist das (a) unter anderem Namen, also (c).
  - `core` für Teile außerhalb des Starts (Ports wie bei Inbox und Worktrees) ist kein K.-o., zählt aber unter E3.
- **E2 (K.-o.) Invarianten im Kern.** Nie zwei Schreiber, kein Schreiben in den Hauptordner, `claude --bg` ohne „Alles erlauben“, Status als Wort: Das alles bleibt im Kern und hängt nicht daran, dass die Erweiterung sich richtig verhält (Q6, Q29: Ereignisse greifen nicht ein).
- **E3 Abbildbarkeit.** Unter den Gliedern aus M4:
  - Zeilen „nicht abbildbar“: höchstens die, die mit dem Start nach E1 in den Kern ziehen.
  - Zeilen „nur `core`“: nicht mehr als bei der Inbox nach 19 (dort Provider, Terminals, Git, Journale, Sessions).
- **E4 Kein neuer Einzel-Haken.** Die Gegenrichtung (F7) läuft über vorhandene Beiträge oder eine Fähigkeit mit allgemeinem Schnitt. Braucht es mehr als einen neuen Haken für genau eine Erweiterung, spricht das gegen (b) (26, Befund 4).
- **E5 Aufwand und Nutzen.**
  - Die Folgetickets von (b) werden mit dem Gewinn verglichen: ein Schalter nach Q11, eine Zone im Renderer, die Probe „Entfernen“ aus 22 mit fremden Dateien nahe 0 statt heute 20.
  - Bleibt nach dem Schnitt der größere Teil der Zeilen im Kern (Schritt 5), ist der Gewinn klein, und das spricht für (c).

### Tests

Keine. Die Notiz ändert keinen Code. Die Probe (M8) läuft nur in der Wegwerf-Kopie.

### Doku

- Neu: `research/spike-33.md`.
- `spec.md`, Q11, `GLOSSARY.md`, `docs/breaking-changes.md`, `docs/erweiterungs-api.md`, `docs/howto/neue-kern-erweiterung.md` und `specs/architektur.md` bleiben unverändert. Den Wortlaut für Q11 oder die Folgetickets schlägt die Notiz nur vor; eingetragen wird nach der Antwort des Nutzers, in einem eigenen Schritt oder Ticket.

### Gemeinsame Dateien

Keine. `src/main/ipc/routes/all.ts`, `compose.ts`, `contributions.ts`, `plugin-slots.ts` und die drei Listen werden nur gelesen. Läuft parallel zu allem; braucht nur den Merge von 26.

### Risiken

- **Zahlen veralten**, weil 19, 26, 27 und 35 dieselben Stellen ändern. Darum der Commit in Schritt 1 und die Befehle wörtlich in der Notiz.
- **M4 ist Handarbeit**, weil die Glieder als `Pick` und Spread über mehrere Typen verteilt sind. Die Notiz legt die bereinigte Liste bei, damit ein Review sie nachzählen kann.
- **Die Gegenrichtung zur Inbox** kann die Antwort verschieben: Selbst bei (c) hängt die optionale Inbox am festen Autopilot. Das ist erlaubt, die Richtung ist optional → fest. Die Notiz sagt das ausdrücklich, damit es nicht als Argument für (b) zählt.
- **Probe M8 kostet** etwa einen Lauf der drei Typprüfungen (2 bis 3 Minuten) und eine Kopie mit Junction. Sie gehört zur Notiz (Offen 1); vor `git worktree remove` die Junction mit `rmdir` lösen.

### Offen (Nutzer): Entschieden am 2026-12-18

1. **Probe „Entfernen“ (M8) als Teil der Notiz?**
   - (a) Ja, in einer Wegwerf-Kopie, Zahl der fremden Dateien neben spike-02.
   - (b) Nein, M1 (Importe der Gegenrichtung) reicht als Maß.
   - **Entschieden (Nutzer, 2026-12-18):** (a). Verworfen: (b). M1 zählt nur Importe; die Typprüfung findet auch Stellen, die den Autopilot über eingespritzte Teile kennen (`compose.ts`, Fakes). Das ist das Maß, an dem 22 jede Kern-Erweiterung misst.

### Abweichungen vom Ticket

- **Fünfte Klasse „nur `core`“** neben den vier aus Kriterium 2. 19 führt den internen Kontext ein, und ohne die Klasse ließen sich manche Glieder nicht ehrlich einordnen. Wie sie zählt, regeln E1 und E3.
- **„Felder in `AppParts`“ (Kriterium 1)** zählt auch das Feld `autopilot` an `composeContributions` (`compose.ts:162`, Tray) und die Glieder der eingespritzten Typen (M4), weil dort die eigentliche Kopplung liegt.
- **Abschluss in der Prüfspalte statt `resolved`.** Das folgt der Regel in `AGENTS.md` für umgesetzte Tickets; Kriterium 3 verlangt ohnehin die Antwort des Nutzers. Die Regel aus „Wayfinding operations“ (selbst `resolved`) gilt für Tickets einer Karte, die es hier nicht gibt.

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag): Probe „Entfernen“ (M8) ist Teil der Notiz; `core` aus 19 entschieden, mit Erlaubnisliste und Folgeticket 38.

2026-12-19, Klärung (Branch `erweiterungen/33-klaerung-autopilot`, gemessen am Commit `f570e68e4`). Die Notiz steht in [research/spike-33.md](../research/spike-33.md). Kriterien nicht abgehakt, `stage` unverändert.

**Messung:**
- 44 eigene Dateien (6025 Zeilen).
- 13 fremde Dateien importieren Eigenes, nicht 20: 8 der 20 sind Inbox-Dateien mit ihren eigenen `autopilot-questions`.
- Eigen → fremd: 192 Kanten. In Funktionsordner des Hauptprozesses gehen nur 3 Importe.
- 1 Feld in `RouteDependencies`, 1 Feld in `AppParts`, 4 Stellen in `compose.ts`.
- **40 eingespritzte Glieder:** 22 nur für den Start, 9 nur für den Wächter, 9 für beide.
- Tests: 40 eigene Unit-Tests, 31 fremde mit dem Wort, 12 E2E-Dateien.
- Probe „Entfernen“ in zwei Stufen: **16 fremde Dateien unter `src/` und 9 fremde Tests** (Inbox vor dem Umzug: 12 und 13).
- Der Port `autopilotQuestions` der Inbox hat im Produkt keinen Adapter.

**Empfehlung:** (b) unter zwei Bedingungen, sonst (c). Ein Wortlaut für Q11 steht in der Notiz.
- **Bedingung 1:** Die API bekommt `sessions.startTicket` mit Zustimmung je Ordner und Erweiterung, gleich für Nutzer.
- **Bedingung 2:** Der Dialog wird Seite oder Einstellungsabschnitt, der Knopf kommt über einen allgemeinen Behälter.
- **Begründung:** Der Start ohne Klick hat schon eine geschlossene Menge von Gründen und liefert die Kennung. Er bleibt mit etwa 19 % der Zeilen im Kern, 81 % ziehen um.
- **Folgetickets:** fünf, nur als Vorschlag in der Notiz.

**Abweichungen vom Plan:**
- Der „Start ohne Fenster“ ist keine Anforderung (always-on-agents/09, ADR 0025).
- M8 lief im Arbeitsordner und ohne `plugin-removal.mjs`, danach `git reset --hard HEAD`.

**Prüfungen:**
- Die Typprüfungen liefen nur als Teil der Probe.
- `npm run check` und `npm run quality:change` entfallen, weil kein Code geändert ist.
- Offene Fragen an den Nutzer: siehe Notiz.

2026-12-20: Antwort des Nutzers: Variante (c), siehe Entscheidung 5. Kriterium 3 ist damit erfüllt, alle drei Kriterien abgehakt, `stage: verify`.
- **Geprüft:** Belege sind die Messbefehle M0 bis M8 in [research/spike-33.md](../research/spike-33.md), gemessen am Commit `f570e68e4`, mit ihrer Ausgabe; die Abbildung M7 nennt Pfad und Zeile in `src/shared/extension-api/api.ts` und `src/shared/capabilities/`. Die Zahlen im Kommentar vom 2026-12-19 stimmen mit der Notiz überein. Nicht neu gemessen.
- **Eingetragen:** Wortlaut für Q11 und Stufe 10 als Nachtrag 2026-12-20 in [spec.md](../spec.md); Folgeticket [40](40-port-autopilot-questions-der-inbox-pruefen-oder-entfernen.md) für den Port `autopilotQuestions` (Stufe 12).
- Keine Code-Änderung; `npm run check:fast`, E2E und `npm run quality:change` entfallen.
