# Abschluss: Feinschliff

Stand: 4. Dezember 2026, Branch `codex/windows-diagnostics`, Commit `706cac6` plus dem Commit mit diesem Bericht (darin eine Änderung an der App, Abschnitt 1). Plan: [spec.md](feinschliff.md). Review vom Anfang: [review.md](feinschliff-review.md).

## Stand in drei Sätzen

Alle 25 Tickets sind umgesetzt, offen sind darin zwei Prüfungen für einen Agenten (Liste „Beendet“ in Ticket 10, Doku gegen die laufende App in Ticket 23); was fertig ist, ist mit E2E (dreimal hintereinander grün), Unit-Tests, dem Rauchtest des Pakets und einem Lauf der paketierten App mit echtem `claude` belegt. Offen sind nur Dinge, die ein Mensch, ein Mac oder der Besitzer des Repos tun muss, und zwei Zielwerte, die auf diesem Rechner verfehlt sind. Die drei Code-Reviews am Ende fanden vier wichtige Fehler; sie sind behoben, der Rest steht als Tickets in [`../`](../).

## 1. Automatisch

| Prüfung | Ergebnis |
|---|---|
| `npm ls node-pty` | `node-pty@1.2.0-beta.19`, wie festgelegt |
| `npm run check` | 108 Dateien, 919 Tests grün, 7 übersprungen (Symlinks und `chmod` unter Windows ohne Rechte) |
| `npm run check:full` | grün: `check`, E2E aller vier Stufen, `build:win`, Rauchtest des Pakets („Paket gestartet, Terminal angehängt, App beendet, kein Prozess übrig.“) |
| E2E dreimal hintereinander | grün: Lauf 1 in `check:full`, Läufe 2 und 3 mit `npm run test:e2e`; je 96 Fälle (`fake` 91, `real` 3, `sprache` 1, `englisch` 1), je rund 5 min |

Vor dem grünen Lauf waren in der vollen Suite zwei Fälle rot, beide abhängig vom Fall davor (nicht von der App): Eine Kachel der vorigen Session stand noch kurz, eine Liste schloss sich durch späten Fokus. Behoben in `706cac6`. Außerdem fielen beim ersten `check` drei Fehler von ESLint in der E2E-Datei und ein Unit-Test auf, der unter Last mit `EPERM` scheiterte (`8af17fe`).

Beim Lauf von `npm run screenshots` danach scheiterte ein Fall einmal: Die Liste „Session wechseln“ verlor den Fokus. Ursache in der App, nicht im Test (wahrscheinlich auch beim zweiten roten Fall oben, der dort dem Test zugeschrieben ist): Ein Terminal, das im Vollbild fertig anhängt, nahm sich die Tastatur, weil die Liste über dem Vollbild liegt und nicht darin. Neuer E2E-Fall hält das Anhängen an, öffnet die Liste und gibt es frei; er scheiterte vor der Änderung an `TerminalPane.vue` und ist danach grün. Danach lief `check:full` noch einmal ganz grün: 919 Unit-Tests, E2E 97 Fälle (`fake` 92 mit dem neuen, `real` 3, `sprache` 1, `englisch` 1), `build:win`, Rauchtest des Pakets. Dazu `npm run screenshots` einmal grün (91 Fälle, vor dem neuen Fall).

`npm ci` lief nicht neu: Das hätte `node_modules` mitten in der Arbeit anderer Sessions an diesem Ordner ersetzt; `npm ls` zeigt den festgelegten Stand.

## 2. Live mit echtem `claude`

Paket `dist/win-unpacked/Minimap.exe` aus `check:full`, frisches Profil, `D:\Projects\test`, gestartet mit `Start-Process` und bereinigter Umgebung (nicht aus dem Explorer: dafür fehlt mir der Zugriff). Bilder unter [`assets/feinschliff/abschluss/`](../assets/feinschliff/abschluss/).

