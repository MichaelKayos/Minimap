---
title: "Politur"
description: "Was der zweite Review vom 9. Dezember 2026 fand: die Prüfschleife sichern, Restfehler beheben, Nähte vollenden und den Aufwand für eine gewöhnliche Änderung senken."
---

# Politur

Der Plan setzt den [zweiten Review](../../../docs/review/foundation-review-2.md) vom 9. Dezember 2026 (gegen `90dec8f0`) um. Der Review prüfte, was [Fundament](fundament.md) gebaut hat, und ergänzt Recherchen zu Electron, TypeScript, Vue, den Entwickler-Dokumenten von Obsidian und zu Orca. Ziel bleibt ein Stand, auf dem sich leicht weiterbauen lässt. [ADR 0001](../../../docs/adr/0001-electron-statt-tauri.md) und [ADR 0015](../../../docs/adr/0015-hauptprozess-als-duenne-schicht.md) gelten weiter.

Der Plan ist für einen Orchestrator in einer frischen Session geschrieben. Er enthält Arbeitspakete, noch keine Tickets: Der Orchestrator legt die Tickets je Welle an, wenn die Welle beginnt (siehe „Für den Orchestrator“). Verbindlich sind die Wellen 0 bis 5; Welle 6 kam mit den Entscheidungen im Gespräch nach Welle 5 dazu. Die Wellen 3 bis 5 wurden nach Welle 2 neu geschnitten (Abschnitt „Wellen 3 bis 5: Zuschnitt vom 10. Dezember 2026“). Jedes Paket nennt unter „Bezug“ den Abschnitt des Reviews; dort stehen die Belege mit Datei und Zeile.

Zwei Leitgedanken unterscheiden diesen Plan vom letzten:

1. **Weniger Handgriffe je Änderung.** Der Maßstab ist die Tabelle „Messlatte“. Ein Paket, das eine Liste, eine Zuordnung oder einen Sonderfall einführt, nennt, welche es dafür streicht.
2. **Leitplanken sollen billig sein.** Eine Prüfung, die bei einem reinen Umzug einer Datei bricht, kostet mehr, als sie schützt. Welle 0 räumt das vor den Umzügen auf.

## Für den Orchestrator

**Vor dem Start**

