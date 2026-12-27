# Karte: Daten und Persistenz

Stand: `main` bei 6b987b634, erfasst am 2026-12-18; die Teile zu PR #49 und die Verweise unter „Schulden und Reibung“ sind auf den gemergten Stand 94b02eb4a nachgeführt. Begriffe nach `GLOSSARY.md`; „Wächter“ meint dort den Autopiloten, darum heißt der Beobachter von Dateien hier **Dateiwächter** (`FileWatcher`).

## Verantwortung

Der Baustein legt fest, wo ein Stand liegt, in welchem Format, und wie er gelesen und geschrieben wird.

Er tut:

- Die Dateien der App im Nutzerdatenordner (`userData`) führen: eine Liste aller Dateien (`APP_FILES`), ein Port zum Lesen und Ändern (`AppData`), atomares Ersetzen, Sicherung kaputter Dateien, Schutz neuerer Fassungen.
- Die Einstellungen der App als eine Liste mit Schema und Vorgabe führen (`SETTINGS`), mit genau einem Schreiber von `settings.json`.
- Dateien im Projekt (`.scratch/`, `.minimap/`, Canvas, Editor) über den Datei-Port lesen und schreiben: Pfade als Marken, Schreiben nur gegen eine erwartete Fassung (SHA-256), über Temp-Datei, `flush` und Umbenennen.
- Die Daten von Claude Code lesen (Transkripte, `sessions/<PID>.json`, Jobs, Einstellungen, Archiv der Desktop-App), ohne sie zu schreiben; nur der Titel und das Archivieren gehen über das Agent SDK.
- Änderungen auf der Platte melden: ein Dateiwächter mit Regeln als Daten, `follow` und `poll` fassen zusammen.
- Gespeicherte und fremde Daten mit Valibot lesen; Ungültiges fällt auf Vorgaben, nie auf einen Absturz.

Er tut nicht:

- Fachlogik, die mit den Daten arbeitet (Board, Autopilot, Inbox, Studio): die liegt in den Domänenmodulen (`kern-und-ports`, `geteilte-domaene`).
- Den Weg zur Oberfläche (`vertrag-und-ipc`) und den Zusammenbau der Teile (`prozesse-und-zusammenbau`).
- Die Konfiguration von Claude Code ändern: Minimap schreibt keine Hooks und keine Einstellungen von Claude Code (`AGENTS.md`, „Project“).
- Die Caches von Chromium im Nutzerdatenordner (`Cache`, `Code Cache`, `GPUCache`): die verwaltet Electron.

## Aufbau

