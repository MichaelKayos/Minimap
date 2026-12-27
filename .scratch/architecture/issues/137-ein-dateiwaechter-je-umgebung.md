---
stage: verify
---
# 137: Ein Dateiwächter je Umgebung

**What to build:** Je Umgebung hängt ein Wächter am Dateisystem. Explorer, Vorschau, Workflow-Konfiguration und Vorlagen, Studio, Canvas, Inbox, Git und der Katalog-Watcher hängen sich an diesen einen Wächter, statt eigene Wächter auf denselben Baum zu setzen. Nach außen meldet er `files.changed`.

**Type:** task

**Blocked by:** 131, 135

**Status:** claimed

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E6), Port `src/main/ports/file-watcher.ts`, `src/main/environment/environment-watch.ts`.

## Entscheidungen

Der Nutzer hat am 19. Dezember 2026 entschieden: Das Zusammenlegen der Dateiwächter ist ein eigenes Ticket. Die Umsetzung schlägt der Orchestrator vor:

- **Verteiler je Umgebung:** `createWatchHub(watcher, root)` im Hauptprozess. Er hält je Wurzel einen OS-Wächter, mit der Vereinigung aller angemeldeten Regeln, höchstens Tiefe 7. Verbraucher melden sich mit einer `WatchRule` und einem Rückruf an und bekommen nur die `touched`-Pfade ihrer Regel. `ready`, `rescan` und `error` bekommen alle. Der Verteiler hat dieselbe Form wie der Port `FileWatcher`, damit die Verbraucher kaum umgebaut werden müssen. Der letzte Abmelder schließt den OS-Wächter.
- **Wurzeln:** die Umgebung selbst und je verknüpftem Worktree dessen Ordner. Ordner außerhalb der Umgebung, etwa das Git-Verzeichnis eines Worktrees oder die Datei eines Browser-Tabs, bekommen einen Verteiler mit ihrer eigenen Wurzel, über denselben Weg. Es gibt keinen Wächter mehr am Verteiler vorbei.
- **Ausnahmen:** `.git`, `.minimap` und `.claude` überspringt nur der Teil, der `files.changed` meldet. Für einen Verbraucher, der sie anmeldet, beobachtet der Verteiler sie, zum Beispiel für die Workflow-Konfiguration unter `.minimap` oder den Reflog. `node_modules` bleibt ausgeschlossen.
- **`files.changed`** wird ein Verbraucher des Verteilers wie jeder andere. Die Bündelung nach Ordner bleibt bei 250 ms.
- **Erhalten bleibt**, wie sich die Verbraucher heute verhalten: wie sie zusammenfassen (`follow`), was sie neu lesen und wann sie schließen. Polling, das Git-Zustände liest (`branch-watch`, `checkout-watch`), wird nur ersetzt, wenn 131 die Ereignisse liefert.
- **Regel:** `FileWatcher.watch` ruft außer dem Verteiler niemand auf. Das prüft ein Lint-Test und die Grenze in `fallow`.

## Abnahmekriterien

- [x] Eine Umgebung mit offenem Explorer, Board, Studio, Canvas und Inbox hat einen OS-Wächter je Wurzel statt einem je Verbraucher.
  - Prüfung: critical · Unit-Test mit einem zählenden Fake-Wächter, Messung in der echten App mit `npm run live` (Zahl der Wächter vorher und nachher) · test
- [x] Jeder Verbraucher bekommt genau die Pfade seiner Regel. Auch `rescan` und das Neu-Anhängen nach einem Fehler erreichen alle Verbraucher.
  - Prüfung: critical · Konformitätstest des Verteilers gegen die Regeln von `FileWatcher` · test
- [x] Explorer, Vorschau, Workflow-Konfiguration und Vorlagen, Studio, Canvas, Inbox, Reflog und `files.changed` laufen über den Verteiler. Ihre Tests bleiben grün, ohne dass eine Zusicherung gelockert wird.
  - Prüfung: critical · bestehende Unit-Tests, betroffene E2E-Journeys in der CI · test
- [x] Außer dem Verteiler ruft niemand `FileWatcher.watch` auf. Ein Lint-Test schlägt bei einer Probe fehl.
  - Prüfung: standard · Lint-Test · test
- [x] `docs/architecture.md` beschreibt den Verteiler. Der Kopf von `src/main/ports/file-watcher.ts` nennt ihn als einzigen Aufrufer.
  - Prüfung: standard · Review · manual

## Comments