- Lies [CLAUDE.md](../../../CLAUDE.md), [docs/agents/issue-tracker.md](../../../docs/agents/issue-tracker.md), [GLOSSARY.md](../../../GLOSSARY.md) und den Review ganz.
- **Branches (entschieden am 9. Dezember 2026):** Gearbeitet wird direkt auf `feature/fundament`, ohne eigenen Branch für Politur. Der Integrationsbranch ist der von [PR 20](https://github.com/MichaelKayos/Minimap/pull/20), `feature/new-areas-codebase-quality-session-templates` (im Folgenden „PR-20-Branch“); auf ihm baut alles auf. `main` bleibt in dieser Runde außen vor, PR 20 wird erst am Ende von Politur zusammengeführt.
- Vor dem Start: `git fetch origin` und `feature/fundament` auf den Stand des PR-20-Branchs bringen (am 9. Dezember stehen beide auf `90dec8f0`). Laufen die beiden auseinander, führt der Orchestrator sie selbstständig zusammen (`git merge origin/feature/new-areas-codebase-quality-session-templates`), löst Konflikte selbst und prüft danach. Dasselbe gilt vor jedem Push.
- `quality:change` läuft gegen den PR-20-Branch: `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates`. Vor dem Push einer Welle zeigt das genau die Befunde dieser Welle.
- Lege die Tickets **je Welle** an, wenn die Welle beginnt, nicht alle vorab: im genannten Bereich, mit der nächsten freien Nummer (Stand 9. Dezember: `technik` ab 159, `codebase-quality` ab 71, `terminal` ab 28, `app-rahmen` ab 37, `dateien` ab 28, `sessions` ab 46, `workflow-board` ab 54), im Format aus `issue-tracker.md`, auf Deutsch. Übernimm „Was“, „Abnahme“ und „Blockiert von“; ergänze „Bezug“ mit dem Abschnitt des Reviews. Trage danach in den Tabellen dieses Plans die Ticketnummern ein und ergänze die Liste in [`technik/spec.md`](../spec.md) nicht noch einmal (der Plan steht dort schon). Für die Wellen 3 bis 5 gilt dasselbe, mit den Nummern aus deren Zuschnitt.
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

Gezählt im Review, Abschnitt 4 und 2.1. Ziel ist die Richtung; eine Zahl, die sich als falsch gewählt erweist, wird mit Begründung geändert, nicht umgangen. Die Tabelle enthält, was die Wellen 0 bis 2 bewegen; die Maße der Wellen 3 bis 5 (darunter die Oberfläche) stehen in der Messlatte ihres Zuschnitts und bekommen dort die Spalten „Nach Welle N“.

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

## Wellen 3 bis 5: Zuschnitt vom 10. Dezember 2026

Neu geschnitten nach Welle 2, gegen den Code auf `9e16b2ba` und den Abschnitt „Stand nach Welle 2“ (dort die 15 Entscheidungen vom 10. Dezember 2026). Der frühere Ausblick hatte drei Wellen nach Thema: Oberfläche, Electron, Terminal und Sessions. Der Zuschnitt verschiebt das, weil die Entscheidungen sieben neue Pakete im Hauptprozess bringen:

- **Welle 3** schließt den Hauptprozess ab (die neuen Pakete aus den Entscheidungen und zwei Ideen aus [Effect](../research/effect-bewertung.md)) und legt den Vorlauf der Oberfläche (Ordnerregel, Alias in Tests). Die beiden Stränge berühren getrennte Dateien.
- **Welle 4** ist die frühere Welle 3: die Oberfläche mit einer Liste statt vieler.
- **Welle 5** fasst die früheren Wellen 4 und 5 zusammen, dazu die Marken für IDs und Pfade (früher 2.11).

„Ausblick N.M“ unter „Bezug“ nennt die frühere Nummer. Was sich gegenüber dem Ausblick geändert hat, steht beim Paket unter „Geprüft“. Tickets entstehen je Welle, wenn sie beginnt (nächste freie Nummer am 10. Dezember: `technik` 174, `codebase-quality` 78, `terminal` 41, `app-rahmen` 39, `dateien` 31, `sessions` 49, `workflow-board` 55; unter `terminal` sind 30 bis 32 doppelt vergeben).

**Für die Wellen 3 bis 5 gelten die Regeln aus „Für den Orchestrator“**, mit diesen Ergänzungen:

- Unteragenten führen nie `npm run check`, nie den vollen `npm test` und nie die volle E2E-Suite aus. Erlaubt sind `typecheck`, `lint`, `check:fast`, gezielte Läufe mit `npx vitest run --project …`, einzelne Lint-Tests, `build`, `budget` und `quality:change -- --base feature/fundament`.
- Vor jedem Push `git fetch origin`. Neue Commits auf PR 20 kommen per Merge nach `feature/fundament`, danach `npm run check`, dann der Push.
- Eine Funktion, die `quality:change` wegen fehlender Abdeckung mit CRAP meldet, bekommt Tests, oder ein reiner Helfer wird herausgezogen. Nie `fallow-ignore`.
- Nach Welle 5 hält der Orchestrator an und klärt die offenen Punkte im Interview.

### Messlatte für die Wellen 3 bis 5

Gezählt am 10. Dezember 2026 auf `9e16b2ba`. Die Spalte „Nach Welle 6“ zählt auf `8963706f` (Endstand der Welle, nach den Deckeln aus der CI), mit derselben Methode je Zeile; die Dateien über der Zeilengrenze aus dem Bericht von `npm run lint` auf dem Stand von `a0e3dbe7`, die danach geänderten Dateien einzeln mit ESLint nachgeprüft; die Zeilen mit Werten aus dem Review (Menübefehl, Dialog, Einstellung, Ansicht) sind nicht nachgezählt. Die Spalte „Nach Welle 5“ zählt auf `d0f3b42e` (Endstand der Welle, nach dem Merge von PR 20). Die Spalte „Nach Welle 4“ zählt auf `8052fc3a` (Spec-Review der Welle). Die Spalte „Nach Welle 3“ zählt auf `1d08ee9e`, nach dem Merge der Felder; für Pakete späterer Wellen ist sie der neue Ausgangswert. Die Zeilen mit Werten aus dem Review (Menübefehl, Dialog, Ansicht) werden im Rezept des jeweiligen Pakets nachgezählt, bevor gebaut wird. Die Zeilen mit Paket 6.x kamen nach dem Gespräch nach Welle 5 dazu; ihre Spalte „Heute“ zählt auf `4a1d3d96`.

| Maß | Heute | Ziel | Paket | Nach Welle 3 | Nach Welle 4 | Nach Welle 5 | Nach Welle 6 |
|---|---|---|---|---|---|---|---|
| `new WindowPart()` auf Modulebene im Hauptprozess | 5 Dateien | 0, als Regel | 3.2 | 0 | 0 | 0 | 0 |
| Implementierungen von `own`/`dispose` (Lebenszyklus, Fensterbereich) | 2, zusammen 234 Zeilen | 1, nicht mehr Zeilen | 3.2 | 1 (`Scope`), 234 Zeilen | 1 | 1 | 1 |
| Eigene Schleifen zum Schicken eines Stands | 1 (Sessionliste, `push`/`pushNow`) | 0 | 3.3 | 0 | 0 | 0 | 0 |
| Größte Datei der Terminals im Hauptprozess (`terminals.ts`) | 594 Zeilen | keine über 400 | 3.4 | 399 Zeilen (größte unter `terminal/`) | 399 Zeilen | 399 Zeilen | 404 Zeilen (`terminals.ts`; 289 ohne Leer- und Kommentarzeilen) |
| `throw new Failed('busy', …)` | 6 (`terminals.ts` 2, `rename/index.ts` 4) | 0 | 3.5 | 0 | 0 | 0 | 0 |
| Exportierte `*Result`-Typen mit eigener Form | 24 exportierte `*Result`-Typen (nachgezählt in codebase-quality/82; anfangs 21 geschätzt), die Abweichler nachzählen | Deckel als Zahl, fällt nur | 3.6 | 26, davon 18 Abweichler mit Namen im Lint-Test | 26 | 26 | 26 |
| `eslint.config.js` | 494 Zeilen | unter 450 | 3.7 | 466 (Ziel verfehlt, siehe codebase-quality/83) | 504 (von der Grenze ausgenommen, Entscheidung vom 10.12., codebase-quality/83) | ausgenommen (gewachsen um die Zeilen für cq/87 und 88) | ausgenommen (549 Zeilen) |
| Reine `.ts`-Dateien unter `components/` | 23 (22 in `workflow/`, 1 in `setup/`) | 0 | 3.8 | 0 | 0 | 0 | 0 |
| Testdateien mit Importen über vier oder mehr `../` | 464 | 0, als Regel | 3.9 | 0, als Regel (auch `.mjs`/`.cjs`) | 0, als Regel | 0, als Regel | 0, als Regel |
| Neuer Menübefehl, der ans Fenster geht | 8 Dateien (Review) | 4 | 4.1 | – (im Rezept nachzählen) | 4 (Rezept `menuebefehl-mit-kuerzel.md`) | 4 (Rezept `menuebefehl-mit-kuerzel.md`) | 4 (nicht nachgezählt) |
| Neuer Dialog mit Kürzel und Menüeintrag | 10 bis 12 (Review) | 6; 8 mit eigener Komponente in Ordnung (Entscheidung nach Welle 5, Punkt 12) | 4.1, 4.7 | – (im Rezept nachzählen) | 8 mit eigener Komponente (Ziel verfehlt), 6 als Rückfrage über `confirm` | 8 mit eigener Komponente (Ziel verfehlt), 6 als Rückfrage über `confirm` | wie nach Welle 5 (nicht nachgezählt) |
| Neue gespeicherte Einstellung | 6 bis 7; 8 Module schreiben `settings.json` selbst | 2 bis 3; 1 Modul | 4.2 | 8 Module schreiben `settings.json` | 2 bis 3; 1 Modul | 2 bis 3; 1 Modul | wie nach Welle 5 (nicht nachgezählt) |
| Neue Ansicht im Hauptbereich mit Verlauf | 6 bis 8, mit „Gehe zu“ etwa 13 (Review) | 3 bis 5 | 4.3 | – (im Rezept nachzählen) | 3, mit Auslöser 4 (Texte zählen nicht, Entscheidung in technik/178) | 3, mit Auslöser 4 (Texte zählen nicht, Entscheidung in technik/178) | wie nach Welle 5 (nicht nachgezählt) |
| Größte Store-Datei / größte Komponente | 1.543 (`stores/workflow.ts`) / 1.098 Zeilen (`EnvironmentView.vue`) | keine über 500 | 4.4, 4.5 | 1.512 (`stores/workflow.ts`) / 990 Zeilen (`EnvironmentView.vue`) | 686 (`stores/terminals.ts`) / 815 Zeilen (`CanvasView.vue`): Ziel verfehlt; Workflow-Stores höchstens 398, `EnvironmentView.vue` 400 | 686 (`stores/terminals.ts`) / 815 Zeilen (`CanvasView.vue`): Ziel verfehlt; Workflow-Stores höchstens 398, `EnvironmentView.vue` 400 | 664 (`stores/terminals.ts`) / 827 Zeilen (`CanvasView.vue`): Ziel verfehlt; Workflow-Stores höchstens 498 (`workflow-writes.ts`), `EnvironmentView.vue` 401 |
| Stores in `EnvironmentView.vue` | 16 | höchstens 8 | 4.5 | 17 | 8 | 8 | 8 |
| Aufbau von xterm | 2 Stellen (`TerminalPane.vue`, `StartTerminal.vue`) | 1 | 4.6 | 2 | 1 (`use-xterm.ts`) | 1 (`use-xterm.ts`) | 1 (`use-xterm.ts`) |
| Abfragen `dialog[open]` im DOM | 5 | 0, als Regel | 4.7 | 4 | 0, als Regel | 0, als Regel | 0, als Regel |
| `addEventListener` an `window`/`document` in der Oberfläche | 18 | 0 außerhalb der Helfer | 4.8 | 18 | 0 außerhalb der Helfer, als Regel | 0 außerhalb der Helfer, als Regel | 0 außerhalb der Helfer, als Regel |
| `componentApiTemporary` | 8 Einträge | gelöscht | 4.9 | 8 Einträge | gelöscht | gelöscht | gelöscht; die Regel gilt auch für Composables (6.16) |
| `.ssr.test.ts` | 31 | fällt nur | 4.10 | 31 | 31, Ratsche (Lint-Test) | 31, Ratsche (Lint-Test) | 31, Ratsche (Lint-Test) |
| Gebauter Einstieg vor dem ersten Bild | 1.739.793 Bytes (Budget) | kleiner, Budget gesenkt | 4.11 | Budget jetzt 1.804.628 Bytes (vom PR-Zweig angehoben) | 834.412 Bytes (Budget gesenkt, technik/180) | 834.412 Bytes (Budget gesenkt, technik/180) | 872.912 Bytes (Budget; Startseite wieder im Einstieg, 6.18) |
| Oberfläche geladen über | `file://` | `app://` | 5.1 | – | – | `app://` (gebauter Stand; beim Entwickeln Vite) | `app://` (gebauter Stand; beim Entwickeln Vite) |
| `sessionId: string` in `src` | 232 Stellen in 57 Dateien | nur, wo eine Marke entsteht | 5.11 | – | – | 255 in 67 Dateien (offen; neue Stellen aus PR 20; `EntryPath`/`AbsolutePath` und `AttachId` umgestellt) | 1 in 1 Datei (`ListedSession` im Adapter `claude-data`, wo die Marke entsteht; technik/186) |
| Dateien über der Zeilengrenze (`max-lines`: 400 in `src/`, 450 in `tests/`) | – | 0, dann Fehler | codebase-quality/85 | – | 32 (15 `src/`, 17 `tests/`) | 32 (15 `src/`, 17 `tests/`) | 27 (13 `src/`, 14 `tests/`) |
| Funktionen über einer Schwelle (Komplexität, CRAP) | – | Deckel als Zahl, steigt nicht | 4.12 | – | 40 (Deckel; CI Windows 37, macOS 40) | 39 (Deckel gesenkt; CI Windows 36, macOS 39) | 37 (Deckel gesenkt; CI 37, 34, 37) |
| Deckel für die `max-lines`-Warnungen | keiner (nur Warnung, 32) | Deckel als Zahl wie `MAX_HEALTH_FINDINGS`, fällt nur; darüber scheitert `check` | 6.4 | – | – | – | 27 (`MAX_LONG_FILES`; Start 30 nach 6.5, gesenkt) |
| Codezeilen der Sprachkataloge `i18n/*/workflow.ts` | 946 (`de`) / 929 (`en`) | unter 400 je Datei, Schlüssel gleich | 6.5 | – | – | – | je 6 Dateien, größte 319 (`de/workflow/settings.ts`) / 285 Zeilen (`en/workflow/settings.ts`) |
| `sessionId: string` in `src` (Paket für `SessionId`) | 255 in 67 Dateien | nur, wo eine Marke entsteht | 6.2 | – | – | – | 1 in 1 Datei (`ListedSession`, Rand) |
| Aufrufe von `entryPath(`/`absolutePath(` außerhalb von `brands.ts` | 52 in 22 Dateien, ohne Regel | nur an den Rändern, als Regel | 6.7 | – | – | – | 5 in 4 Dateien (Adapter `node-files` 2, `claude-data` 1, `open-environment.ts` 1, `app-files.ts` 1), als Regel |
| Fälle in `process-tree.json`, in denen nach `force` ein Prozess lebt | 4 von 10 | 0 | 6.1 | – | – | – | 0 von 10 (Windows: terminal/55) |
| `style-src 'unsafe-inline'` | erlaubt (Kopfzeile von `app://` und `<meta>`) | entfernt, oder begründet am CSP | 6.9 | – | – | – | bleibt, begründet an beiden Stellen (xterm.js, Shiki, Pele, Vite beim Entwickeln) |

## Welle 3: Hauptprozess abschließen; Vorlauf der Oberfläche

Zwei Stränge, die sich nicht berühren: der Hauptprozess (3.1 bis 3.7) und der Vorlauf der Oberfläche (3.8, 3.9). Die Pakete streichen mehr, als sie einführen.

| Paket | Titel | Bereich | Art | Größe | Blockiert von | Modell |
|---|---|---|---|---|---|---|
| 3.1 (`dateien/31`) | `update` lehnt schreibgeschützte Dateien ab; der Editor speichert mit einem Aufruf | `dateien` | task | S | – | `sonnet` |
| 3.2 (`technik/177`) | Ein Besitz-Primitiv `createScope`; `WindowPart` entsteht im Zusammenbau | `technik` | task | M | – | `opus` |
| 3.3 (`sessions/49`) | Die Sessionliste folgt über `follow`/`poll` | `sessions` | task | M | – | `opus` |
| 3.4 (`technik/175`) | `terminals.ts` teilen; `followWorkflow` nach `workflow/`; `write-queue.ts` umbenennen; Bündel der Schreiber als Objekt | `technik` | task | M | – | `opus` |
| 3.5 (`sessions/50`) | `Failed('busy')` wird ein Ergebnis | `sessions` | task | S | 3.4 | `sonnet` |
| 3.6 (`codebase-quality/82`) | Sperrliste für alte Ergebnisformen; `remoteFailure` über Valibot | `codebase-quality` | task | S | – | `sonnet` |
| 3.7 (`codebase-quality/83`) | `eslint.config.js` aus einer Tabelle, unter 450 Zeilen | `codebase-quality` | task | M | 3.2, 3.6 | `opus` |
| 3.8 (`codebase-quality/80`) | Ordnerregel der Oberfläche aufschreiben und anwenden | `codebase-quality` | task | M | – | `opus` |
| 3.9 (`codebase-quality/81`) | Ein Alias für `src` in Tests | `codebase-quality` | task | S | alle übrigen der Welle | `sonnet` |
| 3.10 (`technik/176`) | `BoardWrite` für alle Schreiber des Boards und die Route | `technik` | task | S | 3.4 | `sonnet` |

Reihenfolge: zuerst 3.2, 3.4 und 3.8 (je `opus`, getrennte Dateien bis auf `compose.ts`, siehe unten). Danach 3.3, 3.5, 3.1, 3.6 und 3.10, zuletzt 3.7. Paket 3.9 läuft allein und als letztes: Es ändert Importe in fast jeder Testdatei, und jedes andere Paket würde damit in Konflikt geraten. 3.2 und 3.4 berühren beide `src/main/app/compose.ts`. Wer zweiter zusammenführt, holt den anderen nach.

Ohne Agent erledigt der Koordinator: `terminal/23` und `terminal/26` prüfen und in die Prüfspalte schieben (stehen seit Welle 0 umgesetzt auf `ready-for-agent`).

### 3.1 `update` lehnt schreibgeschützte Dateien ab

Bezug: Entscheidung vom 10. Dezember 2026; technik/166; Review 5.1. **Was:** `files.update` gibt `read-only` zurück, wenn die Datei selbst schreibgeschützt ist, nicht erst das Laufwerk. Heute fragt `saveFile` (`src/main/explorer/save.ts`) vorher `mayChange`; die Frage entfällt, das Speichern im Editor ist genau ein Aufruf von `update`. Die Bedeutung von `read-only` am Port (`src/main/ports/environment-files.ts`) nennt beide Fälle. Text und Verhalten in der Oberfläche bleiben.

**Abnahme:**
- [ ] `saveFile` ruft außer `update` keine Methode des Ports, die den Zustand der Datei liest (Suche).
- [ ] Die Konformität (`fixtures/files/`) hat einen Fall „Datei schreibgeschützt“ mit `read-only`; der echte Adapter und `memoryFiles` bestehen ihn.
- [ ] Der vorhandene Test „schreibgeschützt“ für das Speichern läuft ohne inhaltliche Änderung grün.

### 3.2 Ein Besitz-Primitiv; `WindowPart` im Zusammenbau

Bezug: Entscheidung vom 10. Dezember 2026; technik/170; Effect-Bewertung, Vorschlag B. **Was:** `createScope(log, operation)` in `src/main/lifecycle/` trägt die Regeln von `own`/`dispose` einmal: rückwärts freigeben, `own` nach dem Ende gibt sofort frei, Fehler je Eintrag über `disposeAll`. `createLifecycle` (`src/main/app/lifecycle.ts`) und der Fensterbereich (`src/main/page/window-scope.ts`) nutzen es; der Fensterbereich ist ein Kind-Scope des App-Scopes, statt `own(scopes)` von Hand in `compose.ts`. `quitSteps` bleibt eine Sicht auf den App-Scope. Die fünf `new WindowPart()` auf Modulebene (`explorer/canvas-watch.ts`, `explorer/file-search.ts`, `explorer/watch.ts`, `explorer/preview-watch.ts`, `git/branch-watch.ts`) entstehen in der Funktion `create…`, die der Zusammenbau aufruft. Die Regel `allowedCalls.moduleState` fasst `new WindowPart()` auf Modulebene mit.

**Abnahme:**
- [ ] Eine Implementierung von `own`/`dispose`; die vorhandenen Tests von Lebenszyklus und Fensterbereich laufen unverändert, und eine gemeinsame Suite prüft „`own` nach dem Ende gibt sofort frei“ an beiden.
- [ ] `lifecycle.ts`, `window-scope.ts` und `lifecycle/index.ts` haben zusammen nicht mehr Zeilen als heute (234).
- [ ] Kein `new WindowPart` auf Modulebene; eine Probe mit einem neuen scheitert an der Regel (`tests/lint/kein-zustand-auf-modulebene.test.ts`).
- [ ] `tests/unit/main/app/compose.test.ts`: Zwei Aufrufe von `compose` teilen keinen `WindowPart`.

### 3.3 Die Sessionliste folgt über `follow`/`poll`

Bezug: Entscheidung vom 10. Dezember 2026; technik/167, Kriterium 2. **Was:** Das Schicken der Sessionliste (`push`/`pushNow` mit `pushTimer` in `src/main/sessions/sessions.ts`) läuft über `follow` aus `src/shared/util/follow.ts`. Was die Liste anders macht: mehrere Fenster, kein Vergleich, `pushNow` wartet auf das Senden. Der Helfer bekommt dafür höchstens eine Ergänzung (etwa „jetzt senden und warten“), mit Test. Passt die Form nicht ohne neue Abstraktion, hält der Agent an und meldet es. Die Abfrage des Status (`sessions/activity.ts`, sessions/47) bleibt, wie sie ist.

**Abnahme:**
- [ ] In `src/main/sessions/` kein eigener Zeitgeber für das Schicken der Liste (Suche nach `setTimeout` für `push`).
- [ ] Ein Leistungsvertrag mit falscher Uhr zählt die Sendungen je Änderung, vorher und nachher im Ticket.
- [ ] Die vorhandenen Tests der Sessionliste und E2E `05-raster-und-terminal` laufen unverändert grün.
- [ ] technik/167 Kriterium 2 ist erfüllt; das Ticket geht mit dieser Welle in die Prüfspalte.

### 3.4 `terminals.ts` teilen; `followWorkflow` und `write-queue.ts`

Bezug: Smells aus dem Standards-Review nach Welle 2. **Was:** Drei Umzüge und ein Parameterobjekt in einem Paket, ein Commit je Schritt.
- `src/main/terminal/terminals.ts` (594 Zeilen) nach Gründen zur Änderung teilen, etwa Zugang und Lebenszyklus, Anhängen und Lösen, Bild und Größe. Das Objekt aus `createTerminals` bleibt die eine Stelle, die `nextAccess` ausführt.
- `followWorkflow` aus `src/main/ipc/routes/workflow.ts` nach `src/main/workflow/`, exportiert über die Einstiegsdatei; die Route reicht nur weiter.
- `src/main/workflow/write-queue.ts` ist keine Warteschlange mehr: Die Datei bekommt einen Namen nach ihrer Aufgabe (Ausgang des Schreibens, `serially` für die Vergabe von Nummern, `readEntry`). Teilt sie sich dabei natürlich, entstehen zwei Dateien.
- Das Bündel aus Board, Dateien, Pfad, Konfiguration und Sprache, das einzeln durch `write-sunset.ts` und `write-spec.ts` reist, wird ein Parameterobjekt (entschieden am 10. Dezember 2026). `UpdateChange<T>` bleibt, wie es ist.

**Abnahme:**
- [ ] Keine Datei unter `src/main/terminal/` über 400 Zeilen; jede nennt ihre Aufgabe im Kopfkommentar.
- [ ] `ipc/routes/workflow.ts` enthält keine Schleife und keinen Zustand mehr.
- [ ] Keine Datei `write-queue.ts`; die Tests ziehen gespiegelt mit und ändern sich nur in den Importen.
- [ ] `write-sunset.ts` und `write-spec.ts` reichen das Bündel als ein Objekt weiter; Zahl der Parameter vorher und nachher im Ticket.
- [ ] `tests/unit/main/terminal/` und die Fälle aus `fixtures/session-access/` laufen ohne inhaltliche Änderung grün.

### 3.5 `Failed('busy')` wird ein Ergebnis

Bezug: Smell aus dem Standards-Review nach Welle 2; Muster aus 2.12 (technik/173). **Was:** Die sechs `throw new Failed('busy', …)` (`terminals.ts` 2, `rename/index.ts` 4; in `setup/setup.ts` steht heute keine mehr) werden `{ ok: false, failure }` mit `FailureKind` `busy`. Die Aufrufer und Routen reichen das Ergebnis durch; die Oberfläche zeigt denselben Satz wie heute.

**Abnahme:**
- [ ] Kein `Failed('busy'` in `src` (Suche).
- [ ] Je Stelle ein Test, der das Ergebnis prüft statt einer Ausnahme; die Oberfläche zeigt denselben Text (ein Test der Oberfläche für das Umbenennen).
- [ ] E2E `19-umbenennen` und `07-terminal-anhaengen` unverändert grün.

### 3.6 Sperrliste für alte Ergebnisformen; `remoteFailure` über Valibot

Bezug: Effect-Bewertung, Vorschlag A; `docs/architecture.md`, „Fehler und Ergebnisse“. **Was:** Ein Lint-Test listet die exportierten `*Result`-Typen, die nicht dem Muster folgen (Wert oder `{ reason }`, Aktionen `{ ok, … }` oder `{ ok: false, failure }`), mit Namen. Die Liste darf nur schrumpfen: Ein neuer Abweichler lässt den Test scheitern, ein umgebauter muss aus der Liste. `remoteFailure` (`src/shared/failure.ts`) liest die Fehlermeldung mit einem Valibot-Schema (`v.picklist(failureKinds)`) statt mit `typeof`-Prüfungen.

**Abnahme:**
- [ ] Der Test nennt die heutigen Abweichler mit Namen (Zahl im Ticket) und scheitert bei einem neuen (Probe).
- [ ] `remoteFailure` ohne Typprüfung von Hand; die vorhandenen Tests von `failure.ts` laufen unverändert grün.

### 3.7 `eslint.config.js` aus einer Tabelle

Bezug: Entscheidung vom 10. Dezember 2026; codebase-quality/75. **Was:** Die Blöcke nach `export default tseslint.config(` entstehen aus einer Tabelle (Ort, Regeln, Ausnahmen für Tests), so wie heute schon `placeBlocks` aus `allowedModules` und `allowedCalls`. Danach unter 450 Zeilen, ohne eine Regel zu verlieren. Erst nach 3.2 (neue Regel für `WindowPart`) und 3.6 (neuer Lint-Test).

**Abnahme:**
- [ ] `eslint.config.js` unter 450 Zeilen.
- [ ] Für mindestens zehn Dateien aus allen Zonen ist `npx eslint --print-config <datei>` vorher und nachher gleich, bis auf die Reihenfolge (Liste und Vergleich im Ticket).
- [ ] Alle Lint-Tests (`npx vitest run --project lint`) laufen ohne inhaltliche Änderung grün.

### 3.8 Ordnerregel der Oberfläche

Bezug: Ausblick 3.10; Review 6, 7; „Stand nach Welle 0“ (reine Module importieren Composables). **Was:** Die Regel in `docs/architecture.md`: was in `components/<bereich>/`, `stores/`, `composables/` und den Ordnern für reine Module liegt. Anwenden: die 22 reinen `.ts`-Dateien aus `components/workflow/` nach `workflow/`, die eine aus `components/setup/` ebenso; `components/ui/` für Bausteine (`AppIcon`, `LoadingNotice`, `ErrorDetails`, `ContextMenu`, `ModalDialog`); `start/` teilen; `ReadingView` und Vorschau dorthin, wo ihre Logik liegt; `shell/` nach Aufgabe. Reine Module importieren keine Composables mehr, oder die Regel sagt, warum sie es dürfen. Tests ziehen gespiegelt mit.

**Abnahme:**
- [ ] Ein Unteragent ohne Vorwissen ordnet zehn genannte Dateien nur nach der Regel dem richtigen Ordner zu.
- [ ] Reine Module unter `components/`: null; fallow und ESLint prüfen die Schichten nach demselben Modell.
- [ ] Reine Umzüge: kein Verhalten geändert, ein Commit je Schritt; `npm run budget` unverändert.

### 3.9 Ein Alias für `src` in Tests

Bezug: Ausblick 3.11 (der Teil, der fast jede Datei berührt). **Was:** Ein Alias für `src` in Tests (Vitest und `tsconfig` der Tests), statt bis zu sechs `../`. Eine Regel verbietet neue Importe mit vier oder mehr `../` unter `tests/`. Mechanisch, ein Commit.

**Abnahme:**
- [ ] Kein Import in `tests/` mit vier oder mehr `../`; eine Probe mit einem neuen scheitert an der Regel.
- [ ] Die Zahl der Testdateien und Tests ist vorher und nachher gleich (im Ticket).

### 3.10 `BoardWrite` für alle Schreiber

Bezug: technik/175, Abweichung 1; entschieden am 10. Dezember 2026. **Was:** Paket 3.4 hat das Bündel aus Board, Dateien, Pfad, Konfiguration und Sprache als `BoardWrite` (`src/main/workflow/board.ts`) nur für `write-spec.ts` und `write-sunset.ts` eingeführt; `setFeatureSunset`, `editFeature` und `assignEpic` bauen es beim Eintritt, `createTicket`, `updateTicket` und `createFeature` nehmen die Teile weiter einzeln. Alle sechs Einstiege nehmen `BoardWrite`; die Route (`src/main/ipc/routes/workflow.ts`) baut es einmal je Anfrage. Verhalten unverändert.

**Abnahme:**
- [ ] Kein Einstieg des Boards nimmt Board, Dateien, Pfad, Konfiguration oder Sprache als einzelne Parameter; Zahl der Parameter vorher und nachher im Ticket.
- [ ] Die Tests ändern sich nur in den Aufrufen (Objekt statt Parameter), nicht in den Erwartungen.

## Welle 4: Oberfläche: eine Liste statt vieler

Der frühere Ausblick „Welle 3“. Die Ordnerregel und der Alias kommen aus Welle 3. Die Pakete führen Register ein und streichen dafür einzelne Zuordnungen.

| Paket | Ticket | Titel | Bereich | Art | Größe | Blockiert von | Modell |
|---|---|---|---|---|---|---|---|
| 4.1 | `app-rahmen/49` | Befehle ausführen und Tasten aus dem Register | `app-rahmen` | task | L | – | `opus` |
| 4.2 | `app-rahmen/50` | Ein Schema für Einstellungen | `app-rahmen` | task | M | – | `opus` |
| 4.3 | `technik/178` | Navigation an einer Stelle; Ansichten aus einem Register | `technik` | task | L | – | `opus` |
| 4.4 | `workflow-board/55` | `stores/workflow.ts` nach Aufgabe teilen | `workflow-board` | task | L | – | `opus` |
| 4.5 | `app-rahmen/51` | `EnvironmentView.vue` entlasten | `app-rahmen` | task | M | 4.1, 4.3, 4.8 | `opus` |
| 4.6 | `terminal/50` | `useXterm`: ein Aufbau für Kachel und Start-Terminal | `terminal` | task | M | – | `opus` |
| 4.7 | `app-rahmen/52` | Overlays: ein Zustand für den offenen Dialog; eine Rückfrage | `app-rahmen` | task | M | 4.1 | `opus` |
| 4.8 | `technik/179` | Besitz in der Oberfläche über Vues Scope | `technik` | task | M | – | `opus` |
| 4.9 | `technik/146` | Schreibregel dicht: `componentApiTemporary` leer | `technik` | task | S | 4.4 | `sonnet` |
| 4.10 | `codebase-quality/84` | Tests der Oberfläche: ein Stil, gemeinsame Bausteine | `codebase-quality` | task | M | 4.3, 4.7 | `sonnet` |
| 4.11 | `technik/180` | Einstieg: Ansichten und zweite Sprache nachladen | `technik` | task | M | 4.3 | `opus` |
| 4.12 | `codebase-quality/62` | Komplexität und CRAP gegen eine Baseline blockieren (`codebase-quality/62`) | `codebase-quality` | task | S | alle übrigen der Welle | `sonnet` |

Reihenfolge: zuerst 4.1, 4.3 und 4.4. Danach 4.2, 4.6 und 4.8. Dann 4.7, 4.9 und 4.11. Dann 4.5 und 4.10. Zuletzt 4.12.

### 4.1 Befehle ausführen und Tasten aus dem Register

Bezug: Ausblick 3.1; Review 6, 8.2, 4. **Was:** `execute(id, context)` und eine Tabelle von Handlern je Gruppe; Menüs und Kürzel rufen dasselbe. `enabled(state)` bleibt von `run` getrennt. `matches(event, keys, host)` in `shared`, eine Schreibweise mit `Mod`. `src/shared/menu-keys.ts` geht im Register auf (`src/shared/commands.ts`, `src/shared/app-menu-commands.ts`). `useKeys(owner, { … })` löst über das Register auf. Ein Befehl nennt seinen Abschnitt (`section`) statt `separated`. Für Befehle des App-Menüs nennt das Register das Ereignis ans Fenster; `src/main/menu/menu.ts` ordnet nichts mehr einzeln zu. Im Kopf des Registers steht: IDs sind stabil. Einträge, die niemand liest (`board-new-bug`), entfallen oder werden genutzt. Die drei Popup-Menüs mit handgeschriebenen Einträgen rendern aus dem Register. **Geprüft:** Die Zahl 8 für einen Menübefehl stammt aus dem Review; das Ticket zählt sie zuerst im Rezept nach.

**Abnahme:**
- [ ] Ein Test über alle Befehle mit Tasten: Die Taste aus dem Register löst den Handler aus. Kein Handler eines Befehls prüft `event.key` selbst (Lint). Eingabefelder, die eigene Tasten behandeln, sind ausgenommen und in der Regel benannt.
- [ ] Ein Test: Keine zwei Befehle im selben Bereich teilen eine Taste.
- [ ] Ein neuer Menübefehl braucht vier Dateien (im Rezept nachgezählt).
- [ ] E2E `15-tastatur` und `09-diagnose-und-menue` unverändert grün.

### 4.2 Ein Schema für Einstellungen

Bezug: Ausblick 3.2; Review 6, 8.2, 4. **Was:** Eine Liste in `src/shared`: Schlüssel, Typ, Vorgabe, Valibot-Schema. Ein getyptes `get`/`set` im Hauptprozess, ein Ereignis „geändert“, ein Store in der Oberfläche. Ersetzt die acht Module mit `APP_FILES.settings` (`ipc/routes/setup.ts`, `explorer/auto-save.ts`, `workflow/preferences.ts`, `workflow/backlog-sections.ts`, drei unter `sidebar/`, `i18n/index.ts`) und die Tripel im Vertrag. Geprüft wird beim Lesen nach dem Muster aus 2.12. Schlüssel sind stabil. Dazu eine kurze Liste `docs/breaking-changes.md` für Befehls-IDs, Schlüssel und Formate auf der Platte. Kein Dialog für Einstellungen.

**Abnahme:**
- [ ] Eine neue Einstellung braucht zwei bis drei Dateien (im Rezept nachgezählt).
- [ ] Vorhandene `settings.json` werden unverändert gelesen (Test mit einer Datei des heutigen Stands).
- [ ] Ein Wert außerhalb des Schemas fällt auf die Vorgabe und steht im Protokoll.

### 4.3 Navigation an einer Stelle

Bezug: Ausblick 3.3; Review 6, 8.2. **Was:** `navigate(event)` in `stores/view.ts`: erst die Wächter (ungespeicherte Änderungen), dann der Reducer, dann Eintritt und Austritt je Art. Ein Register `Art → { Komponente (nachgeladen), Titel, Symbol, resolves }`; `EnvironmentView.vue` rendert aus `view.kind`. Die vier Watcher mit `flush: 'sync'` (heute 4), das `setTimeout(0)` im Verlauf und das Abfolgen von Aufrufen beim Wiederherstellen entfallen. Dateinavigation (`showFile`, `showFileBeside`, `closeDeletedFiles`, `closeHalf`) verlässt den Store der Terminals. In `docs/architecture.md`: was zum Verlauf gehört (dauerhaft) und was nicht (Scrollen, Schreibmarke, Teiler).

**Abnahme:**
- [ ] Kein Aufrufer ändert die Ansicht an `navigate` vorbei (Lint oder Suche); jeder Weg läuft durch die Wächter (Test je Wächter).
- [ ] Eine neue Ansicht braucht drei bis fünf Dateien (im Rezept nachgezählt).
- [ ] Die Tests des Verlaufs laufen ohne echte Zeitgeber.

### 4.4 `stores/workflow.ts` teilen

Bezug: Ausblick 3.4; Review 6. **Was:** `stores/workflow.ts` (heute 1.543 Zeilen) nach Aufgabe teilen: Stand und Konfiguration, Schreiben von Tickets, Vorlagen, Dialoge, Navigation. Kein Store gibt mehr als etwa 30 Mitglieder zurück. Verhalten unverändert. **Geprüft:** seit dem Review um 150 Zeilen gewachsen; Modell `opus`, weil der Schnitt entschieden werden muss.

**Abnahme:**
- [ ] Keine Store-Datei über 500 Zeilen; die Tests laufen ohne inhaltliche Änderung (nur Importe).
- [ ] fallow führt `stores/workflow.ts` nicht mehr als Ziel.

### 4.5 `EnvironmentView.vue` entlasten

Bezug: Ausblick 3.5; Review 6. **Was:** „Gehe zu“-Befehle, Schublade und Fokus im Raster in Composables. Die zehn Aufrufe von `follow()` (heute 10) laufen über die Liste aus 4.8. Die zehn weitergereichten Ereignisse der Seitenleiste gehen über Store oder Befehle (4.1).

**Abnahme:**
- [ ] Unter 500 Zeilen (heute 1.098); höchstens acht Stores (heute 16).

### 4.6 `useXterm`

Bezug: Ausblick 3.6; Review 5.5, 6. **Was:** Ein Composable für Aufbau, Größe, Addons, Kontextverlust und Abbau von xterm, genutzt von `TerminalPane.vue` und `StartTerminal.vue`. Was nur für Claude Code gilt (Bild beruhigt, Schritte, Vortippen), bleibt außerhalb. Bezug zu terminal/31 (WebGL-Kontexte ab 17 Sessions): Der Kontextverlust wird einmal behandelt; die Messung und Entscheidung von terminal/31 bleibt in jenem Ticket.

**Abnahme:**
- [ ] Der Aufbau von xterm steht einmal (`new Terminal(` nur im Composable); ein Test deckt Anhängen, Ende und Kontextverlust am Composable.

### 4.7 Overlays und eine Rückfrage

Bezug: Ausblick 3.7; Review 6, 8.2. **Was:** Welcher Dialog offen ist, ist ein Zustand (eine Vereinigung) statt Marken mit handgeschriebenem Ausschluss; das Overlay ist angemeldet, sobald der Zustand gesetzt ist, auch während der Dialog nachlädt. Die fünf Abfragen `dialog[open]` (Ausblick: drei) fragen den Stapel. Eine Rückfrage `confirm({ title, body, action, destructive })` als Baustein für die Dialoge, die nur fragen.

**Abnahme:**
- [ ] Ein neuer Dialog braucht keine Zeile Ausschluss gegen andere.
- [ ] Keine Abfrage des DOM nach offenen Dialogen (Lint).
- [ ] E2E `06-rueckfragen` unverändert grün.

### 4.8 Besitz in der Oberfläche über Vues Scope

Bezug: Ausblick 3.8; Review 6, 8.2; Effect-Bewertung, Vorschlag C. **Was:** `useDomEvent(target, type, fn)` und `useInterval` melden sich über `onScopeDispose` ab, wie heute `use-window-key.ts` und `use-overlay.ts`. Die Lint-Regel für Tasten am Fenster gilt für jeden Zuhörer an `window` und `document` (heute 18 Stellen). Stores, die dem Hauptprozess folgen, melden sich in einer Liste an und laufen in einem `effectScope`, den `App` bzw. `EnvironmentView` beim Abbau stoppen. Keine eigene Besitzklasse in der Oberfläche. `stores/sidebar.ts` gibt seinen Zuhörer frei, `stores/drawer.ts` hält kein Element.

**Abnahme:**
- [ ] Kein `addEventListener` an `window` oder `document` und kein `setInterval` in Stores und Composables außerhalb der Helfer (Lint).
- [ ] Jede Anmeldung an ein Ereignis des Hauptprozesses liegt in einem Vue-Scope; ein Test stoppt den Scope und prüft, dass kein Zuhörer übrig ist.

### 4.9 Schreibregel dicht

Bezug: Ausblick 3.9; Review 6; technik/146; Entscheidung vom 10. Dezember 2026 (`reads: true` bleibt, keine zweite Liste). **Was:** Die acht Einträge in `componentApiTemporary` (`preview.save`, `canvas.save`, `setup.run`, `setup.markOffered`, `setup.dismissHint`, `environments.forget`, `environments.restore`, `newSession.resetChoices`) gehen hinter Stores; danach wird die Liste gelöscht. Komponenten rufen nur Einträge mit `reads: true`. Die Fassade aus dem Ausblick entfällt: Die Regel liest `reads` schon aus dem Vertrag. technik/146 schließt damit.

**Abnahme:**
- [ ] `componentApiTemporary` ist leer und gelöscht.
- [ ] Probe: Ein ändernder Aufruf in einer Komponente, auch über ein Composable, scheitert am Lint (`tests/lint/komponenten-ohne-schreiben.test.ts`).

### 4.10 Tests der Oberfläche

Bezug: Ausblick 3.11 (ohne den Alias, der in 3.9 kommt); Review 6, 7. **Was:** Keine neue `.ssr.test.ts` (Lint); eine vorhandene wird auf `mountWithApp` umgestellt, wenn ein Paket ihre Komponente ändert. Bausteine für Session und Ticket in `tests/unit/builders.ts` statt der lokalen; `squeeze`/`sortClasses` einmal. Eigene Tests für `stores/dialogs`, `leave-guards`, `use-overlay`, `use-popup-menu`, `use-view-history`, soweit 4.3 und 4.7 sie nicht schon liefern.

**Abnahme:**
- [ ] Die Zahl der `.ssr.test.ts` steht mit Datum im Ticket (heute 31) und kann nur fallen (Lint).
- [ ] Lokale Bausteine für Session und Ticket: Zahl vorher und nachher im Ticket.

### 4.11 Einstieg

Bezug: Ausblick 3.12; Review 6. **Was:** `StartPage` und `EnvironmentView` laden je nach Fenster; die nicht gewählte Sprache lädt beim Umschalten; prüfen, ob die Startseite ohne xterm malen kann. Baut auf dem Register der Ansichten aus 4.3 auf.

**Abnahme:**
- [ ] Größe des gebauten Einstiegs vorher (Budget heute 1.739.793 Bytes) und nachher im Ticket; das Budget ist gesenkt.
- [ ] Die Startzeit aus dem Startbericht ist nicht schlechter (drei Messungen).

### 4.12 Komplexität und CRAP blockieren

Bezug: `codebase-quality/62`, `codebase-quality/06`; Entscheidung vom 10. Dezember 2026. **Was:** Nach den Teilungen der Welle 4 blockiert `npm run quality` auch bei Komplexität und CRAP, gegen eine Baseline mit dem Deckel als Zahl (Review: 44; nachzählen). Die Zahl darf nur fallen. `codebase-quality/62` wird in diesem Paket umgesetzt, statt ein neues Ticket anzulegen.

**Abnahme:**
- [ ] Der Deckel steht als Zahl in der Konfiguration, mit Datum im Ticket; ein neuer Befund lässt `npm run quality` scheitern (Probe).
- [ ] `docs/architecture.md` und `CLAUDE.md` nennen die neue Blockade.

## Welle 5: Electron, Terminal und Sessions, Marken

Die früheren Wellen 4 und 5, dazu die Marken für IDs und Pfade. Die Pakete aus Electron berühren `src/main/adapters/electron`, den Build und die Paketprüfung. Die aus Terminal und Sessions berühren Adapter und reine Tabellen. Paket 5.11 berührt jeden Bereich und läuft zuletzt.

| Paket | Ticket | Titel | Bereich | Art | Größe | Blockiert von | Modell |
|---|---|---|---|---|---|---|---|
| 5.1 | technik/181 | Die Oberfläche über `app://` statt `file://` | `technik` | task | M | – | `opus` |
| 5.2 | technik/182 | Schutz für jede Seite an einer Stelle; Ladefehler und hängende Seite sichtbar | `technik` | task | S | 5.1 | `opus` |
| 5.3 | technik/183 | Absturzberichte, nur lokal | `technik` | task | S | – | `sonnet` |
| 5.4 | technik/184 | Regel für Electron-Upgrades; Fuses auch im macOS-Paket prüfen | `technik` | task | S | 5.1 | `sonnet` |
| 5.5 | terminal/51 | Dauerlast messen: Ausgabe schneller, als das Terminal malt | `terminal` | research | S | – | `sonnet` |
| 5.6 | terminal/52 | `claude` ersetzt die Login-Shell (`exec`); Zusage zum Prozessbaum im Port | `terminal` | task | S | – | `opus` |
| 5.7 | sessions/57 | Status aus dem Datenstrom: prüfen, ob Claude Code das anbietet | `sessions` | research | S | – | `sonnet` |
| 5.8 | sessions/52 | Abweichungen von Claude Code sichtbar machen | `sessions` | task | M | – | `sonnet` |
| 5.9 | sessions/53 | Rangfolge der Status als vollständige Tabelle | `sessions` | task | S | – | `sonnet` |
| 5.10 | terminal/53 | Leistungsvertrag: Sendungen an die Oberfläche je Ausgabe-Stoß | `terminal` | task | S | 5.5 | `sonnet` |
| 5.11 | technik/185 | Marken für IDs und Pfade | `technik` | task | L | alle übrigen der Welle | `opus` |
| 5.12 | terminal/32 | Zwei `claude attach`, wenn die neue ID nach `/clear` schon offen ist | `terminal` | bug | S | – | `opus` |
| 5.13 | codebase-quality/87 | Keine festen Inline-Stile in der Oberfläche (Zeile in `allowedCalls`) | `codebase-quality` | task | S | – | `sonnet` |
| 5.14 | codebase-quality/88 | `v-html` nur für abgesichertes HTML | `codebase-quality` | task | S | – | `opus` |

Reihenfolge: zuerst 5.1, 5.5 und 5.6. Danach 5.2, 5.3 und 5.12. Dann 5.4, 5.7, 5.8, 5.9, 5.10, 5.13 und 5.14. Paket 5.11 zuletzt und allein. 5.13 und 5.14 kamen am 10. Dezember 2026 dazu (Prüfung von `eslint-plugin-obsidianmd`, siehe „Stand nach Welle 4“).

### 5.1 `app://` statt `file://`

Bezug: Ausblick 4.1; Review 8.1. **Was:** `protocol.handle` für ein eigenes Schema, registriert als sicher und standard. Heute lädt `src/main/adapters/electron/windows.ts` mit `loadFile`. Ein Pfad außerhalb des Ordners der Oberfläche wird mit `containsPath` abgewiesen. CSP als Kopfzeile der Antwort, mit `object-src 'none'` und `frame-src 'none'`. Danach die Fuse `grantFileProtocolExtraPrivileges: false`. Die Prüfung des Absenders (`ipc/sender.ts`) kennt die neue Herkunft. technik/87 (Bilder über ein eigenes Schema) baut darauf auf.

**Abnahme:**
- [ ] E2E aller Stufen grün; ein Fall prüft, dass `app://…/../` nichts ausliefert.
- [ ] Die Paketprüfung (`scripts/package/check-package.mjs`) liest die neue Fuse.
- [ ] Bilder und Vorschauen laden weiter (`08-vorschau-und-canvas`).

### 5.2 Schutz an einer Stelle

Bezug: Ausblick 4.2; Review 8.1. **Was:** Navigation, neue Fenster und `webview` werden in `web-contents-created` für jede Seite verboten. **Geprüft:** Heute stehen `will-navigate` und `setWindowOpenHandler` je Fenster in `adapters/electron/windows.ts`. Sie ziehen an die eine Stelle; `web-contents-created` hört schon der Fensterbereich (`page/window-scope.ts`). `did-fail-load` zeigt eine Meldung statt eines leeren Fensters. Bei `unresponsive` (heute nur protokolliert, `page/page-health.ts`) bietet die App Neuladen an, über die vorhandene Rückfrage. Rechtschreibprüfung im Fenster aus. Entwicklerwerkzeuge sind im ausgelieferten Paket aus; das Menü „Diagnose“ hat einen Weg, sie zu öffnen (entschieden am 10. Dezember 2026).

**Abnahme:**
- [ ] Ein Test mit falscher Hülle: Eine Seite, die nicht über `createWindows` entstand, ist geschützt.
- [ ] Ein Test: Scheitert das Laden, sieht der Nutzer eine Meldung mit dem Ordner der Protokolle.
- [ ] Im ausgelieferten Paket öffnen sich die Entwicklerwerkzeuge nur über das Menü „Diagnose“ (Test an der Hülle).

### 5.3 Absturzberichte lokal

Bezug: Ausblick 4.3; Review 8.1, 8.3. **Was:** `crashReporter.start({ uploadToServer: false })` vor `ready` (heute gibt es keinen); der Ordner ist aus dem Menü „Diagnose“ erreichbar; alte Berichte werden wie Diagnosen aufgeräumt. Hinweise der Versionsnotizen von Electron 45 zum Paket unter Windows beachten.

**Abnahme:**
- [ ] Ein absichtlicher Absturz des Hauptprozesses im entwickelten Build hinterlässt einen Bericht; nichts verlässt den Rechner (kein Ziel konfiguriert, im Ticket belegt).

### 5.4 Upgrades und Fuses unter macOS

Bezug: Ausblick 4.4; Review 8.1; technik/45. **Was:** In `docs/abhaengigkeiten-aktualisieren.md`: Sicherheitsmeldungen von Electron lesen, Patches zeitnah nehmen, nie aus den drei unterstützten Hauptversionen fallen. Auf die aktuelle 45.x gehen (heute 45.5.0). `scripts/package/` prüft die Fuses auch im macOS-Paket.

**Abnahme:**
- [ ] Die Regel steht; Electron ist auf der aktuellen 45.x, `check:full` unter Linux grün.
- [ ] Das Skript für macOS ist geschrieben; sein Lauf bleibt offen für einen Mac.

### 5.5 Dauerlast messen

Bezug: Ausblick 5.1; Review 5.5, 8.1; terminal/21. **Was:** Mit `scripts/measure/` ein Programm, das dauernd ausgibt: Speicher des Hauptprozesses und der Oberfläche, Verzögerung der Eingabe, verworfene Daten. Ergebnis für `terminal/21` und `terminal/20`. Baut nichts.

**Abnahme:**
- [ ] Messwerte für eine und für zehn Sessions im Ticket, mit dem Vorschlag: keine Bremse (und der Satz dazu im Port), oder Bestätigung je Stoß mit Obergrenze je PTY.

### 5.6 `exec` und Prozessbaum

Bezug: Ausblick 5.2; Review 5.5; terminal/25. **Entschieden am 10. Dezember 2026:** 5.6 liefert `exec` und die Messung mit `test:pty`; die Zusage im Port legt der Mensch danach fest, ohne dass die Welle dafür anhält. **Was:** Die Zeile für die Login-Shell in `adapters/platform/unix.ts` (heute `claudeCommand` ohne `exec`) startet `claude` mit `exec`; damit trifft das harte Beenden `claude`. Die Zusage zum Prozessbaum (oder ihr Fehlen) steht im Port, mit Fall in der Konformität; unter Unix wartet das Beenden auf die Enden. Hängt für die Zusage an der Entscheidung zu `terminal/25` (Frage im Zuschnitt).

**Abnahme:**
- [ ] Ein Fall in `fixtures/platform/`; `test:pty` zeigt, dass nach `force` kein Kindprozess bleibt.
- [ ] Die Zusage zum Prozessbaum steht im Port (bleibt offen bis zur Entscheidung zu `terminal/25`).

### 5.7 Status aus dem Datenstrom

Bezug: Ausblick 5.3; Review 8.3. **Was:** Orca liest ein Statusprotokoll über OSC-Sequenzen aus dem Terminal und nennt Claude Code als Quelle. Prüfen in der Doku von Claude Code und am echten CLI, ob und ab welcher Version es das gibt, was es meldet und ob es ohne Hooks und ohne Änderung der Konfiguration auskommt. Baut nichts.

**Abnahme:**
- [ ] Im Ticket: Quelle, beobachtete Sequenzen, Vorschlag (zweite, schnellere Quelle neben der Abfrage, oder nichts).

### 5.8 Abweichungen sichtbar

Bezug: Ausblick 5.4; Review 5.5. **Was:** Die Version von Claude Code steht einmal je Start im Protokoll; unbekannte Arten, Status und Zeilen werden gezählt und protokolliert, ohne Inhalt. Ein Skript zeichnet die Fixtures für eine neue Version neu auf. **Geprüft:** `fixtures/claude-cli/2.1.336/` und `2.1.337/` gibt es, ein Skript dafür nicht.

**Abnahme:**
- [ ] Eine erfundene unbekannte Zeile führt zu genau einem Eintrag im Protokoll und ändert die Anzeige nicht.
- [ ] Das Skript ist in `docs/howto/` beschrieben.

### 5.9 Rangfolge der Status

Bezug: Ausblick 5.5; Review 8.3. **Was:** Eine Tabelle `Record<Status, Rang>` in `src/shared`, vollständig durch den Typ; Sortierung und Filter lesen sie.

**Abnahme:**
- [ ] Probe: Ein neuer Status ohne Rang lässt die Typprüfung scheitern.

### 5.10 Leistungsvertrag für Ausgabe

Bezug: Ausblick 5.6; Review 8.3. **Was:** Ein Test mit falscher Uhr zählt die Sendungen an die Oberfläche für einen Stoß von 1 MB. Legt die Konvention fest: Dateien `*.performance.test.ts` zählen Vorgänge und messen nie Zeit. **Geprüft:** Den ersten Leistungsvertrag gibt es seit technik/167 (`tests/unit/main/explorer/preview-watch.test.ts`); er zieht in die Konvention um, ebenso der aus 3.3.

**Abnahme:**
- [ ] Der Test hält die heutige Zahl fest; die Konvention steht in `docs/architecture.md`.

### 5.11 Marken für IDs und Pfade

Bezug: früher 2.11 (verschoben am 9. Dezember 2026); Review 7; Smell aus dem Standards-Review nach Welle 2 (`attachId` als `string` in `session-access.ts`, zwei Casts in `terminals.ts`). **Was:** `SessionId`, `AttachId`, `EntryPath` (relativ zur Umgebung) und `AbsolutePath` als Marken, erzeugt in den Schemas des Vertrags (`v.brand`) und an den Rändern der Ports. `AttachId` gibt es schon (`src/shared/claude/claude-cli.ts`, mit `attachIdFrom`); `session-access.ts` und die Terminals nutzen sie. Umstellung je Bereich, ein Commit je Bereich: Dateien, Sessions, Terminal, Board.

**Abnahme:**
- [ ] Der Datei-Port nimmt nur `EntryPath`; ein absoluter Pfad dort ist ein Fehler des Übersetzers (Probe).
- [ ] `sessionId: string` kommt in `src` nicht mehr vor (heute 232 Stellen in 57 Dateien), außer an den Stellen, die eine Marke erzeugen.
- [ ] Kein neues `as` für Marken außerhalb der erzeugenden Funktionen; die zwei Casts für `attachId` in den Terminals sind weg.

### 5.12 Zwei `claude attach` nach `/clear`

Bezug: `terminal/32` (Folgeticket aus Welle 1); Grundsatz „nie zwei Prozesse in einer Session“. **Was:** wie im Ticket. Ist die neue ID nach `/clear` schon offen, entsteht kein zweites `claude attach`; die Reihenfolge von `detach` und `attach` hat einen Test. Nach den Regeln für Fehler: erst nachstellen, erst ein Test, der scheitert. Kein neues Ticket; `terminal/32` wird in die Tabelle eingetragen.

**Abnahme:** die des Tickets.

## Welle 6: Folgen aus dem Gespräch nach Welle 5

Die Pakete folgen aus den „Entscheidungen im Gespräch nach Welle 5“ am Ende dieses Plans (Punkte in Klammern). Dazu kommen drei vorhandene Tickets, die mit offenem Kriterium in ihrer Spalte stehen: technik/146 und technik/179 setzen die Entscheidungen 9 und 10 um, technik/180 holt die Startzeit zurück (Nachtrag des Koordinators nach der Messung in technik/180, Commit `25545189`). Gezählt auf `4a1d3d96`.

**Für Welle 6 gelten die Regeln der Wellen 3 bis 5** (siehe „Für die Wellen 3 bis 5 gelten die Regeln“), dazu:

- Jede Änderung an einer Datei über der Zeilengrenze (`max-lines`) teilt sie mit (Punkt 6). Ab 6.4 ist die Zahl der Warnungen ein Deckel.
- Pakete, die `node_modules` ändern, laufen allein. Geplant ist keines; braucht 6.9 eine neue Abhängigkeit, läuft es allein.
- Pakete, die dieselben Dateien berühren, laufen nicht gleichzeitig: `eslint.config.js` (6.7, 6.12, 6.16), die Skripte des Deckels unter `scripts/quality/` und `scripts/lib/` (6.4, 6.6), `App.vue` (6.17, 6.18), das Menü (6.10).
- Ganze E2E-Stufen laufen nur, wenn kein anderer Agent läuft, sonst durch den Koordinator am Ende der Welle. Messungen der Startzeit (6.18) brauchen eine ruhige Maschine.

| Paket | Ticket | Titel | Bereich | Art | Größe | Blockiert von | Modell |
|---|---|---|---|---|---|---|---|
| 6.1 | terminal/54 | `force` beendet die ganze Sitzung des Terminals | `terminal` | task | M | – | `opus` |
| 6.2 | technik/186 | Marke `SessionId` in einem Zug | `technik` | task | L | 6.7 | `opus` |
| 6.3 | sessions/58 | „Status unbekannt“ steht überall vor `ended` | `sessions` | task | S | – | `sonnet` |
| 6.4 | codebase-quality/89 | Ratsche für `max-lines` | `codebase-quality` | task | S | 6.5 | `sonnet` |
| 6.5 | codebase-quality/90 | Workflow-Katalog nach Bereichen teilen | `codebase-quality` | task | M | – | `sonnet` |
| 6.6 | codebase-quality/91 | Deckel ohne Coverage scheitert in der CI | `codebase-quality` | task | S | – | `sonnet` |
| 6.7 | technik/187 | Marken für Pfade nur an den Rändern | `technik` | task | M | – | `opus` |
| 6.8 | technik/188 | Absturzberichte unter Windows und macOS in der CI prüfen | `technik` | task | S | – | `sonnet` |
| 6.9 | technik/189 | `style-src 'unsafe-inline'` entfernen oder begründen | `technik` | task | M | – | `opus` |
| 6.10 | app-rahmen/53 | Eigenes Menü „Diagnose“ | `app-rahmen` | task | S | – | `sonnet` |
| 6.11 | sessions/59 | Summe der Abweichungen beim Beenden ins Protokoll | `sessions` | task | S | – | `sonnet` |
| 6.12 | codebase-quality/92 | Kleinere Befunde nach Welle 5 | `codebase-quality` | task | M | 6.2, 6.3 | `sonnet` |
| 6.13 | technik/190 | `check:fast` nimmt einen Ref | `technik` | task | S | – | `sonnet` |
| 6.14 | dateien/32 | Konformitätsfall „schreibgeschützt“ auch unter Windows | `dateien` | task | S | – | `sonnet` |
| 6.15 | technik/191 | E2E-Fenster fest auf das CI-Maß 1024 × 684 | `technik` | task | S | – | `sonnet` |
| 6.16 | technik/146 | Schreibregel auch für Composables (Rest) | `technik` | task | S | – | `sonnet` |
| 6.17 | technik/179 | `App.vue` und `use-i18n.ts` über `useFollowers` (Rest) | `technik` | task | S | – | `sonnet` |
| 6.18 | technik/180 | Startseite wieder im Einstieg; Startzeit zurückholen (Rest) | `technik` | task | S | – | `sonnet` |

Reihenfolge, höchstens drei Agenten gleichzeitig (7 GB):

1. 6.1, 6.5 und 6.3.
2. 6.7, 6.11 und 6.10 (6.7 als einziges Paket an `eslint.config.js`).
3. 6.4 (nach 6.5, damit der Deckel nicht mit dem Wert vor dem Teilen startet), 6.8 und 6.14.
4. 6.16 (nach 6.7, wegen `eslint.config.js`), 6.6 (nach 6.4, dieselben Skripte) und 6.17.
5. 6.9, 6.13 und 6.15. Braucht 6.9 eine neue Abhängigkeit, läuft es danach allein.
6. 6.2 allein (nach 6.7; berührt Sessions, Terminal und Board).
7. 6.12 (nach 6.2 und 6.3; `eslint.config.js`, `compose.test.ts`).
8. 6.18 allein, auf ruhiger Maschine (Messung der Startzeit; nach 6.17 wegen `App.vue`).

### 6.1 `force` beendet die ganze Sitzung

Bezug: Punkt 2; terminal/52 (Comments), terminal/25. **Was:** Unix: SIGHUP an die Prozessgruppe bzw. Sitzung, nach 1 s SIGKILL an alle ihre Prozesse; Windows: Job-Objekt im PTY-Helfer (`adapters/node-pty/win32/host.ts`, `process.ts`). `PtyHandle.kill` (`src/main/ports/pty.ts`) sagt zu, dass nach `force` kein Prozess aus dem Terminal mehr lebt. Konformitätsfall `tree` in `fixtures/pty/conformance-cases.json`; `fixtures/platform/process-tree.json` erwartet `remains: []` auch für das Kind, das SIGHUP ignoriert. Unter Unix `waitsForExitsOnQuit: true`, bis 3 s (heute 5 s für alle, `QUIT_WAIT_MS`).

**Abnahme:** die des Tickets.

### 6.2 Marke `SessionId` in einem Zug

Bezug: Punkt 4; Kriterium 2 aus technik/185. **Was:** `SessionId` über ein Schema mit `v.brand` und eine erzeugende Funktion; `Session.id`, `sessionId` im Vertrag, Sessions, Terminal und Board gemeinsam; für Tests ein Helfer unter `tests/fakes/`, der über das Schema erzeugt. Folgt der Regel aus 6.7. Heute 255 Stellen `sessionId: string` in 67 Dateien.

**Abnahme:** die des Tickets.

### 6.3 „Status unbekannt“ vor `ended`

Bezug: Punkt 5; sessions/53. **Was:** Der Rang für „unbekannt“ steht einmal neben `sessionRank` (`src/shared/session.ts`); Umschalter (`sessions/session-switcher.ts`) und Board (`urgency` in `src/shared/workflow/board.ts`) stellen ihn vor `ended`, wie Raster und Store (`rasterRank`). Kommentare angepasst. Verhaltensänderung für die Release-Notes.

**Abnahme:** die des Tickets.

### 6.4 Ratsche für `max-lines`

Bezug: Punkt 6; codebase-quality/85. **Was:** Die Zahl der `max-lines`-Warnungen ist ein Deckel als Zahl wie `MAX_HEALTH_FINDINGS`: mehr scheitert in `npm run check`, weniger meldet „senken“. Startwert nach 6.5 gezählt (heute 32, nach dem Teilen der Kataloge voraussichtlich 30).

**Abnahme:** die des Tickets.

### 6.5 Workflow-Katalog teilen

Bezug: Punkt 7. **Was:** `src/shared/i18n/de/workflow.ts` (946 Codezeilen) und `en/workflow.ts` (929) nach Bereichen in mehrere Dateien (Board, Ticket, Dialoge, Einstellungen …), in `de` und `en` gleich, jede unter 400 Codezeilen; die Schlüssel bleiben.

**Abnahme:** die des Tickets.

### 6.6 Deckel ohne Coverage in der CI

Bezug: Punkt 8; 4.12. **Was:** `judgeHealth` (`scripts/lib/health-ceiling.mjs`) macht `unmeasured` mit `CI=true` zum Fehler; lokal bleibt es ein Hinweis.

**Abnahme:** die des Tickets.

### 6.7 Marken nur an den Rändern

Bezug: Punkt 13; Spec-Review in technik/185. **Was:** `entryPath()`/`absolutePath()` nur beim Lesen gespeicherter oder fremder Daten (Valibot-Schemas) und in Adaptern bzw. an Ports; eine Zeile in `allowedCalls` (`eslint.config.js`) begrenzt die Aufrufe. Bekannte Stellen: `src/main/sessions/sessions.ts` (gespeicherte Umgebungen, `info.cwd`), `src/main/windows/layout-store.ts:109`, `src/main/setup/setup.ts:229,367`. `AbsolutePath` normalisiert nichts; Vergleiche über `containsPath`/`cwdMatches`, festgehalten in `docs/architecture.md`. **Entschieden vom Koordinator (10.12.):** markierte Felder im Modell des Boards (`Feature.path`, `Ticket.path` als `EntryPath`, gesetzt beim Lesen) und `childEntry(base: EntryPath, ...names)`, das nur einen markierten Eintrag verlängert und Namen mit `/`, `\\` oder `..` ablehnt; keine Ausnahme in der Regel (siehe technik/187).

**Abnahme:** die des Tickets.

### 6.8 Absturzberichte unter Windows und macOS

Bezug: Punkt 14; technik/183. **Was:** Ein E2E-Fall erzeugt einen absichtlichen Absturz und liest die Ablage von Crashpad; `pruneCrashReports` (`src/main/adapters/electron/diagnostics-prune.ts`) kennt die gefundene Ablage. Belegt über die CI.

**Abnahme:** die des Tickets.

### 6.9 `style-src 'unsafe-inline'`

Bezug: Punkt 15; codebase-quality/88. **Was:** Messen, wer Inline-Stile braucht (Vue `:style`, xterm.js, Shiki, Pele); die Erlaubnis in `app-protocol.ts` und `index.html` wird, wo möglich, durch Hashes, Nonces oder Klassen ersetzt, sonst begründet.

**Abnahme:** die des Tickets.

### 6.10 Menü „Diagnose“

Bezug: Punkt 16; technik/182. **Was:** Performance-Aufzeichnung starten, Aufzeichnung speichern, Diagnoseordner öffnen, Absturzberichte-Ordner öffnen und Entwicklerwerkzeuge öffnen ziehen aus „Hilfe“ in ein eigenes Menü „Diagnose“, auf allen drei Systemen, Texte in `de` und `en`. Die Knöpfe „Neu laden“/„Warten“ bei hängender Seite bleiben.

**Abnahme:** die des Tickets.

### 6.11 Summe der Abweichungen beim Beenden

Bezug: Punkt 17; sessions/52. **Was:** Beim Beenden der App je Art ein Eintrag mit der Anzahl, ohne Inhalt, nur wenn es Abweichungen gab (`src/main/sessions/deviation-log.ts`).

**Abnahme:** die des Tickets.

### 6.12 Kleinere Befunde

Bezug: Punkt 19. **Was:** `compose.test.ts` unter die Grenze (Absturzberichte und Seitenschutz auslagern); Port-Fakes der Sessions nach `tests/fakes/`, ohne `as unknown as`; `as AttachId`/`as SessionId` in zwei Tests; die `create*Watch`-Fabriken bekommen `files`, `scopeOf` und `log` beim Bau; weiche Befunde aus dem Standards-Review nach Welle 4; `urgency` ohne lückenlose Ränge; `v-html`-Ausnahme je Stelle statt je Datei; der Leistungsvertrag aus terminal/53 zählt `webContents.send`.

**Abnahme:** die des Tickets.

### 6.13 `check:fast` mit Ref

Bezug: Punkt 20. **Was:** `npm run check:fast` nimmt einen optionalen Ref (Argument oder Umgebungsvariable) und gibt ihn an `vitest --changed <ref>` weiter; die Zeile in `CLAUDE.md` (Commands) wird korrigiert.

**Abnahme:** die des Tickets.

### 6.14 Schreibgeschützt unter Windows

Bezug: Punkt 22; dateien/31. **Was:** Der Konformitätsfall „update lehnt eine schreibgeschützte Datei ab“ (`fixtures/files/conformance-cases.json`, heute `skipOn win32`) setzt unter Windows das Attribut „Schreibgeschützt“ und läuft in der CI mit.

**Abnahme:** die des Tickets.

### 6.15 E2E-Fenster im CI-Maß

Bezug: Punkt 23; „Stand nach Welle 3“. **Was:** Der E2E-Start (`tests/e2e/support/harness.mjs`) setzt das Fenster überall auf 1024 × 684.

**Abnahme:** die des Tickets.

### 6.16 Schreibregel für Composables

Bezug: Punkt 9; technik/146, Kriterium 5. **Was:** Die Lint-Regel `componentApi` (`eslint.config.js`) deckt `composables/**` ab; die bekannten Stellen (`use-view-history.ts`, `showElsewhere`) gehen über einen Store. Kein neues Ticket.

**Abnahme:** Kriterium 5 von technik/146.

### 6.17 `App.vue` und `use-i18n.ts` im Scope

Bezug: Punkt 10; technik/179, Kriterium 2. **Was:** `App.vue` (`app.onNotice`, `app.onQuitQuestion`) und `use-i18n.ts` (`app.onLanguageChanged`) melden sich über `useFollowers` an. Kein neues Ticket.

**Abnahme:** Kriterium 2 von technik/179.

### 6.18 Startzeit nach technik/180

Bezug: technik/180, Kriterium 2; Nachtrag des Koordinators nach Welle 5: Auf ruhiger Maschine startet die App nach technik/180 langsamer, `usable` im Median +68 ms (386 → 454), `first-paint` +76 ms (gemessen in technik/180, Commit `25545189` auf `feature/fundament`). Punkt 11 (die zweite Sprache wird nicht nachgeladen) bleibt. **Was:** Die Startseite (`StartPage`) kommt wieder statisch in den Einstieg; nur `EnvironmentView` (mit xterm.js, rund 1 MB) lädt weiter nach (`App.vue`). Danach je Stand 7 Starts abwechselnd auf ruhiger Maschine messen, wie in technik/180 beschrieben. Ist der Start dann noch schlechter als vor technik/180, kommt `modulepreload` als zweiter Versuch dazu. Das Budget (`scripts/quality/entry-budget.json`) wird passend neu gesetzt. Kein neues Ticket.

**Abnahme:** Kriterium 2 von technik/180 (Startzeit nicht schlechter), dazu das neu gesetzte Budget mit Zahlen vorher und nachher im Ticket.

## Entscheidungen für einen Menschen

**Entschieden am 9. Dezember 2026:**

| Ticket | Frage | Entscheidung |
|---|---|---|
| `technik/06` | CI läuft seit dem 29. November 2026 nicht. | Überholt: CI läuft wieder. Die roten Fälle unter Windows behebt 0.0a; `technik/06` wird dort nachgeprüft. `technik/39` und `technik/88` bleiben offen. |
| neu | `feature/fundament` liegt 650 Commits vor `main`. Vor dieser Runde zusammenführen? | Nein. `main` bleibt außen vor; der PR-20-Branch ist der Integrationsbranch. Gearbeitet wird auf `feature/fundament`, gepusht je Welle, PR 20 wird am Ende von Politur zusammengeführt. |
| `technik/135` | Umzug nach `features/` im Hauptprozess und in der Oberfläche? | Kein Umzug. Die vorhandenen Ordner werden Funktionen mit Einstiegsdatei (2.8); die Oberfläche bekommt eine geschriebene Regel (3.8). |
| neu | Ein Formatierer für das ganze Repo? | Ja, als Paket 0.0b vor den übrigen Paketen der Welle 0. |
| neu | Linux: versprochen oder experimentell? | Experimentell. 0.8 und 1.12 bleiben; ein Linux-Job in CI und eine Prüfung der Integrität im Paket sind keine Pflicht. |
| neu | Umfang dieser Runde? | Wellen 0 bis 2 verbindlich, 3 bis 5 als Ausblick; 2.11 in den Ausblick. |

**Entschieden am 10. Dezember 2026 (Zuschnitt der Wellen 3 bis 5):**

| Ticket | Frage | Entscheidung |
|---|---|---|
| neu | Wellen umstellen? | Ja: Welle 3 Hauptprozess und Vorlauf der Oberfläche, Welle 4 Oberfläche, Welle 5 Electron, Terminal, Sessions und Marken. |
| neu | `createScope` und `WindowPart` zusammen? | Ja, Paket 3.2. |
| neu | Wann die Marken für IDs und Pfade? | Welle 5, zuletzt und allein (5.11). |
| technik/167 | Darf `follow` für die Sessionliste wachsen? | Höchstens eine Ergänzung (etwa „jetzt senden und warten“); sonst hält der Agent an. |
| neu | Bündel der Schreiber, `UpdateChange<T>`? | Bündel als Parameterobjekt in 3.4; `UpdateChange<T>` bleibt. |
| `codebase-quality/62` | Wann Komplexität und CRAP blockieren? | Am Ende von Welle 4, Paket 4.12. |
| `terminal/25` | Zusage zum Prozessbaum? | 5.6 liefert `exec` und Messung; die Zusage legt der Mensch danach fest, ohne Halt der Welle. |
| neu | Entwicklerwerkzeuge im ausgelieferten Paket? | Aus, mit einem Weg über das Menü „Diagnose“ (5.2). |
| `terminal/32`, `terminal/31` | In Welle 5? | `terminal/32` ja (5.12); `terminal/31` nein, braucht einen Mac. |

**Offen** (die meisten hängen am Ausblick und kommen beim Schneiden nach Welle 2 wieder auf):

| Ticket | Frage | Empfehlung des Reviews |
|---|---|---|
| `terminal/25` | Beendet Minimap den ganzen Prozessbaum? | `exec` mit Messung in 5.6; die Zusage danach. |
| `terminal/21`, `terminal/20` | Bremse für die PTY; Speicher bei vielen Sessions. | Erst 5.5 messen. |
| `technik/107` | Signieren und Notarisieren. | Vor einer öffentlichen Version; Aktualisierungen erst danach. |
| neu | WebGL unter macOS bei über 16 Terminals (1.12). | Braucht einen Mac. |
| `technik/91`, `technik/45`, `technik/89`, `technik/90` | wie bisher | |

## Vorhandene Tickets, die dazugehören

- `technik/146` (schreibende Aufrufe hinter Stores): schließt mit 4.9.
- `technik/87` (Bilder über ein eigenes Schema): baut auf 5.1 auf, das Schema ist dann da.
- `codebase-quality/56` (E2E auf den Smoke-Satz): triagieren. Dazu gehört: ein Profil je Datei, damit CI teilen kann, und `waitUntil` statt der 39 festen Pausen.
- `codebase-quality/06` und `18` bis `31` (Tests gegen CRAP-Befunde): Die Pakete 2.4 bis 2.6, 3.4 und 4.3 bis 4.6 ziehen Logik heraus und erledigen einen Teil; dort abhaken, was entsteht.
- `terminal/23`, `terminal/26`: umgesetzt, stehen aber noch auf `ready-for-agent`; prüfen und in die Prüfspalte.

## Bewusst nicht Teil

- Ein Plugin-System, Beitragspunkte, ein DI-Container: Das Befehls-, das Ansichts- und das Einstellungs-Register sind die Vorstufen, die sich heute lohnen.
- Ein Daemon für Terminals, Hooks in der Konfiguration von Claude Code, vorab geschriebenes Vertrauen in Ordner: widerspricht den Grundsätzen des Produkts.
- Ein zweites Agenten-CLI: Das Modell der Sessions ist das von Claude Code; das ist gewollt und steht nach Paket 0.5 so im Überblick.
- MessagePorts für die Ausgabe, Vitest im Browser, Vapor, `using`, oxlint als Ersatz für ESLint, TypeScript 7: erst mit einem Messwert oder wenn die Werkzeuge so weit sind.
- Eine Befehlspalette, ein Dialog für Einstellungen, eine CLI, Suche im Terminal, eigene Kürzel, die Ansicht je Umgebung wiederherstellen: Produktfunktionen. Die Pakete 4.1 bis 4.3 machen sie billig; ob sie kommen, entscheidet der Plan des jeweiligen Bereichs.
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


## Stand nach Welle 3 (10. Dezember 2026)

**Fertig, in der Prüfspalte:** technik/177 (3.2), sessions/49 (3.3), technik/175 (3.4), sessions/50 (3.5), codebase-quality/82 (3.6), codebase-quality/80 (3.8), codebase-quality/81 (3.9), technik/176 (3.10), dazu technik/167 (Kriterium 2 über sessions/49). `npm run check` grün (522 Testdateien, 5911 Tests), `npm run test:e2e` grün (alle vier Stufen), `quality:change` gegen PR 20 ohne neuen Befund (nach Tests für `useTicketNextStep.primary`, das der Umzug nach `composables/` für fallow neu machte), Standards- und Spec-Review durch. CI auf PR 20 (Stand `ae3994ff`, mit den Commits, die parallel auf PR 20 kamen: Felder, Terminal-Arbeit, Design-System) grün: [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48479042186), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48479042111) unter Windows und macOS.