| Modul | Pfad | Ein Satz |
| --- | --- | --- |
| Ordner der App | `src/main/host/app-files.ts` | Pfade im Nutzerdatenordner und im App-Paket; hier entsteht die Marke `AbsolutePath` für App-Dateien. |
| Port App-Daten | `src/main/ports/app-data.ts` | `APP_FILES` (48 Dateien), Namensmuster je Inbox und für `markdown-history/`, das Interface `AppData` mit `read`, `inspect`, `readChecked`, `setKey`, `update`. |
| Adapter App-Daten | `src/main/adapters/app-data/index.ts` | Setzt und entfernt `version`, schützt neuere Fassungen, sichert kaputte Dateien als `<name>.corrupt-<Zeit>`, wandelt die alte Liste von `environments.json`. |
| JSON-Datei | `src/main/adapters/app-data/json-file.ts` | Synchrones Lesen und atomares Schreiben (Temp-Datei, `renameSync`, Wiederholen bei „belegt“ nur unter Windows). |
| Inbox-Dateien | `src/main/adapters/app-data/inbox-*.ts`, `studio-captures.ts` | Eigene Ordner der Inbox (`agent-inbox/`, `inbox-roots/`, …) mit JSONL-Journal und Identitäten, und die Aufnahmen des Studios. |
| Stores je Datei | 52 Module unter `src/main/` mit `APP_FILES`, z. B. `windows/layout-store.ts`, `windows/window-state-store.ts`, `environment/recent-environments.ts`, `environment/recent-items.ts`, `workflow/config-store.ts`, `autopilot/folder-entries.ts`, `sessions/native-store.ts` | Je eine Datei: Schlüssel, Schema beim Lesen, Änderung über `setKey` oder `update`. |
| Einstellungen | `src/shared/settings.ts`, `src/main/settings/settings.ts` | `SETTINGS` mit Schema und Vorgabe; `createSettings` liest einmal, schreibt jede Änderung und meldet `settings.changed` an alle Fenster. |
| Datei-Port | `src/main/ports/environment-files.ts` | Lesen, `update`, `writeText`, `createExclusive` in einer Umgebung, mit Gründen aus `FileReason` statt Ausnahmen. |
| Datei-Adapter | `src/main/adapters/node-files/` | `write.ts` ist die einzige Stelle, die eine Datei der Umgebung über Temp-Datei und Umbenennen ersetzt; `entries.ts`, `resolve.ts`, `read.ts` lösen auf und lesen ohne Verweis zu folgen (`no-follow.ts`). |
| Board auf der Platte | `src/main/workflow/read.ts`, `write-ticket.ts`, `write-spec.ts`, `write-feature.ts`, `write-sunset.ts` | Liest `.scratch/` mit Stempeln je Datei (Cache der geparsten Tickets) und schreibt Tickets gegen ihre gelesene Fassung. |
| Konfiguration des Boards | `src/main/workflow/repo-config.ts`, `src/main/workflow/config-store.ts`, `src/shared/workflow/repo-config.ts` | `.minimap/workflow.json` im Projekt hat Vorrang, sonst der lokale Eintrag in `userData/workflow.json`. |
| Claude-Daten | `src/main/ports/claude-data.ts`, `src/main/adapters/claude-data/` | Einzige Stelle, die das Agent SDK ruft und Dateien von Claude Code liest; JSONL-Leser mit Grenzen in Bytes. |
| Dateiwächter | `src/main/ports/file-watcher.ts`, `src/main/adapters/chokidar/file-watcher.ts` | Beobachtet eine Wurzel nach `WatchRule` (Tiefe, `keep`) und meldet `touched`, `ready`, `rescan`, `error`. |
| Folgen | `src/shared/util/follow.ts` | `follow` sammelt Meldungen, liest einzeln neu, vergleicht und veröffentlicht mit Revision; `poll` für Dinge ohne Dateiwächter. |
| Session-Speicher (Probe) | `src/main/ports/session-storage.ts`, `src/main/adapters/sqlite/`, `src/main/app/session-migration.ts`, `src/main/app/qualify-session-storage.ts` | SQLite in einem Worker hinter einem Port; nur in isolierten Prüfprofilen, der produktive Verlauf bleibt JSON. |
| Lesehilfen | `src/shared/util/lenient.ts`, `src/shared/util/as-object.ts`, `src/shared/text-shape.ts` | `orUndefined`, `isRecord`/`asObject`, `stripBom`. |

```mermaid
flowchart LR
  subgraph Renderer
    SS[stores/settings]
  end
  subgraph Main
    ST[settings/createSettings]
    STORES[Stores je Datei\nlayout, window-state, recent, autopilot, native ...]
    WF[workflow/read + write-*]
    RC[workflow/repo-config]
    FOL[shared/util/follow]
  end
  subgraph Ports
    AD[(AppData\nAPP_FILES)]
    EF[(EnvironmentFiles)]
    FW[(FileWatcher)]
    CD[(ClaudeData)]
    SST[(SessionStorage\nProbe)]
  end
  subgraph Adapter
    ADA[adapters/app-data\njson-file]
    NF[adapters/node-files\nwrite.ts]
    CH[adapters/chokidar]
    CDA[adapters/claude-data\n+ Agent SDK]
    SQ[adapters/sqlite]
  end
  subgraph Platte
    U[(userData/*.json)]
    P[(Projekt: .scratch/, .minimap/)]
    C[(~/.claude)]
  end
  SS -- api.settings --> ST --> AD
  STORES --> AD
  RC --> EF
  RC --> AD
  WF --> EF
  WF --> FOL --> FW
  AD --> ADA --> U
  EF --> NF --> P
  FW --> CH --> P
  CD --> CDA --> C
  SST --> SQ --> U
```

## Schnittstellen

Bietet an:

- `AppData` und `APP_FILES` (`src/main/ports/app-data.ts`): der einzige Weg in den Nutzerdatenordner für JSON-Dateien. Weitergereicht aus dem Zusammenbau (`src/main/app/host-parts.ts:104`).
- `AppFiles` (`src/main/host/app-files.ts`): `file(...)`, `bundled(...)`, `logFolder()`, `info()`.
- `Settings` (`src/main/settings/settings.ts`): `all`, `get`, `set`, `change`, `onSet`; Vertrag `settings.all`, `settings.set`, Ereignis `settings.changed` (`src/main/ipc/routes/settings.ts`).
- `EnvironmentFiles` (`src/main/ports/environment-files.ts`): `readText`, `writeText`, `update`, `createExclusive`, Auflösen und Auflisten.
- `FileWatcher` (`src/main/ports/file-watcher.ts`) und `ruleKeeps`; `follow` und `poll` (`src/shared/util/follow.ts`).
- `ClaudeData` (`src/main/ports/claude-data.ts`): Sessions auflisten, Metadaten, Einstellungen für den Startdialog.
- `SessionStorage` (`src/main/ports/session-storage.ts`): Register, Aliase, Ereignisse in SQLite (nur Probe).

Hängt ab von:

- Electron nur für die Ordner (`app.getPath('userData')`, `src/main/adapters/electron/app-shell.ts:48`).
- `node:fs` nur in Adaptern und `src/main/app/` (ESLint, `eslint.config.js:177`).
- chokidar (`src/main/adapters/chokidar/`), `@anthropic-ai/claude-agent-sdk` (`src/main/adapters/claude-data/index.ts:7`), `node:sqlite` (`src/main/adapters/sqlite/profile.ts:4`).
- Marken und Pfadregeln aus `src/shared/brands.ts` und `src/shared/path-containment.ts` (`folderKey`).

## Datenfluss und Abläufe

**Eine Einstellung setzen**

```
stores/settings (Oberfläche)
└─ api.settings.set → routeSettings (src/main/ipc/routes/settings.ts)
   └─ settings.change (src/main/settings/settings.ts:65)
      ├─ appData.setKey(APP_FILES.settings, key, value) (adapters/app-data/index.ts:92)
      │  ├─ contentToChange: readJsonFileChecked → neuere Fassung? → kaputt? Sicherung .corrupt-…
      │  └─ save → writeJsonFile (json-file.ts:43): Temp-Datei, renameSync
      ├─ Zuhörer aus onSet
      └─ broadcast(settings.changed) an alle Fenster
```

**Ein Ticket schreiben und den neuen Stand zeigen**

```
Board-Aktion (Route workflow)
└─ write-ticket.ts:123 files.update(environment, entry, fn, { expect })
   └─ adapters/node-files/write.ts: Hash prüfen → Temp-Datei mit flush → Umbenennen
      └─ Dateiwächter (chokidar) meldet touched
         └─ workflow/watch.ts:110 follow({ read, same, publish })
            └─ workflow/read.ts: Ordner mit Stempeln listen, nur geänderte Tickets neu lesen
               └─ publish(workflow.snapshot) an das Fenster
```

**Einen gespeicherten Eintrag je Ordner lesen (Beispiel Anordnung)**

```
windows/layout-store.ts:44 remembered(environmentPath)
└─ appData.readChecked(APP_FILES.layouts) → { ok, value } oder Grund
   └─ v.safeParse(storedLayout, value[environmentPath]) → Anordnung, null oder 'unavailable'
```

## Regeln und Leitplanken

| Regel | Geprüft durch |
| --- | --- |
| `node:fs` nur in `src/main/adapters` und `src/main/app`, sonst ein Port | ESLint (`eslint.config.js:74`, `:181`), `tests/lint/grenzen.test.ts` |
| Den chokidar-Adapter importiert nur der Zusammenbau | ESLint (`allowedModules.fileWatcher`, `eslint.config.js:158`), `tests/lint/grenzen.test.ts` |
| Die Oberfläche speichert nichts in `localStorage`, `sessionStorage`, `indexedDB` | ESLint (`eslint.config.js:525`), `tests/lint/speicher-der-oberflaeche.test.ts` |
| Eine Marke aus Text nur an den Rändern (gespeicherte Daten mit Schema) | ESLint (`brandFromString`), `tests/lint/marken-an-raendern.test.ts` |
| Eine Datei der Umgebung ersetzt nur `adapters/node-files/write.ts`, gegen eine erwartete Fassung | Konformitätssuite `tests/files/conformance.ts` (`tests/unit/main/adapters/node-files/conformance.test.ts`, auch gegen den Fake) |
| Dateiwächter melden nichts zu wenig | Konformitätssuite `tests/file-watcher/conformance.ts` |
| App-Daten: atomar ersetzen, `version` setzen, neuere Fassung nicht überschreiben, kaputte Datei sichern | `tests/unit/main/adapters/app-data/index.test.ts`, `json-file.test.ts`, `json-file-busy.test.ts`; Fake `tests/fakes/app-data.ts` mit `memory.fake.test.ts` |
| `settings.json` schreibt nur `createSettings` | nur Kommentar (`src/main/ports/app-data.ts:7`), kein Werkzeug |
| Gespeicherte und fremde Daten mit Valibot, nicht mit Casts | Konvention (`docs/architecture.md`, „Fehler und Ergebnisse“), kein Werkzeug; `tests/lint/ergebnisformen.test.ts` hält nur die alten `*Result`-Formen fest |
| Keine Zustände auf Modulebene (auch keine Caches) | `tests/lint/kein-zustand-auf-modulebene.test.ts` |

