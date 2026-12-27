# 46: Kacheln, Kopfzeile, Raster und Leseansicht als Komponenten prüfen

**Früher:** `testing/93`, davor `codebase-quality/50`

**What to build:** Kachel, Kopfzeile, Subagent-Liste, Wechsel-Panel, Beendet-Liste und Leseansicht haben Komponententests; die E2E-Fälle prüfen danach nur noch Layout, Wächter und das echte Terminal.

**Type:** task

**Blocked by:** testing/83, 45

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `SessionTile.test.ts`: Model kurz (913), „Wartet auf Verbindung …“ genau einmal (2543), „Verbinden gescheitert“ mit Knopf (3210), ohne Herkunft kein `.location` (6189).
- [x] `SessionHeader.test.ts`: Herkunft „–“, „30 Subagents“ mit Tooltip-Zeilen (6189, 6338).
- [x] `SubagentList.test.ts`: Name und Status, Text statt HTML (`<img onerror>` bleibt Text), Klassen für läuft und fertig, keine Liste ohne Subagents (6304).
- [x] `SessionSwitcher.test.ts` (heute `session-switcher.node.test.ts`), `EndedList.test.ts`, `ReadingView.test.ts`: Chips, Fokus auf der wartenden Zeile, Enter, Beendet-Liste ohne Archivierte, „Fortsetzen nicht möglich“, Markdown-Struktur der Leseansicht; eine unbenannte Session heißt in Kachel, Kopfzeile und Liste gleich (464, 591, 2424).
- [x] Filterzustand der Zähler aus `EnvironmentView.vue` in ein Composable oder eine Funktion gezogen und getestet: `aria-pressed`, Enter, Leertaste, Esc, „Alle zeigen“ (2891).
- [ ] Pfeiltasten im Raster von Kachel zu Kachel (913) sind mit der echten `SessionTile` geprüft, als Komponententest oder als Schritt in `tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/raster-ueberblicken.e2e.mjs`, oder der Verlust steht hier als hingenommen (Entscheidung des Nutzers).
  - Prüfung: standard · Eine Prüfung mit der echten Kachel besteht, oder der Nutzer nimmt den Verlust hin · manual
- [x] `npm run check` grün.

## Comments

- Koordinator (2026-12-08): `SessionSwitcher`/`EndedList`/`ReadingView` bleibt offen. Gedeckt: Beendet-Liste ohne Archivierte (EndedList › „listet nur beendete, nicht archivierte Sessions …“), „Fortsetzen nicht möglich“ (EndedList und ReadingView), Gruppen im Wechsel-Panel. Es fehlt: Chips (kein Test in SessionSwitcher/EndedList), Fokus auf der wartenden Zeile (SessionSwitcher prüft Fokus nur bei Pfeiltasten, nicht dass die wartende Zeile ihn beim Öffnen bekommt), Enter (kein Test mit Enter in SessionSwitcher), Markdown-Struktur der Leseansicht (ReadingView prüft nur `<em>Hallo</em>`, keine Überschrift/Liste/Code) und die unbenannte Session in der Liste (`SessionSwitcher.test.ts` und `EndedList.test.ts` kennen „Unbenannte Session“ nicht; nur SessionTile und SessionHeader).
- Koordinator (2026-12-08): Filterzustand der Zähler bleibt offen: `status-filter.ts` (`useStatusFilter`) und `status-filter.test.ts` sowie `EnvironmentView.test.ts` decken `aria-pressed`, Esc und „Alle zeigen“; es fehlen Enter und Leertaste (die Zähler sind native `button`, aber kein Test löst sie per Taste aus).

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. 2543 läuft heute nur unter Windows; als Komponententest überall. `EnvironmentView.vue` ist zu groß, um es als Ganzes zu mounten; das Herausziehen des Filters ändert App-Code (abstimmen mit Ticket quality/22).

### Umsetzung (2026-12-08)

**Herausgezogen (Vue ist Darstellung, ADR 0010):**

