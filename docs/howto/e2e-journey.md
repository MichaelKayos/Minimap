# E2E-Journey

Jeder E2E-Test der Stufe `fake` ist eine Journey unter `tests/e2e/jobs/` oder eine Eigenschaft ohne Auslöser unter `tests/e2e/eigenschaften/`. Was eine Journey ist und wann sie sich lohnt: [e2e-teststrategie.md](../e2e-teststrategie.md). Stufen, Läufer und Fehlersuche: [electron-testing.md](../electron-testing.md).

Beispiel: [`tests/e2e/jobs/05-agenten-kontext-geben/datei-auf-die-session-ziehen.e2e.mjs`](../../tests/e2e/jobs/05-agenten-kontext-geben/datei-auf-die-session-ziehen.e2e.mjs), Journey „Datei und Ordner stehen als @pfad in der Eingabe der Session, ohne Enter“ (Pilot testing/42), mit `job.md` und `ausgangslage.mjs` im selben Ordner.

## Schritte

1. **Prüfen, ob es eine Journey ist.** Nimm die vier Bedingungen unter „Was eine Journey verdient“ in der Strategie: Job, Grenze, Ergebnis, neu. Fertig, wenn du zu jeder Bedingung einen Satz hast. Fehlt einer, gehört der Test als Unit- oder Komponententest nach `tests/unit/`, und dieses Rezept endet hier.
2. **Job und Use Case finden.** Suche den Job in `tests/e2e/jobs/<NN>-<job>/job.md`, dort stehen Job-Story und Use Cases. Passt kein Use Case, ergänze ihn in `job.md` mit einer Zeile für Auslöser und Ergebnis. Passt kein Job, frage unter `## Comments` im Ticket; einen Job legst du nicht selbst an. Fertig, wenn der Use Case in `job.md` steht.
3. **Ausgangslage festlegen.** Leg fest, womit der Nutzer beginnt: Startseite oder Umgebung Nordlicht, welche Sessions, welche Dateien. Daten für alle Jobs kommen nach `tests/e2e/fixtures/fixtures.mjs` (`seedFixtures`), Daten für nur diesen Job nach `jobs/<NN>-<job>/ausgangslage.mjs`. Fertig, wenn die Journey laufen kann, ohne dass eine andere Journey vor ihr lief.
4. **Schritte aufschreiben, bevor du Code schreibst.** Schreib sie als Liste in einen Kommentar über `test(…)`: je Schritt eine Handlung des Nutzers und was er danach sieht. Der letzte Schritt prüft das Ergebnis an der Grenze, also Datei, PTY-Eingabe oder Fenster. Fertig, wenn jeder Schritt ein sichtbares Ergebnis hat und es höchstens zwölf sind. Mehr als zwölf heißt, der Use Case ist zu groß; teile ihn in `job.md`.
5. **Journey schreiben.** Sie liegt in `tests/e2e/jobs/<NN>-<job>/<use-case>.e2e.mjs`. Je Use Case gibt es ein `test.describe('<Job> › <Use Case>')`, je Journey ein `test(…)`, benannt nach dem Ergebnis, und je Schritt aus 4 ein `test.step(…)` mit mindestens einem `expect`. Neben dem Hauptweg gibt es höchstens drei Abzweige je Use Case, und nur solche über eine andere Grenze. Werkzeuge stehen unter „Werkzeuge“. Fertig, wenn Code und Schrittliste aus 4 Schritt für Schritt übereinstimmen und `npm run lint` keine Regel für `tests/e2e/jobs/**` meldet.
6. **Aufräumen.** Was die Journey auf der Platte ändert (Dateien, `agents.json`, Transkripte, Einstellungen), setzt `afterEach` auf den Ausgangsstand aus der Quelle zurück, nicht auf einen beim Start gelesenen Stand; die Hilfen dafür stehen in `tests/e2e/support/start-state.mjs`. Fertig, wenn `MINIMAP_E2E_GREP='<Job> › <Use Case>' npm run test:e2e -- --stage=fake` grün läuft, auch ohne unerwartete Fehler im Protokoll. Dabei laufen alle Journeys des Use Case nacheinander in einem Profil, und Zustand, der liegen bleibt, fällt bei der nächsten Journey auf. Jeder Aufruf von `run.mjs` beginnt mit frischem Profil, darum prüfen zwei getrennte Läufe das Aufräumen nicht.
7. **Rot sehen.** Nimm die Wirkung im Produkt kurz zurück (eine Zeile auskommentieren) und prüfe, dass die Journey an dem Schritt scheitert, der diese Wirkung prüft. Danach stellst du die Zeile wieder her. Fertig, wenn du den scheiternden Schritt nennen kannst und `git status` unter `src/` nichts zeigt.
8. **`job.md` nachführen.** Trag die Journey unter ihrem Use Case ein, mit ihrem Titel. Fertig, wenn `job.md` jede Journey des Ordners nennt.