| Schritt | Ergebnis | Bild |
|---|---|---|
| Erster Start, frisches Profil | Startseite erklärt, was Minimap tut, „Ordner öffnen“, „Noch kein Ordner geöffnet.“ | `01-erster-start.png` |
| Zweiter Start mit demselben Profil | endet sofort mit Code 0, ein Hauptprozess, das vorhandene Fenster hat den Fokus | – |
| Ordner öffnen, leere Umgebung | Raster mit „Neue Session“, Kürzeln und „Noch keine Session in diesem Ordner“ | `02-umgebung-ohne-sessions.png` |
| Schnellstart als Kaltstart (Dienst vorher aus) | nur Schritte bis zum Bild, kein Platzhalter von `claude` sichtbar; „Hintergrund-Dienst startet …“ als eigener Schritt; Bild nach 8,5 s | `03-kaltstart-schritte-1..3.png`, `03-kaltstart-bild.png` |
| Schnellstart, Dienst läuft | Bild nach 1,9 s | `04-warmstart-*.png` |
| Raster mit zwei Sessions | kein „–“ im Text, kein „Error invoking remote method“, keine Kachel ohne Inhalt (geprüft im DOM) | `05-raster.png` |
| Helfer beenden (wie im Task-Manager, `Stop-Process`) | Hinweis „Die Verbindung zu den Terminals war kurz weg …“, beide Terminals hängen von selbst neu an, keine Fehler; im Protokoll „ConPTY-Helfer unerwartet beendet“ und der Neustart | `06-helfer-beendet-neu-verbunden.png` |
| Sprache wechseln mit laufenden Sessions | Kacheln, Zeiten, App- und Kontextmenü wechseln sofort, ohne Neuladen (Feinschliff 24) | `../assets/24-messung/umgebung-*.png` |
| App beenden | kein Prozess von Minimap übrig; die übrigen `OpenConsole.exe` gehören zum Windows Terminal, das `claude.exe` zur Desktop-App | – |

Nicht live mit echtem `claude` geprüft, sondern nur durch E2E mit nachgebautem `claude`: Tippen, Einfügen, Umschalt+Enter, Kopieren, Rechtsklick, Link anklicken; Filter, Teilen, Teiler ziehen, Zoom; die Kürzel aus Ticket 13; Session beenden, fortsetzen, umbenennen. Zehn Sessions liefen live in Ticket 24 (Messung).

## 3. „Was am Ende wahr sein muss“ (Plan, Abschnitt 6)

| Punkt | Stand |
|---|---|
| `npm ls node-pty` festgelegt, `check:full` grün, E2E dreimal grün | erreicht (Abschnitt 1) |
| Kaltstart: bis zum Bild nur Schritte | erreicht, `03-kaltstart-*.png` |
| Keine Kachel ohne Inhalt | erreicht, `05-raster.png` und DOM-Prüfung; E2E „wartende Kachel“ |
| Kein „–“ als Name, Status oder Zeile | erreicht, `05-raster.png` und Textsuche im Fenster |
| Kein „Error invoking remote method“ | erreicht, Textsuche im Fenster; E2E für Fehlerwege |
| Jede Hauptaktion mit der Tastatur | erreicht laut E2E (Ticket 13); live nicht einzeln gedrückt |
| Beenden ohne Prozess, keine zweite Instanz | erreicht, live und im Rauchtest |
| Tickets, Plan und Doku beschreiben den Stand | erreicht bis auf die macOS-Punkte (Abschnitt 7); PR 7 hat die neue Beschreibung |
| `abschluss.md` sagt, was fertig ist | dieser Bericht |

## 4. Messwerte vorher und nachher

Volle Tabelle in [`terminal/specs/windows-terminal.md`](../../terminal/specs/windows-terminal.md), Abschnitt 6; Messung in [Ticket 24](../../terminal/issues/17-den-ausgelieferten-stand-messen.md).

| Messgröße | Vorher | Ziel | Nachher |
|---|---|---|---|
| Klick bis Rahmen | nicht gemessen | unter 100 ms | 21 ms im Mittel, schlechtester 43 ms |
| Start der PTY bis erste Ausgabe | 550–670 ms | unter 300 ms | **verfehlt:** Median 348–365 ms; ConPTY selbst 19–34 ms, der Rest ist `claude attach` |
| Größenänderungen beim Ziehen | 5–8 je Sekunde und Terminal | höchstens eine je 100 ms | eine je Terminal mitten im Ziehen, eine am Ende |
| Größenänderung nach dem Anhängen | nicht gemessen | keine | keine |
| Hauptschleife, zehn Sessions | p99 im Median 35 ms (fünf Sessions) | 99 % unter 50 ms | **verfehlt:** 80 %; der Rechner hatte keinen freien Zusagespeicher mehr (zehn Sessions, 44 `claude.exe`, 11 GB) |
| Hilfsprozesse für Terminals | einer je Session | einer | einer |
| Vollbild bedienbar, während neun anhängen | Bild nach 3,0–4,9 s | nicht später | 1,0–2,0 s |
| Paket | 423 MB, `app.asar` 62,9 MB | kleiner | 380,9 MB, `app.asar` 22 MB |