## Erweiterungspunkte

- Eine neue Einstellung: Eintrag in `SETTINGS`, Rezept [Gespeicherte Einstellung](../../../docs/howto/gespeicherte-einstellung.md).
- Eine neue Datei der App: Eintrag in `APP_FILES` (`src/main/ports/app-data.ts`), ein Store-Modul mit Schema beim Lesen, Fake `tests/fakes/app-data.ts` im Test. Ein Rezept fehlt (siehe Offene Fragen).
- Ein neues beobachtetes Ding: Rezept [Beobachtetes Ding](../../../docs/howto/beobachtetes-ding.md).
- Ein neuer Zugang zum System mit Speicher: Rezept [Port mit Adapter](../../../docs/howto/port-mit-adapter.md).
- Ein neues Feld am Ticket (Format in `.scratch/`): Rezept [Feld am Ticket](../../../docs/howto/feld-am-ticket.md).

## Kennzahlen

- Kernumfang (Ports, Adapter App-Daten, Datei-, Claude- und SQLite-Adapter, Dateiwächter, Einstellungen, Board lesen, Konfiguration, Lesehilfen): 55 Dateien, 6.686 Zeilen.
- Größte Dateien: `src/main/adapters/node-files/entries.ts` (366), `src/main/ports/environment-files.ts` (364), `src/main/adapters/node-files/write.ts` (350), `src/main/adapters/claude-data/transcripts.ts` (321), `src/shared/settings.ts` (272), `src/shared/util/follow.ts` (266), `src/main/workflow/read.ts` (263).
- `APP_FILES`: 48 feste Dateien, dazu vier Namensmuster je Inbox und `markdown-history/`. 52 Module unter `src/main/` nennen `APP_FILES`.
- Lesewege: 69 Aufrufe von `read(…)` gegen 59 von `readChecked`/`inspect` unter `src/main/`.
- Tests gespiegelt unter `tests/unit/`: 29 von 51 Dateien des Kernumfangs haben eine eigene Testdatei. Ohne eigene: die Ports (geprüft über Adapter und Konformität), `adapters/node-files/*` außer `read`, `resolve`, `text-files`, `git-files`, `native-inventory`, `no-follow` (über die Konformitätssuite), `adapters/sqlite/*` (über `tests/unit/main/adapters/sqlite/conformance.test.ts`), `workflow/repo-config.ts`, `shared/util/lenient.ts`, `app/qualify-session-storage.ts`, `claude-data/{index,desktop-archive,follow-lines,job-watch,transcript-paths}.ts`.
- Beispiel aus einem Entwicklerrechner: `userData/native-sessions.json` 400 KB, 17 JSON-Dateien der App.

## Schulden und Reibung

