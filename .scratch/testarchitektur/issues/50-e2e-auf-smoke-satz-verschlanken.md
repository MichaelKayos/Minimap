# 50: E2E-Suite auf den Smoke-Satz verschlanken

**Früher:** `testing/99`, davor `codebase-quality/56`

**What to build:** Die Playwright-Suite prüft je Nutzerreise einen Fall im echten Fenster (Smoke-Satz im Bericht) plus wenige Layout-, Plattform- und Lastfälle; alles andere prüfen Unit- und Komponententests.

**Type:** task

**Blocked by:** 39, testing/85, 40, 41, 42, 43, 44, 45, 46, 47, 48, testing/96, testing/97, 49

**Status:** needs-triage

## Abnahmekriterien

- [ ] Der Smoke-Satz aus `../research/tests/e2e-zu-unit-2026-12-08.md` („Was E2E bleibt“) ist mit dem Nutzer abgestimmt; Abweichungen stehen unter `## Comments`.
- [ ] Gekürzt und zusammengelegt wie dort beschrieben, unter anderem: Terminalgröße (2279, 2309, 2616), viele Sessions (2475, 2761, 2798), Bearbeiten (4205, 4235, 4398, 4584), Split (5543, 5581, 5519), Beenden (2948, 3372, 3080, 3104), Neue Session starten (2225, 3128, 3178, 3210), Windows-Zwischenablage und Maus (5163, 5188, 5229), Ordner öffnen (6948, 6974), `real:41` mit `real:47`.
- [ ] Entfernt, was die Bereichstickets nicht schon entfernt haben, darunter die reine Messung 2368 und die Duplikate mit Rest 4584, 4971 und 6720 (auf den Weg über die Kopfzeile gekürzt).
- [ ] Jeder Dateiwächter und jede Fenstergrenze wird von mindestens einem verbleibenden Fall einmal echt durchlaufen (Liste unter `## Comments`).
- [ ] `npm run screenshots` erzeugt weiter alle sechs README-Bilder (`copyScreenshots` in `tests/e2e/run.mjs`).
- [ ] `docs/electron-testing.md` beschreibt die neue Aufteilung: was E2E prüft, was Vitest und Komponententests, und die Regel für neue Fälle (E2E nur für Fenster, OS, echte PTY, Layout und das Zusammenspiel über Prozesse).
- [ ] Die wackeligen Fälle sind nachgezogen: `testarchitektur/60` und `testarchitektur/61` sagen, was aus ihren Fällen wurde und ob die Frage im Split-Smoke weiter geprüft wird; `testarchitektur/58` ist nach einem grünen macOS-Lauf geschlossen (Fix `c3f579c`); `testarchitektur/64` nennt den gekürzten Fall.
- [ ] Laufzeit gemessen und hier notiert: Stufe `fake` vorher (Bericht: etwa 15,6 min ohne Last, 1451 s Fallzeit unter Last) und nachher, ebenso `npm test`. Erwartet: etwa 46 Fälle, 4,7 bis 5,4 min ohne Last (weniger, wenn Ticket testing/100 den festen Aufwand je Fall senkt).
- [ ] `npm run test:e2e` grün unter Windows; CI unter Windows und macOS grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Die Bereichstickets entfernen ihre Fälle selbst; dieses Ticket kürzt, legt zusammen und prüft das Ganze. Ob der Lasttest 2656 in eine eigene, seltener laufende Stufe zieht, entscheidet der Nutzer. Ticket testing/89 steht nicht unter „Blocked by“, weil es keinen E2E-Fall allein entfernt.

### Übrig gebliebene E2E-Fälle (T2 und T3)

Reste aus dem Entfernen der E2E-Fälle (Stand 2026-12-08). Fälle, die die Bereichstickets als entfernbar nennen, aber stehen blieben, damit der Smoke-Satz hier entscheidet. Zeilen im Ticket sind alt; die Titel stehen in `tests/e2e/minimap.e2e.mjs`.

Zu entscheiden (T2: gedeckt bis auf einen Rest, Empfehlung in Klammern):

