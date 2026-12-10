---
title: "Politur"
description: "Was der zweite Review vom 9. Dezember 2026 fand: die Prüfschleife sichern, Restfehler beheben, Nähte vollenden und den Aufwand für eine gewöhnliche Änderung senken."
---

# Politur

Der Plan setzt den [zweiten Review](../../../docs/review/foundation-review-2.md) vom 9. Dezember 2026 (gegen `90dec8f0`) um. Der Review prüfte, was [Fundament](fundament.md) gebaut hat, und ergänzt Recherchen zu Electron, TypeScript, Vue, den Entwickler-Dokumenten von Obsidian und zu Orca. Ziel bleibt ein Stand, auf dem sich leicht weiterbauen lässt. [ADR 0001](../../../docs/adr/0001-electron-statt-tauri.md) und [ADR 0015](../../../docs/adr/0015-hauptprozess-als-duenne-schicht.md) gelten weiter.

Der Plan ist für einen Orchestrator in einer frischen Session geschrieben. Er enthält Arbeitspakete, noch keine Tickets: Der Orchestrator legt die Tickets je Welle an, wenn die Welle beginnt (siehe „Für den Orchestrator“). Verbindlich sind die Wellen 0 bis 2. Die Wellen 3 bis 5 stehen als Ausblick am Ende; sie werden nach Welle 2 neu geschnitten. Jedes Paket nennt unter „Bezug“ den Abschnitt des Reviews; dort stehen die Belege mit Datei und Zeile.

Zwei Leitgedanken unterscheiden diesen Plan vom letzten:

1. **Weniger Handgriffe je Änderung.** Der Maßstab ist die Tabelle „Messlatte“. Ein Paket, das eine Liste, eine Zuordnung oder einen Sonderfall einführt, nennt, welche es dafür streicht.
2. **Leitplanken sollen billig sein.** Eine Prüfung, die bei einem reinen Umzug einer Datei bricht, kostet mehr, als sie schützt. Welle 0 räumt das vor den Umzügen auf.

## Für den Orchestrator

**Vor dem Start**