## 5. Code-Reviews

Drei Subagenten ohne Vorwissen aus der Umsetzung, je eine Sicht, über `git diff 15b12a2..HEAD`.

**Behoben (`d09cd5f`), je mit Test, der vorher scheiterte:**

- *Sicherheit:* „Im Standardprogramm öffnen“ prüfte eine Liste gefährlicher Endungen; `.hta`, `.wsf`, `.url`, `.py`, Dateien ohne Endung u. a. öffneten ohne Frage. Jetzt eine Liste harmloser Endungen, alles andere fragt; Ordner mit Endung (`.app`) und unter macOS Dateien mit Ausführungsrecht fragen auch.
- *Sicherheit:* `environments.restore` schrieb jeden Pfad aus der Oberfläche in die Liste (danach bei jedem Start geprüft, etwa ein UNC-Pfad), `environments.open` öffnete jeden Ordner. Jetzt holt der Hauptprozess nur zurück, was er eben selbst entfernt hat, und öffnet nur Pfade aus der Liste.
- *Fehler:* Ein Fehler an der Leitung einer PTY (etwa wenn `claude` abstürzt) beendete den ganzen Helfer und damit alle Terminals; node-pty wirft ihn, solange niemand zuhört. Jetzt endet nur das eine Terminal.
- *Fehler:* Nach jedem fertigen Bild durfte ein Terminal wieder von selbst neu verbinden; ein Helfer, der immer wieder abstürzt, hätte einen Kreislauf ausgelöst. Jetzt höchstens einmal je Minute.

**Nicht behoben, als Tickets:** [`security/02`](../../security/issues/02-ipc-haerten.md) (fünf kleine IPC-Härtungen), [`07`](../issues/07-kleine-fehler-aus-der-review.md) (elf kleine Fehler), [`prozesse-und-zusammenbau/09`](../../prozesse-und-zusammenbau/issues/09-macos-paket-und-dev-start.md) (macOS-Paket, `npm run dev` neben der App), [`terminal/18`](../../terminal/issues/18-zehn-sessions-auf-8-gb.md) (Speicher mit zehn Sessions).

**Grenze zu macOS:** Die Review nennt jede Änderung, die macOS trifft. Bewusst und dokumentiert: Start-Ansicht, Sprachen, Menüs („Gehe zu“, „Hilfe“), Fenster (Titel, Mindestgröße, Lage), Dock-Zeichen und Hüpfen, Rückfrage vor Programmen, Vorab-Tippen (Wahltaste, Pfeile), Sperre gegen eine zweite Instanz. Nicht ausdrücklich dokumentiert und darum hier: Ohne `fit()` nach verlorenem WebGL-Kontext rechnet ein Terminal unter macOS danach nicht neu (zurück zum Stand vor `0a404c9`, mit mehr Kacheln aber wahrscheinlicher); die Vorschau in der Kachel ist 0,64 statt 0,7 skaliert. Nichts davon lief auf einem Mac.

## 6. Befunde L1 bis Q16

Zählung: 83 behoben, 12 teilweise, 3 bewusst gelassen, 1 offen (von 99). „Teilweise“ heißt: gebaut, aber ein Teil wartet auf einen Menschen, einen Mac oder eine Entscheidung; das Ticket nennt ihn.