- `src/renderer/src/session-facts.ts` (neu), gemeinsam für `SessionTile.vue` und `SessionHeader.vue`: `isStarting`, `hasFailed`, `startStatusText`, `startTitle` (eine Session heißt in Kachel und Kopfzeile nach derselben Regel), `tileSurface` (Fehler mit Knopf, „Wartet auf Verbindung …“, Verbinden, laufender Schritt), `tileSummary` (der Satz ohne Terminal-Fläche: anderes Fenster, anderes Programm, Terminal, letzte Nachrichten), `tileOrigin`, `pulseDelay`, `subagentCount`, `subagentTooltip`. Die echten Unterschiede bleiben: In der Kopfzeile startet eine Session ohne ID immer, und „gescheitert“ gilt dort nur beim Start. Auf der Kachel zählt auch ein gescheitertes Anhängen.
- `src/renderer/src/status-filter.ts` (neu), aus `EnvironmentView.vue`: `statusCounts` und `isStateKnown`, `countsShown`, `toggledFilter`, `filterAfterCounts`, `isFilteredOut`, `countDisabled`, `countTitle` (Kürzel am Zähler „braucht dich“), `clearsFilterOn` (Esc) und das Composable `useStatusFilter`. Fokus und DOM bleiben in der Komponente.
- `src/renderer/src/workspace-view.ts` (neu), aus `EnvironmentView.vue`: `isFullscreen`, `unfinishedBuild`, `startsInTerminal`, `contextSessionIds` (aktive und andere Hälfte der Leiste), `backTarget`, `fileSessionContext`, `showsBgHint`, `closesDrawerOn`. Den Aufbau der ersten Hälfte, vorher zweimal geschrieben (für die Anzeige und die Ansage), berechnet jetzt ein gemeinsames `computed`.
- `split-view.ts`: neu `isActiveHalf`, `halfClass` und `shareStyle` (Klassen und Anteil der Hälften, vorher in `EnvironmentView.vue` und `SessionHeader.vue`). `raster-tiles.ts`: neu `tileAction` (was ein Klick auf eine Kachel öffnet). `grid-navigation.ts`: neu `gridKeyOf` (Zusatztasten).
- Texte, Klassen, Ereignisse und DOM sind unverändert.

**Tests:**

- Unit: `session-facts.test.ts` (23), `status-filter.test.ts` (14), `workspace-view.test.ts` (12) und `split-view.halves.test.ts` (6) sind neu. `raster-tiles.test.ts` (+1) und `grid-navigation.test.ts` (+2) sind ergänzt.
- Komponenten: `SessionTile.test.ts` (13), `SessionHeader.test.ts` (12), `SubagentList.test.ts` (4), `EnvironmentView.test.ts` (12), `EdgeDropZones.test.ts` (7), `StartupHint.test.ts` (4), `TakeOverHint.test.ts` (4) und `StartTerminal.test.ts` (4, xterm gemockt).
- `EnvironmentView.test.ts` mountet die Ansicht mit gestubbten Kindern und einer schlanken Kachel. Mit der echten `SessionTile` bricht das Mounten beim Patchen ab (`Cannot set properties of null (setting '__vnode')`); die Ursache ist nicht ermittelt, der Abbruch bestand schon vor diesen Änderungen. Die Prüfungen zu `filtered-out` und zum Fokus im Raster laufen darum gegen die schlanke Kachel; die echte Kachel hat ihre eigenen Tests.

**E2E-Fälle.** Die Zeilen sind die von heute. Die Zeilen 6189, 6304 und 6338 im Ticket sind veraltet: Sie stehen jetzt bei 5930, 5989 und 6023.