**In ihrer Spalte, mit Notiz:**
- dateien/31 (3.1): Kriterium 3 nicht wörtlich, der Satz für `read-only` ist neu (siehe unten).
- codebase-quality/83 (3.7): `eslint.config.js` hat 466 statt unter 450 Zeilen. Nach dem Paket waren es 448; die Regeln aus 3.9 und dem Review (tiefe Importe in Tests, Aliase im Quelltext verboten) kamen dazu.
- terminal/23 und terminal/26: je ein Kriterium, das nur ein Mensch prüfen kann (E2E-Stufe `fake` von Hand; Schreibmarke unter Windows), jetzt `ready-for-human`.

**Umnummeriert:** Der PR-Zweig hatte dieselben Nummern vergeben. technik/174 heißt jetzt technik/177, codebase-quality/78 heißt 82, codebase-quality/79 heißt 83. Die Branchnamen in alten Kommentaren (`pol/technik-174`, `pol/codebase-quality-79`) bleiben.

**Zusammengeführt vom PR-Zweig:** Felder (app-rahmen/36 bis 48, 44 Commits) und Terminal-Arbeit (terminal/35, Shell-Tickets jetzt terminal/41 bis 49). Neue Dateien unter `shell/` liegen nach der Ordnerregel in `frame/`. Der Checkout-Wächter (app-rahmen/48) ist jetzt eine Fabrik `createCheckoutWatch()`, weil `new WindowPart` auf Modulebene verboten ist. Drei E2E-Fälle aus app-rahmen/41, 43 und 44 waren auf CI nie grün: Bei 1024 × 684 blendet die Vorschau die Pfadzeile mit „ungespeichert ·“ aus. Sie prüfen jetzt das `*` am Dateinamen.