- „behält beim stillen Nachladen Auswahl und Scrollstand“ (Ticket 40): `scrollTop` ist Layout (auf `scrollTop` kürzen, Auswahl ist gedeckt).
- „schreibt nur in die aktive Hälfte“ (Ticket 40): echtes Ziehen an den Rand; „öffnet die Datei beim Loslassen, hält genau eine Hälfte aktiv und schreibt nur dorthin“ prüft es schon (entfernen, jenen Fall behalten).
- „fragt vor „Im Standardprogramm öffnen“ bei einer .bat, „Im Ordner zeigen“ ist die Vorgabe“ (Ticket 41): Rest ist das Verdrahten des Menüeintrags mit `openEntry` (entfernen, Rest hinnehmen).
- „öffnet sich nicht über einem Dialog“ (Ticket 41): echtes `dialog:modal` im Dokument ungedeckt (entfernen oder als eine Zeile in „öffnet mit der Lupe …“ einbauen).
- „löscht einen aufgeklappten Ordner mit offener Datei, fragt ohne Papierkorb eigens und warnt vor .minimap (dateien/24)“ (Ticket 41): ungedeckt sind echtes Löschen im Hauptprozess und die Darstellung des Hinweises (kürzen auf die Zweitfrage ohne Papierkorb oder bewusst hinnehmen, nicht ersatzlos löschen).
- „sagt in einem leeren Ordner den nächsten Schritt, auch im Explorer“ (Ticket 42): `.empty-raster` ist nur `not.toBe('')` getestet (zuerst `toBe(<Katalogtext>)` in `EnvironmentView.test.ts`); erzeugt `assetShot('ordner-leer')`.
- „speichert Basisordner und Spalten je Umgebung und liest nach dem Wiederöffnen vom neuen Ort“ (Ticket 44): Boardanzeige (Gamma in „Umsetzen“, Delta ohne Session) ungedeckt (entfernen oder eine Zeile in „liest alte Tickets …“).
- „merkt sich „Danach gleich eine Session starten“ je Dialog und lässt das Board beim Start stehen (workflow-board/39)“ (Ticket 44): „Session startet …“ auf der Karte steht nicht ausdrücklich in `TicketState.test.ts` (prüfen, dann entfernen).
- „zeigt ein gescheitertes Beenden als Hinweis im Fenster, ohne Dialog des Systems“ (Ticket 45): Darstellung des Hinweises und „Schließen“ ungedeckt (entfernen, Rest hinnehmen; Helfer `backgroundSession`/`stopOnTile` bleiben).
- „verlässt mit ◀ Raster beide Hälften und lässt die Session angehängt“ (Ticket 45): Pixelmaße des Vollbilds (entfernen, Layout deckt der Split-Smoke).
- „teilt auch Datei + Datei“ (Ticket 45): Anordnung und ✕-Knöpfe als Logik (entfernen).
- „zeigt die Kürzel in den Tooltips“ (Ticket 45): ungeprüft, dass die Vorlagen genau diese Aufrufe enthalten, und die Sprachwahl im echten Menü (entfernen oder eine Zeile in „schaltet ohne Neustart auf Englisch und zurück“).
- „teilt Datei + Session und öffnet eine Session außerhalb des Hintergrunds als Leseansicht“ (Ticket 45): echtes Ziehen bleibt in den Split-Smokes; beim Entfernen `testarchitektur/61` kommentieren und dem Nutzer die Entscheidung geben.
- „graut die offene Session aus und lässt sie nicht ziehen“ (Ticket 47): offen, ob die App beim Ziehen einer ausgegrauten Karte keine Zone zeigt; `testarchitektur/60` kommentieren, Entscheidung beim Nutzer (schließen oder eine Zeile im Split-Smoke).
- „verschiebt den Teiler bis höchstens 15 % und beginnt jede Teilung bei 50/50“ (Ticket 47): echtes Ziehen mit Zeiger, Pixelbreiten, 50/50 und die Tastatur der Session beim Ziehen (Zeigerzug und 50/50 in einen Split-Smoke aufnehmen oder auf einen kurzen Fall kürzen; Tastatur und Grenzen deckt `SplitDivider.test.ts`).

Nicht entfernt, weil das Ticket-Kriterium „entfernt“ sagt, die Notiz im selben Ticket aber „bleibt, bis Test X steht“ und X fehlt (T3):

- „füllt aus dem Raster mit einer Vorlage ohne Feature den Dialog „Neue Session“ vor (session-templates/07)“ und „öffnet über „Neue Session mit Datei…“ Vorlagen und den Dialog mit der Datei im Prompt (session-templates/08)“ (Ticket 44): `NewSessionDialog.test.ts` prüft keinen vorbefüllten Prompt aus einer Vorlage und keine Datei im Prompt.
- „nimmt bei „Neue Session mit Datei…“ alle markierten Dateien in Baumreihenfolge mit (session-templates/10)“ (Ticket 42): Text im Vorlagen-Dialog („Mit 2 Dateien.“, `{datei}`) ist nicht getestet; gleiche Lücke wie oben, `TemplatePicker.test.ts` deckt die Datei im Prompt nur teilweise.
- „öffnet über „Mit Optionen…“ den Dialog mit Ticket-Block und fragt vor einem Start bei laufender Session (session-templates/11)“ (Ticket 44): `NewSessionDialog.test.ts` (Ticket-Block) und `TicketState.test.ts` (Fokus zurück auf `button.main`) fehlen; wartet bis zu 120 s auf eine freie Session.
- „nennt eine unbenannte Session überall gleich“ (Ticket 46): Liste im Wechsel-Panel und Karte im Popup sind ungeprüft (`SessionSwitcher.test.ts`/`SessionPicker.test.ts` prüfen den Namen nicht); genügt `session-names.test.ts`/`session-title.test.ts`, kann er fallen (Entscheidung des Nutzers).

- 2026-12-12, Welle 0. Der frühere Smoke-Satz bezieht sich auf eine inzwischen geteilte Suite. Die Freigabe zur Streichung einzelner Fälle und der Nachweis gleichwertiger Abdeckung fehlen. Die Regressionen aus testing/32, testarchitektur/20, kern-und-ports/09, reliability/14, testing/34 bleiben erhalten. Keine Entfernung allein aufgrund der Laufzeit.

- 2026-12-12, Beim Abgleich der alten Zeilennummern mit der geteilten Suite bleiben eigenständige Aussagen. 2368 prüft den sichtbaren Trenner in der Kopfzeile, 4335 die Speicherung zweier Dateien in getrennten Feldern, 4971 den nativen Menüweg mit echter PTY und 6720 die Umbenennung in Kopf und Kachel. Für 2206 fehlt die gleichwertige Prüfung der Veröffentlichung und Abmeldung über die Git-Route. Der damalige Vorschlag von etwa 46 Fällen läge unter der heutigen Untergrenze von 80 in tests/e2e/run.mjs. Diese Fälle bleiben erhalten.