| ID | Kurzname | Ausgang | Beleg |
|---|---|---|---|
| L1 | Kaltstart zeigt Zwischentext als Terminal | behoben | Ticket 04, a30ac95 |
| L2 | Strich als Status in der Kopfzeile | behoben | Ticket 04, a30ac95 |
| L3 | Kachel „–“, Vollbild „Unbenannte Session“, Striche | behoben | Ticket 10, f085189 |
| L4 | Subagent-Zeile zeigt nur „–“ | behoben | Ticket 10, f085189 |
| L5 | Chip „Unbenannte Session unbekannt“ im Aufbau | behoben | Ticket 04, a30ac95 |
| L6 | Dauer eines Schritts am rechten Rand | behoben | Ticket 04, a30ac95 |
| L7 | Leere Umgebung zeigt nur Nullen | behoben | Tickets 10 und 11, f085189, 114bbfa |
| L8 | Startseite beim ersten Start nichtssagend | behoben | Ticket 11, 114bbfa |
| L9 | Menü „Darstellung“ mit Entwicklerwerkzeugen | behoben | Ticket 15, 4f4e749 |
| L10 | Letztes Fenster schließen beendet ohne Rückfrage | bewusst gelassen | Ticket 03, 0c4d4e7: unverändert nach Entscheidung F-3; Rückfrage nur über Menü „Beenden“. |
| T1 | Kachel beim Anhängen leer | behoben | Ticket 06, e7e66f4, 80493c9 |
| T2 | „Erneut versuchen“ löscht eigenen Aufbau | behoben | Ticket 05, 5675b5c |
| T3 | Klick auf Schrittliste nimmt Fokus | behoben | Ticket 05, 5675b5c |
| T4 | Lücken beim Vorab-Tippen | behoben | Ticket 05, 5675b5c (macOS-Teil nicht auf Mac geprüft) |
| T5 | Schritt-Texte mischen Zeiten | behoben | Ticket 04, a30ac95 |
| T6 | Springende Zeile „Session gefunden“ | behoben | Ticket 04, a30ac95 (andere Lösung: alle Zeilen von Anfang an, statt 300 ms Verzögerung) |
| T7 | Kopfzeile wechselt im Aufbau | behoben | Ticket 04, a30ac95 |
| T8 | Grund bei früh endendem `attach` unsichtbar | behoben | Ticket 05, 5675b5c |
| T9 | Nach Helfer-Absturz alles von Hand verbinden | behoben | Ticket 06, e7e66f4 (Hinweis bei Code 0 im Vollbild ohne E2E) |
| T10 | Größe verloren, Anpassen bei jedem Bild | behoben | Ticket 07, f58dcac |
| T11 | `fit()` bei WebGL-Verlust ändert macOS | behoben | Ticket 07, f58dcac (entfernt) |
| T12 | Variable Schrift ohne Gewichtsbereich | behoben | Ticket 07, f58dcac |
| T13 | Gestrichelte Rahmenlinien bei 125 % | bewusst gelassen | Ticket 07, f58dcac: bei 100/125/150 % keine Lücke, nur in ADR 0003 vermerkt; `│` und Dialograhmen ungeprüft. |
| T14 | Zwischenablage: Fallen bei Bild, Layout, Leere | teilweise | Ticket 09, 6851dac: Echtes Snipping-Tool-Bild ungeprüft, wartet auf Luis (`ready-for-human`). |
| T15 | Uhr zählt Wartezeit, Text doppelt | behoben | Tickets 04 und 06, a30ac95, e7e66f4 |
| T16 | Platzhalter-Kachel nicht an ihrem Platz | behoben | Ticket 06, e7e66f4 |
| T17 | Vorlesen: Zustand, Abschluss, doppelte Fehler | behoben | Ticket 17, 136b4e5 |
| T18 | Schrittliste blendet über anderer Session | behoben | Ticket 04, a30ac95 (nur Code und E2E ohne Fehler, kein eigener Test) |
| T19 | Reste: tote Phase, dreifache Formatierung | behoben | Ticket 20, 09d283b (Kachel sagt weiter kurzen Text, nur eine Quelle) |
| B1 | `kill` mit PID 0 trifft den Helfer | behoben | Ticket 02, 4b1915c |
| B2 | Prozess ohne Fenster nach Beenden | behoben | Ticket 03, 0c4d4e7 (Merker in `quit-drain`, `ending` bewusst nicht geräumt) |
| B3 | Helfer-Absturz ohne Grund im Protokoll | behoben | Ticket 02, 4b1915c |
| B4 | Gescheiterter Start kommt nur als `exit` | behoben | Ticket 02, 4b1915c |
| B5 | Kein Bündeln, keine Bremse | teilweise | Ticket 08, b2738ae: Bündeln gebaut, Bremse bewusst nicht (keine Aufgabe über 50 ms); Messung mit zehn Sessions (24) unklar. |
| B6 | „Erste Ausgabe“ ist die DA1-Abfrage | behoben | Ticket 02, 4b1915c; Ticket 24: Ziel unter 300 ms verfehlt (Median 348–365 ms), Rest in `claude attach`. |
| B7 | Hängender Helfer wird nie erkannt | behoben | Ticket 02, 4b1915c |
| B8 | Terminal-Liste über Helfer-Generationen | behoben | Ticket 02, 4b1915c |
| B9 | DA1-Zeitgeber bei `kill` nicht gelöscht | behoben | Ticket 02, 4b1915c (150-ms-Logik entfallen) |
| B10 | Rückfall prüft nur DLL, nie echt gelaufen | behoben | Ticket 02, 4b1915c (echt ausgelöst) |
| B11 | `GIT_ASKPASS`, `TERMINAL_EMULATOR`, stderr-Steuerfolgen | behoben | Ticket 09, 6851dac |
| B12 | Mess-Skripte finden nur `claude.exe` | behoben | Ticket 20, 09d283b (`--suchen` geprüft, echte Messung nicht gelaufen) |
| A1 | Keine Sperre gegen zweite Instanz | behoben | Ticket 03, 0c4d4e7 |
| A2 | OSC-8-Links öffnen ohne sichtbares Ziel | behoben | Ticket 18, 65ca028 |
| A3 | Formate von Claude Code außerhalb `ClaudeData` | behoben | Ticket 20, 09d283b |
| A4 | Port `ClaudeCli` ungenutzt, Alias `Platform` | behoben | Ticket 20, 09d283b |
| A5 | ESLint-Grenzen für nicht vorhandene Ordner | behoben | Ticket 20, 09d283b |
| A6 | macOS-Hälfte von ADR 0007 nie auf Mac gelaufen | offen | Ticket 23, 4c60fac: nur Mac-Abschnitt in `terminal/12` neu geschrieben; Luis muss auf einem Mac prüfen. |
| A7 | Windows löst `claude` alle 2 s neu auf | behoben | Ticket 19, 6cd8c12 (macOS-Test-Kriterium offen, Mac) |
| A8 | Fehler umgangen: Textvergleich, feste Sätze, blankes `Error` | behoben | Tickets 11 und 17, 114bbfa, 136b4e5 |
| A9 | Start ohne Fehlerweg | behoben | Ticket 03, 0c4d4e7 |
| A10 | Verläufe für immer im Speicher | behoben | Ticket 19, 6cd8c12 |
| A11 | Standardprogramm startet `.exe` ohne Rückfrage | behoben | Ticket 18, 65ca028; Review: Liste harmloser Endungen statt gefährlicher (d09cd5f) |
| A12 | Härtung: Berechtigungen, Absender-URL, Zwischenablage | behoben | Ticket 18, 65ca028 |
| A13 | Schemas locker, ohne Längen | behoben | Ticket 18, 65ca028 |
| A14 | Alter Stil neben `WindowScope`, Abfrage-Kette | behoben | Ticket 19, 6cd8c12 |
| A15 | Protokoll: Prozess-Ausgabe, Oberflächenfehler, Absturz | behoben | Ticket 19, 6cd8c12, 9feedbb, d06fc16 (Absturz-Meldung als System-Dialog statt Seite) |
| A16 | Reste des Umzugs, Weiterleitungen, tote Exporte | teilweise | Ticket 20, 09d283b: `WindowScope.disown` bleibt (genutzt); kein Port für die PTY erwähnt. |
| A17 | `sessions.history` gibt jedem Fenster jeden Verlauf | behoben | Ticket 18, 65ca028 |
| U1 | Vollbild-Terminal ohne Tastatur verlassen | behoben | Ticket 13, fa0e468 |
| U2 | Keine Meldung, wenn Session dich braucht | teilweise | Ticket 14, 3607110: Blinken, Zahl, Punkt gebaut; Ende des Punkts beim Wechsel offen, Luis entscheidet. |
| U3 | Roher IPC-Fehlertext in der Oberfläche | behoben | Ticket 11, 114bbfa |
| U4 | Erste und leere Zustände erklären nichts | behoben | Ticket 11, 114bbfa |
| U5 | Sechs Leisten über dem Terminal | teilweise | Ticket 10, f085189: Subagent-Zeile in Kopfzeile, Ordnername entfällt; „← Raster“ und Umschalter bleiben (Abweichung F-7). |
| U6 | Raster immer zwei Spalten, kein Filter | behoben | Ticket 12, f853e12 |
| U7 | Rückfrage beim Beenden ohne Frage | behoben | Ticket 03, 0c4d4e7 |
| U8 | Vier Muster für Rückfragen und Fehler | behoben | Ticket 16, 7242e37 |
| U9 | Drei Symbole für „Beenden“ | behoben | Ticket 16, 7242e37 |
| U10 | Schnellstart nimmt still letzte Wahl | behoben | Ticket 16, 7242e37 |
| U11 | Dialog zeigt rohe Berechtigungswerte | behoben | Ticket 16, 7242e37 |
| U12 | Status und Ort nicht lernbar | behoben | Ticket 10, f085189 (Ort „nirgends“ nicht gezeigt, Tooltips); Ticket 17 |
| U13 | Archiv Sackgasse, „Beendet“ nackte Liste | behoben | Ticket 16, 7242e37 |
| U14 | Menü mit Mac-Wörtern, kein „Hilfe“ | behoben | Tickets 15 und 13, 4f4e749, fa0e468 |
| U15 | Fenster: feste Größe, Titel nur Ordnername | behoben | Tickets 15 und 14, 4f4e749, 3607110 |
| U16 | Sprache einzige Einstellung | bewusst gelassen | `quality/specs/feinschliff.md`: kein Einstellungs-Dialog, kein helles Schema; eigener Plan, falls gewünscht. |
| U17 | Unbenannte Sessions haben zwei Namen | teilweise | Ticket 10, f085189: Kachel/Vollbild/Umschalter/Daneben gleich; Liste „Beendet“ im E2E ungeprüft. |
| U18 | Seite „claude fehlt“ ohne Kopieren | behoben | Ticket 11, 114bbfa |
| U19 | Fehlender Ordner: rohe Meldung | behoben | Ticket 11, 114bbfa |
| U20 | Nur Ziehen oder Rechtsklick | teilweise | Ticket 13, fa0e468: Explorer-Ziehen aufs Terminal mit echtem `claude` ungeprüft, wartet auf Luis. |
| U21 | Datei-Vorschau ohne nächste Schritte | behoben | Ticket 13, fa0e468 |
| U22 | Gestaltungs-Werte driften | behoben | Ticket 17, 136b4e5, 8287a08 |
| U23 | Englische Texte holprig | behoben | Ticket 17, 136b4e5 |
| U24 | Zeitangaben lang und absolut | behoben | Ticket 10, f085189 |
| U25 | Barrierefreiheit: 11 px, `forced-colors` | teilweise | Ticket 17, 136b4e5: echter Windows-Kontrastmodus ungeprüft, nur nachgestellt; Luis soll prüfen. |
| Q1 | `node-pty` installiert 1.1.0 statt Beta | behoben | Ticket 01, 408705c |
| Q2 | Keine Messung des ausgelieferten Stands | teilweise | Ticket 24, 92b80f4: Spalte „Nachher“ da, fünf von sieben Zielen erreicht; erste Ausgabe und Hauptschleife verfehlt, zehn Sessions mit genug Speicher wartet auf Luis. |
| Q3 | CI läuft nicht, kein `check`-Skript | teilweise | Ticket 01, 408705c: `check`/`check:full` da; GitHub Actions weiter blockiert, Besitzer muss prüfen (`testarchitektur/52`). |
| Q4 | macOS stark geändert, nie gelaufen | teilweise | Ticket 23, 4c60fac: Mac-Abschnitt in `terminal/12` neu; Lauf auf Mac steht aus (Luis). |
| Q5 | `terminal/specs/windows-terminal.md` widerspricht Stand | behoben | Ticket 23, 4c60fac |
| Q6 | Umgesetzte Tickets auf `ready-for-agent` | behoben | Ticket 23, 4c60fac, und dieser Abschluss: jedes Ticket `resolved`, `ready-for-human` mit Zeile, wer was tut, oder `ready-for-agent` mit Grund (Abschnitt 8). |
| Q7 | Kriterien ohne Beleg abgehakt | behoben | Ticket 23, 4c60fac: macOS-Zusätze gesetzt, drei i18n-Kriterien geöffnet; in 92b80f4 live geprüft und wieder abgehakt. |
| Q8 | E2E-Lücken, zeitweise roter Fall | behoben | Ticket 21, b656028, 8af17fe, 706cac6: Fälle neu, E2E dreimal hintereinander grün; der alte rote Fall trat nicht wieder auf (nicht gezielt nachgestellt). |
| Q9 | Kein Test startet die paketierte App | behoben | Ticket 22, 1f005cf (`smoke-win-package.mjs`, Teil von `check:full`) |
| Q10 | Unit-Test-Lücken bei Kernstellen | behoben | Ticket 21, b656028, 8af17fe |
| Q11 | PR 7 Entwurf mit veralteter Beschreibung | behoben | Titel und Beschreibung aus [`pr7-beschreibung.md`](feinschliff-pr7-beschreibung.md) nach Freigabe von Luis gesetzt (Feinschliff 25). |
| Q12 | README, Doku, Screenshots veraltet | teilweise | Ticket 23, 4c60fac: Texte erneuert; Screenshots neu (Feinschliff 25). Offen: Doku gegen die laufende App lesen (zitierte Texte nur per Suche im Katalog geprüft). |
| Q13 | Paket 440 MB, doppelte Pakete, Firmenname | behoben | Ticket 22, 1f005cf (380,9 MB; Listen je Plattform ersetzen sich, macOS-Liste ungeprüft) |
| Q14 | Schrift-Lizenz nicht im Paket | behoben | Ticket 22, 1f005cf |
| Q15 | Keine `.gitattributes`, gemischte Zeilenenden | behoben | Ticket 01, 408705c |
| Q16 | Zirkumflex-Bereiche bei Kernabhängigkeiten | behoben | Ticket 01, 408705c |