- Lies [CLAUDE.md](../../../CLAUDE.md), [docs/agents/issue-tracker.md](../../../docs/agents/issue-tracker.md), [GLOSSARY.md](../../../GLOSSARY.md) und den Review ganz.
- **Branches (entschieden am 9. Dezember 2026):** Gearbeitet wird direkt auf `feature/fundament`, ohne eigenen Branch für Politur. Der Integrationsbranch ist der von [PR 20](https://github.com/MichaelKayos/Minimap/pull/20), `feature/new-areas-codebase-quality-session-templates` (im Folgenden „PR-20-Branch“); auf ihm baut alles auf. `main` bleibt in dieser Runde außen vor, PR 20 wird erst am Ende von Politur zusammengeführt.
- Vor dem Start: `git fetch origin` und `feature/fundament` auf den Stand des PR-20-Branchs bringen (am 9. Dezember stehen beide auf `90dec8f0`). Laufen die beiden auseinander, führt der Orchestrator sie selbstständig zusammen (`git merge origin/feature/new-areas-codebase-quality-session-templates`), löst Konflikte selbst und prüft danach. Dasselbe gilt vor jedem Push.
- `quality:change` läuft gegen den PR-20-Branch: `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates`. Vor dem Push einer Welle zeigt das genau die Befunde dieser Welle.
- Lege die Tickets **je Welle** an, wenn die Welle beginnt, nicht alle vorab: im genannten Bereich, mit der nächsten freien Nummer (Stand 9. Dezember: `technik` ab 159, `codebase-quality` ab 71, `terminal` ab 28, `app-rahmen` ab 37, `dateien` ab 28, `sessions` ab 46, `workflow-board` ab 54), im Format aus `issue-tracker.md`, auf Deutsch. Übernimm „Was“, „Abnahme“ und „Blockiert von“; ergänze „Bezug“ mit dem Abschnitt des Reviews. Trage danach in den Tabellen dieses Plans die Ticketnummern ein und ergänze die Liste in [`technik/spec.md`](../spec.md) nicht noch einmal (der Plan steht dort schon). Für den Ausblick (Wellen 3 bis 5) werden keine Tickets angelegt.
- Pakete der Art `bug` folgen den Regeln für Fehler in `issue-tracker.md`: erst nachstellen, erst ein Test, der scheitert.

**Beim Arbeiten**

- Ein Commit je Ticket, Betreff wie bisher (`technik/159: …`). Abgehakt und in die Prüfspalte geschoben (`stage: verify`) wird erst am Ende der Welle (siehe dort), in einem eigenen Commit je Welle; ein Ticket mit offenen Kriterien bleibt mit einem Kommentar, was fehlt.
- **Speicher:** Der Rechner hat 7 GB. Bis Paket 0.1 erledigt ist, läuft `npm test` nur mit begrenzten Workern (`npx vitest run --coverage --maxWorkers=3`, gemessen 3,6 GB und 71 s) und nie zweimal gleichzeitig. Unteragenten führen `npm run check` nicht selbst aus. Sie prüfen mit `npm run typecheck`, `npm run lint` und gezielten Tests (`npx vitest run <Pfade>`).
- **Prüfen je Welle, nicht je Zusammenführen:** `npm run check`, `npm run quality:change`, E2E (`npm run test:e2e`) und die Reviews laufen einmal je Welle durch den Koordinator, nachdem alles zusammengeführt ist. Erst danach werden Kriterien abgehakt.
- **Arbeitsbäume von Hand** von `feature/fundament` anlegen (`git worktree add`), nicht über `isolation: "worktree"`: Das zweigt von `main` ab.
- Befunde, die der Review als *inferred* führt, werden zuerst nachgestellt. Lässt sich einer nicht nachstellen, endet das Ticket mit dieser Feststellung im Kommentar und ohne Umbau.
- Keine neue Abstraktion, die hier nicht steht. Fällt beim Bauen auf, dass ein Paket mehr Zeremonie schafft als es streicht, hält der Unteragent an und meldet es.
- Was nur ein Mensch, ein Mac oder Windows klären kann, wird nicht geraten: Kriterium offen lassen, Kommentar schreiben, in „Entscheidungen für einen Menschen“ nachtragen.

**Unteragenten und Modelle**

- Der Koordinator läuft auf Opus 5.5. Er legt Tickets und Arbeitsbäume an, verteilt, führt zusammen, prüft je Welle und schreibt „Stand nach Welle N“. Selbst umsetzen soll er nicht, außer bei Konflikten beim Zusammenführen.
- Je Paket ein Unteragent (`general-purpose`) mit dem Modell aus der Spalte „Modell“ der Wellentabelle, gestartet mit `model: "opus"` oder `model: "sonnet"`.
  - `opus` bekommen Pakete, bei denen eine Naht neu geschnitten wird, die Nebenläufigkeit oder Sessions berühren, die nur über CI belegbar sind oder deren Ergebnis anderen Agenten als Vorlage dient (0.5).
  - `sonnet` bekommen Pakete, deren „Was“ den Weg schon vorgibt: Tests, kleine Härtungen, Messungen, Umbauten nach Muster.
  - Kein `fable`, kein `haiku` zum Umsetzen.
- Ein `sonnet`-Agent, der auf eine Entscheidung stößt, die der Plan nicht trifft, hält an und meldet sie, statt zu raten. Der Koordinator entscheidet sie selbst, wenn sie im Rahmen des Plans liegt, und startet sonst denselben Auftrag neu mit `opus`. Was dann noch offen ist, gehört unter „Entscheidungen für einen Menschen“.
- Der Auftrag an einen Unteragenten nennt: Ticketdatei, den eigenen Arbeitsbaum (nur dort arbeiten), die Regeln zu Speicher und Prüfung aus „Beim Arbeiten“, „ein Commit je Ticket, nichts abhaken“ und die erwartete Rückmeldung (Commit, geänderte Dateien, Stand jedes Kriteriums mit Beleg, offene Fragen).
- Höchstens drei Unteragenten gleichzeitig, wegen des Speichers. Pakete, die dieselben Dateien berühren (Welle 1: 1.4, 1.6, 1.7), laufen nacheinander.
- Suchen über viele Dateien: `Explore`. Proben „ohne Vorwissen“ (0.5): ein frischer `sonnet`-Agent, der nur die genannten Dokumente bekommt.
- Reviews je Welle: zwei Agenten auf `opus` nebeneinander, Standards und Spezifikation (Skill `code-review`, Basis der PR-20-Branch vor der Welle). Befunde gehen als Nacharbeit an den Agenten des Pakets oder in ein neues Ticket.

**Am Ende jeder Welle**

- `npm run check`, `npm run quality:change` (gegen den PR-20-Branch, siehe oben), `npm run test:e2e` grün; Ausgabe eines roten Laufs als Kommentar ins betroffene Ticket.
- Push auf den PR-20-Branch: `git push origin feature/fundament:feature/new-areas-codebase-quality-session-templates` (vorher zusammenführen, falls er weitergelaufen ist).
- Die Welle ist erst fertig, wenn CI auf PR 20 nach dem Push grün ist, unter Windows und macOS („Prüfungen“ und „Electron E2E“). Erst dann werden Kriterien abgehakt und Tickets in die Prüfspalte geschoben. Ein roter Lauf kommt mit seiner Ausgabe als Kommentar ins betroffene Ticket und wird in der Welle behoben.
- Die Rezepte in `docs/howto/` (Paket 0.5) stimmen mit dem neuen Stand; die Messlatte unten bekommt die neuen Zahlen in einer weiteren Spalte.
- Ein kurzer Abschnitt „Stand nach Welle N“ am Ende dieses Plans: was fertig ist, was offen blieb und warum.
- Nach Welle 2 hält der Orchestrator an. Eine frische Session prüft den Stand gegen den Ausblick und schreibt die Pakete der Wellen 3 bis 5 neu, mit Zahlen für die Messlatte.

## Messlatte

Gezählt im Review, Abschnitt 4 und 2.1. Ziel ist die Richtung; eine Zahl, die sich als falsch gewählt erweist, wird mit Begründung geändert, nicht umgangen. Die Tabelle enthält nur, was die Wellen 0 bis 2 bewegen; die Maße für die Oberfläche stehen im Ausblick.

| Maß | Heute | Ziel | Nach Welle 0 | Nach Welle 1 | Nach Welle 2 |
|---|---|---|---|---|---|
| `npm test` mit Vorgabewerten auf dem Entwicklungsrechner (7 GB) | vom Kernel beendet (über 4,6 GB) | läuft durch, unter 4 GB | läuft durch, Spitze 2,2–2,3 GB, 56 s (cq/72) | läuft durch (488 Testdateien, 5431 Tests) | läuft durch (502 Testdateien, 5579 Tests) |
| Schnelle Prüfung für die innere Schleife | gibt es nicht; `check` braucht über 5 min | `check:fast` unter 90 s | `check:fast` 22 s (Blattdatei) bis 61 s (`src/shared/commands.ts`); `check` 2 min 2 s (cq/73) | nicht bewegt | nicht gemessen |
| Neue Anfrage mit Ein- und Ausgabe | 4 bis 9 | 3 bis 5 | 4 bis 9 laut Rezept; Probe ohne Vorwissen: 4 (technik/160) | nicht bewegt | 3 bis 5 laut Rezept (technik/172) |
| Neues beobachtetes Ding | 6 bis 8 | 3 bis 4 | nicht bewegt | nicht bewegt | 4, mit vorhandenem Ereignis 3 (technik/167) |
| Neuer Port mit Adapter | 7 bis 9 | 5 | 4 bis 10 laut Rezept, nachgezählt (technik/160) | nicht bewegt | 5 ohne Fake, 6 mit Fake (technik/168) |
| `electron` zur Laufzeit außerhalb von `adapters/`, `app/`, `ipc/` | 8 Dateien | 0 | nicht bewegt | 8 Dateien (nicht bewegt) | 0 Dateien (technik/169) |
| Zustand auf Modulebene im Hauptprozess, ohne Adapter | 24, dazu Closures | 0 | nicht bewegt | nicht bewegt; ein Halter weniger (`followWorkflow` im Zusammenbau, technik/165) | 0, als ESLint-Regel; `new WindowPart()` auf Modulebene (5 Dateien) nicht erfasst (technik/170) |
| Einträge in `eslint-suppressions.json` | 26 in 23 Dateien | höchstens 6, jeder mit Grund | 26 in 23 Dateien, Deckel als Zahl im Test (cq/74) | 26 in 23 Dateien | 7 in 6 Dateien, jede begründet (technik/169) |
| `vi.mock` in Tests | 132, davon 38 für `app/api` | unter 70, für `app/api` 0 | 133, davon 39 Dateien mit `vi.mock` auf `app/api` | 135, davon 39 Dateien mit `vi.mock` auf `app/api` | 73 in 40 Dateien, für `app/api` 0 (technik/171) |
| `eslint.config.js` | 732 Zeilen | unter 450 | 444 Zeilen (cq/75) | 444 Zeilen | 494 Zeilen (über dem Ziel: neue Regeln aus 2.7, 2.9, 2.10) |
| Reiner Umzug einer Datei unter `src/` | bricht Lint-Tests und das Budget | ändert keinen Test | ändert keinen Test (Probe in cq/74, zweimal) | nicht geprüft | nicht geprüft |

## Welle 0: Prüfschleife und billigere Leitplanken

Zuerst, weil jede spätere Welle darauf steht: Die Prüfung muss auf dem Rechner und in CI grün laufen, schnell genug für die innere Schleife sein, und Umzüge dürfen keine Tests brechen. CI läuft wieder; nach Welle 0 sind „Prüfungen“ und „Electron E2E“ auf PR 20 unter Windows und macOS grün.

| Paket | Titel | Bereich | Art | Größe | Blockiert von | Modell |
|---|---|---|---|---|---|---|
| 0.0a (`technik/159`) | Windows-E2E wieder grün | `technik` | bug | S | – | `opus` |
| 0.0b (`codebase-quality/71`) | Ein Formatierer für das ganze Repo | `codebase-quality` | task | S | 0.0a | `sonnet` |
| 0.1 (`codebase-quality/72`) | `npm test` passt auf den Entwicklungsrechner | `codebase-quality` | bug | S | 0.0b | `sonnet` |
| 0.2 (`codebase-quality/73`) | Schnelle Schleife: `check:fast`, `test:watch`, Lint-Tests als eigenes Projekt | `codebase-quality` | task | S | 0.1 | `sonnet` |
| 0.3 (`codebase-quality/74`) | Lint-Tests entschlacken: Deckel als Zahl, keine festen Pfade, Budget am gebauten Paket | `codebase-quality` | task | M | 0.0b | `sonnet` |
| 0.4 (`codebase-quality/75`) | Ein Besitzer je Grenze: fallow für Richtungen, ESLint für Modul-Listen | `codebase-quality` | task | M | 0.3 | `opus` |
| 0.5 (`technik/160`) | Überblick über die Architektur und Rezepte für häufige Änderungen | `technik` | task | M | 0.0b | `opus` |
| 0.6 (`codebase-quality/76`) | Typprüfung über `src` hinaus; gemeinsame tsconfig-Basis | `codebase-quality` | task | M | 0.0b | `sonnet` |
| 0.7 (`technik/161`) | Notizen je Teilsystem: Regeln und bekannte Fallen bei Sessions, Terminal, Vertrag | `technik` | task | S | 0.0b | `sonnet` |
| 0.8 (`technik/162`) | E2E nimmt dem Entwickler nicht den Fokus | `technik` | task | S | 0.0b | `sonnet` |

Zuerst und allein 0.0a, dann 0.0b. Danach nebeneinander: 0.1, 0.3, 0.5, 0.6, 0.7, 0.8. Zuletzt 0.2 und 0.4.

### 0.0a Windows-E2E wieder grün

Bezug: keiner im Review; der Review hielt CI noch für blockiert. **Was:** Auf PR 20 scheitert „Electron E2E“ unter Windows seit dem Lauf vom 9. Dezember, 10:36 Uhr (um 10:09 Uhr grün) mit 4 von 109 Fällen: `05-raster-und-terminal:554` (Raster mit zwanzig Sessions), `07-terminal-anhaengen:201` (Fortschritt beim Beenden), `09-diagnose-und-menue:22` (Startzeile der Diagnose), `19-umbenennen:59` (`/rename` aus dem Terminal). Den auslösenden Commit zwischen den beiden Läufen eingrenzen, die Ursache beheben. Unter Linux lässt sich Windows nicht nachstellen: Belegt wird über CI. Dazu `technik/06` gegen den heutigen Stand prüfen (Läufe bei Push und Pull Request sind in GitHub belegt) und die Kriterien abhaken, die erfüllt sind.

**Abnahme:**
- [ ] Im Ticket stehen der auslösende Commit und die Ursache je Fall.
- [ ] „Electron E2E“ auf PR 20 ist unter Windows und macOS grün (Link zum Lauf im Ticket).
- [ ] `technik/06` ist mit Belegen aus GitHub aktualisiert und, wenn erfüllt, in der Prüfspalte.

### 0.0b Ein Formatierer

Bezug: „Entscheidungen“, entschieden am 9. Dezember 2026. **Was:** Ein Formatierer (Vorschlag: oxfmt; passt er nicht, Prettier) für das ganze Repo, eingeführt als ein einzelner Commit, der nur formatiert, bevor die übrigen Pakete der Welle 0 beginnen. Ein Befehl `npm run format`; `npm run check` prüft die Formatierung. Der Commit kommt in `.git-blame-ignore-revs`.

**Abnahme:**
- [ ] Ein Commit enthält nur die Formatierung; `npm run check` ist davor und danach grün.
- [ ] `.git-blame-ignore-revs` nennt ihn; CLAUDE.md nennt `npm run format`.
- [ ] Eine falsch formatierte Datei lässt `npm run check` scheitern (Probe im Ticket).

### 0.1 `npm test` passt auf den Entwicklungsrechner

Bezug: Review 2.1. **Was:** `npm test` wird mit Vorgabewerten vom Kernel beendet: Das Projekt `dom` läuft mit `pool: 'vmThreads'` in einem Prozess, der über 4,6 GB wächst. Die Zahl der Worker oder der Speicher je Worker wird in `vitest.config.ts` begrenzt (die Namen der Optionen in der Doku von Vitest 5 nachlesen, nicht raten), sodass niemand eine Umgebungsvariable kennen muss. CI darf mehr nehmen.

**Abnahme:**
- [ ] `systemd-run --user --scope -p MemoryMax=4G -p MemorySwapMax=0 npm test` läuft dreimal hintereinander durch; Spitze des Speichers (`/usr/bin/time -v`) steht im Ticket.
- [ ] Die Laufzeit steht daneben, mit dem Wert vorher (71 s mit drei Workern).
- [ ] [ADR 0010](../../../docs/adr/0010-komponententests-mit-happy-dom.md) nennt die Grenze und den Grund; `technik/152` verweist darauf.
- [ ] CLAUDE.md sagt in einem Satz, dass zwei Läufe von `npm run check` nicht nebeneinander laufen.

### 0.2 Schnelle Schleife

Bezug: Review 7. **Was:** `npm run check:fast` (Typprüfung, oxlint, betroffene Unit-Tests ohne Coverage), `npm run test:watch`, die Tests unter `tests/lint/` als eigenes Vitest-Projekt `lint` (sie starten ESLint und dauern lange). Coverage nur noch in `check`. In CLAUDE.md unter „Commands“ steht, wann welcher Befehl gilt; `check` bleibt die Bedingung vor der Prüfspalte.

**Abnahme:**
- [ ] `check:fast` läuft auf diesem Rechner unter 90 s; Zeit im Ticket.
- [ ] `npx vitest run --project lint` und `--project node`/`dom` laufen einzeln.
- [ ] `npm run check` prüft denselben Umfang wie vorher (Zahl der Testdateien vorher und nachher im Ticket).

### 0.3 Lint-Tests entschlacken

Bezug: Review 7 und 1. **Was:** Urteile je Datei in `tests/lint/`:

| Datei | Urteil |
|---|---|
| `abhaengigkeiten-exakt`, `anker-mit-rueckfall`, `fixtures-ort`, `gestaltung`, `pfade-im-buendel`, `typbasiert`, `zustand-auf-modulebene`, `ohne-typen.ts` | bleiben |
| `feste-texte` | bleibt vorerst; die Liste der Ausnahmen wird nach Muster statt nach Dateipfad geführt |
| `komponenten-ohne-schreiben`, `luecken-der-regeln`, `schichten-der-oberflaeche` | bleiben; importieren ihre Listen aus `eslint.config.js`, statt sie zu kopieren; `luecken-der-regeln` und `grenzen` teilen eine Tabelle von Fällen |
| `einstiegsbudget` | bleibt, zieht zu den Unit-Tests der Skripte; das Budget misst den gebauten Einstieg (`out/renderer/assets/index-*.js`) und die verbotenen Pakete, nicht Quellbytes |
| `unterdrueckungen` | Deckel als Zahlen (Dateien und Summe), nicht als Liste von Schlüsseln |
| `e2e-treiber` | wird zu `no-restricted-imports` auf die Namen des Geschirrs |
| `gebuendelte-pakete` | die Liste entsteht aus dem Build, statt dreimal gepflegt zu werden |
| `fenster-tasten`, `grenzen`, `speicher-der-oberflaeche` | kürzen: Listen „früherer“ Dateien und die Fälle für das nicht vorhandene `src/main/features/` streichen; Probedateien per Glob wählen |
| `oberflaeche-links`, `session-namen` | löschen (die Regel selbst läuft in `npm run lint`; die Session ohne Titel prüft ein Komponententest) |
| `reduzierte-bewegung` | eine globale Regel für `prefers-reduced-motion` in den Stilen der App, dann löschen |

**Abnahme:**
- [ ] Probe: In einem Arbeitsbaum wird eine beliebige Datei unter `src/main` und eine unter `src/renderer/src` umbenannt und ihre Importe angepasst; `npx vitest run --project lint` und `npm run quality` bleiben ohne weitere Änderung grün. Die Probe wird verworfen.
- [ ] Kein Test unter `tests/lint/` enthält ein Literal eines Pfads unter `src/`, außer als Glob oder als erfundene Datei für einen Regeltest.
- [ ] Das Budget für den Einstieg schlägt an, wenn `@xyflow/vue` oder `shiki` im Einstieg landet oder der gebaute Einstieg über der Toleranz wächst (je ein Test).

### 0.4 Ein Besitzer je Grenze

Bezug: Review 7 und 5.2. **Was:** Die Richtungen zwischen den Zonen prüft nur noch fallow (`.fallowrc.jsonc`); die doppelten Regeln in `eslint-plugin-boundaries` entfallen. ESLint behält die Listen erlaubter Module (`electron`, `node:fs`, `node-pty`, …), erzeugt aus einer Tabelle `{ Modul → erlaubte Globs }`, statt in neun Blöcken wiederholt. Das Modell der Oberfläche ist in beiden Werkzeugen dasselbe (Zone für `composables/`; `canvas/`, `preview/`, `search/` als reine Module). Die Regeln für `src/main/features/*` fallen weg (siehe Paket 2.8).

**Abnahme:**
- [ ] Jede Richtung steht in genau einem Werkzeug; eine Tabelle in `docs/architecture.md` sagt, welches.
- [ ] Je Richtung ein Test, der einen Verstoß in einer erfundenen Datei findet.
- [ ] `eslint.config.js` hat unter 450 Zeilen; die Meldungen von `npm run lint` für die echten Dateien sind vorher und nachher gleich (Vergleich im Ticket).

### 0.5 Überblick über die Architektur und Rezepte

Bezug: Review 7 (Docs) und 4. **Was:** `docs/architecture.md`, eine Seite: Schichten, Ordner, was wohin gehört, welche Regel welches Werkzeug prüft. Dazu `docs/howto/` mit je einer kurzen Datei: Anfrage oder Ereignis hinzufügen, Port mit Adapter, Ansicht im Hauptbereich, gespeicherte Einstellung, Menübefehl mit Kürzel, Dialog, E2E-Fall, Feld am Ticket. Jedes Rezept nennt die Dateien in der Reihenfolge, in der man sie ändert. In CLAUDE.md ein Block „Konventionen“: Bezeichner englisch; Kommentare, Testnamen und Tickets deutsch; ein Muster für Ergebnisse statt Ausnahmen (aus Paket 2.12, bis dahin der heutige Stand); wo Tests und Fixtures liegen. Veraltetes richtigstellen: `docs/review/spec.md` Abschnitt 2.2 als überholt kennzeichnen und auf den Überblick zeigen; README und `docs/electron-testing.md` (fallow blockiert; drei Vitest-Projekte; Fixtures unter `fixtures/`; sechs Bilder).

**Abnahme:**
- [ ] Ein Unteragent ohne Vorwissen fügt nur mit `docs/architecture.md` und dem Rezept eine Probe-Anfrage hinzu (Arbeitsbaum, wird verworfen) und meldet, was fehlte; die Lücken sind geschlossen.
- [ ] Jede Pfadangabe in den neuen Dateien zeigt auf eine vorhandene Datei (Skript oder Test).
- [ ] CLAUDE.md verweist auf beide; es bleibt kurz.

### 0.6 Typprüfung über `src` hinaus

Bezug: Review 7 und 8.1. **Was:** Die typbasierten Regeln (`no-floating-promises`, `no-misused-promises`, `switch-exhaustiveness-check`) gelten auch für `tests/**/*.ts`. Eine `tsconfig.base.json` hält die gemeinsamen Schalter; dazu `isolatedModules`, `verbatimModuleSyntax`, `erasableSyntaxOnly`. `scripts/**/*.mjs` und `tests/web/*.mjs` bekommen ein Projekt mit `checkJs`. Die E2E-Spezifikationen laufen `strict`.

**Abnahme:**
- [ ] Befunde in Tests sind behoben; was bleibt, steht mit Zahl im Ticket und als Unterdrückung unter dem Deckel aus 0.3.
- [ ] `npm run typecheck` umfasst vier Projekte; ein absichtlicher Typfehler in einem Skript und in einer E2E-Datei lässt ihn scheitern (Probe im Ticket).
- [ ] Die drei Schalter sind in der Basis gesetzt.

### 0.7 Notizen je Teilsystem

Bezug: Review 8.3. **Was:** Kurze `CLAUDE.md` neben dem Code, die Claude Code beim Arbeiten im Ordner lädt: `src/main/sessions/` und `src/main/terminal/` (die Regel „nie zwei Prozesse an einer Session“, wer sie heute durchsetzt, die bekannten Fallen: Anhängen über ein Neuladen, `/clear`, Start-Terminal, Absturz des Helfers), `src/shared/contract/` (Verweis auf das Rezept, Anfrage oder Nachricht). Je Datei höchstens 40 Zeilen; Regeln und Fallen, keine Beschreibung des Codes.

**Abnahme:**
- [ ] Drei Dateien; jede Falle nennt Ticket oder Commit, aus dem sie stammt.
- [ ] Nichts darin wiederholt `GLOSSARY.md` oder einen ADR; es verweist.

### 0.8 E2E nimmt dem Entwickler nicht den Fokus

Bezug: Review 8.3. **Was:** Prüfen, ob die Fenster der E2E-Läufe auf dem Bildschirm des Entwicklers erscheinen und den Fokus nehmen; wenn ja, unter Linux über `xvfb` (der Läufer kann es schon) und sonst ohne Aktivieren starten, soweit die Fälle das zulassen.

**Abnahme:**
- [ ] Im Ticket steht je System, was heute geschieht; unter Linux läuft `npm run test:e2e` ohne sichtbares Fenster.

## Welle 1: Fehler und Risiken

Kleine, voneinander unabhängige Änderungen. Jedes Paket der Art `bug` beginnt mit dem Test, der scheitert.

| Paket | Titel | Bereich | Art | Größe | Blockiert von | Modell |
|---|---|---|---|---|---|---|
| 1.1 (`dateien/28`) | Eine neue Datei entsteht ohne den atomaren Weg | `dateien` | bug | S | – | `sonnet` |
| 1.2 (`technik/163`) | Ein Abbau: Beenden und `dispose` aus einer Liste | `technik` | task | M | – | `opus` |
| 1.3 (`app-rahmen/37`) | Beenden: Weg ohne Rückfrage, Abmelden vom System, keine Fenster während der Schritte | `app-rahmen` | bug | M | 1.2 | `opus` |
| 1.4 (`sessions/46`) | Ein offener Start in einem Fenster blockiert das Anhängen in allen anderen | `sessions` | bug | S | – | `sonnet` |
| 1.5 (`technik/164`) | Fehler von Anfragen: protokolliert, mit Grund als Daten, übersetzt an einer Stelle | `technik` | task | M | – | `opus` |
| 1.6 (`terminal/28`) | Nach `/clear` bleibt das alte Anhängen bestehen | `terminal` | bug | M | – | `opus` |
| 1.7 (`terminal/29`) | Das Start-Terminal kann für immer hängen | `terminal` | bug | M | – | `opus` |
| 1.8 (`technik/165`) | Kleine Härtung: `publish`, synchrones `stat`, Zuhörer des Boards | `technik` | task | S | – | `sonnet` |
| 1.9 (`dateien/29`) | Reste am Textschreiber und an den App-Daten | `dateien` | task | S | 1.1 | `sonnet` |
| 1.10 (`dateien/30`) | Der Explorer hängt Wächter bei jeder Meldung neu an | `dateien` | bug | S | – | `sonnet` |
| 1.11 (`sessions/47`) | Die Status-Abfrage ruht nie | `sessions` | task | M | – | `sonnet` |
| 1.12 (`terminal/30`) | WebGL-Kontexte unter Linux mit vielen Sessions messen | `terminal` | research | S | – | `sonnet` |

Nebeneinander: alle außer den genannten Abhängigkeiten. 1.4, 1.6 und 1.7 berühren `src/main/sessions` und `src/main/terminal`: nacheinander oder mit klarer Aufteilung der Dateien.

### 1.1 Neue Datei atomar

Bezug: Review 3.1. **Was:** `createExclusiveAt` schreibt Text über Temp-Datei, `fsync` und `link()` wie `expect: 'absent'`; `wx` bleibt nur der Rückfall ohne harte Verweise.

**Abnahme:**
- [ ] Ein Test liest während des Anlegens und sieht die Datei entweder gar nicht oder ganz; er scheitert vor der Änderung.
- [ ] Ein Fall in `fixtures/files/` beschreibt das Verhalten; die Konformität läuft gegen den echten Adapter.
- [ ] Tickets, `spec.md`, `workflow.json`, Vorlagen und Dateien der Einrichtung gehen über diesen Weg (Aufrufer im Ticket gelistet).

### 1.2 Ein Abbau

Bezug: Review 3.2. **Was:** Eine Liste von Ressourcen im Zusammenbau; eine Ressource darf ein asynchrones `shutdown()` nennen. Die Schritte des Beendens entstehen aus der Liste und enden mit `dispose()`. `disposeAll` fängt je Eintrag und protokolliert. Die Reihenfolge stimmt: erst die Bereiche der Fenster, dann der PTY-Port. `Disposable` hat eine Definition statt drei; `disposeAll` zieht aus `ipc/routes/`.

**Abnahme:**
- [ ] Ein Test: Wirft ein `dispose`, laufen die übrigen und der Fehler steht im Protokoll.
- [ ] Ein Test mit falscher Hülle: Nach dem Beenden ist jede Ressource freigegeben, die `own()` bekommen hat, in der genannten Reihenfolge.
- [ ] `quit-flow.ts` nennt keine einzelnen Schritte der App mehr; ein neuer Dienst braucht nur `own()`.

### 1.3 Beenden: drei Lücken

Bezug: Review 3.3. **Was:** (a) Ist keine Umgebung offen und kein Stoppen im Gang, hält `before-quit` nichts an. (b) `second-instance` und `activate` öffnen kein Fenster, solange das Beenden läuft. (c) Die Phase `allowed` fällt nach einer Frist auf `idle` zurück, wenn `will-quit` ausbleibt. (d) Ein Fehler in `compose` vor `whenReady` endet mit Meldung und `exit(1)`. (e) Abmelden und Herunterfahren unter Windows (`query-session-end`, `session-end`; Doku von Electron 45 lesen) laufen in denselben Ablauf.

**Abnahme:**
- [ ] Je Punkt (a) bis (d) ein Unit-Test am Ablauf, der vorher scheitert.
- [ ] (e): Verhalten in der Doku belegt und umgesetzt; unter Windows und macOS nicht geprüft, das steht als offenes Kriterium für einen Menschen.
- [ ] macOS: „Abmelden wird nicht mehr abgebrochen, wenn nichts offen ist“ bleibt offen für einen Mac.

### 1.4 Offener Start blockiert Anhängen

Bezug: Review 3.4. **Was:** `mayAttach` wartet nur auf Starts, die noch keine ID zum Anhängen haben, und nur auf Starts in der Umgebung des fragenden Fensters.

**Abnahme:**
- [ ] Ein Test: Ein Start in Fenster A wartet auf den Nutzer; Fenster B hängt eine andere Session ohne Verzögerung an. Scheitert vorher.
- [ ] Ein Test hält die Regel fest, für die das Warten da ist (dieselbe Umgebung, Start noch ohne ID).

### 1.5 Fehler von Anfragen

Bezug: Review 3.5 und 5.4. **Was:** Der Router protokolliert Fehler ohne Art. Über IPC geht bei Dateifehlern `{ reason, entry }` statt eines Textes; die Oberfläche übersetzt in einer Tabelle (`saveProblemText` gibt es schon). Für unerwartete Fehler ein allgemeiner Satz, der rohe Text unter „Details“. `failureFrom(error)` in `shared/failure.ts` ersetzt die drei Stellen, die die Art verlieren. Der Abgleich von Fehlermeldungen des Systems per Regex in `shared/explorer-delete.ts` entfällt, soweit der Port den Grund liefert.

**Abnahme:**
- [ ] Ein Test: Wirft ein Handler einen `Error`, steht er im Protokoll, und die Oberfläche zeigt keinen absoluten Pfad.
- [ ] Kein Text der Form `"<grund>: <pfad>"` geht mehr über den Vertrag (Suche im Ticket).
- [ ] Ein E2E-Fall prüft, dass eine Art (`FailureKind`) über das echte IPC in der Oberfläche ankommt.

### 1.6 Nach `/clear` bleibt das alte Anhängen

Bezug: Review 3.6 (*inferred*). **Was:** Zuerst mit echtem `claude` nachstellen: Laufen nach `/clear` zwei `claude attach` für denselben Job, oder beendet Claude Code den alten? Erlaubt (entschieden am 9. Dezember 2026): höchstens zwei kurze Sessions in einem leeren Ordner unter dem Scratchpad, ohne Schreibrechte im Repo. Geht das nicht, bleibt das Kriterium offen für einen Menschen. Danach: Die Oberfläche meldet das Ende einer Kachel (`terminal.detach` beim Abbau des Terminals); der Lebenszyklus kennt den Übergang zur neuen ID.

**Abnahme:**
- [ ] Im Ticket steht das beobachtete Verhalten mit Version von Claude Code und Prozessliste.
- [ ] Ein Fall in der Fixture-Tabelle des Lebenszyklus: Nach dem Wechsel der ID ist höchstens ein Terminal je Job angehängt und kein Eintrag bleibt zurück.
- [ ] `src/main/terminal/CLAUDE.md` (Paket 0.7) nennt die Falle.

### 1.7 Start-Terminal hängt

Bezug: Review 3.7. **Was:** Das Start-Terminal läuft durch denselben Lebenszyklus wie jedes Terminal (eigene ID); `terminal-pty.ts` als zweiter Ausführer der Ende-Wirkungen entfällt. Ein Start endet auch bei `lost`.

**Abnahme:**
- [ ] Ein Test: Überlebt der Prozess das harte Beenden, endet der Start mit einem Ergebnis; scheitert vorher.
- [ ] Es gibt einen Ausführer der Wirkungen, nicht zwei.

### 1.8 Kleine Härtung

Bezug: Review 3.7. **Was:** `publish` prüft selbst, ob die Seite noch lebt; die Prüfungen an den Aufrufstellen entfallen. `isFolderNow` wird asynchron; „fehlt“ wird nachgereicht. Die Zuhörer aus `routeWorkflow` entstehen im Zusammenbau und werden freigegeben; die offene Ablehnung bekommt ein `catch`.

**Abnahme:**
- [ ] Je Punkt ein Test; `grep` nach `statSync` in `src/main` außerhalb der Adapter ist leer bis auf begründete Stellen (Protokoll, App-Daten).

### 1.9 Reste am Textschreiber und an den App-Daten

Bezug: Review 3.7 und 2.2. **Was:** Wiederholen bei „belegt“ nur unter Windows; `.probe`-Dateien werden aufgeräumt; `deleteTemplate` löscht mit Bedingung. App-Daten: Jede Datei trägt `version`; gültiges JSON falscher Form wird wie eine kaputte Datei beiseitegelegt; `setBoardPreferences` schreibt einmal.

**Abnahme:**
- [ ] Je Punkt ein Test oder ein Fall in `fixtures/files/`.

### 1.10 Explorer hängt Wächter neu an

Bezug: Review 3.7 (*Wirkung inferred*). **Was:** Zuerst zählen (Test mit gezähltem Wächter), dann nur neu anhängen, wenn sich die Identität des Ordners geändert hat, und über den Sammler.

**Abnahme:**
- [ ] Ein Test zählt: 100 Meldungen unter einem aufgeklappten Ordner führen zu höchstens einem neuen Anhängen. Scheitert vorher oder das Ticket endet mit „nicht nachstellbar“.

### 1.11 Status-Abfrage ruht nie

Bezug: Review 3.7 und 8.3. **Was:** `claude agents --json` läuft seltener, wenn kein Fenster den Fokus hat und sich nichts geändert hat, und sofort bei einem Ereignis der Transkript- oder Job-Dateien. Die Regel ist eine reine Funktion in `src/shared`.

**Abnahme:**
- [ ] Ein Leistungsvertrag (zählt Aufrufe mit falscher Uhr, misst keine Zeit): Aufrufe je Minute mit Fokus, ohne Fokus, nach einem Ereignis.
- [ ] Die Zeit bis zur Anzeige eines Statuswechsels im fokussierten Fenster ist nicht länger als heute (Messung mit dem vorhandenen Zeitmaß `claude.agents`).

### 1.12 WebGL-Kontexte unter Linux messen

Bezug: Review 3.7, [ADR 0003](../../../docs/adr/0003-terminals-unter-windows-ohne-webgl.md). **Was:** Mit 20 offenen Sessions unter Linux messen, ob Kacheln ihren Kontext verlieren und die PTY dadurch ihre Größe ändert. Ergebnis als Vorschlag: ein Renderer und eine Größenregel auf allen Systemen, oder der heutige Stand mit Begründung.

**Abnahme:**
- [ ] Messwerte und Vorschlag im Ticket; macOS bleibt als Frage für einen Mac offen. Kein Umbau in diesem Ticket.

## Welle 2: Nähte vollenden

Hauptprozess, Vertrag und Typen. Die Pakete streichen mehr, als sie einführen.

| Paket | Titel | Bereich | Art | Größe | Blockiert von | Modell |
|---|---|---|---|---|---|---|
| 2.1 (`technik/166`) | `update` als der eine Schreibweg | `technik` | task | L | 1.1, 1.9 | `opus` |
| 2.2 (`workflow-board/54`) | Das Board liest gezielt; Schreiber bekommen den Stand | `workflow-board` | task | M | 2.1 | `sonnet` |
| 2.3 (`technik/167`) | Wächter über den Zusammenbau; ein Helfer fürs Folgen | `technik` | task | M | 1.10 | `opus` |
| 2.4 (`technik/168`) | `compose` importiert keinen Adapter | `technik` | task | M | 1.2 | `opus` |
| 2.5 (`technik/169`) | Electron aus der Hülle in die Adapter; Kontextmenüs über einen Port | `technik` | task | L | 2.4 | `opus` |
| 2.6 (`sessions/48`) | `SessionAccess`: die Regel „wer darf anhängen“ als reine Funktion | `sessions` | task | L | 1.4, 1.6, 1.7 | `opus` |
| 2.7 (`technik/170`) | Kein Zustand auf Modulebene außerhalb der Adapter | `technik` | task | M | 2.3, 2.5, 2.6 | `sonnet` |
| 2.8 (`codebase-quality/77`) | Die Ordner des Hauptprozesses als Funktionen mit Einstiegsdatei | `codebase-quality` | task | M | 0.4, 2.5 | `opus` |
| 2.9 (`technik/171`) | Der Vertrag wird in Tests und E2E wirklich geprüft | `technik` | task | M | – | `opus` |
| 2.10 (`technik/172`) | Vertrag: ableiten statt von Hand schreiben | `technik` | task | M | 2.9 | `opus` |
| 2.12 (`technik/173`) | Gespeicherte Dateien mit Schemas lesen; ein Muster für Ergebnisse | `technik` | task | M | – | `sonnet` |

Nebeneinander: Strang Dateien (2.1 → 2.2, 2.3), Strang Hülle (2.4 → 2.5 → 2.8), Strang Sessions (2.6), Strang Vertrag (2.9 → 2.10), dazu 2.12. Paket 2.7 zuletzt.

### 2.1 `update` als der eine Schreibweg

Bezug: Review 5.1, 8.2. **Was:** `update(environment, entry, fn, { expect?, create? })` mit einem Ergebnistyp. Die acht Abläufe „lesen, Hash vergleichen, rechnen, `writeText`“ (Ticket, Spezifikation, Epic, Sunset, Repo-Konfiguration, Vorlage, Canvas, Editor) gehen darüber; für Tickets ein Helfer, der das Frontmatter ändert. `serially` in `write-queue.ts` bleibt nur für die Vergabe von Nummern. Das Speichern im Editor behält `version` und Form und wird ein Aufruf statt fünf; `writing()` mit `realpathSync` entfällt, wenn die Vorschau es nicht mehr braucht. `Resolved.target` verlässt den Port nicht mehr, außer für Papierkorb, Öffnen und Wächter, und heißt dort so.

**Abnahme:**
- [ ] `writeText` hat außerhalb der Adapter keinen Aufrufer mehr, oder jeder verbliebene ist im Ticket begründet.
- [ ] Die Zahl der Ergebnis-Typen und Übersetzer aus `FileReason` vorher und nachher steht im Ticket (heute 8 und 5).
- [ ] Die Konformität (`fixtures/files/`) deckt `update` mit `expect` und `create`; `memoryFiles` besteht dieselbe Suite für die Methoden, die es anbietet.
- [ ] Die vorhandenen Wettlauf-Tests laufen unverändert grün.

### 2.2 Das Board liest gezielt

Bezug: Review 5.1. **Was:** Geparste Tickets werden nach dem Stempel aus `stat` gehalten; ein Ordner wird je Auflistung einmal aufgelöst; Schreiber bekommen den Stand, der schon im Speicher liegt, statt das Board neu zu lesen. Der Vergleich der Stände läuft nicht mehr über `JSON.stringify` des ganzen Boards.

**Abnahme:**
- [ ] Ein Leistungsvertrag zählt Aufrufe am Port: erstes Lesen von 400 Tickets, erneutes Lesen nach einer Änderung an einem Ticket (Ziel: Aufrufe proportional zur Änderung), ein Schreiben.
- [ ] Die Zahlen vorher und nachher stehen im Ticket.

### 2.3 Wächter über den Zusammenbau; ein Helfer fürs Folgen

Bezug: Review 5.3. **Was:** `FileWatcher` ist Teil von `AppParts`. Ein Helfer `follow({ read, same, publish })` (sammeln, ein Lesen zur Zeit, veraltet-Marke, gleich bleibt still, Stand-Zähler) ersetzt die drei Kopien; eine Variante mit Abfrage die vier Abfrage-Schleifen, mit längerem Abstand, solange sich nichts ändert. Ein Fake des Wächters unter `tests/fakes/` statt drei.

**Abnahme:**
- [ ] Keine Datei außerhalb von `app/` importiert den chokidar-Adapter.
- [ ] Die Schleife steht einmal; ein neues beobachtetes Ding braucht kein eigenes (Rezept in `docs/howto/`).
- [ ] Ein Leistungsvertrag: Abfragen je Minute einer unveränderten Vorschau.

### 2.4 `compose` importiert keinen Adapter

Bezug: Review 5.2. **Was:** `AppParts` trägt auch Fenster, Menü, PTY, App-Daten und CLI. `compose` importiert nichts aus `adapters/`. Der E2E-Einstieg nutzt `hostParts()` mit Ersatz für einzelne Teile. Die Bündel für Fortsetzen, Stoppen und Umbenennen baut das Modul Sessions, nicht `compose`. `pty-spawner.ts`, `permissions.ts` und das `switch` in `followWindowLifecycle` gehen in ihre Aufrufer auf.

**Abnahme:**
- [ ] `tests/unit/main/app/compose.test.ts` kommt ohne `vi.mock` aus.
- [ ] `tests/e2e/build/main.ts` wiederholt keine Verdrahtung.
- [ ] Ein neuer Port braucht höchstens fünf Dateien (Port, Adapter, `host-parts`, Fake, Verbraucher); im Rezept nachgezählt.

### 2.5 Electron aus der Hülle

Bezug: Review 5.2. **Was:** `windows.ts`, `attention-window.ts`, `menu.ts`, `window-state-store.ts` und der Teil von `diagnostics.ts`, der aufzeichnet, ziehen nach `adapters/electron/`. Ein Port `MenuHost.popup(page, einträge) → id` für Kontextmenüs; Funktionen bauen kein `Menu` mehr. `AppShell` bekommt `preferredLanguages()` und `workAreas()`. `MenuActions` und seine Eins-zu-eins-Zuordnung entfallen mit Paket 3.1.

**Abnahme:**
- [ ] Keine Datei außerhalb von `adapters/`, `app/` und `ipc/` importiert `electron`, auch nicht als Typ.
- [ ] `eslint-suppressions.json` hat höchstens sechs Einträge; jeder ist im Ticket begründet.
- [ ] Session-Menü und Eintrags-Menü sind Daten; ein Unit-Test prüft sie ohne Electron.

### 2.6 `SessionAccess`

Bezug: Review 5.5. **Was:** Eine reine Funktion in `src/shared` für den Zugang zu einer Session: reserviert, wird fortgesetzt, wird gestoppt, angehängt, endet. Sie ersetzt die Kette `mayAttach → resumeClaimFor → undisturbedByStop → terminalsEnded → attachTerminal` und die 13 Halter auf Modulebene in `terminals`, `start-terminal`, `resume`, `new-session`, `stop`, `rename`. Erzeugt im Zusammenbau. Mit Fixture-Tabelle; die Invariante „je Session höchstens ein Prozess, der schreibt“ wird nach jedem Schritt geprüft.

**Abnahme:**
- [ ] Die Tabelle deckt: zwei Fenster wollen dieselbe Session; Anhängen während Stoppen, Fortsetzen und Umbenennen; Neuladen mitten im Anhängen; `/clear`; Start in einem anderen Fenster.
- [ ] Die Tests der Route kommen ohne Mock der Geschwister aus.
- [ ] Das Verhalten in E2E (`07-terminal-anhaengen`, `06-rueckfragen`) ist unverändert.

### 2.7 Kein Zustand auf Modulebene

Bezug: Review 5.2. **Was:** Was übrig ist (`window-title`, `attention-window`, `stop`, `stop-from-window`, `workflow/watch`, Closures in `quit-question`, `leave`, `stop-question`, der Setter `onAttachmentsChanged`), entsteht im Zusammenbau. Der Zähltest wird zu einer ESLint-Regel für `let`, `new Map` und `new Set` auf Modulebene unter `src/main` außerhalb der Adapter.

**Abnahme:**
- [ ] Die Regel meldet null Stellen ohne Unterdrückung; der Zähltest ist gelöscht.
- [ ] Zwei Aufrufe von `compose` in einem Test teilen keinen Zustand.

### 2.8 Ordner des Hauptprozesses als Funktionen

Bezug: Review 5.2. **Was:** Jeder Ordner unter `src/main` (außer `app`, `ports`, `adapters`, `ipc`, `page`) ist eine Funktion mit einer Einstiegsdatei; andere Ordner importieren nur diese. Die zwei Zyklen (`windows` ↔ `quit`; `sessions` → `terminal` → `rename` → `sessions`) werden aufgelöst. Geprüft durch fallow (eine Zone je Ordner) nach Paket 0.4. Kein Umzug nach `features/`: entschieden am 9. Dezember 2026, siehe `technik/135`.

**Abnahme:**
- [ ] Die Zahl tiefer Importe über Ordnergrenzen (heute etwa 80) ist null oder steht als fallende Liste fest.
- [ ] Kein Zyklus zwischen Ordnern; ein Test mit erfundener Datei zeigt, dass die Regel greift.

### 2.9 Der Vertrag wird wirklich geprüft

Bezug: Review 5.4. **Was:** Ein `routeHarness` unter `tests/support/` auf dem echten Router mit `call(entry, input, sender)`, der bei einer Ausgabe außerhalb des Schemas wirft; die sechs selbstgebauten Router entfallen. `checkOutgoing` bekommt eine Art: wirft in Vitest, protokolliert im Entwicklungs-Build, ist im E2E-Build an, und eine protokollierte Abweichung lässt den E2E-Lauf scheitern. `FakeApi.answer(entry, fn)` prüft Antworten gegen das Schema. Eine Lint-Regel verbietet `vi.mock` für `app/api` (die Vitest-Konfiguration tauscht es schon).

**Abnahme:**
- [ ] Probe: Eine Route gibt absichtlich ein falsches Feld zurück; Unit-Test und E2E scheitern. Probe verworfen, Ergebnis im Ticket.
- [ ] `vi.mock` für `app/api`: von 38 auf 0.
- [ ] Der Test, der „trotzdem senden“ festhält, beschreibt nur noch den ausgelieferten Build.

### 2.10 Vertrag: ableiten statt schreiben

Bezug: Review 5.4, 6. **Was:** Ereignisse je Session tragen ihren Schlüssel im Eintrag (`event(kanal, schema, { key: 'sessionId' })`); `createApi`, `MinimapApi` und die Fake-API entstehen in einer Schleife über den Vertrag. `router.area(contract.git, { … })` als abgebildeter Typ: Ein fehlender Handler ist ein Fehler des Übersetzers. Einträge sind als lesend oder ändernd markiert; die Lint-Regel für Komponenten und ihr Test lesen diese eine Angabe. `schemaOf` an den acht verbliebenen Stellen, mit einer Fehlermeldung, die das Feld nennt. `FailureKind` einmal. Der Test des Manifests prüft, dass sich alles umwandeln lässt, ohne feste Zahl. `ready()` verlässt `MinimapApi`.

**Abnahme:**
- [ ] Eine neue Anfrage braucht drei bis fünf Dateien; ein neues Ereignis je Session eine Änderung im Vertrag und eine beim Verbraucher (im Rezept nachgezählt).
- [ ] Probe: Ein Eintrag ohne Handler lässt `npm run typecheck` scheitern.
- [ ] Keine Liste von Vertragseinträgen steht zweimal im Repo.

### 2.12 Gespeicherte Dateien mit Schemas; ein Muster für Ergebnisse

Bezug: Review 7. **Was:** `shared/workflow/config.ts`, Fensterzustand, zuletzt geöffnete Umgebungen und die Auswahl für neue Sessions lesen mit Valibot statt mit Casts; ein Helfer für „ist ein Objekt“ statt drei. Ein Muster für Ergebnisse (`ok` mit Wert, sonst `reason` aus einer geschlossenen Menge), in `docs/architecture.md` beschrieben; neue Stellen folgen ihm, vorhandene bei Berührung.

**Abnahme:**
- [ ] `as` in `src/shared/workflow/config.ts`: von 11 auf 0.
- [ ] Die Regel steht in CLAUDE.md unter „Konventionen“ mit einem Beispiel.

## Ausblick: Wellen 3 bis 5

Nicht verbindlich, keine Tickets. Nach Welle 2 prüft eine frische Session den Stand gegen diesen Ausblick und schreibt die Pakete neu: Viele hängen davon ab, wie 2.4, 2.5 und 2.10 ausgehen, und ihre Zahlen sind heute geschätzt. Die Nummern bleiben als Verweis stehen.

**Messlatte für den Ausblick** (gezählt im Review, Abschnitt 4):

| Maß | Heute | Ziel |
|---|---|---|
| Neuer Menübefehl, der ans Fenster geht | 8 Dateien | 4 (Register, zwei Kataloge, Handler) |
| Neuer Dialog mit Kürzel und Menüeintrag | 10 bis 12 | 6 |
| Neue gespeicherte Einstellung | 6 bis 7 | 2 bis 3 |
| Neue Ansicht im Hauptbereich mit Verlauf | 6 bis 8, mit „Gehe zu“ etwa 13 | 3 bis 5 |
| Größte Store-Datei / größte Komponente | 1.391 / 1.027 Zeilen | keine über 500 |

**Verschoben aus Welle 2** (entschieden am 9. Dezember 2026: berührt jeden Bereich, Nutzen hängt am Ausgang von 2.10):

#### 2.11 Marken für IDs und Pfade

Bezug: Review 7. **Was:** `SessionId`, `AttachId`, `EntryPath` (relativ zur Umgebung) und `AbsolutePath` als Marken, erzeugt in den Schemas des Vertrags (`v.brand`) und an den Rändern der Ports. Umstellung je Bereich: Dateien, Sessions, Terminal, Board.

**Abnahme:**
- [ ] Der Datei-Port nimmt nur `EntryPath`; ein absoluter Pfad dort ist ein Fehler des Übersetzers (Probe).
- [ ] `sessionId: string` kommt in `src` nicht mehr vor, außer an den Stellen, die eine Marke erzeugen.
- [ ] Kein neues `as` für Marken außerhalb der erzeugenden Funktionen.

**Geprüft am 10. Dezember 2026: Effect** ([Bewertung](../research/effect-bewertung.md)). Keine Bibliothek; drei Ideen ohne Abhängigkeit als Kandidaten für den Neuzuschnitt: (A) Ratsche für die alten Ergebnisformen, `remoteFailure` mit Valibot; (B) ein Besitz-Primitiv `createScope` für Lebenszyklus und Fensterbereich, nur wenn ein Paket die Dateien ohnehin berührt; (C) 3.8 auf Vues `effectScope`/`onScopeDispose`.

## Welle 3 (Ausblick): Oberfläche: eine Liste statt vieler

Vorlauf, allein und zuerst: 3.10 (Umzüge) und der Alias aus 3.11, weil sie fast jede Datei berühren. Danach nebeneinander, soweit die Tabelle es erlaubt.

| Paket | Titel | Bereich | Art | Größe | Blockiert von |
|---|---|---|---|---|---|
| 3.1 | Befehle ausführen und Tasten aus dem Register | `app-rahmen` | task | L | 2.5 |
| 3.2 | Ein Schema für Einstellungen | `app-rahmen` | task | M | 2.10 |
| 3.3 | Navigation an einer Stelle; Ansichten aus einem Register | `technik` | task | L | 3.10 |
| 3.4 | `stores/workflow.ts` nach Aufgabe teilen | `workflow-board` | task | L | 3.10 |
| 3.5 | `EnvironmentView.vue` entlasten | `app-rahmen` | task | M | 3.3 |
| 3.6 | `useXterm`: ein Aufbau für Kachel und Start-Terminal | `terminal` | task | M | 1.7 |
| 3.7 | Overlays: ein Zustand für den offenen Dialog; eine Rückfrage | `app-rahmen` | task | M | 3.1 |
| 3.8 | Besitz in der Oberfläche: Ereignisse, Zeitgeber, folgende Stores | `technik` | task | S | – |
| 3.9 | Schreibregel dicht: Komponenten sehen nur Lesendes | `technik` | task | M | 2.10 |
| 3.10 | Ordnerregel der Oberfläche aufschreiben und anwenden | `codebase-quality` | task | M | 0.3, 0.4 |
| 3.11 | Tests der Oberfläche: ein Stil, ein Alias, gemeinsame Bausteine | `codebase-quality` | task | M | 3.10 |
| 3.12 | Einstieg: Ansichten und zweite Sprache nachladen | `technik` | task | M | 0.3 |

### 3.1 Befehle ausführen und Tasten aus dem Register

Bezug: Review 6, 8.2, 4. **Was:** `execute(id, context)` und eine Tabelle von Handlern je Gruppe; Menüs, Kürzel und später eine Palette rufen dasselbe. `enabled(state)` bleibt von `run` getrennt. `matches(event, keys, host)` in `shared`, eine Schreibweise mit `Mod`; `menu-keys.ts` geht im Register auf; `useKeys(owner, { … })` löst über das Register auf. Ein Befehl nennt seinen Abschnitt (`section`) statt `separated`. Für Befehle des App-Menüs nennt das Register das Ereignis, das ans Fenster geht; `menu-template.ts` und `menu.ts` ordnen nichts mehr einzeln zu. Im Kopf des Registers: IDs sind stabil und werden nie umbenannt. Einträge, die niemand liest (`board-new-bug`), entfallen oder werden genutzt; die drei Popup-Menüs mit handgeschriebenen Einträgen rendern aus dem Register.

**Abnahme:**
- [ ] Ein Test über alle Befehle mit Tasten: Die Taste aus dem Register löst den Handler aus; kein Handler prüft `event.key` selbst (Lint oder Suche).
- [ ] Ein Test: Keine zwei Befehle im selben Bereich teilen eine Taste.
- [ ] Ein neuer Menübefehl braucht vier Dateien (im Rezept nachgezählt).
- [ ] E2E `15-tastatur` und `09-diagnose-und-menue` unverändert grün.

### 3.2 Ein Schema für Einstellungen

Bezug: Review 6, 8.2, 4. **Was:** Eine Liste in `src/shared`: Schlüssel, Typ, Vorgabe, Prüfung. Ein getyptes `get`/`set` im Hauptprozess, ein Ereignis „geändert“, ein Store in der Oberfläche. Ersetzt die acht Module mit `setKey(APP_FILES.settings, …)` und die Tripel im Vertrag. Geprüft wird beim Lesen. Schlüssel sind stabil. Dazu eine kurze Liste `docs/breaking-changes.md` für Befehls-IDs, Schlüssel und Formate auf der Platte. Kein Dialog für Einstellungen in diesem Paket.

**Abnahme:**
- [ ] Eine neue Einstellung braucht zwei bis drei Dateien (im Rezept nachgezählt).
- [ ] Vorhandene `settings.json` werden unverändert gelesen (Test mit einer Datei des heutigen Stands).
- [ ] Ein Wert außerhalb der Prüfung fällt auf die Vorgabe und steht im Protokoll.

### 3.3 Navigation an einer Stelle

Bezug: Review 6, 8.2. **Was:** `navigate(event)` in `stores/view.ts`: erst die Wächter (ungespeicherte Änderungen), dann der Reducer, dann Eintritt und Austritt je Art. Ein Register `Art → { Komponente (nachgeladen), Titel, Symbol, resolves }`; `EnvironmentView.vue` rendert aus `view.kind`. Die vier Watcher mit `flush: 'sync'`, das `setTimeout(0)` im Verlauf und das Abfolgen von Aufrufen beim Wiederherstellen entfallen. Dateinavigation (`showFile`, `showFileBeside`, `closeDeletedFiles`, `closeHalf`) verlässt den Store der Terminals. In `docs/architecture.md`: Was zum Verlauf gehört (dauerhaft) und was nicht (Scrollen, Schreibmarke, Teiler).

**Abnahme:**
- [ ] Kein Aufrufer ändert die Ansicht an `navigate` vorbei (Lint oder Suche); jeder Weg läuft durch die Wächter (Test je Wächter).
- [ ] Eine neue Ansicht braucht drei bis fünf Dateien (im Rezept nachgezählt).
- [ ] Die Tests des Verlaufs laufen ohne echte Zeitgeber.

### 3.4 `stores/workflow.ts` teilen

Bezug: Review 6. **Was:** Nach Aufgabe: Stand und Konfiguration, Schreiben von Tickets, Vorlagen, Dialoge, Navigation. Kein Store gibt mehr als etwa 30 Mitglieder zurück. Verhalten unverändert.

**Abnahme:**
- [ ] Keine Store-Datei über 500 Zeilen; die Tests laufen ohne inhaltliche Änderung (nur Importe).
- [ ] fallow führt `stores/workflow.ts` nicht mehr als Ziel.

### 3.5 `EnvironmentView.vue` entlasten

Bezug: Review 6. **Was:** „Gehe zu“-Befehle, Schublade und Fokus im Raster in Composables; die zehn Aufrufe von `follow()` über die Liste aus 3.8; die zehn weitergereichten Ereignisse der Seitenleiste über Store oder Befehle (3.1).

**Abnahme:**
- [ ] Unter 500 Zeilen; höchstens acht Stores.

### 3.6 `useXterm`

Bezug: Review 5.5, 6. **Was:** Ein Composable für Aufbau, Größe, Addons, Kontextverlust und Abbau von xterm, genutzt von `TerminalPane.vue` und `StartTerminal.vue`. Was nur für Claude Code gilt (Bild beruhigt, Schritte, Vortippen), bleibt außerhalb.

**Abnahme:**
- [ ] Der Aufbau von xterm steht einmal; ein Test deckt Anhängen, Ende und Kontextverlust am Composable.

### 3.7 Overlays und eine Rückfrage

Bezug: Review 6, 8.2. **Was:** Welcher Dialog offen ist, ist ein Zustand (eine Vereinigung) statt 13 Marken mit handgeschriebenem Ausschluss; das Overlay ist angemeldet, sobald der Zustand gesetzt ist, auch während der Dialog nachlädt. Die drei Abfragen `document.querySelector('dialog[open]')` fragen den Stapel. Eine Rückfrage `confirm({ title, body, action, destructive })` als Baustein für die vier Dialoge, die nur fragen.

**Abnahme:**
- [ ] Ein neuer Dialog braucht keine Zeile Ausschluss gegen andere.
- [ ] Keine Abfrage des DOM nach offenen Dialogen (Lint).
- [ ] E2E `06-rueckfragen` unverändert grün.

### 3.8 Besitz in der Oberfläche

Bezug: Review 6, 8.2. **Was:** `useDomEvent(target, type, fn)` und `useInterval`, die mit ihrem Besitzer enden; die Lint-Regel für Tasten am Fenster gilt für jeden Zuhörer an `window` und `document`. Stores, die dem Hauptprozess folgen, melden sich in einer Liste an; `EnvironmentView` und `App` rufen sie über die Liste. `stores/sidebar.ts` gibt seinen Zuhörer frei; `stores/drawer.ts` hält kein Element.

**Abnahme:**
- [ ] Kein `addEventListener` an `window` oder `document` außerhalb der Helfer.
- [ ] Jede Anmeldung an ein Ereignis des Hauptprozesses hat einen Besitzer, der sie abmeldet.

### 3.9 Schreibregel dicht

Bezug: Review 6. **Was:** Komponenten importieren `api` nicht; sie bekommen eine Fassade nur mit lesenden Einträgen (Marke aus 2.10). Die acht Ausnahmen aus `technik/146` gehen hinter Stores; `technik/146` schließt damit.

**Abnahme:**
- [ ] Probe: Ein ändernder Aufruf in einer Komponente, auch zerlegt oder über ein Composable, scheitert an Typprüfung oder Lint.
- [ ] `componentApiTemporary` ist leer und gelöscht.

### 3.10 Ordnerregel der Oberfläche

Bezug: Review 6, 7. **Was:** Die Regel in `docs/architecture.md`: was in `components/<bereich>/`, `stores/`, `composables/` und den Ordnern für reine Module liegt. Anwenden: die 22 reinen `.ts`-Dateien aus `components/workflow/` nach `workflow/`; `components/ui/` für Bausteine (`AppIcon`, `LoadingNotice`, `ErrorDetails`, `ContextMenu`, `ModalDialog`); `start/` teilen; `ReadingView` und Vorschau dorthin, wo ihre Logik liegt; `shell/` nach Aufgabe. Tests ziehen gespiegelt mit.

**Abnahme:**
- [ ] Ein Unteragent ohne Vorwissen ordnet zehn genannte Dateien nur nach der Regel dem richtigen Ordner zu.
- [ ] Reine Module unter `components/`: null; fallow und ESLint prüfen die Schichten nach demselben Modell.
- [ ] Reine Umzüge: kein Verhalten geändert, ein Commit je Schritt.

### 3.11 Tests der Oberfläche

Bezug: Review 6, 7. **Was:** Ein Alias für `src` in Tests (statt sechs `../`). Keine neue `.ssr.test.ts` (Lint); eine vorhandene wird auf `mountWithApp` umgestellt, wenn ein Paket ihre Komponente ändert. Bausteine für Session und Ticket in `tests/unit/builders.ts` statt 48 lokaler; `squeeze`/`sortClasses` einmal. Eigene Tests für `stores/dialogs`, `leave-guards`, `use-overlay`, `use-popup-menu`, `use-view-history`, soweit sie die Pakete 3.3 und 3.7 nicht ohnehin liefern.

**Abnahme:**
- [ ] Kein Import in `tests/` mit vier oder mehr `../`.
- [ ] Die Zahl der `.ssr.test.ts` steht mit Datum im Ticket und kann nur fallen.

### 3.12 Einstieg

Bezug: Review 6. **Was:** `StartPage` und `EnvironmentView` laden je nach Fenster; die nicht gewählte Sprache lädt beim Umschalten; prüfen, ob die Startseite ohne xterm malen kann.

**Abnahme:**
- [ ] Größe des gebauten Einstiegs vorher (1,74 MB) und nachher im Ticket; das Budget aus 0.3 ist darauf gesenkt.
- [ ] Die Startzeit aus dem Startbericht ist nicht schlechter (drei Messungen).

## Welle 4 (Ausblick): Electron härten

Kann neben Welle 3 laufen: Die Pakete berühren `src/main/adapters/electron`, den Build und die Paketprüfung.

| Paket | Titel | Bereich | Art | Größe | Blockiert von |
|---|---|---|---|---|---|
| 4.1 | Die Oberfläche über `app://` statt `file://` | `technik` | task | M | 2.5 |
| 4.2 | Schutz für jede Seite an einer Stelle; Ladefehler und hängende Seite sichtbar | `technik` | task | S | 2.5 |
| 4.3 | Absturzberichte, nur lokal | `technik` | task | S | – |
| 4.4 | Regel für Electron-Upgrades; Fuses auch im macOS-Paket prüfen | `technik` | task | S | – |

### 4.1 `app://` statt `file://`

Bezug: Review 8.1. **Was:** `protocol.handle` für ein eigenes, als sicher und standard registriertes Schema; ein Pfad außerhalb des Ordners der Oberfläche wird abgewiesen (mit `containsPath`). CSP als Kopfzeile der Antwort, mit `object-src 'none'` und `frame-src 'none'`. Danach die Fuse `grantFileProtocolExtraPrivileges: false`. Die Prüfung des Absenders (`ipc/sender.ts`) kennt die neue Herkunft.

**Abnahme:**
- [ ] E2E aller Stufen grün; ein Fall prüft, dass `app://…/../` nichts ausliefert.
- [ ] Die Paketprüfung liest die neue Fuse.
- [ ] Bilder und Vorschauen laden weiter (`08-vorschau-und-canvas`).

### 4.2 Schutz an einer Stelle

Bezug: Review 8.1. **Was:** Navigation, neue Fenster und `webview` werden in `web-contents-created` für jede Seite verboten. `did-fail-load` zeigt eine Meldung statt eines leeren Fensters; bei `unresponsive` bietet die App Neuladen an (über die vorhandene Rückfrage). Rechtschreibprüfung im Fenster aus. Entwicklerwerkzeuge im Paket: siehe Entscheidungen.

**Abnahme:**
- [ ] Ein Test mit falscher Hülle: Eine Seite, die nicht über `createWindows` entstand, ist geschützt.
- [ ] Ein Test: Scheitert das Laden, sieht der Nutzer eine Meldung mit dem Ordner der Protokolle.

### 4.3 Absturzberichte lokal

Bezug: Review 8.1, 8.3. **Was:** `crashReporter.start({ uploadToServer: false })` vor `ready`; der Ordner ist aus dem Menü „Diagnose“ erreichbar; alte Berichte werden wie Diagnosen aufgeräumt. Hinweise der Versionsnotizen von Electron 45 zum Paket unter Windows beachten.

**Abnahme:**
- [ ] Ein absichtlicher Absturz des Hauptprozesses im entwickelten Build hinterlässt einen Bericht; nichts verlässt den Rechner (kein Ziel konfiguriert, im Ticket belegt).

### 4.4 Upgrades und Fuses unter macOS

Bezug: Review 8.1. **Was:** In `docs/abhaengigkeiten-aktualisieren.md`: Sicherheitsmeldungen von Electron lesen, Patches zeitnah nehmen, nie aus den drei unterstützten Hauptversionen fallen. Auf die aktuelle 45.x gehen. `scripts/package/` prüft die Fuses auch im macOS-Paket.

**Abnahme:**
- [ ] Die Regel steht; Electron ist auf der aktuellen 45.x, `check:full` unter Linux grün.
- [ ] Das Skript für macOS ist geschrieben; sein Lauf bleibt offen für einen Mac.

## Welle 5 (Ausblick): Terminal und Sessions

Nach den Entscheidungen `terminal/20`, `/21` und `/25`; die Forschung kann früher laufen.

| Paket | Titel | Bereich | Art | Größe | Blockiert von |
|---|---|---|---|---|---|
| 5.1 | Dauerlast messen: Ausgabe schneller, als das Terminal malt | `terminal` | research | S | – |
| 5.2 | `claude` ersetzt die Login-Shell (`exec`); Zusage zum Prozessbaum im Port | `terminal` | task | S | `terminal/25` für die Zusage |
| 5.3 | Status aus dem Datenstrom des Terminals: prüfen, ob Claude Code das anbietet | `sessions` | research | S | – |
| 5.4 | Abweichungen von Claude Code sichtbar machen | `sessions` | task | M | – |
| 5.5 | Rangfolge der Status als vollständige Tabelle | `sessions` | task | S | – |
| 5.6 | Leistungsvertrag: Sendungen an die Oberfläche je Ausgabe-Stoß | `terminal` | task | S | – |

### 5.1 Dauerlast messen

Bezug: Review 5.5, 8.1. **Was:** Mit `scripts/measure/` ein Programm, das dauernd ausgibt: Speicher des Hauptprozesses und der Oberfläche, Verzögerung der Eingabe, verworfene Daten. Ergebnis für `terminal/21`. Baut nichts.

**Abnahme:**
- [ ] Messwerte für eine und für zehn Sessions im Ticket, mit dem Vorschlag: keine Bremse (und der Satz dazu im Port), oder Bestätigung je Stoß mit Obergrenze je PTY.

### 5.2 `exec` und Prozessbaum

Bezug: Review 5.5. **Was:** Die Zeile für die Login-Shell in `adapters/platform/unix.ts` startet `claude` mit `exec`; damit trifft das harte Beenden `claude`. Nach der Entscheidung `terminal/25` steht die Zusage (oder ihr Fehlen) im Port, mit Fall in der Konformität; unter Unix wartet das Beenden auf die Enden.

**Abnahme:**
- [ ] Ein Fall in `fixtures/platform/`; `test:pty` zeigt, dass nach `force` kein Kindprozess bleibt.

### 5.3 Status aus dem Datenstrom

Bezug: Review 8.3. **Was:** Orca liest ein Statusprotokoll über OSC-Sequenzen aus dem Terminal und nennt Claude Code als Quelle. Prüfen in der Doku von Claude Code und am echten CLI, ob und ab welcher Version es das gibt, was es meldet und ob es ohne Hooks und ohne Änderung der Konfiguration auskommt. Baut nichts.

**Abnahme:**
- [ ] Im Ticket: Quelle, beobachtete Sequenzen, Vorschlag (zweite, schnellere Quelle neben der Abfrage, oder nichts).

### 5.4 Abweichungen sichtbar

Bezug: Review 5.5. **Was:** Die Version von Claude Code steht einmal je Start im Protokoll; unbekannte Arten, Status und Zeilen werden gezählt und protokolliert, ohne Inhalt. Ein Skript zeichnet die Fixtures für eine neue Version neu auf (`fixtures/claude-cli/<version>/`).

**Abnahme:**
- [ ] Eine erfundene unbekannte Zeile führt zu genau einem Eintrag im Protokoll und ändert die Anzeige nicht.
- [ ] Das Skript ist in `docs/howto/` beschrieben.

### 5.5 Rangfolge der Status

Bezug: Review 8.3. **Was:** Eine Tabelle `Record<Status, Rang>` in `src/shared`, vollständig durch den Typ; Sortierung und Filter lesen sie.

**Abnahme:**
- [ ] Probe: Ein neuer Status ohne Rang lässt die Typprüfung scheitern.

### 5.6 Leistungsvertrag für Ausgabe

Bezug: Review 8.3. **Was:** Ein Test mit falscher Uhr zählt die Sendungen an die Oberfläche für einen Stoß von 1 MB. Legt die Konvention fest: Dateien `*.performance.test.ts` zählen Vorgänge und messen nie Zeit.

**Abnahme:**
- [ ] Der Test hält die heutige Zahl fest; die Konvention steht in `docs/architecture.md`.

## Entscheidungen für einen Menschen

**Entschieden am 9. Dezember 2026:**

| Ticket | Frage | Entscheidung |
|---|---|---|
| `technik/06` | CI läuft seit dem 29. November 2026 nicht. | Überholt: CI läuft wieder. Die roten Fälle unter Windows behebt 0.0a; `technik/06` wird dort nachgeprüft. `technik/39` und `technik/88` bleiben offen. |
| neu | `feature/fundament` liegt 650 Commits vor `main`. Vor dieser Runde zusammenführen? | Nein. `main` bleibt außen vor; der PR-20-Branch ist der Integrationsbranch. Gearbeitet wird auf `feature/fundament`, gepusht je Welle, PR 20 wird am Ende von Politur zusammengeführt. |
| `technik/135` | Umzug nach `features/` im Hauptprozess und in der Oberfläche? | Kein Umzug. Die vorhandenen Ordner werden Funktionen mit Einstiegsdatei (2.8); die Oberfläche bekommt eine geschriebene Regel (3.10, Ausblick). |
| neu | Ein Formatierer für das ganze Repo? | Ja, als Paket 0.0b vor den übrigen Paketen der Welle 0. |
| neu | Linux: versprochen oder experimentell? | Experimentell. 0.8 und 1.12 bleiben; ein Linux-Job in CI und eine Prüfung der Integrität im Paket sind keine Pflicht. |
| neu | Umfang dieser Runde? | Wellen 0 bis 2 verbindlich, 3 bis 5 als Ausblick; 2.11 in den Ausblick. |

**Offen** (die meisten hängen am Ausblick und kommen beim Schneiden nach Welle 2 wieder auf):

| Ticket | Frage | Empfehlung des Reviews |
|---|---|---|
| `codebase-quality/62` | Komplexität und CRAP gegen eine Baseline blockieren? | Ja, mit Deckel als Zahl (44), nach Welle 3 (Ausblick). |
| `terminal/25` | Beendet Minimap den ganzen Prozessbaum? | `exec` (5.2) sofort; die Zusage danach. |
| `terminal/21`, `terminal/20` | Bremse für die PTY; Speicher bei vielen Sessions. | Erst 5.1 messen. |
| `technik/107` | Signieren und Notarisieren. | Vor einer öffentlichen Version; Aktualisierungen erst danach. |
| neu | Entwicklerwerkzeuge im ausgelieferten Paket abschalten? | Ja, mit einem Weg über das Menü „Diagnose“. |
| neu | WebGL unter macOS bei über 16 Terminals (1.12). | Braucht einen Mac. |
| `technik/91`, `technik/45`, `technik/89`, `technik/90` | wie bisher | |

## Vorhandene Tickets, die dazugehören

- `technik/146` (schreibende Aufrufe hinter Stores): schließt mit 3.9.
- `technik/87` (Bilder über ein eigenes Schema): baut auf 4.1 auf, das Schema ist dann da.
- `codebase-quality/56` (E2E auf den Smoke-Satz): triagieren. Dazu gehört: ein Profil je Datei, damit CI teilen kann, und `waitUntil` statt der 39 festen Pausen.
- `codebase-quality/06` und `18` bis `31` (Tests gegen CRAP-Befunde): Die Pakete 2.4 bis 2.6 und 3.3 bis 3.6 ziehen Logik heraus und erledigen einen Teil; dort abhaken, was entsteht.
- `terminal/23`, `terminal/26`: umgesetzt, stehen aber noch auf `ready-for-agent`; prüfen und in die Prüfspalte.

## Bewusst nicht Teil

- Ein Plugin-System, Beitragspunkte, ein DI-Container: Das Befehls-, das Ansichts- und das Einstellungs-Register sind die Vorstufen, die sich heute lohnen.
- Ein Daemon für Terminals, Hooks in der Konfiguration von Claude Code, vorab geschriebenes Vertrauen in Ordner: widerspricht den Grundsätzen des Produkts.
- Ein zweites Agenten-CLI: Das Modell der Sessions ist das von Claude Code; das ist gewollt und steht nach Paket 0.5 so im Überblick.
- MessagePorts für die Ausgabe, Vitest im Browser, Vapor, `using`, oxlint als Ersatz für ESLint, TypeScript 7: erst mit einem Messwert oder wenn die Werkzeuge so weit sind.
- Eine Befehlspalette, ein Dialog für Einstellungen, eine CLI, Suche im Terminal, eigene Kürzel, die Ansicht je Umgebung wiederherstellen: Produktfunktionen. Die Pakete 3.1 bis 3.3 machen sie billig; ob sie kommen, entscheidet der Plan des jeweiligen Bereichs.
- Listen virtualisieren: weiter erst messen.
- Automatische Aktualisierung: nach dem Signieren.

## Stand nach Welle 0 (9. Dezember 2026)

**Fertig, in der Prüfspalte:** technik/159–162, codebase-quality/71–76. `npm run check` grün (482 Testdateien, 5357 Tests, 2 min), `npm run test:e2e` grün (alle vier Stufen), CI auf PR 20 (Stand e553c8be) grün: [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48414495281), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48414495287) unter Windows und macOS.