- **913** „führt mit Pfeiltasten von Kachel zu Kachel und zeigt das Model kurz“: **entfernbar.** Links, rechts, Pos1, Ende, Umschalt und das Überspringen ausgeblendeter Kacheln deckt `EnvironmentView.test.ts`. Oben und unten hängen an der Lage; sie deckt `nextTile` in `grid-navigation.test.ts`, denn happy-dom kennt keine Lage. Das kurze Model mit Tooltip deckt `SessionTile.test.ts`, das Kürzel am Zähler „braucht dich“ decken `EnvironmentView.test.ts` und `status-filter.test.ts`.
- **2206** „zeigt den Git-Branch in der Statusleiste und folgt einem Wechsel“: **entfernbar.** `EnvironmentView.test.ts` prüft `watchBranch`, Text und Titel „Branch: …“, den Wechsel, das Verschwinden und das Abmelden. Das Lesen von `.git/HEAD` und den abgetrennten HEAD decken `src/main/git/branch.test.ts` und `branch-watch.test.ts`.
- **2424** „nennt eine unbenannte Session überall gleich“: Kachel und Kopfzeile sind gedeckt (`session-facts.test.ts`, `SessionTile.test.ts`, `SessionHeader.test.ts`). **Offen ist die Liste im Wechsel-Panel** (`SessionSwitcher.test.ts`, eine andere Datei); erst danach ist der Fall entfernbar.
- **2543** „zeigt auf einer wartenden Kachel einmal „Wartet auf Verbindung …“ …“: **entfernbar.** `SessionTile.test.ts` nimmt die echte Schlange des Stores (zwei zugleich, die dritte wartet): „genau einmal“, überall statt nur unter Windows (nur die Kachel zeigt den Text), und nach `attachDone` verschwindet der Text und das Verbinden läuft. Die Reihenfolge decken `stores/terminals.test.ts` und `attach-queue.test.ts`. Das echte Bild von xterm bleibt Sache des Smoke.
- **2891** „filtert das Raster über die Zähler, mit der Tastatur, ohne Terminals zu verlieren“: `EnvironmentView.test.ts` und `status-filter.test.ts` decken Zahlen, `aria-pressed`, Klick und zweiten Klick, „Alle zeigen“ mit Fokus, Esc mit Fokus, das Aufheben bei 0 und das Bleiben der ausgeblendeten Kacheln im DOM. **Enter und Leertaste sind nicht als Tasten geprüft.** Sie sind das native Verhalten eines `<button>`, und happy-dom macht aus `keydown` keinen Klick. Der Test prüft nur, dass der Zähler ein `<button>` ist. Darum ist das Kriterium zum Filter nicht abgehakt. **Bleibt E2E:** dasselbe Terminal der ausgeblendeten Kachel und gleiche Größen beim Umsortieren.
- **3210** „zeigt auf der Kachel, wenn attach scheitert, und hängt über den Knopf neu an“: Gedeckt sind „Verbinden gescheitert“ mit `role="alert"`, der Knopf → `retryAttach(id)` ohne Öffnen und der Neustart einer neuen Session über `retryNewSession`. **Bleibt E2E:** `capture('kachel-gescheitert')` und das echte neue Anhängen (Smoke).
- **5930** (vorher 6189) „zeigt ohne Herkunft … nichts auf der Kachel, in der Kopfzeile „–“ …“: **entfernbar** (`SessionTile.test.ts`, `SessionHeader.test.ts`, `session-facts.test.ts`).
- **5989** (vorher 6304) „Subagents: zeigt Name und Status in Kachel und Vollbild, live“: Gedeckt sind Name und Status, Text statt HTML (`<img onerror>`), die Klassen `subagent-running` und `subagent-finished` und keine Liste ohne Subagents (`SubagentList.test.ts`). **Bleibt E2E:** das Nachführen aus Datei und Transkript-Ende sowie die berechneten Farben. Die Folge „laufende oben“ sortiert der Hauptprozess (`session-list.ts`), nicht die Oberfläche.
- **6023** (vorher 6338) „verändert mit vielen Subagents weder Terminal noch seine Größe“: Gedeckt sind „30 Subagents“, 30 Tooltip-Zeilen, die erste Zeile mit „· läuft“ und keine eigene Zeile im Vollbild (`SessionHeader.test.ts`). **Bleibt E2E:** Layout und Terminal unverändert, die Höhe der Liste und die Fußzeile in der Kachel.
- **464** und **591** (Beendet-Liste, Leseansicht, Wechsel-Panel): nicht in diesem Arbeitspaket. `EndedList.vue`, `ReadingView.vue` und `SessionSwitcher.vue` gehörten nicht zu meinen Dateien. Das Kriterium dazu bleibt offen.

**Nicht herausgezogen** (einfache Bindungen an den Store; bei Bedarf in einem Folgeticket): `openable` und `hasSurface` in `SessionTile.vue`, `placeholderButtons` und `stoppable` in `SessionHeader.vue`, `primaryTerminal`, `retryPrimary` und der Text der Stopp-Meldung in `EnvironmentView.vue`, `dropEffect` und die Regel beim Verlassen in `EdgeDropZones.vue` und `howTo` in `StartupHint.vue`. Die Komponententests decken sie.

**Offen:** das Kriterium zu `SessionSwitcher`, `EndedList` und `ReadingView` (andere Dateien), Enter und Leertaste beim Filter (siehe 2891), das Kürzen und Entfernen der E2E-Fälle (Ticket 50) und `npm run check`.

- E2E entfernt (Koordinator, 2026-12-08): „führt mit Pfeiltasten von Kachel zu Kachel und zeigt das Model kurz (sessions/40)“; „zeigt den Git-Branch in der Statusleiste und folgt einem Wechsel“; „zeigt auf einer wartenden Kachel einmal „Wartet auf Verbindung …“ und hängt sie an, sobald sie dran ist (Feinschliff 21)“; „zeigt ohne Herkunft im Transkript nichts auf der Kachel, in der Kopfzeile „–“ und „Herkunft unbekannt.“ (sessions/40)“. Kriterium bleibt offen. Es bleibt: „nennt eine unbenannte Session überall gleich“ (2424), weil die Liste im Wechsel-Panel und die Karte im Popup ungeprüft sind (`SessionSwitcher.test.ts`/`SessionPicker.test.ts` prüfen den Namen nicht; Entscheidung des Nutzers, ob `session-names.test.ts` genügt). 464, 591, 2891, 3210, 6304, 6338 kürzt Ticket testing/56.