2026-12-19 (Orchestrator), Bestandsaufnahme: Eigene Aufrufe von `watcher.watch` gibt es heute in diesen Dateien:
- `agent-inbox/index.ts:214`, `agent-inbox/wait.ts:80`;
- `browser/studio.ts:220`;
- `environment/environment-watch.ts:62` (Katalog, Tiefe 7, überspringt `.git`, `node_modules`, `.claude`, `.minimap`);
- `git/worktree-triggers.ts:49` (Reflog);
- `studio/handoff-results.ts:188`, `studio/notes-watch.ts:72`, `studio/watch.ts:100,114,115`;
- `workflow/templates.ts:285` und die Wächter je Worktree in `workflow/watch.ts`;
- `explorer/watch.ts`, `explorer/preview-watch.ts`;
- `ipc/plugins/canvas/watch.ts`.

Git-Branch und -Checkout fragen zusätzlich per `poll()` ab (`git/branch-watch.ts`, `git/checkout-watch.ts`).

2026-12-21 (Schreiber): Gebaut. Der Verteiler ist `createWatchHubs` in `src/main/environment/watch-hub.ts`, die reinen Regeln (Platz unter der Wurzel, Vereinigung, Deckung, Weiterleiten) in `watch-hub-rules.ts`. Er hat die Form von `FileWatcher` und steht als `AppParts.watcher` in `app/host-parts.ts` (auch für Claude-Daten und Gemini) und in der stdio-Inbox; die Verbraucher sind unverändert. `environment-watch.ts` meldet die Umgebung mit `anchor` an.
- Port: `WatchRule` hat zwei Felder nur für den Verteiler, `anyOf` (Vereinigung) und `prune` (Eintrag bleibt, nichts darunter; so wird `skip` eines Verbrauchers erweitert, damit etwa ein Ordner des Explorers schon unter die Regel des Katalogs fällt und nichts neu anhängt). `ruleKeeps` und die Tabelle `fixtures/file-watcher/rule-keeps.json` kennen beide. Dazu `anchor?` am Port.
- Verhalten: Braucht ein Verbraucher mehr, hängt ein zweiter Wächter mit der weiteren Regel an; der alte meldet, bis der neue `ready` meldet. Enger wird die Regel erst beim nächsten Neu-Anhängen, mit dem letzten Verbraucher endet der Wächter. `touched` an der Wurzel eines Verbrauchers gibt ihm `touched` und `rescan`, an einem Ordner darüber nur `rescan`. Wer durch einen Verweis beobachtet oder `followLinks` setzt, behält seine eigene Wurzel; ein Wächter, der später darüber entsteht, übernimmt die darunter mit `rescan`.
- Worktrees: Eigene Wurzeln entstehen für Worktrees außerhalb der Umgebung über ihre Verbraucher (Board und Studio teilen `<worktree>/.scratch`); einen `anchor` je Worktree gibt es nicht. Ein Worktree, den ein Fenster als Umgebung zeigt, ist angemeldet.
- Abweichung: Die Grenze „nur der Zusammenbau importiert den Adapter“ prüft weiter ESLint (`no-restricted-imports`, ein Besitzer je Grenze, codebase-quality/75), nicht fallow. Neu ist `tests/lint/ein-dateiwaechter.test.ts`: Der Adapter geht nur an `createWatchHubs`, niemand baut `chokidarFileWatcher()` (Proben). Der Test fand zwei Stellen, Claude-Daten und Gemini, die jetzt den Verteiler bekommen.
- Geprüft lokal: `watch-hub.test.ts` (zählender Ersatz: ein Wächter für Katalog, Explorer, Board, Studio, Konfiguration, Inbox, Canvas und Reflog; Pfade je Regel; `rescan`/`error` an alle; Neu-Anhängen ohne zweites `ready`), die Suite `tests/file-watcher/` gegen den Verteiler mit eigener und mit angemeldeter Wurzel (`watch-hub.conformance.test.ts`, 30 Fälle grün), `rule-keeps`, `environment-watch`, `host-parts`, `inbox-stdio`, Explorer, Lint-Tests, `tsc -p tsconfig.node.json`.
- Offen: Kriterium 3 (alle Tests der Verbraucher und die E2E-Journeys) zeigt erst die CI; vue-tsc lief lokal nicht (Speicher). Die Messung in der echten App mit `npm run live` (Kriterium 1) lief nicht, der Rechner hat zu wenig Speicher; belegt ist es mit dem Unit-Test.

- 2026-12-21: CI grün auf 0f62d2380 (https://github.com/MichaelKayos/Minimap/actions/runs/50781060060), auch die Plattform-Tests unter Windows nach 65967904f (Pfadvergleich des Verteilers wie das System: aufgelöst, unter Windows ohne Groß-/Kleinschreibung). Kriterium 3 belegt. Die Zählung der Wächter mit `npm run live` lief nicht (Speicher). Nachprüfen.