**Abweichungen vom Plan:**
- 3.2: eine Klasse `Scope<O>` statt einer Funktion `createScope`; `Lifecycle` und `WindowScope` erben davon. Die gemeinsame Suite liegt unter `tests/unit/main/lifecycle/`; die Fälle mit dem Lebenszyklus stehen in `tests/unit/main/app/lifecycle.test.ts` (fallow erlaubt dem Spiegel von `lifecycle/` keinen Import aus `app/`).
- 3.3: `follow` hat eine Ergänzung, `now()`.
- 3.5: `terminal.attach` und `sessions.stop` haben eine neue Form im Vertrag (`{ ok: true; attached }` bzw. `{ ok: true; stopped }` oder `{ ok: false; failure }`). Umbenennen gibt alle erwartbaren Fälle als `Failure` zurück, nicht nur `busy`. `Failure | undefined` ist als interne Form im Hauptprozess dokumentiert.
- 3.8: über den Plan hinaus `shell/` aufgeteilt (`frame/`, `menus/`, `errors/`, `util/`) und `components/ui/` angelegt. Die geschärfte Zeile zu `src/shared/` ist nicht erneut mit einem Unteragenten geprobt.
- 3.9: neben `@src` auch `@tests` und `@fixtures`, sonst wäre Kriterium 1 nicht erfüllbar. Die Regel gilt auch für `.mjs`/`.cjs` unter `tests/`; im Quelltext sind die Aliase verboten (electron-vite kennt sie nicht).
- 3.10: `BoardWrite.board` heißt jetzt `state`.

