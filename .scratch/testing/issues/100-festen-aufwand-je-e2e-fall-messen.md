---
description: "Woher kommen die etwa 5 bis 6 s, die fast jeder E2E-Fall mindestens braucht, und lassen sie sich senken?"
---

# 100: Festen Aufwand je E2E-Fall messen und senken

**Früher:** `codebase-quality/57`

**What to build:** Bekannt ist, woraus der feste Aufwand von etwa 5 s je E2E-Fall (ohne Last) besteht; was davon vermeidbar ist, ist gesenkt oder als eigenes Ticket beschrieben.

**Type:** research

**Status:** resolved

## Abnahmekriterien

- [x] Für drei kurze Fälle (etwa aus „Datei suchen“) ist die Zeit aufgeteilt in: Umgebungsfenster öffnen (`openProject`, Warten auf „Beendet (“), den eigentlichen Fall und den `afterEach` (Fenster schließen, `agents.json` zurückschreiben, Startseite suchen). Messung ohne andere Last auf der Maschine, Werte unter `## Comments`. (Alle acht Fälle des Blocks. Ein Lauf ohne Last, zwei Läufe unter Last; ein zweiter Lauf ohne Last war nicht möglich, siehe Comments.)
- [x] Bekannt ist, ob das Warten auf das Laden der Session-Liste, das Erzeugen des `BrowserWindow` oder der Abbau den größten Teil ausmacht.
- [x] Vorschläge mit geschätzter Ersparnis, zum Beispiel: ein Block öffnet die Umgebung einmal (`beforeAll`) statt je Fall, das Fenster bleibt offen und nur der Zustand wird zurückgesetzt, oder die App lädt schneller. Was die Isolation der Fälle schwächt, ist genannt.
- [x] Umsetzbare Vorschläge stehen als Tickets in `codebase-quality` oder im passenden Bereich.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md` (Abschnitt „Laufzeit jetzt und danach“). Am 2026-12-08 brauchten fünf Fälle ohne Umgebungsfenster unter 1 s, fast alle anderen mindestens 5,6 s unter Last und 5,0 s ohne Last; zusammen etwa 840 s der 1451 s der Stufe `fake` unter Last. Unabhängig vom Umzug in Unit-Tests; kann sofort beginnen und senkt auch die Laufzeit der verbleibenden Smoke-Fälle (Ticket 99).

### Messung am 2026-12-08 (Windows 11, Electron 45.5.0)

Vorgehen: vorübergehend Zeitstempel in `openProject`, `showStartPage`, `afterEach` und in der Fixture `minimapTest` (`tests/e2e/support/harness.mjs`), dazu im Hauptprozess `browser-window-created`, `dom-ready`, `did-finish-load`, `ready-to-show`, `closed` und im Fenster die Navigation Timing und der Zeitpunkt, ab dem „Beendet (“ bzw. „Startseite“ im DOM steht. Nichts davon ist committet. Lauf: `npm run build:e2e`, dann `MINIMAP_E2E_GREP="Datei suchen" node tests/e2e/run.mjs --stage=fake` (8 Fälle).

Last: Lauf 1 um 02:35 ohne andere E2E-Suite (CPU vorher 12 %; die Suite aus `explorer-delete-3598d9` startete erst um 02:36:28, nach dem Lauf). Läufe 2 und 3 um 02:54 bis 02:57 mit einer anderen vollen E2E-Suite parallel (CPU 63 bis 100 %). Ein zweiter Lauf ohne Last ging nicht: Ab 02:54 liefen andere Suiten und Subagents durchgehend. Die Läufe 2 und 3 zeigen dasselbe Bild. Der Start eines neuen Fensters (B, E) wird unter Last kaum langsamer, die übrigen Abschnitte schon.

Aufteilung je Fall, Median (min bis max) in ms über die 8 Fälle:

| Abschnitt | Lauf 1, ohne Last | Lauf 2, unter Last | Lauf 3, unter Last |
|---|---|---|---|
| A Fall beginnt bis Klick auf die Karte | 143 (124–245) | 177 | 189 |
| B Klick bis Playwright das Umgebungsfenster hat | **2053** (1506–2781) | 1831 | 2134 |
| C bis „Beendet (“ sichtbar und Startseite zu | 397 (317–647) | 542 | 601 |
| D eigentlicher Fall | 261 (170–1065) | 356 | 480 |
| E `afterEach`: Startseite über das Menü, bis Playwright das Fenster hat | **2073** (1625–2331) | 2031 | 2259 |
| F bis „Startseite“ sichtbar | 314 (231–543) | 489 | 501 |
| G `agents.json` schreiben, Startseite suchen, Umgebungsfenster schließen | 131 (78–154) | 143 | 129 |
| Summe (deckt sich mit der Zeit, die Playwright meldet) | 5137 (4107–7199) | 5535 | 6119 |

Drei Beispiele aus Lauf 1 (ms; B / C / D / E / F / G / Summe):

- „zeigt einen Namen aus dem Projekt vor demselben aus node_modules“: 1582 / 350 / 223 / 2071 / 314 / 78 / 4750
- „öffnet mit der Lupe, zeigt bei Enter die Datei …“: 1916 / 397 / 233 / 2051 / 267 / 132 / 5137
- „graut einen versteckten Ordner und die Einträge darin aus“: 1506 / 364 / 170 / 1625 / 231 / 87 / 4107

Im Fenster (Navigation Timing, ab Start der Navigation, Lauf 1): Antwort der Datei nach 20 bis 60 ms, `domInteractive` nach 1500 bis 2000 ms, `DOMContentLoaded` 150 bis 170 ms später, „Beendet (“ steht 76 bis 124 ms, „Startseite“ 55 bis 88 ms nach `DOMContentLoaded` im DOM (alle drei Läufe). Im Hauptprozess liegen zwischen `did-start-loading` und `dom-ready` 1,7 bis 2,1 s.

Gegenprobe, Fenster direkt im Hauptprozess erzeugt (in der Test-App, je 3 Runden, zwei Läufe unter Last), Zeit bis `dom-ready` in ms:

| Variante | Lauf A | Lauf B |
|---|---|---|
| leere `data:`-Seite, ohne Preload | 1615, 1587, 1535 | 2101, 1715, 1605 |
| leere Seite mit Preload | 1644, 1606, 1601 | 2017, 1635, 1523 |
| Seite der App (wie im Test) | 1956, 2352, 1791 | 2654, 1872, 1795 |
| Seite der App, Fenster versteckt | 1871, 2330, 1699 | 2277, 2237, 1676 |
| Seite der App, `v8CacheOptions: 'bypassHeatCheck'` | 1947, 2274, 2129 | 2203, 2104, 1739 |

Gegenprobe ohne Playwright, ein Electron-Skript ohne die App (zwei Läufe, je eine andere E2E-Suite parallel, CPU 66 bis 81 %), ms bis `dom-ready`:

| Variante | Lauf A | Lauf B |
|---|---|---|
| neues Fenster, leere `data:`-Seite | 1589, 1657, 1608 | 1713, 1887, 2181 |
| dieselbe leere Seite im selben Fenster neu geladen | 1463, 1471, 1476 | 1766, 2190, 2108 |
| neues Fenster, Seite der App mit Preload | 1734, 1750, 1764 | 1942, 2457, 2324 |
| Seite der App im selben Fenster neu geladen | **106, 96, 102** | **99, 123, 96** |

Geprüft über `webContents.getOSProcessId()` vor und nach dem Neuladen (dritter Lauf, CPU 67 %): Eine `data:`-Seite bekommt bei jedem Laden einen neuen Renderer-Prozess (andere PID; 1534 bis 1659 ms), die Seite der App behält beim Neuladen im selben Fenster ihren Prozess (gleiche PID; 92 bis 99 ms).

## Answer

**Fast der ganze feste Aufwand ist das zweimalige Starten eines Renderer-Prozesses.** Jeder Fall erzeugt zwei Fenster: `openProject` öffnet das Umgebungsfenster, und weil die App dabei die Startseite schließt, öffnet der `afterEach` über Datei → Startseite ein neues Startfenster. Jedes neue Fenster braucht ohne Last etwa 1,6 bis 2,1 s, bis seine Seite überhaupt geparst ist (B und E in der Tabelle, zusammen etwa 4,1 s von 5,1 s je Fall).

- **Session-Liste:** kein nennenswerter Anteil. „Beendet (“ steht 76 bis 124 ms nach `DOMContentLoaded`.
- **`BrowserWindow` erzeugen:** Der Konstruktor selbst braucht 30 bis 70 ms. Teuer ist der neue Renderer-Prozess dahinter: Eine leere `data:`-Seite ohne Preload braucht schon 1,5 bis 1,6 s, auch in reinem Electron ohne Playwright und ohne die App. Das Bündel der App (2,36 MB, nicht minifiziert) und der Preload kosten zusammen nur etwa 0,15 bis 0,3 s mehr. Versteckte Fenster und `v8CacheOptions` ändern nichts Messbares.
- **Abbau:** klein. `agents.json` schreiben, Startseite suchen und Umgebungsfenster schließen kosten zusammen etwa 0,13 s. Teuer am `afterEach` ist nur das neue Startfenster (E und F, etwa 2,4 s).
- **Warten und Abfragen in der Suite** (`waitUntil` alle 100 ms, Abfragen von `expect`, Klick): etwa 0,3 bis 0,5 s je Fall (A, Rest von C und F).

Ob 1,5 s für einen neuen Renderer-Prozess normal sind, ist offen; mit anderen Rechnern verglichen ist nichts. Auffällig: Die Zeit steigt unter Last kaum (leere Seite neu geladen: 1463 bis 1476 ms mit einer Suite parallel), das sieht eher nach Warten aus als nach Rechnen. Virenscanner, Sandbox oder Einstellungen von Chromium können mitspielen. Das betrifft auch Nutzer: Jedes Öffnen einer Umgebung und der Startseite wartet so lange.

### Vorschläge

1. **Umgebungsfenster zwischen Fällen behalten und neu laden (Ticket 101).** Lässt ein Fall genau sein Umgebungsfenster offen, schreibt der `afterEach` `agents.json` zurück und lädt dieses Fenster neu, statt es zu schließen und eine neue Startseite zu öffnen. `openProject` nimmt ein offenes Fenster nach dem Neuladen nur noch auf. Das Neuladen der Seite der App im selben Fenster dauert etwa 0,1 s bis `dom-ready`, weil der Renderer-Prozess bleibt.
   - **Ersparnis:** geschätzt 3,5 bis 4,5 s je Fall, der so beginnt und endet (B, E und F fallen weg; neu kommen Neuladen und Warten auf „Beendet (“ mit etwa 0,3 bis 0,6 s). Obergrenze: Die Stufe `fake` hat laut Bericht 148 Fälle, 5 davon ohne Umgebungsfenster. Kämen alle übrigen etwa 140 Fälle für den neuen Weg in Frage, wären das bis zu 8 bis 10,5 min der etwa 15,6 min ohne Last. Fälle, die Fenster selbst öffnen oder schließen, sparen nichts. Nach dem Smoke-Satz aus Ticket 99 (etwa 46 Fälle) bleiben bis zu 2,5 bis 3,5 min.
   - **Was die Isolation schwächt:**
     - Der Zustand des Fensters im Hauptprozess bleibt: Größe, Lage, maximiert, Titel mit Zähler, Eintrag in `environmentWindows`, gemerkte Fenstergröße.
     - Der Zustand der Seite (Stores, Fokus, Dialoge) ist nach dem Neuladen frisch. Was der Hauptprozess je Seite hält, beendet `src/main/ipc/window-scope.ts` bei `did-navigate`; dass das für alles gilt (`attach`-Prozesse, Dateiwächter, Ersatz von Electron-APIs, CDP-Einstellungen wie `Emulation.setDeviceMetricsOverride`), ist zu prüfen.
     - Die Startseite und das Öffnen über ihre Karte laufen nicht mehr vor jedem Fall. Die Regel „jeder Fall beginnt mit der Startseite als einzigem Fenster“ gilt nicht mehr: Fälle, die auf der Startseite beginnen (etwa „Ordner öffnen und wechseln“ oder der erste Fall des Blocks), holen sie sich über eine Hilfsfunktion, die sie bei Bedarf wieder herstellt.
     - Fälle, die Fenster schließen, öffnen, wechseln oder abstürzen lassen, brauchen den heutigen Weg. Der `afterEach` muss dann zurückfallen, wenn etwas anderes als genau das eine Umgebungsfenster offen ist.
   - **Abgelehnt: `beforeAll` je Block ohne Neuladen.** Das spart nur etwa 0,4 s mehr, lässt aber den Zustand der Seite von Fall zu Fall durch, mit Folgefehlern, die schwer zu finden sind.
2. **Start eines Renderer-Prozesses unter Windows untersuchen (Ticket performance/06).** Herausfinden, warum ein neuer Renderer-Prozess hier 1,5 s braucht und ob es schneller geht. Mögliche Ursachen sind Virenscanner (Ausnahme für `electron.exe`), Sandbox, ein vorgewärmter Renderer-Prozess in Chromium oder die Einstellungen der App.
   - **Ersparnis:** Halbiert sich die Zeit, spart das heute etwa 1,5 s je Fall. Mit Ticket 101 bleibt davon wenig, aber jedes Öffnen eines Fensters für Nutzer wird schneller.
   - **Isolation:** nicht betroffen.
3. **Kleineres, ohne eigenes Ticket:**
   - **Bündel aufteilen:** Die Startseite lädt dieselben 2,36 MB wie die Umgebung. Das spart höchstens 0,15 bis 0,3 s je neuem Fenster und lohnt erst, wenn Fenster noch oft neu entstehen.
   - **Feineres Warten:** Das Warten auf das neue Fenster mit `electronApp().waitForEvent('window')` statt `waitUntil` alle 100 ms kann Ticket 101 mitnehmen; das sind etwa 0,05 bis 0,1 s je Fenster.
   - **Fenster nur einmal je Block öffnen:** Ohne Neuladen wird das nicht vorgeschlagen, siehe oben.

Die Tabellen und Gegenproben stehen unter `## Comments`. Eine `map.md` gibt es in `.scratch/codebase-quality/` nicht, darum steht dort kein Verweis.