1. `src/main/adapters/app-data/json-file.ts:49`: `writeFileSync(draft, …)` ohne `flush`; der Datei-Port (`src/main/adapters/node-files/write.ts:255`) und die Inbox (`inbox-host.ts:61`) schreiben mit `flush: true`. Nach einem Stromausfall kann die umbenannte Datei leer sein, obwohl das Umbenennen gelang.
2. `src/main/adapters/app-data/json-file.ts:27`: `JSON.parse(text)` ohne `stripBom`. Eine von Hand mit BOM gespeicherte `settings.json` gilt als kaputt und wird beim nächsten Schreiben als `.corrupt-…` weggesichert; für Projektdateien ist das gelöst (`src/shared/workflow/repo-config.ts:19`).
3. `src/main/ports/app-data.ts:104`: `read` wirft bei einem Lesefehler, `setKey` (`:115`) und `update` (`:123`) geben `void` zurück. Folge: Aufrufer fangen selbst und merken sich mit einer Variablen, ob `change` lief (`src/main/windows/layout-store.ts:54`, `src/main/sessions/native-store.ts:98`, `src/main/studio/research-pool.ts:83`, `src/main/workflows/triggers/storage.ts:45`, `src/main/workflow/return-history.ts:100` und weitere); manche lesen vorher eigens `readChecked` (`return-history.ts:102`), was einen zweiten Lesezugriff kostet.
4. `src/main/workflow/config-store.ts:24`: `data.read` ohne `try`; ein unlesbares `workflow.json` wirft durch `workflowConfigState` (`src/main/workflow/repo-config.ts:49`) bis zum Router und erscheint als `unexpected`, statt auf die Vorgabe zu fallen.
5. Dasselbe Muster „Datei lesen, Eintrag des Ordners nehmen, mit Schema prüfen, bei Fehler Vorgabe“ steht mindestens sechsmal von Hand: `src/main/agent-inbox/deferrals.ts:12`, `src/main/ipc/routes/inbox.ts:43`, `src/main/agent-inbox/notices.ts:10`, `src/main/environment/recent-items.ts:28`, `src/main/windows/window-state-store.ts:12`, `src/main/autopilot/folder-entries.ts:20`; PR #49 bringt eine siebte Kopie (`src/main/ipc/plugins/extension-trust.ts:103`, `:112`, `extension-trust.json` je Umgebung). Folge: Fehlerbehandlung und Protokoll unterscheiden sich je Kopie (`notices.ts:11` fängt nicht).
6. Drei Schlüsselregeln für einen Ordner in den App-Daten: `folderKey` (unter Windows klein und mit `/`, `src/shared/path-containment.ts:146`, genutzt in `autopilot/folder-entries.ts:17`, `git/setup-approval.ts:25`), der rohe Pfad (`windows/layout-store.ts:47`, `windows/window-state-store.ts:28`, `workflow/config-store.ts:24`, `environment/recent-items.ts:30`, seit PR #49 auch `ipc/plugins/extension-trust.ts:103`) und eine eigene Funktion gleichen Namens mit Vorsilbe (`src/main/windows/workspace-library.ts:8`, `'folder:' + environment`). Folge: Derselbe Ordner in anderer Schreibweise ist je Datei mal ein, mal zwei Einträge.
7. Fassungen: Der Adapter kennt eine Fassung für alle Dateien (`src/main/adapters/app-data/index.ts:10`, `VERSION = 1`) und eine einzige fest verdrahtete Umwandlung (`normalised`, `:21`, nur `environments.json`). Daneben führen Stores ein eigenes `format` (`src/main/sessions/native-store.ts:41`, `:101`; `src/main/workflow/assignment.ts:92`). Folge: Für einen Formatwechsel einer Datei gibt es keinen Ort für die Migration, und `version` > 1 würde alle Dateien zugleich sperren.
8. Wachstum: Einträge je Ordner werden beim Vergessen einer Umgebung nicht entfernt; `forgetEnvironment` (`src/main/environment/recent-environments.ts:44`) ändert nur `environments.json`. Grenzen gibt es nur vereinzelt (`RECENT_FOLDERS`, `src/main/environment/recent-items.ts:13`; `MAX_RUNS`, `src/shared/autopilot/runs.ts:48`). `native-sessions.json` wird bei jeder Sicherung ganz und synchron neu geschrieben (`src/main/sessions/native-persistence.ts:16`, `json-file.ts:49`).
9. Die Pfade unter `.minimap/` stehen verstreut als Text: `.minimap/chats` allein in `src/main/agent-inbox/artifacts.ts:71`, `inactive.ts:49`, `claim-proof.ts:16`, `exchange-history.ts:20`, `exchange.ts:132`, `coordinator.ts:249`, `jobs.ts:68`, `index.ts:80`, `checkpoint.ts:115`, `inbox-ignore.ts:35`, `src/main/adapters/git-cli/git-cli.ts:187`, `src/main/adapters/ripgrep/text-search.ts:28`. Seit PR #49 ebenso `.minimap/extensions` (`src/main/ipc/plugins/user-extensions.ts:50`, `extension-tools.ts:97`, `extension-development.ts:77`) und `.minimap/extension-settings` (`src/main/ipc/routes/extension-api-store.ts:25`). Folge: Anders als `APP_FILES` gibt es keine Liste, was Minimap im Projekt ablegt.
10. Fremde Claude-Dateien mit Cast statt Schema: `src/main/adapters/claude-data/host-app.ts:30`, `src/main/adapters/claude-data/desktop-archive.ts:31`; ebenso `.minimap/setup.json` in `src/main/setup/setup.ts:103`. Folge gering, weil die Felder danach einzeln geprüft werden; widerspricht aber der Regel.
11. `src/main/app/inbox-stdio.ts:35`: Ein zweiter Prozess (der Inbox-Server über stdio) legt ein eigenes `AppData` auf denselben Ordner an. Die Zusage „Zwei Schreiber derselben Datei verlieren einander keine Schlüssel“ (`src/main/ports/app-data.ts:111`) gilt nur innerhalb eines Prozesses; die Dateien je Inbox (`inbox-access-<id>.json` u. a.) entschärfen das.

## Was PR #49 gebracht hat (gemergt in 94b02eb4a)

- **PR #49** (`feature/erweiterungen`) ist in `main`. `APP_FILES` hat drei Dateien mehr, `extension-trust.json`, `extension-tools.json` und `extension-development.json` (`src/main/ports/app-data.ts:62–66`), dazu das Muster `extension-data/<id>/settings.json|data.json` (`:80`, genutzt in `src/main/ipc/routes/extension-api-store.ts:23`). `SETTINGS` wird aus Kern und Kern-Erweiterungen zusammengesetzt (`withPlugins`, `settingChange` in `src/shared/settings.ts:225`, `:242`). Das Journal der Ereignisse liegt unter `userData/events/` als JSONL je Tag, höchstens 7 Tage und 50 MB (`src/main/ports/event-journal.ts`, `src/main/adapters/event-journal/files.ts:17`). Neue Projektpfade: `.minimap/extensions/<id>/`, `.minimap/extension-settings/<id>.json`, `.minimap/agents` (`src/main/agent-profiles/read.ts`). Das Rezept „Beobachtetes Ding“ nennt `src/main/page/connection-scope.ts`. Adapter und Port der App-Daten selbst hat PR #49 nicht geändert; Befunde 1 bis 11 bleiben, 5, 6 und 9 haben je eine neue Stelle dazubekommen.
- **Session-Speicher in SQLite** (agent-providers/08, 09, ADR 0020): Port und Migration sind gebaut, aber nur in isolierten Prüfprofilen; der produktive Verlauf bleibt in `native-sessions.json`. Mit der Freigabe entfällt Befund 8 für die nativen Sessions.

## Bestehende Tickets zu diesem Baustein

Stand 18. Dezember 2026, nach der Konsolidierung ins Epic „Software Design“ (Zuordnung in [software-design.tsv](../../../docs/agents/scratch-migration/software-design.tsv)). Offen heißt: Status nicht `resolved`, `archived` oder `wontfix`; die Prüfspalte ist `stage: verify`. Der Status hinter jedem Ticket ist der Stand beim Erfassen der Karte.

### Umgezogen

Offene Tickets, die jetzt in diesem Baustein stehen.

- `daten-und-persistenz/09` — Eine kaputte Einstellungsdatei wird ohne Spur ersetzt — ready-for-agent, ein Kriterium offen (Nachstellen) — passt, weil es die Sicherung kaputter App-Daten betrifft (`adapters/app-data/index.ts:47`). (früher `reliability/04`)
- `daten-und-persistenz/10` — Eine JSON-Datei mit BOM gilt als ungültig — ready-for-agent, ein Kriterium offen — passt, weil es Lesen von `.minimap/*.json` betrifft; Befund 2 ist dieselbe Lücke für die App-Daten. (früher `reliability/07`)

### Bei Nachbarbausteinen

Berühren diesen Baustein, stehen aber in einem Nachbarbaustein.

- `testarchitektur/57` — Unit-Test „meldet höchstens 50 Dateien“ schwankt unter Last — needs-triage — passt, weil es den Dateiwächter des Canvas betrifft (Grenzfall zu `testarchitektur`).

### In der Prüfspalte (bleibt)

Umgesetzt, warten auf die Abnahme; sie bleiben in ihrem Bereich, bis sie geschlossen sind.

- `architecture/39` — App-Daten-Speicher — ready-for-agent, stage verify — passt, weil es Port und Adapter `AppData` eingeführt hat.
- `architecture/96` — Gespeicherte Dateien mit Schemas lesen; ein Muster für Ergebnisse — ready-for-agent, stage verify — passt, weil es die Leseregel mit Valibot setzt.
- `architecture/90` — `update` als der eine Schreibweg — ready-for-agent, stage verify — passt, weil es den Schreibweg des Datei-Ports festlegt.
- `architecture/25` — Ein Textschreiber für Umgebungsdateien — ready-for-agent, stage verify — passt, weil es `node-files/write.ts` als einzigen Schreiber setzt.
- `architecture/37` — Auflösen und Lesen über den Datei-Port — ready-for-agent, stage verify — passt, Datei-Port.
- `architecture/43` — Textform und Hash an einer Stelle — ready-for-agent, stage verify — passt, weil es Hash und Textform beim Schreiben betrifft.
- `architecture/46` — `FileWatcher`-Port — ready-for-agent, stage verify — passt, Dateiwächter.
- `architecture/91` — Wächter über den Zusammenbau; ein Helfer fürs Folgen — ready-for-agent, stage verify — passt, `follow`.
- `architecture/19` — Pfade und App-Angaben an einer Stelle — ready-for-agent, stage verify — passt, `AppFiles`.
- `dateien/28` — Neue Datei atomar — ready-for-agent, stage verify — passt, `createExclusiveAt`.
- `dateien/29` — Reste am Textschreiber und an den App-Daten — ready-for-agent, stage verify — passt, `version` in App-Daten und Sicherung.
- `dateien/30` — Der Explorer hängt Wächter bei jeder Meldung neu an — ready-for-agent, stage verify — passt, Dateiwächter.
- `app-rahmen/50` — Ein Schema für Einstellungen — ready-for-agent, stage verify — passt, `SETTINGS`.
- `app-rahmen/43` — Anordnung je Umgebung merken — ready-for-agent, stage verify — passt, `layouts.json`.
- `app-rahmen/55` — Letzte gültige Anordnung bei Lade- und Schreibfehlern erhalten — ready-for-agent, stage verify — passt, Lesen mit `readChecked`.
- `app-rahmen/56` — Workspace-Vertrag und persistente Bibliothek — ready-for-agent, stage verify — passt, `workspace-library.json`.
- `agent-providers/08` — Transaktionalen Session-Speicher bereitstellen — ready-for-agent, stage verify — passt, SQLite-Port.
- `agent-providers/09` — Claude- und native Bestände rücksetzbar übernehmen — ready-for-agent, stage verify — passt, Migration der Bestände.
- `session-templates/03` — Vorlagen: Modell und Ablage — claimed, stage verify — passt, Ablage in `.minimap/templates/` und `userData/templates/`.
- `session-templates/04` — Migration und Startvorlagen — claimed, stage verify — passt, Migration einer Ablage.

### Bleibt im Fachbereich

Produktfunktionen bleiben in ihrem Fachbereich. Technische Tickets bleiben, wenn sie zu einem Plan oder PR #49 gehören, gerade gebaut werden oder nicht eindeutig zu einem Baustein gehören; der Grund steht dahinter.

- `kosten/05` — Lokales Kostenbuch — needs-triage — passt, weil es eine neue lokale Ablage plant; sie sollte den Regeln dieser Karte folgen. Bleibt: Produktfunktion.
## Offene Fragen

- Gehört `src/main/adapters/claude-data/` hierher oder zur Agenten-Anbindung? Die Karte nimmt Format und Leseregel, die Agenten-Anbindung den Gebrauch; Befund 10 kann dorthin wandern.
- Schreibt der Inbox-Server über stdio (Befund 11) auch Dateien, die der Hauptprozess zugleich ändert (etwa `inbox-templates.json`, `review-chat-links.json`)? Wenn ja, braucht es eine Sperre über Prozesse oder eine Datei je Schreiber.
- Ein Rezept „Neue Datei der App“ fehlt unter `docs/howto/`; sinnvoll, sobald Ticket 03 und 04 die Form festlegen.
- Soll `settings.json` nur durch `createSettings` geschrieben werden, auch als Lint-Regel statt Kommentar?