**Koordinator (2026-12-08):** 2206 (Git-Branch) ist nach der Prüfung (Opus-Subagent, 2026-12-08) aller in 68489fe gestrichenen Fälle gegen die Regel aus Ticket 39 wieder im E2E: `routes/git.ts` und `showGitBranch` sind ungetestet. 913 (Pfeiltasten) ist gestrichen, aber nur gegen einen Kachel-Stub geprüft; das echte `SessionTile` stürzt in `EnvironmentView.test.ts` beim Mounten ab (`Cannot set properties of null (setting '__vnode')`), offen als Folgearbeit.

- 2026-12-18, Prüfung gegen ADR 0022 (testarchitektur/74): Zwei der drei offenen Kriterien sind erledigt oder gegenstandslos, ein Rest bleibt. Empfehlung: **umschreiben** auf den Rest (913), alles andere schließen.
  - Erledigt: `SessionTile.test.ts`, `SessionHeader.test.ts`, `SubagentList.test.ts`, `EndedList.test.ts`, `ReadingView.test.ts` bestehen unter `tests/unit/renderer/src/components/sessions/`. `SessionSwitcher.vue` gibt es nicht mehr; übrig sind `src/renderer/src/sessions/session-switcher.ts` und `tests/unit/renderer/src/sessions/session-switcher.node.test.ts`. Das Kriterium „SessionSwitcher.test.ts“ ist damit gegenstandslos. Markdown-Struktur der Leseansicht: Journey `tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/beendete-nachlesen.e2e.mjs` („Die Antwort steht als Markdown da, mit Überschrift“, Code-Blöcke mit Nummern; gelesen). Unbenannte Session überall gleich (2424): `components/sessions/SessionTree.test.ts` („nennt eine Session ohne Titel wie überall …“) und `session-without-title.ssr.test.ts` (Kachel, Kopfzeile, Auswahl).
  - Filter der Zähler: `src/renderer/src/sessions/status-filter.ts` ist gezogen, `status-filter.node.test.ts` besteht. Enter und Leertaste prüft nicht ein Unit-Test (happy-dom macht aus `keydown` keinen Klick), sondern die Journey `tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/raster-ueberblicken.e2e.mjs`, „Ein Zähler filtert das Raster per Tastatur, die ausgeblendete Kachel behält ihr Terminal“ (Schritte „Enter: nur die wartende Kachel“, „Leertaste: der Filter ist aufgehoben“; gelesen). Das genügt als Beleg für die Box „Filterzustand“.
  - E2E-Box überholt: 464, 591 → `beendete-nachlesen.e2e.mjs`, `beendete-fortsetzen.e2e.mjs`; 2891 → `raster-ueberblicken.e2e.mjs`; 3210 → `tests/e2e/jobs/03-mit-einer-session-arbeiten/wenn-das-anhaengen-scheitert.e2e.mjs` (mit `readmeShot('kachel-gescheitert')`); 6304, 6338 → `02-…/subagents-verfolgen.e2e.mjs`.
  - Rest 913 (Pfeiltasten von Kachel zu Kachel): geprüft wird nur gegen eine Stub-Kachel (`EnvironmentView.testutil.ts`: `SessionTile: TileStub`; `EnvironmentView.keys.test.ts`, `grid-navigation.node.test.ts`); keine Journey drückt Pfeile im Raster (die Pfeile in den Journeys gelten dem Session-Baum und dem Feld). Der Absturz beim Mounten mit der echten Kachel (`Cannot set properties of null (setting '__vnode')`) ist laut Kommentar oben nie geklärt; ob er noch besteht, habe ich nicht geprüft. Umgeschrieben: „Pfeiltasten im Raster mit der echten `SessionTile` prüfen (Komponententest oder ein Schritt in `raster-ueberblicken.e2e.mjs`) oder als Verlust hinnehmen.“
- 2026-12-18, Nutzer (über testarchitektur/74): Umgeschrieben wie empfohlen: alles außer den Pfeiltasten im Raster (913) ist erledigt oder durch Journeys ersetzt (ADR 0022); `SessionSwitcher.vue` gibt es nicht mehr.