**Was sich geändert hat:** ein Formatierer (oxfmt) für das ganze Repo; `npm test` läuft unter 4 GB (Pool `threads`); `check:fast` und `test:watch`, Lint-Tests als eigenes Projekt `lint`; Lint-Tests ohne feste Pfade, Budget des Einstiegs am gebauten Paket (`npm run budget`); Richtungen nur in fallow, Modul-Listen in ESLint aus einer Tabelle (`eslint.config.js` 444 Zeilen); Typprüfung in vier Projekten mit `tsconfig.base.json`; `docs/architecture.md` und acht Rezepte, per Probe ohne Vorwissen geprüft; `CLAUDE.md` je Teilsystem; E2E unter Linux nur auf virtueller Anzeige. Echter Fehler gefunden und behoben: Die Leseansicht zeigte unter macOS einen veralteten Verlauf (technik/159).

**Offen geblieben, mit Grund:**
- `technik/06` Kriterium 1 (Push auf `main`) erst nach dem Merge von PR 20 belegbar.
- `quality:change` gegen den PR-20-Stand vor der Formatierung meldet die Formatierung als neue Befunde; gemessen wurde gegen ff364354. Nach dem Push stimmt die Basis wieder.
- E2E und Skripte laufen `strict`, aber mit `noImplicitAny: false` (cq/76: 806 bzw. 178 Stellen); bei Bedarf eigenes Ticket.
- Fenster der E2E unter macOS und Windows nehmen weiter den Fokus; die Fälle brauchen echten Fokus (technik/162).
- Unter Tests von `shared` und `ports` prüft niemand mehr `electron` und `node-pty` (cq/75, kein echter Fall); reine Module der Oberfläche importieren Composables (gehört zu 3.10).
- Smells aus dem Review, nicht behoben: Änderungsmarke doppelt in `transcripts.ts` und `watch-folder.ts` (der Test ersetzt `watch-folder` per `vi.mock`); acht Parameter nach Position in `FolderView`.
- Wackelfall unter macOS „Subagents … mit vielen Subagents“ in Welle 0 nicht wieder aufgetreten, Vermutung zu `askScreen` nur im Kommentar von technik/159.

