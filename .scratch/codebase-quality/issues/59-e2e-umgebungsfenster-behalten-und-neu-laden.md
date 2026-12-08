# 59: E2E: Umgebungsfenster zwischen Fällen behalten und neu laden

**What to build:** Die E2E-Suite schließt zwischen zwei Fällen das Umgebungsfenster nicht mehr und öffnet keine neue Startseite, sondern lädt das offene Umgebungsfenster neu; das spart je Fall etwa zwei Starts eines Renderer-Prozesses.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] Lässt ein Fall genau ein Umgebungsfenster offen und ist sonst nichts besonders, schreibt der `afterEach` in `tests/e2e/minimap.e2e.mjs` `agents.json` zurück und lädt dieses Fenster neu. Er schließt es nicht und öffnet keine Startseite.
- [ ] `openProject` nimmt ein schon offenes Umgebungsfenster, wartet auf „Beendet (“ und gibt es zurück; ohne offenes Fenster öffnet es die Umgebung wie bisher über die Startseite.
- [ ] Der `afterEach` fällt auf den heutigen Weg (Startseite öffnen, alle anderen Fenster schließen) zurück, sobald andere oder mehr Fenster offen sind, eine Seite abgestürzt ist oder ein Fall das ausdrücklich verlangt. Fälle, die Fenster öffnen, schließen, wechseln oder Startseite und Karte prüfen, laufen damit unverändert.
- [ ] Geprüft und unter `## Comments` notiert: Was der Hauptprozess je Seite hält (`attach`-Prozesse, Dateiwächter, Ersatz über `mockMain`, CDP-Einstellungen wie `Emulation.setDeviceMetricsOverride`), endet beim Neuladen oder wird vom Fall selbst zurückgesetzt. Ebenso, welcher Zustand des Fensters bleibt (Größe, Lage, maximiert, Titel, gemerkte Fenstergröße) und dass kein Fall davon abhängt.
- [ ] Fälle, die auf der Startseite beginnen und nicht `openProject` aufrufen (sie nutzen `projectCard()`, `openFolder()` oder `startWindow` direkt, etwa der erste Fall des Blocks und „Ordner öffnen und wechseln“), holen die Startseite über eine Hilfsfunktion, die sie bei Bedarf wieder herstellt. Die Regel im Kommentar über dem `afterEach` („Jeder Fall beginnt mit der Startseite …“) ist angepasst.
- [ ] Das Warten auf ein neues Fenster nutzt `electronApp().waitForEvent('window')` oder Gleichwertiges statt `waitUntil` alle 100 ms, wo das einfach geht.
- [ ] Laufzeit der Stufe `fake` vorher und nachher gemessen, ohne andere E2E-Suite auf der Maschine, je zweimal, unter `## Comments`.
- [ ] `npm run test:e2e` grün unter Windows; CI unter Windows und macOS grün.

## Comments

Aus Ticket 57 (Messung vom 2026-12-08). Heute erzeugt jeder Fall zwei Fenster: Das Öffnen der Umgebung schließt die Startseite, und der `afterEach` öffnet über Datei → Startseite eine neue. Jedes neue Fenster kostet hier 1,6 bis 2,1 s für den neuen Renderer-Prozess. Die Seite der App im selben Fenster neu zu laden dauert etwa 0,1 s bis `dom-ready`, weil der Renderer-Prozess bleibt.

Geschätzte Ersparnis: 3,5 bis 4,5 s je Fall, der so beginnt und endet. Das ist eine Obergrenze. Die Stufe `fake` hat laut Bericht 148 Fälle, 5 davon ohne Umgebungsfenster. Kämen alle übrigen etwa 140 Fälle für den neuen Weg in Frage, wären das bis zu 8 bis 10,5 min der etwa 15,6 min ohne Last. Fälle, die Fenster selbst öffnen oder schließen, sparen nichts. Nach dem Smoke-Satz aus Ticket 56 (etwa 46 Fälle) bleiben bis zu 2,5 bis 3,5 min.

Was die Isolation schwächt: Der Zustand des Fensters im Hauptprozess bleibt von Fall zu Fall, und die Startseite steht nicht mehr vor jedem Fall als einziges Fenster da. Der Zustand der Seite ist nach dem Neuladen frisch. `src/main/ipc/window-scope.ts` beendet die Ressourcen einer Seite bei `did-navigate`. Ein `beforeAll` je Block ohne Neuladen wurde verworfen: Es spart nur etwa 0,4 s mehr und ließe den Zustand der Seite durch.