Wertung unsicher:

- L10: bewusst gelassen oder behoben (U7 verbessert nur den Text); Ticket sagt nur „unverändert nach F-3“.
- T13: Linie ohne Lücke gemessen, also kein Fehler; als „bewusst gelassen“ gewertet.
- T6, B9, T19, A7: andere Lösung bzw. Kriterium (macOS, Textquellen) nicht ganz deckungsgleich; als behoben gewertet.
- B5/B6: zehn-Sessions-Wert wegen Speichermangel unklar (92b80f4).
- Q8: „behoben“, obwohl der alte rote Fall nicht gezielt nachgestellt wurde.
- A16, A6: Port für PTY bzw. macOS-Bereinigung in keinem Ticket genannt; weder Commit noch Code geprüft.

## 7. Was ein Mensch prüfen muss

- **macOS** (kein Mac hier): die Liste in [`terminal/12`](../../terminal/issues/12-abnahme-auf-beiden-systemen.md) (`npm ci`, `check`, `test:e2e`, `install-app`, echte Session, Tastatur, Start aus Finder und aus einer Shell von Claude Code, Seite „claude fehlt“), dazu [`prozesse-und-zusammenbau/09`](../../prozesse-und-zusammenbau/issues/09-macos-paket-und-dev-start.md) (was im Paket liegt).
- **Windows, mit Explorer:** `Minimap.exe` per Doppelklick starten und eine Session öffnen (`prozesse-und-zusammenbau/08`); Dateien aus dem Explorer aufs Terminal ziehen (`app-rahmen/17`).
- **Deutsche Tastatur, echte 125 % und 150 %, zwei Bildschirme, Rechner ohne Cascadia Mono:** nicht geprüft; hier liefen 100 % und die Tests mit emulierten Größen.
- **Windows-Kontrastmodus:** nur nachgestellt (`app-rahmen/19`); das Umstellen ist eine Systemeinstellung.
- **Bild aus dem Snipping Tool einfügen:** `terminal/16`.
- **Ende des Punkts „braucht dich“ beim Wechsel:** Entscheidung offen (`sessions/34`).
- **Zehn Sessions mit genug Speicher:** Hauptschleife und Speicher nach zehn Minuten (`terminal/17`, `terminal/18`).
- **PR 7:** Titel und Beschreibung nach Freigabe gesetzt ([Text](feinschliff-pr7-beschreibung.md)). GitHub Actions startet weiter keine Läufe (`testarchitektur/52`); das prüft der Besitzer des Repos.