## Stand nach Welle 1 (10. Dezember 2026)

**Fertig, in der Prüfspalte:** dateien/28–30, technik/163–165, sessions/46, terminal/28–30. `npm run check` grün (488 Testdateien, 5431 Tests), `npm run test:e2e` grün (alle vier Stufen), `quality:change` gegen PR 20 ohne neuen Befund, CI auf PR 20 (Stand `82069c59`) grün: [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48430841464), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48430841478) unter Windows und macOS.

**In ihrer Spalte, mit Notiz:** app-rahmen/37 ((e) Herunterfahren unter Windows und Abmelden unter macOS brauchen einen Menschen am System); sessions/47 (Messung mit angemeldetem `claude` über `claude.agents` fehlt).

**Was sich geändert hat:** ein Abbau über `own()` und `disposeAll` statt einzelner Schritte im Beenden; das Beenden lässt sich beim Abmelden und Herunterfahren nicht mehr festhalten, wenn nichts offen ist (10-s-Frist für die Rückfrage); neue Dateien entstehen atomar; ein Start blockiert das Anhängen nur in derselben, einer übergeordneten oder untergeordneten Umgebung; nach `/clear` endet das alte `claude attach` (`terminal.detach`); das Start-Terminal läuft durch den einen Ausführer; Fehler von Anfragen tragen eine Art statt Text mit Pfad; die Abfrage des Status ruht nach 30 s ohne Fokus (10 s statt 2 s); der Explorer hängt den Wächter nur bei neuer Identität neu an.