**Was sich am Verhalten geändert hat:**
- Speichern einer schreibgeschützten Datei meldet jetzt „Die Datei oder das Laufwerk ist schreibgeschützt.“ (vorher zwei Sätze für Datei und Laufwerk); `update` prüft selbst (dateien/31).
- Die Sessionliste wird erst für alle Fenster gelesen, dann geschickt; nach dem Schließen wird nichts mehr geschickt (sessions/49).
- Anhängen und Beenden melden „beschäftigt“ als Ergebnis; an der Oberfläche derselbe Text (sessions/50).

**Offen für das Interview nach Welle 5:**
- ~~`eslint.config.js`: Ziel 450 aufgeben, auf 470 setzen, oder weiter verdichten?~~ Entschieden am 10. Dezember 2026: `eslint.config.js` ist von der 450-Zeilen-Grenze ausgenommen (codebase-quality/83 in der Prüfspalte).
- dateien/31: Gilt der neue gemeinsame Satz für `read-only`?
- Unter Windows ist der Fall „schreibgeschützt“ der Konformität übersprungen und nicht geprüft.
- Soll die E2E-Suite das Fenster fest auf das CI-Maß (1024 × 684) setzen, damit solche Fehler schon lokal auffallen?
- `status-menu-keys.test.ts` spiegelt `src/` nicht (für 4.10).
- Aus dem Standards-Review nicht behoben: Die `create*Watch`-Fabriken bekommen `files`, `scopeOf` und `log` bei jedem Aufruf statt beim Bau (Datenklumpen, bis zu 8 Parameter). Das passt zu Welle 4.