## 8. Tickets dieses Plans

`resolved`: 01 bis 08, 11, 12, 15, 16, 18, 20, 21.

`ready-for-human`, je mit einer Zeile, wer was tut: 09 (Bild aus dem Snipping Tool), 13 (Ziehen aus dem Explorer), 14 (Entscheidung zum Punkt „braucht dich“), 17 (Kontrastmodus), 19 (Test auf dem Mac), 22 (Start per Doppelklick), 24 (zehn Sessions mit genug Speicher).

`ready-for-agent` mit Erklärung unter „Comments“: 10 (die Liste „Beendet“ lässt sich im E2E nicht prüfen, weil das SDK Transkripte ohne Prompt nicht listet), 23 (PR 7 und die Bilder im README), 25 (dieser Bericht; offen bleibt nur, was oben unter 7 steht).

## 9. Nachlauf (4. Dezember 2026)

Auftrag von Luis, weitergegeben aus der Session „Windows Terminal Integration Research“: `security/02` und `07`, die offenen Prüfungen in `sessions/32` und `05`. Abschnitt 8 oben ist damit zum Teil überholt: 10, 23 und 25 sind jetzt `resolved`.

**Erledigt:**

- `security/02` (`e673938`): `terminal.attach` und `showElsewhere` nur für Sessions der eigenen Umgebung, `clipboard.writeText` nur mit Fokus, Fehler der Oberfläche höchstens 20 je Fenster und Minute, Links höchstens fünf je Fenster und zehn Sekunden. Je Punkt ein Unit-Test, der vorher scheiterte. `resolved`.
- `07` (`bd5e00f`): alle elf Punkte, Punkt 6 zuerst (`runClaude` wiederholt nur, wenn `claude` gar nicht startete). Punkt 9: Der Helfer startet nach drei gescheiterten Starts von Terminals neu; der Text für eine Meldung bei node-pty steht im Ticket, gesendet ist nichts. Punkt 3 hat keinen Test, der vorher scheitert (keine Testumgebung für Komponenten, Grund im Ticket). Punkt 11 mit `npm run screenshots` geprüft: Im Fuß der Bilder steht `C:\Projekte\Nordlicht`. `resolved`.
- `sessions/32` (`df98f5f`, `3d53f0c`): Die Liste „Beendet“ nennt unbenannte Sessions wie Kachel und Vollbild. Unit-Test und Prüfung des Quelltexts, live mit echtem `claude` geprüft, Bilder `assets/feinschliff/abschluss/nachlauf-10-*.png`. `resolved`.
- `05` (`6a2a817`): Die E2E-Suite schreibt mit `MINIMAP_E2E_SEEN` jeden sichtbaren Text mit. 93 von 160 zitierten Stellen der Doku kamen im vollen Lauf vor; Kontextmenü, Startseite und Rückfrage beim Beenden live im Paket gelesen; der Rest ist kein Text der Oberfläche, ein Menüpfad, nur unter macOS da oder nur in Sonderzuständen sichtbar und dann nur per Katalog belegt (Liste im Ticket). Vier Knopfnamen in `user-flows.md` und `electron-testing.md` trugen Zeichen, die die App nicht zeigt; berichtigt. `resolved`.

