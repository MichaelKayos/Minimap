# 35: Rückfragen, Symbole und der Dialog „Neue Session“

**Früher:** `feinschliff/16`

**What to build:** Dieselbe Sache sieht überall gleich aus: ein Symbol für „Beenden“, ein Muster für Rückfragen und Fehler, und der Dialog erklärt seine Auswahl. Befunde U8 bis U13.

1. **Symbole** (U9): „Session beenden“ ist überall das Quadrat, auch auf der Kachel. „Aus der Liste entfernen“ auf der Startseite ist ein ×. Der Papierkorb kommt nicht mehr vor.
2. **Ein Muster für Meldungen** (U8): Fehler des Hauptprozesses, die zu einem Fenster gehören (Beenden gescheitert, Ordner nicht lesbar, Fehler aus dem Explorer-Menü), gehen als Hinweis in dieses Fenster. System-Dialoge bleiben nur, wo es kein Fenster gibt, und für die Rückfrage beim Beenden der App.
3. **Rückgängig:** Der Hinweis „Session beendet“ hat einen Knopf „Fortsetzen“. Hinweise bleiben stehen, solange die Maus darauf liegt.
4. **Dialog „Beenden“:** Der Knopf ist als gefährlich gestaltet, der Fokus liegt auf „Abbrechen“. Alle Dialoge zeigen ihre Tasten wie der Dialog „Neue Session“ (Esc, Enter).
5. **Dialog „Neue Session“** (U11): Jede Berechtigung hat eine Zeile Erklärung, der rohe Wert bleibt daneben in Schreibmaschinenschrift. „Standard“ sagt, was der Standard gerade ist, statt „Standard (auto)“ neben „auto“. Modelle mit ihrem Namen. Feld „Aufwand (Effort)“.
6. **Schnellstart zeigt seine Wahl** (U10): Weicht die gemerkte Wahl vom Standard ab, steht sie blass auf der Karte („opus · plan · src/api“), mit „zurücksetzen“ im Dialog.
7. **Listen** (U13): „Archiv“ zeigt seine Zahl und ist bei 0 aus. Ein Eintrag öffnet die Leseansicht. „Beendet“ zeigt je Eintrag die letzte Aktivität und eine Zeile der letzten Nachricht, neueste zuerst.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Suche im Quelltext: Das Papierkorb-Symbol kommt nicht mehr vor
- [x] E2E: Beenden einer Session scheitert. Die Meldung erscheint im Fenster, kein System-Dialog
- [x] E2E: „Fortsetzen“ im Hinweis nach dem Beenden setzt die Session fort
- [x] E2E: Dialog „Beenden“ öffnet mit Fokus auf „Abbrechen“, Enter beendet nicht
- [x] Dialog „Neue Session“: jede Berechtigung mit Erklärung in beiden Sprachen, Screenshot unter `../quality/assets/feinschliff/`
- [x] E2E: nach einer Wahl im Dialog zeigt die Karte sie, „zurücksetzen“ entfernt sie
- [x] E2E: Eintrag im Archiv öffnet die Leseansicht, „Beendet“ zeigt Datum und letzte Nachricht

## Comments

- **Symbole:** `AppIcon` hat `stop` (Quadrat) und keinen `trash` mehr; Kopfzeile und Kachel nutzen dasselbe Zeichen, „Aus der Liste entfernen“ auf der Startseite das ×. `rg trash|Papierkorb src tests` findet nichts.
- **Ein Muster für Meldungen:** `main/window-notice.ts` schickt eine Meldung als Ereignis `app.notice` an das Fenster; nur ohne offenes Fenster kommt ein Dialog des Systems. Umgestellt: gescheitertes Beenden (`stop-from-window.ts`), Ordner nicht lesbar und „nicht gemerkt“ (`open-environment.ts`, Startseite wie Umgebung), Fehler im Explorer-Menü, Fehler bei Diagnose und Protokoll-Ordner im Menü. Es bleiben System-Dialoge: Rückfrage beim Beenden der App (`quit.ts`), „Über Minimap“ und der Fehler beim Start der App (dann gibt es kein Fenster).
- **Rückgängig:** Der Hinweis „Session beendet“ hat „Fortsetzen“ (`terminals.undoStop` → `resume`). Hinweise bleiben stehen, solange die Maus darauf liegt; danach laufen ihre 5 s bzw. 10 s neu. Im E2E wartet der Fall 5,6 s mit der Maus darauf.
- **Dialog „Beenden“:** Knopf `.button.danger` (rot), Fokus auf „Abbrechen“; Enter löst also „Abbrechen“ aus. „Abbrechen“ zeigt `Esc`, „Umbenennen“ zeigt `Esc`/`Enter` wie „Neue Session“. Die Tasten-Darstellung (`.button kbd`) steht jetzt einmal in `App.vue`.
- **Dialog „Neue Session“:** Name und eine Zeile Erklärung je Modus im Katalog (`sessionDialogs.newSession.permissionModes`), der Wert für `claude` daneben in Schreibmaschinenschrift. „Standard – jetzt Automatisch“ statt „Standard (auto)“. Modelle mit Namen (Fable, Opus, Sonnet, Haiku), Effort-Werte bleiben die von `claude` (`low` … `max`), weil sie so in den Einstellungen stehen. Feld „Aufwand (Effort)“ (englisch „Effort“). Screenshots aus der echten App: `../quality/assets/feinschliff/16-neue-session-de.jpg`, `../quality/assets/feinschliff/16-neue-session-en.jpg`.
- **Schnellstart zeigt seine Wahl:** Die Karte zeigt blass `opus · plan · src/api` (Reihenfolge Modell · Effort · Modus · Ordner), sobald etwas vom Standard abweicht. Neu im Vertrag: `newSession.choices`, `resetChoices`, Ereignis `choicesChanged` (kommt nach einem Start aus dem Dialog und nach „Zurücksetzen“). „Zurücksetzen“ steht links im Dialog, nur wenn etwas abweicht, und vergisst die gemerkte Wahl (`forgetChoices`, getestet).
- **Listen:** „Archiv (n)“, bei 0 aus. Beide Listen neueste zuerst. Ein Eintrag im Archiv öffnet die Leseansicht; „Beendet“ zeigt je Eintrag Datum/Uhrzeit und eine Zeile der letzten Nachricht.
- **Der zeitweise rote Fall** „beendet eine Session über den Papierkorb auf der Kachel“ heißt jetzt „… über das Quadrat auf der Kachel“. Die Ursache ließ sich nicht nachstellen: In den beiden vollen Läufen dieses Tickets und denen von Ticket 14 und 15 war er grün. Er wartet unter Windows schon auf das angehängte Terminal der Kachel; das bleibt der wahrscheinlichste Punkt, falls er wieder rot wird.
- E2E-Fake: `claude stop stopfehler…` scheitert, `claude --bg --resume …016` gelingt (`tests/fakes/platform.ts`).
- E2E 85 + 2 grün; `npm run check` grün.

- Der E2E-Fall „beendet eine Session über den Papierkorb auf der Kachel“ ist zeitweise rot (`architecture/05`). Beim Umbau des Symbols die Ursache suchen, nicht nur den Namen des Falls ändern.