**Für die Release-Notes:** `environments.json` hat jetzt die Form `{version, entries}`. Eine ältere Version liest sie nicht und verliert die Liste der zuletzt geöffneten Umgebungen (dateien/29).

**Offen geblieben, mit Grund:**
- Folgetickets: terminal/31 (Kacheln verlieren ab 17 Sessions ihren WebGL-Kontext und zeichnen im DOM mit breiteren Zellen; unter Linux gemessen, unter macOS wohl derselbe Wackelfall im Raster mit 20 Sessions) und terminal/32 (zwei `claude attach`, wenn die neue ID nach `/clear` schon offen ist; Reihenfolge von `detach` und `attach` ohne Test).
- dateien/29: Ein leerer Ordner, der genau zwischen Prüfung und Umbenennen einer Probe entsteht, wird ersetzt (Node kennt kein Umbenennen ohne Ersetzen); Verweise als Probe bleiben unter Windows liegen.
- Smells aus dem Review, nicht behoben: Ordnername `lifecycle/` neben `app/lifecycle.ts`, `followWorkflow` in der IPC-Schicht, `movedTo` wird nie gelöscht, doppelte Schemas für gescheiterte Antworten. Gehören zu 2.4, 2.6 und 2.10.
- `docs/architecture.md` nennt den Ablauf beim Beenden noch nicht.