## Werkzeuge

- **Finden:** `byRole(rolle, name)` und sichtbarer Text (`find('button=Speichern')`) aus `tests/e2e/support/harness.mjs`. CSS-Klassen und XPath sind nur erlaubt, wo es keinen zugänglichen Namen gibt, und dann mit dem Kommentar `// ohne Namen: <warum>`. Texte stammen aus dem deutschen Katalog (`src/shared/i18n/de/`), denn `run.mjs` setzt `MINIMAP_LANGUAGE=de`.
- **Warten:** `expect(…)` (bis 10 s) und `waitUntil(…)` auf einen Zustand. `pause` nur mit einem Kommentar darüber, warum kein Zustand zum Warten taugt.
- **Wege durch die App** (Kachel öffnen, zurück ins Raster): `tests/e2e/support/shared.mjs`. Ein Weg, den zwei Jobs brauchen, gehört dorthin.
- **Terminal lesen und schreiben** (Ausgabe am Eingang des Renderers, Puffer als Text, Scrollstand, Auswahl, Lage eines Textes): `tests/e2e/support/terminal-text.mjs`, je Aufruf mit dem Selektor des Terminals.
- **Hauptprozess** (Menü, Kontextmenü, Dialoge des Systems, Zwischenablage, Fenster): `host.*` aus `tests/e2e/support/driver.mjs`. Fehlt ein Aufruf, bekommt der Treiber einen benannten dazu: die Funktion in `driver.mjs`, ihr Typ in `host.d.ts`. Ein Ticket, das `driver.mjs`, `shared.mjs` oder `fixtures.mjs` ändert, nennt das unter `## Comments`.
- **Zwischenablage:** `holdClipboard()` aus `tests/e2e/support/clipboard.mjs` in jeder Journey, die sie liest oder schreibt. Die Sperre gilt für alle parallelen Teile und endet mit dem Fall (`atTestEnd` in `harness.mjs`).
- **Tray:** Die E2E-App hat keinen Tray, darum schließt Schließen ein Fenster wie ohne Tray (ADR 0025, app-rahmen/81). Eine Journey mit Tray startet die App in `beforeAll` mit `restartApp({ env: { MINIMAP_E2E_TRAY: '1' } })` neu, bedient den Tray über `host.tray` und startet sie in `afterAll` ohne ihn neu (Vorbild `tests/e2e/jobs/12-nichts-verlieren/schliessen-verbirgt-das-fenster.e2e.mjs`).
- **Fehler im Protokoll:** Ein Fehler des Hauptprozesses oder der Oberfläche lässt die Journey scheitern (testarchitektur/75). Löst sie einen absichtlich aus, etwa einen scheiternden Papierkorb, erwartet sie ihn am Anfang des Falls mit `expectMainError({ operation: 'In den Papierkorb', message: /EACCES/ })` oder `expectRendererError({ message: /404/ })` aus `tests/e2e/support/logged-errors.mjs`, mit einem Kommentar `// Gewollt: …`. Ein Fehler, der nur manchmal kommt, bekommt `allowMainError({ …, reason })`. Ein ungewollter Fehler wird behoben, nicht erwartet.
- **README-Bild:** `readmeShot(name)` in dem Schritt, der die Ansicht zeigt.
- **Instabil:** `test.fixme` mit Ticketnummer im Kommentar darüber. Erneute Versuche (Retries) gibt es nicht.

## Dateien

Es sind 2 Dateien (Journey in einer vorhandenen Use-Case-Datei, dazu `job.md`) bis 6 (neue Use-Case-Datei, `job.md`, `ausgangslage.mjs` oder `fixtures.mjs`, Weg in `shared.mjs`, Treiber und Typ).

Vor dem Commit: `npm run format`, `npm run lint`, `npm run typecheck`.