**Fehler unterwegs:** `df98f5f` ging gepusht hinaus, obwohl `npm run check` rot war (ein Renderer-Test las mit `node:fs`, was die Typprüfung des Renderers nicht kennt). Der Push hing nicht am Ergebnis der Prüfung. Behoben in `3d53f0c`, der Test liegt jetzt unter `tests/lint/`.

**`npm run check:full` am Ende:** grün. 115 Testdateien, 943 Unit-Tests grün, 7 übersprungen (Symlinks und `chmod` unter Windows); E2E `fake` 92, `real` 3, `sprache` 1, `englisch` 1; `build:win` mit Paketprüfung; Rauchtest: „Paket gestartet, Terminal angehängt, App beendet, kein Prozess übrig.“ Dazu `npm run screenshots` einmal grün (92 Fälle), drei der vier Bilder neu.

**Offen bleibt:**

- `prozesse-und-zusammenbau/09` (macOS-Paket, `npm run dev` neben der App) und `/04` (zehn Sessions auf 8 GB): nicht Teil dieses Auftrags.
- Meldung bei node-pty: Text in `07`, Luis entscheidet, ob er sie sendet.
- Alles aus Abschnitt 7 (Mac, Explorer, Kontrastmodus, Snipping Tool, Entscheidung „braucht dich“, zehn Sessions mit genug Speicher, GitHub Actions).
- Die Änderungen dieses Nachlaufs, die macOS treffen (Titel beim Beenden, Hinweise an die Startseite, Grenzen für Links und Fehler), liefen nicht auf einem Mac.