## Stand nach Welle 2 (10. Dezember 2026)

**Fertig, in der Prüfspalte:** technik/166, technik/168, technik/169, technik/170, technik/171, technik/172, technik/173, workflow-board/54, sessions/48, codebase-quality/77. `npm run check` grün (502 Testdateien, 5579 Tests), `npm run test:e2e` grün (alle vier Stufen), `quality:change` gegen PR 20 ohne neuen Befund nach den Tests für fünf Funktionen ohne Abdeckung, Standards- und Spec-Review durch (harte Befunde behoben: ein Objekt-Wächter, ADR 0008, Rezept „beobachtetes Ding“). CI auf PR 20 (Stand `14c36de4`, mit den Commits, die parallel direkt auf PR 20 kamen) grün: [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48457965805), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48457965879) unter Windows und macOS.

**In ihrer Spalte, mit Notiz:** technik/167 (die Schleife der Sessionliste folgt noch nicht `follow`/`poll`; Paket in Welle 3). Kriterien von technik/168 (5 Dateien ohne Fake) und technik/172 (Vertrag, Sender, Verbraucher) nach Entscheidung angepasst. Neu: app-rahmen/47 (Menüs und Fenster von Hand unter Windows und macOS, `ready-for-human`).

**Was sich am Verhalten geändert hat:**
- Überschreiben im Editor scheitert, wenn die Datei inzwischen über 1 MB groß oder kein UTF-8 ist; ein Pfad außerhalb der Umgebung wird mit `outside` abgelehnt (technik/166).
- Das Board liest nur geänderte Tickets neu; Dateien jünger als 3 s liest es immer (workflow-board/54).
- Die Vorschau fragt in der ersten Minute nach einer Änderung 50-mal, danach 30-mal je Minute statt 120-mal; eine Änderung nach langer Ruhe erscheint nach höchstens 2 s statt 0,5 s (technik/167).
- Ein Anhängen aus einem anderen Fenster während eines Fortsetzens hängt nicht mehr an (sessions/48).
- Kontextmenüs laufen über einen Port; ein Menü, das ohne Wahl schließt, ist nicht von Hand geprüft (technik/169).
- Eine Antwort außerhalb des Schemas wirft in Vitest und lässt den E2E-Lauf scheitern (technik/171).
- `terminal.onSessionExit` heißt `onExit(sessionId)`; Komponenten dürfen jede lesende Anfrage rufen (`reads: true` an 55 Einträgen, technik/172).
- `environments.json` verliert unbekannte Schlüssel beim nächsten Schreiben (technik/173).

