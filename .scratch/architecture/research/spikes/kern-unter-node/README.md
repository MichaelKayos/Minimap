# Spike: der Kern unter reinem Node

Stand: 24. Dezember 2026, auf `origin/main` `72fe200df`, Windows 11, Node 24.20.0, Electron 45.7.0. Frage aus E2 des [Plans Zielarchitektur](../../../specs/zielarchitektur.md): Startet der Kern unter reinem Node, und läuft das Programm der App ohne Anzeige?

**Der Lauf `kern` liegt seit agenten-zugriff/37 als Prüfung in [tests/node-core](../../../../../tests/node-core/run.mjs)** (`npm run build && npm run test:kern`). Er nimmt den unveränderten Build und den Befehl `minimap autopilot` statt eines eigenen Einstiegs. Die Dateien hier bleiben für die übrigen Läufe des Spikes.

## Ergebnis

1. **Der Kern ohne Fenster läuft unter reinem Node**, ohne eine Zeile im Quelltext zu ändern. Der unveränderte Build des Hauptprozesses, mit `node` gestartet, baut `composeHeadless` auf, meldet die Abos für Sessions, Worktrees, Board und Autopilot ohne Fehler an, meldet „bereit“ und baut sich geordnet ab (Exit 0, kein Fehler im Protokoll).
2. **Von Electron braucht dieser Weg nur, was Node selbst hat:** Pfade, Version, Sprache, „bereit“, Beenden und die Antwort „es gibt keine Fenster“. Kein anderes Glied von `electron` wird berührt.
3. **Auch die lokale Tür mit Tor läuft unter Node.** Mit dem einen Schalter aufgehoben, der sie ohne Fenster abschaltet, fragt die CLI `minimap` den Node-Kern über die Pipe; das Tor antwortet mit Hülle und Grund.
4. **Das Tor lehnt einen Aufruf ohne Token ab**, mit `no-caller` (Exit 3); das tut es auch mit Fenster. Kein Aufruf des Spikes wurde mit `ok: true` beantwortet. Aus dem Code, nicht aus dem Lauf: Client-Tokens stellt nur die Route des Fensters aus (`src/main/ipc/routes/client-tokens.ts`); ohne Fenster bleibt einem fremden Client also kein Weg zu einem Token. Sessions, die der Kern selbst startet, bekommen ihr Token weiter.
5. **Was an Electron hängt, ist der Weg mit Fenster.** Dieselbe Zusammenstellung mit Fenster berührt bis zum ersten Fenster `ipcMain` (621 Handler, 72 Zuhörer), `protocol`, `session`, `utilityProcess`, `Menu`, `Tray`, `crashReporter`, `BrowserWindow` und `dialog`. Die Liste ist eine untere Grenze: Der Lauf endet dort; `safeStorage`, `clipboard` und `net` kamen nicht an die Reihe.
6. **Electron ohne Anzeige ist nicht geprüft.** Der Schalter steht (`ozone-platform=headless` unter Linux, `prepareAutopilotProcess`); kein Test startet das Programm ohne Anzeige, und dieser Rechner ist Windows. Unter Node stellt sich die Frage nicht.

## Läufe

Jeder Lauf nutzt ein frisches Profil und einen frischen Git-Ordner im Temp-Verzeichnis. `electron` ist durch einen Ersatz ersetzt, der jedes berührte Glied aufzeichnet.

| Lauf | Was | Ergebnis | Von `electron` berührt |
|---|---|---|---|
| `status` | `minimap autopilot status <Ordner> --json` | Exit 0, Statuszeile als JSON | `app`: `getPath`, `getAppPath`, `getVersion`, `isPackaged`, `isReady`, `getPreferredSystemLanguages`, `exit`, `dock` |
| `check` | `minimap autopilot <Ordner> --check --json` | Exit 6, `trust`: Der Temp-Ordner ist für Claude Code nicht vertraut. Die Vorprüfung arbeitet also. | wie `status` |
| `kern` | `composeHeadless` direkt ([entry.ts](entry.ts)), 12 s, dann Abbau | „bereit“ nach 4,8 bis 14,9 s (Rechner unter Last), Exit 0 | dazu `app.whenReady`, `app.on('browser-window-focus')`, `BrowserWindow.getAllWindows`, `BrowserWindow.getFocusedWindow` |
| `tuer` | wie `kern`, Tür an; CLI fragt | Hilfe aus dem Katalog; `view windows` und `view show`: `{"apiVersion":"1.1","ok":false,"reason":"no-caller"}` | wie `kern` |
| `fenster` | die ganze App mit Fenster | scheitert am ersten Fenster, wie erwartet | siehe Ergebnis 5 |
| `electron` | `entry.ts` im echten Electron, eigenes Profil | „bereit“ nach 3,8 s, Exit 0 | – |