**Für die Release-Notes:** neuer Satz bei schreibgeschützten Dateien; die Sessionliste erreicht alle Fenster nach einem gemeinsamen Lesen.

## Stand nach Welle 4 (10. Dezember 2026)

**Fertig, in der Prüfspalte:** app-rahmen/49 (4.1), app-rahmen/50 (4.2), technik/178 (4.3), app-rahmen/51 (4.5), terminal/50 (4.6), app-rahmen/52 (4.7), codebase-quality/84 (4.10), codebase-quality/62 (4.12), dazu codebase-quality/83 (3.7; `eslint.config.js` von der Zeilengrenze ausgenommen, Entscheidung vom 10. Dezember) und codebase-quality/86 (Stryker). `npm run check` grün (534 Testdateien, 6010 Tests), `npm run test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund (nach `restoredCriterion` als reinem Helfer mit Test), Standards- und Spec-Review durch, harte Befunde behoben. CI auf PR 20 (Stand `49afee36`) grün: [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48502330596), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48502330592) unter Windows und macOS.

**In der Spalte geblieben, mit Notiz:**
- workflow-board/55 (4.4): Die Workflow-Stores liegen bei höchstens 398 Zeilen; `stores/terminals.ts` hat 686, darum ist „keine Store-Datei über 500“ wörtlich verfehlt.
- technik/179 (4.8): `App.vue` (`onNotice`, `onQuitQuestion`) und `use-i18n.ts` (`onLanguageChanged`) melden sich ohne Scope an.
- technik/146 (4.9): Die Schreibregel gilt nur unter `components/**`; ein Composable kann selbst schreiben (`use-view-history.ts`, `showElsewhere`).
- technik/180 (4.11): Startzeit nicht eindeutig gemessen (belastete Maschine); die zweite Sprache lädt nicht nach.
- codebase-quality/85 (Zeilen je Datei): 32 Warnungen, fällt mit jeder Welle.

**Neu während der Welle (Entscheidungen vom 10. Dezember):** `max-lines` als Warnung, 400 Codezeilen in `src/`, 450 in `tests/` (codebase-quality/85); Mutationstests mit Stryker nur von Hand (`npm run test:mutation`, codebase-quality/86); `eslint-plugin-obsidianmd` geprüft und nicht eingebunden, daraus codebase-quality/87 (feste Inline-Stile) und 88 (`v-html` absichern) für Welle 5. Der Deckel für Komplexität und CRAP scheitert nur darüber; darunter ein Hinweis, weil die Coverage je System verschieden ist (CI: Windows 37, macOS 40); gesenkt auf 40.

**Behoben nach den Reviews:** `useDomEvent` meldete sich nie an, wenn der Aufruf aus einem `onMounted` kam (so startet `useFollowers` die Stores): Die Seitenleiste folgte der Fensterbreite nicht. Dazu Reste (`componentApiTemporary` in Doku und `eslint.config.d.ts`, `matches` → `matchesKeys` wegen eines doppelten Exports) und zwei Rezepte.

**Was sich am Verhalten geändert hat:**
- Einstellungen: Der Hauptprozess liest `settings.json` einmal; ein Wert außerhalb der Grenzen fällt auf die Vorgabe (vorher: auf die Grenze geklemmt); setzen zwei Fenster zugleich, gewinnt das letzte.
- Dialoge: Ein Start aus dem Menü, das Raster-Popup und das Ziehen warten, solange irgendein Dialog außer der Suche offen ist; zwei Dialoge des Boards gleichzeitig gehen nicht mehr.
- Navigation: ✕ an einem Feld macht es nicht mehr kurz aktiv; Wege, die von selbst geschehen (gelöschte Datei, beendete Session, `/clear`), fragen nicht nach ungespeicherten Änderungen.
- Seitenleiste: „Alle Sessions“ im breiten Fenster lässt den Fokus auf dem Eintrag; eine Session aus der Schublade, deren Terminal noch anhängt, zeigt den Fokus kurz im Raster.
- Startseite und Umgebung laden je Fenster nach: Einstieg 834 KB statt 1,89 MB.

**Offen für das Gespräch nach Welle 5:**
- ~~Größte Store-Datei und Komponente über 500 (`terminals.ts` 686, `CanvasView.vue` 815, `SessionTree.vue` 745); `view.ts` gibt 52 Mitglieder heraus. Eigene Pakete oder über `max-lines` abbauen?~~ Entschieden am 10. Dezember 2026: über `max-lines` abbauen, keine eigenen Pakete; Ratsche in 6.4, Punkt 6 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Schreibregel auch für Composables?~~ Entschieden am 10. Dezember 2026: ja, technik/146 in 6.16, Punkt 9 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Anmeldungen in `App.vue` und `use-i18n.ts` ohne Scope: so lassen?~~ Entschieden am 10. Dezember 2026: nein, über `useFollowers`, technik/179 in 6.17, Punkt 10 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Zweite Sprache nachladen (neues Register über beide Prozesse, rund 75 KB)?~~ Entschieden am 10. Dezember 2026: nein, Punkt 11 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Deckel ohne Coverage: In CI scheitern statt still nicht prüfen?~~ Entschieden am 10. Dezember 2026: ja, in der CI, 6.6, Punkt 8 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Neuer Dialog mit eigener Komponente braucht 8 Dateien statt 6.~~ Entschieden am 10. Dezember 2026: in Ordnung, Punkt 12 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Sprachkataloge (`i18n/*/workflow.ts`, je etwa 930 Codezeilen) unter `max-lines`: teilen oder ausnehmen?~~ Entschieden am 10. Dezember 2026: teilen, 6.5, Punkt 7 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Weiche Befunde des Standards-Reviews (Feature Envy in `workflow-board.ts`, doppelte Starts, schreibbare Refs aus `view.ts` und `dialogs.ts`, halbes Register der Seiten).~~ Entschieden am 10. Dezember 2026: ins Sammelticket 6.12, Punkt 19 (siehe „Entscheidungen im Gespräch nach Welle 5“).

## Stand nach Welle 5 (10. Dezember 2026)

**Fertig, in der Prüfspalte:** technik/181 (5.1, `app://`), technik/182 (5.2, Schutz an einer Stelle), technik/183 (5.3, Absturzberichte lokal), technik/184 (5.4, Electron 45.7.0, Fuses für macOS), terminal/53 (5.10), terminal/32 (5.12, nie zwei `claude attach` nach `/clear`), sessions/52 (5.8), sessions/53 (5.9), sessions/57 (5.7, erst sessions/51, dann 54: zweimal umnummeriert wegen gleicher Nummern auf PR 20), codebase-quality/87 (5.13) und 88 (5.14). `npm run check` grün (6165 Tests), `npm run test:e2e` grün (146 Fälle), `check:full` unter Linux grün (auf `411b2843`, vor 5.11), `quality:change` gegen PR 20 ohne neuen Befund im Code (nur der Stil-Hinweis zu `!important` in `.anchor-fallback`, siehe unten), Standards- und Spec-Review durch, neun Befunde behoben. CI auf PR 20 (Stand `64c589ff`) grün: [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48528572629), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48528572632) unter Windows und macOS. Die erste CI (`d0f3b42e`) scheiterte unter Windows an drei Tests mit Pfaden (`/` gegen `\`) und unter macOS an der ungemessenen zsh-Erwartung beim Alias; beides behoben.

