# 51: E2E: Umgebungsfenster zwischen Fällen behalten und neu laden

**Früher:** `testing/101`, davor `codebase-quality/59`

**What to build:** Die E2E-Suite schließt zwischen zwei Fällen das Umgebungsfenster nicht mehr und öffnet keine neue Startseite, sondern lädt das offene Umgebungsfenster neu; das spart je Fall etwa zwei Starts eines Renderer-Prozesses.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [x] Lässt ein Fall genau ein Umgebungsfenster offen und ist sonst nichts besonders, schreibt der `afterEach` in `tests/e2e/minimap.e2e.mjs` `agents.json` zurück und lädt dieses Fenster neu. Er schließt es nicht und öffnet keine Startseite.
- [x] `openProject` nimmt ein schon offenes Umgebungsfenster, wartet auf „Beendet (“ und gibt es zurück; ohne offenes Fenster öffnet es die Umgebung wie bisher über die Startseite.
- [x] Der `afterEach` fällt auf den heutigen Weg (Startseite öffnen, alle anderen Fenster schließen) zurück, sobald andere oder mehr Fenster offen sind, eine Seite abgestürzt ist oder ein Fall das ausdrücklich verlangt. Fälle, die Fenster öffnen, schließen, wechseln oder Startseite und Karte prüfen, laufen damit unverändert.
- [x] Geprüft und unter `## Comments` notiert: Was der Hauptprozess je Seite hält (`attach`-Prozesse, Dateiwächter, Ersatz über `mockMain`, CDP-Einstellungen wie `Emulation.setDeviceMetricsOverride`), endet beim Neuladen oder wird vom Fall selbst zurückgesetzt. Ebenso, welcher Zustand des Fensters bleibt (Größe, Lage, maximiert, Titel, gemerkte Fenstergröße) und dass kein Fall davon abhängt.
- [x] Fälle, die auf der Startseite beginnen und nicht `openProject` aufrufen (sie nutzen `projectCard()`, `openFolder()` oder `startWindow` direkt, etwa der erste Fall des Blocks und „Ordner öffnen und wechseln“), holen die Startseite über eine Hilfsfunktion, die sie bei Bedarf wieder herstellt. Die Regel im Kommentar über dem `afterEach` („Jeder Fall beginnt mit der Startseite …“) ist angepasst.
- [x] Das Warten auf ein neues Fenster nutzt `electronApp().waitForEvent('window')` oder Gleichwertiges statt `waitUntil` alle 100 ms, wo das einfach geht.
- [ ] Laufzeit der Stufe `fake` vorher und nachher gemessen, ohne andere E2E-Suite auf der Maschine, je zweimal, unter `## Comments`.
- [ ] `npm run test:e2e` grün unter Windows; CI unter Windows und macOS grün.

## Comments

Aus Ticket testing/100 (Messung vom 2026-12-08). Heute erzeugt jeder Fall zwei Fenster: Das Öffnen der Umgebung schließt die Startseite, und der `afterEach` öffnet über Datei → Startseite eine neue. Jedes neue Fenster kostet hier 1,6 bis 2,1 s für den neuen Renderer-Prozess. Die Seite der App im selben Fenster neu zu laden dauert etwa 0,1 s bis `dom-ready`, weil der Renderer-Prozess bleibt.

Geschätzte Ersparnis: 3,5 bis 4,5 s je Fall, der so beginnt und endet. Das ist eine Obergrenze. Die Stufe `fake` hat laut Bericht 148 Fälle, 5 davon ohne Umgebungsfenster. Kämen alle übrigen etwa 140 Fälle für den neuen Weg in Frage, wären das bis zu 8 bis 10,5 min der etwa 15,6 min ohne Last. Fälle, die Fenster selbst öffnen oder schließen, sparen nichts. Nach dem Smoke-Satz aus Ticket 50 (etwa 46 Fälle) bleiben bis zu 2,5 bis 3,5 min.

Was die Isolation schwächt: Der Zustand des Fensters im Hauptprozess bleibt von Fall zu Fall, und die Startseite steht nicht mehr vor jedem Fall als einziges Fenster da. Der Zustand der Seite ist nach dem Neuladen frisch. `src/main/ipc/window-scope.ts` beendet die Ressourcen einer Seite bei `did-navigate`. Ein `beforeAll` je Block ohne Neuladen wurde verworfen: Es spart nur etwa 0,4 s mehr und ließe den Zustand der Seite durch.

### Umsetzung (2026-12-08)

`tests/e2e/minimap.e2e.mjs`, Block „Minimap mit dem Beispielprojekt Nordlicht“:

- **`afterEach`:** schreibt `agents.json` zurück. Ist genau ein Fenster offen und ist es das der Umgebung Nordlicht (sichtbar, nicht minimiert, nicht im Vollbild, Seite nicht abgestürzt), setzt er die CDP-Emulation zurück (`clearDeviceMetricsOverride`, `setEmulatedMedia`), lädt die Seite neu und wartet, bis der Hauptprozess wieder nur die Sessions der Vorlage als laufend kennt. Sonst, oder wenn dabei etwas scheitert (dann mit Warnung im Protokoll), geht er den alten Weg: Startseite öffnen, alle anderen Fenster schließen (`showOnlyStartPage`).
- **`openProject`:** nimmt das behaltene Fenster, lädt es noch einmal neu (damit die Seite liest, was Fall und `beforeEach` eben angelegt haben), wartet auf „Beendet (“ und gibt es zurück. Ohne behaltenes Fenster wie bisher über die Karte der Startseite.
- **`startPage()`:** für Fälle, die auf der Startseite beginnen: der erste Fall des Blocks, alle Fälle in „Ordner öffnen und wechseln“ (als `beforeEach`) und `openOther` in „Projekt einrichten“. Gefunden über alle Fälle, die vor einem `openProject` `projectCard()`, `openFolder()`, `startWindow`, `switchFolder()` oder die Startseite benutzen.
- **`switchToNewWindow`:** wartet mit `electronApp().waitForEvent('window')` statt alle 100 ms.
- `docs/electron-testing.md` beschreibt das unter „Stufen der E2E“.

**Gefunden beim Umsetzen: Warten auf die Abfrage der Sessions.** Mehrere Fälle legen eine laufende Session mit derselben ID an (`…0003`, mit wechselnder `attach`-ID) und entfernen sie danach wieder. Der Hauptprozess fragt `claude agents` nur alle 2 s ab. Mit einem neuen Fenster (≥ 1,5 s) lag immer eine Abfrage zwischen Entfernen und neuem Anlegen; mit dem schnellen Neuladen sah er die Session nie verschwinden. Er hielt die neue für die alte mit beendetem Terminal und zeigte keine Kachel: Im ersten vollen Lauf scheiterten drei Fälle aus „Datei neben das Vollbild ziehen“, nach der ersten Korrektur noch „beendet eine Session über das Quadrat auf der Kachel“, dessen Vorgänger `agents.json` im `finally` selbst zurückschrieb. Darum wartet der `afterEach` nach jedem Neuladen, bis `window.minimap.sessions.list()` genau die Sessions der Vorlage als laufend meldet (Ort nicht `nowhere`). Ohne Änderung ist das eine Abfrage, nach einer Änderung 1 bis 2 s. Mit echten Session-IDs kommt das so nicht vor; für Nutzer ist es kein Fehler der App.

**Was beim Neuladen endet und was bleibt:**

- **Endet:** Was die Seite im Hauptprozess hält, endet bei `did-navigate` (`src/main/ipc/window-scope.ts`), darunter die `attach`-Terminals (`terminalsOfWindow` in `src/main/terminals.ts`). Canvas schreibt Offenes beim `beforeunload` weg, wie beim Schließen.
- **Zurückgesetzt:** CDP-Emulation setzt der `afterEach` zurück. Ersatz über `mockMain` und `menuOf` liegt im Hauptprozess, nicht an der Seite; die Fälle stellen ihn wie bisher im `finally` wieder her.
- **Bleibt, wie bisher:** Größe, Lage und Maximiert bleiben am Fenster. Das war schon vorher so: Die App merkt sich die Größe beim Schließen (`window-state-store.ts`), und das nächste neue Fenster bekam sie.
- **Bleibt, neu:** der Titel mit Zähler (die App setzt ihn bei jeder Änderung neu) und der Eintrag in `environmentWindows`. Ein von `watchFocus` umgehängtes `focus` bleibt am Fenster; es ruft das echte weiter auf.
- **Kein Fall hängt davon ab:** zwei volle Läufe grün.

**Laufzeit der Stufe `fake`** (Windows 11, `node tests/e2e/run.mjs --stage=fake`; „andere“ = Zahl anderer E2E-Suiten auf der Maschine, einmal je Minute gezählt):

| Lauf | Fälle | Wanduhr | Summe der Fallzeiten | Last |
|---|---|---|---|---|
| vorher 1 | 118 grün, 2 rot, 26 nicht gelaufen | 15,5 min (abgebrochen) | – | andere 1–2 durchgehend, CPU 27–100 % |
| vorher 2 | 145 grün, 3 übersprungen | 16,6 min | 982 s | andere 1–2 in den ersten 10 min, danach 0; CPU 13–100 % |
| nachher 3 | 145 grün, 3 übersprungen | 9,1 min | 534 s | andere 1–2 durchgehend, CPU 14–70 % |
| nachher 4 | 145 grün, 3 übersprungen | 8,6 min | 501 s | andere 0 bis auf die letzten 2 min, CPU 8–99 % |

„Vorher 1“ brach ab, weil im `afterEach` eine neue Startseite abstürzte („Target crashed“ in `showStartPage`) und der Worker endete; das ist der alte Weg, unabhängig von diesem Ticket. Auf die 118 Fälle, die dort und in „nachher 3“ grün waren, sank die Fallzeit von 906 s auf 414 s.

Ersparnis: etwa 450 bis 480 s Fallzeit und 7,5 bis 8 min Wanduhr je Lauf, knapp die Hälfte. Weniger als die geschätzte Obergrenze, weil das Neuladen samt Warten auf die Abfrage 0,5 bis 2 s kostet und Fälle mit eigenen Fenstern nichts sparen. Der Block „Datei suchen“ (8 Fälle) brauchte unter voller Last vorher 5 bis 6 s je Fall, nachher 0,5 bis 1,2 s (der erste Fall 3,4 s, er öffnet das Fenster noch neu).

**Offen:**

- **Messen ohne Last:** Keiner der Läufe lief durchgehend ohne andere E2E-Suite; auf dieser Maschine liefen den ganzen Abend andere Sessions.
- **`npm run test:e2e`:** unter Windows grün, alle vier Stufen (fake 145 grün und 3 übersprungen, real 3, sprache 1, englisch 1), 9,6 min samt Build.
- **CI:** nicht geprüft, es ist nichts gepusht. Die Kriterien zur Messung und zu CI bleiben darum offen, und das Ticket bleibt im Bau.

- 2026-12-12, Das Wiederverwenden des Fensters ist in tests/e2e/fake/support/nordlicht.mjs vorhanden. Der erste integrierte Lauf unter Last dauerte 41,9 Minuten (209 bestanden, sechs fehlgeschlagen, ein Plattformfall übersprungen). Kein unbelasteter Vorher-Nachher-Vergleich. Die Fristen und die Mindestzahl der Tests bleiben erhalten.