**Entschieden am 10. Dezember 2026 (Interview nach Welle 2), Eingabe für den Zuschnitt der Wellen 3 bis 5:**
- `update` lehnt schreibgeschützte Dateien selbst ab (Grund `read-only`); der Editor speichert dann mit einem Aufruf. Kleines Paket in Welle 3.
- `reads: true` an allen lesenden Einträgen bleibt; Komponenten dürfen lesen, Schreiben nur über Stores. Keine zweite Liste.
- `.fallowrc.main.jsonc` bleibt eine zweite Konfiguration mit genauer Liste je Ordner; eine neue Kante ist eine sichtbare Entscheidung im Diff.
- `new WindowPart()` auf Modulebene (fünf Stellen) wird ein kleines Paket in Welle 3; die Regel fasst es dann mit.
- Die Vorschau mit bis zu 2 s nach Ruhe ist annehmbar; erst bei Beschwerden eine Zahl in der Konfiguration.
- Die Schleife der Sessionliste auf `follow`/`poll` wird ein Paket in Welle 3 (schließt technik/167).
- Anhängen aus einem zweiten Fenster während eines Fortsetzens bleibt aus (nie zwei Prozesse in einer Session).
- Prüfung von Hand: app-rahmen/47, vor Welle 3. `popup` löst ein ohne Wahl geschlossenes Menü jetzt mit „keine Wahl“ auf.
- `eslint.config.js`: Ziel unter 450 Zeilen bleibt; Welle 3 erzeugt die Blöcke aus einer Tabelle.
- Smells aus dem Review gehen in den Zuschnitt: `AttachId` ins Paket „Marken für IDs und Pfade“; `Failed('busy')` als Ergebnis nach dem Muster aus 2.12; Teilung von `terminals.ts`, `followWorkflow` nach `workflow/` und Umbenennen von `write-queue.ts` zusammen in ein Paket.
- Effect: keine Bibliothek; die drei Ideen (Sperrliste für alte Ergebnisformen samt `remoteFailure` über Valibot, `createScope`, 3.8 auf `effectScope`) sind Kandidaten für Welle 3.
- Release-Notes sammelt weiter dieser Plan; beim Merge von PR 20 nach `main` wandern sie in dessen Text.

**Smells aus dem Standards-Review, nicht behoben:** `attachId` als `string` statt `AttachId` in `session-access.ts` (zwei Casts in `terminals.ts`); `terminals.ts` mit 594 Zeilen und mehreren Gründen zur Änderung; `Failed('busy')` geworfen statt als Ergebnis in `terminals.ts`, `rename/index.ts`, `setup/setup.ts`; `followWorkflow` liegt noch in `ipc/routes/workflow.ts`; `write-queue.ts` ist keine Warteschlange mehr; das Bündel aus Board, Dateien, Pfad, Konfiguration und Sprache reist durch `write-sunset.ts` und `write-spec.ts`; `UpdateChange<T>` koppelt Version und Text an einen Typparameter.

**Für die Release-Notes:** `environments.json` verliert unbekannte Schlüssel beim Schreiben; Überschreiben im Editor über 1 MB scheitert jetzt mit einer Meldung.