**In der Spalte geblieben, mit Notiz:**
- technik/185 (5.11): Dateien (`EntryPath`, `AbsolutePath`) und `AttachId` fertig; `SessionId` offen (255 Stellen in 67 Dateien, ein erster Versuch gab 167 Typfehler). Vorschlag: Sessions, Terminal und Board in einem eigenen Paket gemeinsam.
- terminal/51 (5.5): Messwerte stehen (Grenze der Oberfläche bei rund 25 MB/s für alle Terminals; der Hauptprozess bleibt ruhig); Entscheidung Bremse ja/nein offen.
- terminal/52 (5.6): `exec` gebaut und gemessen; ein Kind, das SIGHUP ignoriert, überlebt `force` in jedem Fall; Zusage im Port offen bis terminal/25; zsh in der CI unter macOS gemessen.

**Was sich am Verhalten geändert hat:**
- Der gebaute Stand lädt über `app://minimap/index.html` mit CSP als Kopfzeile; `object-src`/`frame-src 'none'` auch im `<meta>`. Fuse `GrantFileProtocolExtraPrivileges` aus.
- Jede Seite ist geschützt (auch an `createWindows` vorbei); Ladefehler und hängende Seite fragen nach; Rechtschreibprüfung aus; Entwicklerwerkzeuge im Paket nur über „Hilfe › Entwicklerwerkzeuge öffnen“.
- Absturzberichte bleiben lokal (Crashpad, ohne Ziel), höchstens 10 je Ordner; Menüeintrag „Absturzberichte-Ordner öffnen“.
- `claude` ersetzt die Login-Shell über `exec`, wenn es ein Programm ist.
- Nach `/clear` endet das alte `attach` schon, wenn der Hauptprozess den Wechsel sieht; die alte Kachel zeigt bis zu etwa 250 ms keine Ausgabe.
- Version von Claude Code einmal je Start im Protokoll; unbekannte Arten, Status und Zeilen je einmal protokolliert, ohne Inhalt.