`node-pty` startet unter Node ein Terminal und liest dessen Ausgabe; `node:sqlite` lädt (SQLite 3.53.4).

**Speicher bei „bereit“**, je eine Messung unter Last, Prozess mit Kindern: Node 324 MB in 2 Prozessen, Electron 592 MB in 6 Prozessen.

## Was für einen Node-Kern fehlt

| Lücke | Heute | Nötig |
|---|---|---|
| Hülle | `hostShell` ist `electronAppShell`; `host-parts.ts` importiert 19 Module aus `adapters/electron` fest (der Ordner hat 25 Dateien, die `electron` importieren) | eine Hülle für Node hinter dem Port `AppShell`, und `hostParts` so geteilt, dass der Einstieg ohne Fenster die Electron-Adapter nicht lädt |
| Electron außerhalb der Adapter | fünf Dateien in `src/main/app` und `adapters/node-pty/win32/pty.ts` importieren `electron` | hinter Ports, und eine Regel, die es prüft |
| Erweiterungs-Host | `utilityProcess` und `MessageChannelMain`; startet nur mit Fenster | ein Start über `child_process` für Node, oder Nutzer-Erweiterungen nur im Programm der App |
| Geheimnisse | `safeStorage` | ein Adapter ohne Electron hinter dem Port für den Schlüsselbund |
| Vertrag des Fensters | 621 Handler hängen an `ipcMain` | entfällt ohne Fenster; fachliche Einträge brauchen den Operationskatalog |
| Aufrufer | Client-Tokens nur über eine Route des Fensters | Vergabe ohne Fenster; das ist die offene Frage zum Tor |
| Tür und Profil | ohne Fenster aus, weil der Autopilot das Profil mit der App teilt und ihre Datei überschriebe (`compose.ts`) | ein Kern je Profil (E2): Der Autopilot wird Client dieses Kerns |

## Empfehlung

- **Jetzt:** Der Kern ohne Fenster bekommt Türen im Programm der App. Das ist der kleinste Schritt; die Tür läuft ohne Fenster, sobald ein Kern je Profil gilt.
- **Der Node-Kern ist ein kleiner zweiter Schritt, keine Voraussetzung.** Er spart nach dieser einen Messung höchstens rund 270 MB (die Summe zählt geteilte Seiten je Electron-Prozess mit) und braucht weder Chromium noch eine Anzeige. Er kostet eine zweite Hülle, einen zweiten Start des Erweiterungs-Hosts und eine zweite Laufzeit in den Tests.
- **Den Weg offen halten:** der Lauf `kern` als Prüfung in der CI (rund 20 s), dazu die Regel „`electron` nur in `adapters/electron`“. Dann bleibt der Kern ohne Fenster frei von Electron, und der Node-Einstieg kostet später wenig.
- **Vorher zu klären:** wer ohne Fenster einen Aufrufer zulässt (Ergebnis 4).

## Grenzen

- Ein Rechner, Windows; macOS und Linux sind nicht gelaufen.
- Leeres Board, keine Session gestartet, kein Lauf des Autopiloten: Der Spike zeigt Aufbau, Beobachten und Abbau, nicht die Arbeit.
- Zeiten und Speicher sind Einzelmessungen auf einem ausgelasteten Rechner.
- Keine Operation wurde über die Tür mit `ok: true` beantwortet: Der Lauf zeigt, dass Tür und Tor antworten, nicht, dass eine Operation ohne Fenster arbeitet. Die drei Operationen des Katalogs handeln von Fenstern.
- Der Lauf `tuer` ändert im Bau eine Zeile (`const door = headless ? undefined : {` wird `const door = {`); alle anderen Läufe nutzen den unveränderten Build.

## Wiederholen

```bash
npx electron-vite build --config .scratch/architecture/research/spikes/kern-unter-node/electron.vite.config.mjs --outDir dist/spike-kern-unter-node/out
node .scratch/architecture/research/spikes/kern-unter-node/run.mjs status check kern fenster electron

# für den Lauf mit Tür: die CLI und ein zweiter Bau
node scripts/package/minimap-cli-bundle.mjs dist/spike-kern-unter-node/minimap.cjs
SPIKE_DOOR=1 npx electron-vite build --config .scratch/architecture/research/spikes/kern-unter-node/electron.vite.config.mjs --outDir dist/spike-kern-unter-node/out-tuer
node .scratch/architecture/research/spikes/kern-unter-node/run.mjs tuer
```

Dateien: [run.mjs](run.mjs) (Läufe), [electron-stub.mjs](electron-stub.mjs) (Ersatz mit Aufzeichnung), [register.mjs](register.mjs) (lenkt `electron` um), [entry.ts](entry.ts) (Einstieg ohne Vorprüfung), [electron.vite.config.mjs](electron.vite.config.mjs) (Bau).