**Behoben nach den Reviews und beim Merge:** Die Regel `staticStyle` mit eigenem Ort ließ eine Zeile für reine `.ts`-Module in `App.vue` greifen (jetzt `src/renderer/**`), und sie meldete Templates mit mehreren Ausdrücken. Tote Exporte (`packageCheckScript`, `counts()`, `parseAgents`), ein Cast im Adapter von `claude`, ein `EntryPath` mit `\` unter Windows (`folders.ts`), doppelt getippte Seitentypen, ein Test, der „Anzeige unverändert“ nur scheinbar belegte, CRAP-Fund im Mess-Skript (`health.ignore` wie die anderen Mess-Skripte). Konflikt mit PR 20 in `write-spec.ts` (`joinPath` → `entryPath`).

**Offen für das Gespräch (neu aus Welle 5, dazu die Punkte nach Welle 4):**
- ~~Bremse für Terminal-Ausgabe über rund 25 MB/s (terminal/51)?~~ Entschieden am 10. Dezember 2026: keine Bremse, Punkt 1 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Zusage zum Prozessbaum im Port: jetzt als ausdrückliche Nicht-Zusage oder erst mit dem Beenden der ganzen Sitzung (terminal/52, terminal/25)?~~ Entschieden am 10. Dezember 2026: ganze Sitzung beenden, terminal/54 in 6.1, Punkt 2 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~OSC 7501 als zweite, schnellere Statusquelle (sessions/57)? Das Antwortformat ist nicht dokumentiert, und Claude Code lässt dann die Glyphen im Titel weg.~~ Entschieden am 10. Dezember 2026: nicht nutzen, Punkt 3 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Wo steht „Status unbekannt“: vor (Raster, Store) oder hinter `ended` (Umschalter, Board)? (sessions/53)~~ Entschieden am 10. Dezember 2026: überall vor `ended`, 6.3, Punkt 5 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Summe der Abweichungen von Claude Code auch ins Protokoll, etwa beim Beenden? (sessions/52)~~ Entschieden am 10. Dezember 2026: ja, beim Beenden, 6.11, Punkt 17 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~`SessionId` als eigenes Paket; `AbsolutePath` ohne Normalisierung bestätigen; Marken entstehen auch mitten im Hauptprozess (`sessions.ts`, `layout-store.ts`, `setup.ts`), nicht nur an den Rändern (technik/185).~~ Entschieden am 10. Dezember 2026: `SessionId` in einem Zug (6.2); Marken nur an den Rändern, ohne Normalisieren (6.7), Punkte 4 und 13 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Aufräumen der Absturzberichte unter Windows vermutlich wirkungslos (anderes Layout von Crashpad); ungeprüft (technik/183).~~ Entschieden am 10. Dezember 2026: in der CI prüfen, 6.8, Punkt 14 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Auslegungen in technik/182: Eintrag unter „Hilfe“ statt eigenes Menü „Diagnose“; Knöpfe „Neu laden“/„Warten“ bei hängender Seite.~~ Entschieden am 10. Dezember 2026: eigenes Menü „Diagnose“ (6.10), die Knöpfe bleiben, Punkt 16 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~`style-src 'unsafe-inline'` lässt eingeschleustes CSS durch; heute schützt nur das Maskieren (codebase-quality/88).~~ Entschieden am 10. Dezember 2026: Entfernen prüfen, 6.9, Punkt 15 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~`.anchor-fallback` mit `!important` (fallow meldet es als Stil-Hinweis); die Komponenten setzen `margin` mit gleicher Gewichtung.~~ Entschieden am 10. Dezember 2026: so lassen, Punkt 24 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- Ungeprüft ohne Mac: `check-mac-package.mjs`, Ablage der Absturzberichte. (`test:pty` mit zsh lief in der CI unter macOS; beim Alias ersetzt zsh sich selbst, Fixture nachgeführt.) Die Ablage der Absturzberichte prüft 6.8 in der CI unter macOS (Punkt 14); `check-mac-package.mjs` bleibt offen für einen Mac.
- ~~`CLAUDE.md`: `npm run check:fast -- --changed <ref>` geht nicht, das Skript setzt `--changed` schon selbst.~~ Entschieden am 10. Dezember 2026: Skript reparieren, 6.13, Punkt 20 (siehe „Entscheidungen im Gespräch nach Welle 5“).
- ~~Kleinere Befunde: `compose.test.ts` um 10 Zeilen über die Grenze gewachsen; Port-Fakes in `tests/unit/main/sessions/sessions-fakes.ts` statt `tests/fakes/`; `as SessionId`/`as AttachId` in zwei Tests.~~ Entschieden am 10. Dezember 2026: ins Sammelticket 6.12, Punkt 19 (siehe „Entscheidungen im Gespräch nach Welle 5“).

### Entscheidungen im Gespräch nach Welle 5 (10. Dezember 2026)

1. **Terminal-Ausgabe: keine Bremse.** Satz im Port `src/main/ports/pty.ts` (Koordinator); terminal/51 danach erfüllt.
2. **Prozessbaum: ganze Sitzung beenden.** Unix SIGHUP an Gruppe bzw. Sitzung, nach 1 s SIGKILL; Windows Job-Objekt; Zusage am Port, `waitsForExitsOnQuit: true` unter Unix (bis 3 s). Neu terminal/54 (6.1); terminal/52 Kriterien 1 und 2 gestrichen.
3. **OSC 7501: nicht nutzen.** Kommentar in sessions/57.
4. **`SessionId`: eigenes Paket, alles auf einmal.** Neu technik/186 (6.2); Kriterium 2 von technik/185 zieht dorthin.
5. **„Status unbekannt“: überall vor `ended`.** Neu sessions/58 (6.3); Verhaltensänderung für die Release-Notes.
6. **Große Dateien: über `max-lines` abbauen, keine eigenen Pakete.** Die Zahl der Warnungen wird ein Deckel (heute 32); jede Änderung an einer Datei über der Grenze teilt sie mit. Neu codebase-quality/89 (6.4).
7. **Sprachkataloge `i18n/*/workflow.ts`: teilen.** Neu codebase-quality/90 (6.5).
8. **Deckel ohne Coverage: in der CI scheitern**, lokal Hinweis. Neu codebase-quality/91 (6.6).
9. **Schreibregel auch für Composables.** technik/146 bleibt in der Spalte (6.16).
10. **`App.vue` und `use-i18n.ts` über `useFollowers`.** technik/179 bleibt in der Spalte (6.17).
11. **Zweite Sprache nicht nachladen.** Kommentar in technik/180 (schreibt der Koordinator nach dem Merge von `25545189`); die Startzeit misst der Koordinator.
12. **Neuer Dialog: 8 Dateien mit eigener Komponente sind in Ordnung, als Rückfrage über `confirm` 6.** Festgehalten in der Messlatte und in `docs/howto/dialog.md`.
13. **Marken nur an den Rändern, ohne Normalisieren.** `entryPath()`/`absolutePath()` nur beim Lesen gespeicherter oder fremder Daten und an Ports, als Lint-Regel; `AbsolutePath` normalisiert nichts. Neu technik/187 (6.7).
14. **Absturzberichte unter Windows (und macOS): in der CI prüfen.** Neu technik/188 (6.8).
15. **`style-src 'unsafe-inline'`: Entfernen prüfen.** Neu technik/189 (6.9).
16. **Eigenes Menü „Diagnose“** auf allen drei Systemen; die Knöpfe „Neu laden“/„Warten“ bleiben. Neu app-rahmen/53 (6.10).
17. **Summe der Abweichungen beim Beenden ins Protokoll**, je Art mit Anzahl, nur wenn es welche gab. Neu sessions/59 (6.11).
18. **Einstellungen: zwei Fenster, das letzte gewinnt; ein Wert außerhalb der Grenzen fällt auf die Vorgabe: passt.** Kein Ticket.
19. **Kleinere Befunde: ein Sammelticket.** Neu codebase-quality/92 (6.12).
20. **`check:fast` mit Ref: Skript reparieren**, `CLAUDE.md` korrigieren. Neu technik/190 (6.13).
21. **Schreibgeschützt: der neue Satz „Die Datei oder das Laufwerk ist schreibgeschützt.“ gilt.** dateien/31 Kriterium 3 abgehakt, in der Prüfspalte; für die Release-Notes.
22. **Windows read-only: Fall nachziehen.** Neu dateien/32 (6.14).
23. **E2E-Fenster fest auf das CI-Maß 1024 × 684.** Neu technik/191 (6.15).
24. **`.anchor-fallback` mit `!important`: so lassen.** Kommentar in codebase-quality/87.

**In die Prüfspalte gesetzt:** terminal/52, technik/185, dateien/31 (je nach Entscheidung).

**Nachtrag des Koordinators nach dem Gespräch:** Auf ruhiger Maschine startet die App nach technik/180 langsamer (`usable` +68 ms im Median, `first-paint` +76 ms; Commit `25545189`). Paket 6.18 mit technik/180: Startseite wieder im Einstieg, nur `EnvironmentView` lädt nach, bei Bedarf `modulepreload`.

**Für die Release-Notes:** „Status unbekannt“ steht im Umschalter und am Ticket vor den beendeten Sessions (6.3); neuer Satz bei schreibgeschützten Dateien (Punkt 21).

## Stand nach Welle 6 (10. Dezember 2026)

**Fertig, in der Prüfspalte:** terminal/54 (6.1, ohne Windows), technik/186 (6.2), sessions/58 (6.3), codebase-quality/89 (6.4), 90 (6.5) und 91 (6.6), technik/187 (6.7), technik/188 (6.8), technik/189 (6.9), app-rahmen/53 (6.10), sessions/59 (6.11), codebase-quality/92 (6.12), technik/190 (6.13), dateien/32 (6.14), technik/191 (6.15), technik/146 (6.16, Kriterium 5) und technik/179 (6.17, Kriterium 2). `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55; 19 übersprungen). `npm run test:e2e` grün auf `f4d0306e`, also vor den Review-Fixes: Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen; sprache 1, englisch 1; die volle Stufe fake lief mit dem festen Fenstermaß 1024 × 684. `quality:change` gegen PR 20 ohne neuen Befund (eine verschlechterte Testfunktion, `printed`, ist behoben). Standards- und Spec-Review durch, Befunde behoben. CI auf PR 20 (Stand `7d9a0ed8`) grün: [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797) unter Windows und macOS; `test:pty` läuft dort unter macOS mit, die Konformität für Dateien unter Windows ebenso. Die erste CI (`68f5d537`) war rot: Unter Windows scheiterte die Web-Smoke, weil Vite der Web-Tests die Aliase `@src`/`@tests` in `tests/web/sample-data.ts` nicht kennt; unter macOS maß das Fenster 1024 × 681, weil macOS die Höhe auf den Arbeitsbereich kürzt. Beides behoben. Deckel gesenkt: `MAX_LONG_FILES` 30 → 27, `MAX_HEALTH_FINDINGS` 39 → 37 (das größte Ergebnis der CI-Läufe: 37, 34, 37).

**In der Spalte geblieben, mit Notiz:**
- technik/180 (6.18): Die Startseite ist wieder im Einstieg, nur `EnvironmentView` lädt nach; Budget 872.912 Bytes (Kriterium 1 bleibt abgehakt). Kriterium 2 (Startzeit nicht schlechter) bleibt offen: Der Start ist gegenüber `74df3844` um rund 50 ms langsamer, ein ganz statischer Einstieg aber ebenso; die Ursache liegt nicht im Nachladen. `modulepreload` entfällt. Weiter in technik/192.

**Was sich am Verhalten geändert hat:**
- Eigenes Menü „Diagnose“ auf allen drei Systemen, nach „Gehe zu“ und vor „Fenster“: Performance-Aufzeichnung starten und speichern, Diagnoseordner, Absturzberichte-Ordner, Entwicklerwerkzeuge (im Paket nur dort, ohne Kürzel). „Hilfe“ behält „Über Minimap“ (nicht unter macOS) und „Protokoll-Ordner öffnen“.
- Hartes Beenden eines Terminals (`force`) beendet unter macOS und Linux die ganze Sitzung: SIGKILL sofort an den Prozess des Terminals, SIGHUP an die Gruppen der Sitzung, nach 1 s SIGKILL an jeden Prozess, der noch dazugehört, auch an ein Kind, das SIGHUP ignoriert.
- Beim Beenden der App wartet sie unter macOS und Linux höchstens 3 s auf die Terminals (Windows weiter 5 s). Danach beendet `shutdown()` jede Sitzung hart, die beim Trennen noch lebte, auch wenn ihr Terminal inzwischen auf `hangup` geendet hat. Unter Windows sagt der Port nichts zu (terminal/55).
- „Status unbekannt“ steht im Umschalter und in der Liste der Sessions am Ticket vor den beendeten Sessions, wie schon im Raster.
- Beim Beenden der App schreibt das Protokoll je Art der Abweichungen von Claude Code einen Eintrag mit der Anzahl, ohne Inhalt, nur wenn es welche gab.
- Die Startseite lädt wieder mit dem Einstieg; nur die Ansicht einer Umgebung (mit xterm.js) lädt nach.
- `sessions:` im Frontmatter: Leere oder über 200 Zeichen lange Einträge fallen beim Lesen weg. Die Go-Befehle der Übersicht sehen die startende Kachel nicht mehr (sie hatte noch keine Session).
- Ein Name mit `\` (nur unter macOS und Linux möglich) fehlt im Suchindex des Explorers, in der Ordnerliste neuer Sessions und im Board. Ein Dateiknoten einer Canvas mit `..` zeigt „fehlt“, statt aus dem Vault hinaus aufgelöst zu werden. Ein neues Ticket nimmt den geprüften Basisordner statt `config.root`, wie er gespeichert ist.
- `pruneCrashReports` räumt auch die Ablagen unter Windows (`reports/`) und macOS (`pending/` ohne `.meta`) auf; beide in der CI belegt.
- `style-src 'unsafe-inline'` bleibt, begründet an beiden Stellen der CSP (xterm.js, Shiki, Pele, Vite beim Entwickeln).
- Für die Entwicklung: `npm run check:fast` nimmt einen Ref; `npm run check` scheitert, wenn eine Datei über die Zeilengrenze kommt; in der CI scheitert `npm run quality` ohne gemessene Coverage oder ohne Bericht von `npm run lint`. Die Schreibregel der Oberfläche gilt auch für Composables. Der Konformitätsfall „schreibgeschützt“ läuft unter Windows. Das E2E-Fenster misst überall 1024 × 684 (unter macOS auf den Arbeitsbereich gekürzt).

**Entscheidungen des Menschen in dieser Welle** (in den Tickets unter Comments): terminal/55: vorerst keine Zusage unter Windows, das Ticket bleibt offen. `shutdown()` beendet unter Unix hart (terminal/54). `max-lines` und die Warnungen von fallow werden Fehler, sobald sie abgebaut sind (codebase-quality/85, 89).

**Behoben nach den Reviews und beim Merge:** Aus den Reviews (`pol/review-6`): `started-from.json` wird mit einem Valibot-Schema gelesen; die Warteschlange zum Anhängen zieht aus dem Store der Terminals; `fakePage` statt `as unknown as Page` in den Tests des Terminals; `unixPty` in Tests mit einer Sitzung ohne Prozesse; `printed` in `tests/pty/programs.ts` als Tabelle (verschlechterte Testfunktion in `quality:change`); `AttachPlaces` nicht mehr exportiert; der E2E-Fall der Absturzberichte prüft den Ordner gegen `CRASH_REPORT_FOLDERS`; `harness.mjs` geteilt; Zahlen in `session.test.ts` numerisch sortiert; Kommentar zum Schritt `quality` in `checks.yml` korrigiert; veraltete Verweise auf `e2e-treiber.test.ts`. Dazu die Grenze beim Beenden der App, erst am Port benannt, dann durch das harte `shutdown()` geschlossen (`pol/terminal-54b`). Beim Merge: `StartPage.vue` unter `max-lines` (Hinweise in `StartNotices.vue`), Import im Test von `pulse-sync` über `@src`. Nach der ersten CI: Web-Smoke importiert die Beispieldaten relativ; der Fall zum Fenstermaß lässt unter macOS eine Höhe zwischen 670 und 684 zu.

**Offen:**
- terminal/55 (`needs-info`): Job-Objekt unter Windows, damit `force` und `shutdown()` auch dort die ganze Sitzung beenden. Vorerst keine Zusage unter Windows; die drei Fälle mit `knownGap.win32` scheitern erwartet.
- technik/192 (`needs-triage`): Startzeit seit `74df3844`, rund 50 ms langsamer bis `usable`; Ursache auf `feature/fundament` suchen. Davon hängt Kriterium 2 von technik/180 ab.
- `check-mac-package.mjs` ist weiter ohne Mac ungeprüft (`technik/45`).
- Wackliger Unit-Test unter Windows: `tests/unit/main/explorer/delete.test.ts`, „erkennt eine gesperrte Datei und einen Ordner mit ihr“, lief in der CI auf `f800dc9a` in die 30-s-Grenze (wartet ohne eigene Frist auf „bereit“ von PowerShell); beim Wiederholen grün ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/48588816040)). Für das nächste Sammelticket.
