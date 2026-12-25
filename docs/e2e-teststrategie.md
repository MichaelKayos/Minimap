# E2E-Teststrategie: Jobs, Use Cases, Journeys

Stand: 16. Dezember 2026. Beschreibt den Ist-Zustand der Suite. Die Gründe stehen in [ADR 0022](adr/0022-e2e-prueft-journeys-nach-jobs.md). Neue Journeys schreibt man nach dem Rezept [E2E-Journey](howto/e2e-journey.md); Stufen, Läufer und Fehlersuche stehen in [electron-testing.md](electron-testing.md).

## Ziel

Die E2E-Suite prüft, ob Minimap die Aufgaben seiner Nutzer erledigt. Sie testet ganze Wege durch die App, so wie ein Entwickler sie geht, mit echten Fenstern, Preload, IPC, Dateisystem, Terminal und Fokus. Dabei beantwortet sie zwei Fragen:

1. **Funktion:** Kommt der Nutzer vom Auslöser zu dem Ergebnis, das er wollte?
2. **Integration:** Spielen Oberfläche, Vertrag, Hauptprozess, Ports und Betriebssystem dabei zusammen?

Die Abdeckung des Codes (Coverage, CRAP, Mutationen) bleibt Sache der Unit- und Komponententests (`npm test`, [ADR 0010](adr/0010-komponententests-mit-happy-dom.md)). E2E misst keine Coverage und gleicht fehlende Coverage nicht aus ([ADR 0022](adr/0022-e2e-prueft-journeys-nach-jobs.md)).

## Begriffe

| Begriff | Was es ist | Im Code |
| --- | --- | --- |
| **Job** (Job to be done) | Eine Aufgabe, für die ein Entwickler Minimap einsetzt. Sie steht als Job-Story da: „Wenn …, will ich …, damit …“. Ein Job hängt nicht an Ansichten oder Tickets. | ein Ordner `tests/e2e/jobs/<NN>-<job>/` mit `job.md` |
| **Use Case** | Ein abgegrenzter Weg, den Job zu erledigen, mit Auslöser und Ergebnis. | eine Datei `<use-case>.e2e.mjs`, ein `test.describe('<Job> › <Use Case>')` |
| **Journey** | Ein Durchlauf eines Use Case mit fester Ausgangslage, vom Auslöser bis zum sichtbaren Ergebnis. | ein `test(…)`, benannt nach dem Ergebnis |
| **Schritt** | Eine Handlung des Nutzers und das, was er danach sieht. | ein `test.step(…)` mit mindestens einem `expect` |

Die Stufen (`fake`, `real`, `sprache`, `englisch`) bilden eine zweite, unabhängige Achse. Sie sagen, *womit* eine Journey läuft (ersetzte oder echte Plattform, Sprache), nicht *was* sie prüft. Die Begriffe stehen auch im [Glossar](../GLOSSARY.md) unter „Für Entwickler“.

## Was eine Journey verdient

Ein Ablauf wird zur Journey, wenn alle vier Bedingungen gelten:

1. **Job:** Er gehört zu einem Job aus dem Katalog und beginnt bei einem Auslöser, den ein Nutzer setzt: Klick, Taste, Menü, Ziehen, eine Datei von außen oder eine Session von außen.
2. **Grenze:** Er überquert mindestens eine Grenze, die Unit- und Komponententests nicht erreichen: Fenster und Fokus, Preload und IPC, Dateisystem und Dateiwächter, PTY, Menüs und Dialoge des Systems, Neustart.
3. **Ergebnis:** Er endet bei einem Ergebnis, das der Nutzer wahrnimmt: Text oder Zustand im Fenster, eine Datei auf der Platte, Eingabe in der PTY, ein Fenster mehr oder weniger.
4. **Neu:** Keine andere Journey prüft dieselben Grenzen auf demselben Weg.

Alles andere gehört eine Ebene tiefer. Varianten, Grenzwerte, Fehlertexte, Sortierungen und Zustandslogik prüfen Unit-Tests. Darstellung und Bedienung einer Ansicht prüfen Komponententests. Ein Fehlerfall wird nur dann zur Journey, wenn der Fehler selbst über eine Grenze kommt, etwa bei einer schreibgeschützten Datei oder einem scheiternden `claude attach`.

## Aufbau einer Journey

- **Größe:** Je Use Case gibt es eine Journey für den Hauptweg. Dazu kommen höchstens drei Abzweige, und nur solche, die eine andere Grenze überqueren. Eine Journey hat höchstens zwölf Schritte und 120 s Zeit (`test.setTimeout`). Braucht sie mehr, ist der Use Case zu groß geschnitten.
- **Titel:** Der `describe` heißt `<Job> › <Use Case>`. Eine Journey heißt nach ihrem sichtbaren Ergebnis, etwa „Wartende Session steht vorn und öffnet sich im Vollbild“. Die Job-Story in Ich-Form steht in `job.md` und im Katalog unten, nicht im Titel. Mit `MINIMAP_E2E_GREP=<Job>` laufen alle Journeys eines Jobs.
- **Ausgangslage:** Jede Journey stellt ihre Ausgangslage selbst her und baut auf keine andere Journey. Die Schritte innerhalb einer Journey bauen aufeinander auf. Alle Journeys einer Stufe teilen eine App und ein Profil. Das Beispielprojekt Nordlicht (`seedFixtures`) gilt für alle. Was ein Job darüber hinaus braucht (Worktrees, Chats, Tickets), legt `jobs/<NN>-<job>/ausgangslage.mjs` in `beforeAll` an und stellt es in `afterAll` zurück. Was eine Journey auf der Platte ändert, stellt ihr `afterEach` wieder her. Nach einem gescheiterten Fall setzt das Gerüst zusätzlich das Testprofil auf den angelegten Stand zurück (testarchitektur/96).
- **Schritte in Nutzersprache:** Der Titel eines Schritts sagt, was der Nutzer tut („Ticket in die Spalte *In Arbeit* ziehen“). Sein `expect` sagt, was der Nutzer danach sieht. Kein Schritt ist ohne `expect`.
- **Nutzersicht beim Finden:** Elemente findet die Journey mit `byRole(rolle, name)` aus `tests/e2e/support/harness.mjs` (auf Playwrights `getByRole` aufgesetzt) oder über sichtbaren Text aus dem deutschen Katalog. CSS-Klassen, IDs und XPath sind nur erlaubt, wo es keinen zugänglichen Namen gibt, und dann mit dem Kommentar `// ohne Namen: <warum>` direkt darüber. Die ESLint-Regel `e2e/named-selectors` prüft das in `tests/e2e/jobs/**` für einen festen Selektor-Text als erstes Argument von `find`, `findAll` und der Methoden `querySelector`, `querySelectorAll`, `locator` und `closest`; einen Selektor aus einer Variablen, andere Aufrufe, `tests/e2e/support/` und die Eigenschaften prüft sie nicht.
- **Ergebnis an der Grenze prüfen:** Gibt es eine Wirkung jenseits des Bildschirms, prüft sie der letzte Schritt: Inhalt der Datei, Eingabe in der PTY (Mitschrift des nachgebauten `attach`), Zahl der Fenster.
- **Hauptprozess nur über den Treiber:** `host.*` aus `tests/e2e/support/driver.mjs` (testing/15, testing/23).
- **README-Bilder:** Die Journeys, die durch die gezeigte Ansicht laufen, machen sie mit `readmeShot(name)`. Die Hilfe wirkt nur mit `MINIMAP_E2E_SCREENSHOTS`.

## Job-Katalog

Der Katalog ist aus [PRODUCT.md](../PRODUCT.md) („Product Purpose“, „Operating Context“) und [user-flows.md](user-flows.md) abgeleitet. Jeder Job hat einen Ordner `tests/e2e/jobs/<NN>-<job>/`; seine `job.md` nennt Ausgangslage, Use Cases und Journeys mit Titel. Die Spalte „Use Cases“ fasst sie knapp zusammen.

| Nr. | Job | Job-Story | Use Cases |
| --- | --- | --- | --- |
| [01](../tests/e2e/jobs/01-projekt-aufnehmen/job.md) | Projekt aufnehmen | Wenn ich an einem Projekt arbeiten will, will ich es in Minimap öffnen und einrichten, damit ich Dateien, Sessions und Backlog an einem Ort habe. | Ordner öffnen; Projekt einrichten; Claude Code nachinstallieren; offene Umgebung nach vorn holen; Sandbox-Projekt anlegen; Sandbox-Projekte nach einem Absturz; Sandbox-Projekt löschen |
| [02](../tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/job.md) | Sehen, wo ich gebraucht werde | Wenn mehrere Sessions laufen, will ich auf einen Blick sehen, welche mich braucht, damit ich dort weitermache. | im Raster sehen, welche Session mich braucht; Subagents verfolgen; über den Session-Baum springen; beendete Session nachlesen; beendete Session fortsetzen; Sessions filtern; eine Session in einem neuen Chat fortsetzen |
| [03](../tests/e2e/jobs/03-mit-einer-session-arbeiten/job.md) | Mit einer Session arbeiten | Wenn ich einem Agenten etwas sagen will, will ich seine Session öffnen und tippen, damit er weiterarbeitet. | neue Session starten; öffnen und tippen; Ausgabe lesen und kopieren; Anhängen scheitert; umbenennen; beenden; Links aus der Ausgabe; Beenden scheitert; beim Vorführen auf der App zeichnen |
| [04](../tests/e2e/jobs/04-projektdateien-lesen-und-aendern/job.md) | Projektdateien lesen und ändern | Wenn ich Code oder Specs prüfen will, will ich Dateien sehen und kleine Änderungen speichern, ohne fremde Änderungen zu überschreiben. | Datei ansehen; ändern und speichern; Canvas bearbeiten; Dateien löschen; fremde Inhalte ansehen; im Standardprogramm öffnen; Diagramm als Story lesen |
| [05](../tests/e2e/jobs/05-agenten-kontext-geben/job.md) | Agenten Kontext geben | Wenn ein Agent eine Datei kennen soll, will ich sie ihm übergeben, ohne den Pfad zu tippen. | Datei auf die Session ziehen; über das Menü einfügen; neue Session mit Datei; Pfad an eine Shell; Ansicht an einen fremden Agenten geben; sich vom Agenten etwas zeigen lassen |
| [06](../tests/e2e/jobs/06-nebeneinander-arbeiten/job.md) | Nebeneinander arbeiten | Wenn ich zwei Dinge zugleich brauche, will ich sie nebeneinander öffnen und die Anordnung behalten. | Datei neben ein Terminal; Session oder Terminal daneben; Felder teilen und verschieben; Anordnung behalten; frühere Anordnung zurückholen; als Vorlage und Ansicht speichern; im losen Tab nachsehen; zwischen Workspace-Tabs wechseln |
| [07](../tests/e2e/jobs/07-backlog-steuern/job.md) | Backlog steuern | Wenn ich Arbeit planen und verteilen will, will ich Features und Tickets anlegen, verschieben und daran Sessions starten. | Backlog überblicken; Feature anlegen; Ticket anlegen; durch die Spalten bewegen; Datei anhängen; Session am Ticket starten; Workflow einrichten; Ticket aus dem Session-Baum öffnen; Tickets ohne Klick starten lassen; Anforderungen importieren; Kosten überblicken; Backlog ordnen; Features dem Autopilot geben; Release anlegen; Backlog aus Azure DevOps abrufen |
| [08](../tests/e2e/jobs/08-parallel-in-worktrees-arbeiten/job.md) | Parallel in Worktrees arbeiten | Wenn mehrere Agenten gleichzeitig ändern, will ich jedem einen eigenen Worktree geben und ihn danach aufräumen. | Session im eigenen Worktree; sehen, wie weit er ist; zusammenführen lassen; Tickets aus Worktrees im Board; aufräumen |
| [09](../tests/e2e/jobs/09-agenten-koordinieren/job.md) | Agenten koordinieren | Wenn Agenten aufeinander warten, will ich ihre Nachrichten sehen und beantworten. | Nachrichten lesen; Chat beginnen; Chat abschließen; Fragen beantworten; Frage vertagen; Agent antworten lassen; Arbeit weitergeben; dem Autopilot antworten; Agenten einrichten |
| [10](../tests/e2e/jobs/10-etwas-finden/job.md) | Etwas finden | Wenn ich weiß, was ich suche, aber nicht wo, will ich es mit einer Suche öffnen. | Datei nach Namen öffnen; Session suchen; über die Lupe öffnen; Text in Dateien und Chats finden |
| [11](../tests/e2e/jobs/11-eine-shell-nutzen/job.md) | Eine Shell nutzen | Wenn ich selbst einen Befehl ausführen will, will ich eine Shell im Projekt öffnen. | Shell öffnen; beenden; übersteht das Neuladen; laufendes Programm nicht verlieren; Ausgabe nutzen |
| [12](../tests/e2e/jobs/12-nichts-verlieren/job.md) | Nichts verlieren | Wenn ich ein Fenster oder die App schließe, will ich, dass laufende Arbeit und ungespeicherte Änderungen erhalten bleiben. | Ungespeichertes beim Schließen; beenden, während Sessions laufen; eben beendete Session zurückholen; beenden mit Sandbox-Projekten; Whiteboard mit Ungespeichertem schließen; Whiteboard einer Seite über einen Neustart |
| [13](../tests/e2e/jobs/13-aenderungen-nachvollziehen/job.md) | Änderungen nachvollziehen | Wenn Agenten etwas geändert haben, will ich sehen, was sich geändert hat und von wem, damit ich es prüfen kann. | Sehen, was sich geändert hat (Git-Leiste); einen Commit prüfen |
| [14](../tests/e2e/jobs/14-ablaeufe-fuer-agenten-entwerfen/job.md) | Abläufe für Agenten entwerfen | Wenn Agenten eine Arbeit immer gleich erledigen sollen, will ich den Ablauf einmal entwerfen, durchspielen und freigeben, damit jeder Lauf ihm folgt. | Ablauf entwerfen und durchspielen; Ablauf freigeben und ausführen; Ablauf als Skill speichern; Ablauf startet auf einen Commit; Autopilot einrichten; Feature Vorrang geben; Vorschlag einschalten |
| [15](../tests/e2e/jobs/15-tastenkuerzel-nachschlagen/job.md) | Tastenkürzel nachschlagen | Wenn ich nicht weiß, wie ich etwas mit der Tastatur erreiche, will ich die Kürzel dort nachsehen, wo ich gerade bin. | Die Übersicht öffnen, wo ich gerade bin (auch aus dem Terminal) |
| [16](../tests/e2e/jobs/16-minimap-einstellen/job.md) | Minimap einstellen | Wenn Minimap anders arbeiten soll, als es vorgibt, will ich die Einstellungen an einer Stelle finden und ändern, damit die Änderung überall gilt, wo sie wirkt. | Einstellungen öffnen und ändern (Gliederung, Automatisch speichern); die Vorgabe des Anbieters ändern; ein Konto hinzufügen; ein Konto an- und abmelden; die Leiste anpassen |
| [17](../tests/e2e/jobs/17-produkte-im-studio-entwickeln/job.md) | Produkte im Studio entwickeln | Wenn ich eine Produktidee prüfen will, will ich sie im Studio mit Interviews, Forschungsnotizen und Personas bis zur spielbaren Version entwickeln, damit ich auf Belegen aufbaue statt auf Vermutungen. | Idee zur spielbaren Version entwickeln; Ideation-Interview führen; Forschung lokal sammeln; Erkenntnis und Interviewzitat ins Feedback übernehmen; Persona anlegen und bearbeiten; Notizen Personas zuordnen; Persona-Versionen vergleichen; Quellen je Persona-Version bewerten |
| [18](../tests/e2e/jobs/18-vom-handy-weiterarbeiten/job.md) | Vom Handy aus weiterarbeiten | Wenn ich nicht am Rechner sitze, will ich meine Sessions vom Handy aus lesen und neue beginnen, damit die Arbeit weitergeht, ohne dass ich die Hoheit über den Rechner abgebe. | Eine Session vom Handy starten (koppeln, Recht, Entzug); eine fremde Session fortsetzen |

**Schutz** ist kein eigener Job, sondern eine Eigenschaft der Wege. Dass Links und Programme aus dem Projekt nachfragen und die HTML-Vorschau abgeschottet ist, prüfen Journeys in den Jobs 03 und 04.

## Was keine Journey ist

| Art | Ort | Läuft |
| --- | --- | --- |
| **Eigenschaften:** Prüfungen mit echtem Electron, aber ohne Auslöser durch den Nutzer: erstes Fenster, Last (zehn und zwanzig Kacheln, 5 MB Ausgabe, Shell unter Last), Maße des Workflow-Boards im echten Fenster, Schema `app://` mit CSP und Rechten, Diagnose und Startprotokoll, Bericht nach einem Absturz, „weniger Bewegung“, der MCP-Endpunkt mit der App und ein MCP-Client über HTTP. Je Eigenschaft eine Datei, die oben sagt, was sie prüft | `tests/e2e/eigenschaften/` | Stufe `fake`, bei jedem Pull Request |
| Echte Plattform, echte PTY | `tests/e2e/real/start.e2e.mjs`, eine Datei; Titel `<Job> › <Use Case>` und Schritte nach dieser Strategie | Stufe `real` |
| Sprache über einen Neustart, englische Oberfläche | `tests/e2e/sprache/` | Stufen `sprache`, `englisch` |
| Messungen (Latenz, Inbox-Last) | `tests/e2e/messen/` | auf Verlangen |
| Vertragsprüfung (`checkOutgoing`) | `tests/e2e/run.mjs` | unter jeder Stufe |

Nach `eigenschaften/` kommt nur, was keinen Auslöser durch den Nutzer hat. Alles mit Auslöser ist eine Journey oder gehört nach unten.

## Plattformverhalten

Journeys und Eigenschaften prüfen kein Verhalten, das nur unter einem System gilt, und fragen das System nicht ab (`isMac`, `isWindows`, `process.platform`; die ESLint-Regel `e2e/no-platform-checks` prüft das in `tests/e2e/jobs/**` und `tests/e2e/eigenschaften/**`). Was nur unter Windows oder macOS gilt (Kürzel aus dem Terminal, Einfügen aus der Zwischenablage, die Beenden-Rückfrage, das Quoting für die Shell, Zeichner und Tastenbelegung), prüfen Unit-, Komponenten- und PTY-Tests im Job „Plattform“ der CI unter macOS und Windows ([ADR 0023](adr/0023-e2e-in-pull-requests-nur-unter-linux.md), infrastructure/22, testing/64). Die Journeys laufen bei jedem Pull Request unter Linux und nachts unter macOS und Windows, auf jedem System dieselben Fälle ohne übersprungene. Was der Treiber je System anders tun muss, damit eine Journey gleich lautet (Kürzeltaste, Kopieren im Terminal, Taste der Kürzelübersicht, Bestätigen der Beenden-Rückfrage, Quoting, Befehl zum Installieren, Ordner festhalten, Schlüssel von Ordnern), steht unter `tests/e2e/support/` (`system.mjs`, `folders.mjs`) mit neutralem Namen; auch die Namen der Schritte verzweigen nicht.

## Ersatzteile und Grenzen

Die Stufe `fake` ersetzt Plattform und Claude Code (`tests/fakes/`, `tests/e2e/fixtures/`). Echt sind Fenster, Preload, IPC, Vertrag, Dateisystem, Dateiwächter und das Agent SDK über die synthetischen Sessions. Baut das Ergebnis einer Journey auf andere als die üblichen Ersatzteile, nennt ein Kommentar über `test(…)` sie, etwa „Eingabe kommt im nachgebauten `attach` an“. Was nur mit echtem `claude` oder echter PTY prüfbar ist, gehört in die Stufe `real`.

## Laufzeit und Stabilität

- Gewartet wird auf einen Zustand mit `expect(…)` (bis 10 s) und `waitUntil(…)`. In Journeys und Eigenschaften steht `pause` nur mit einem Kommentar darüber, warum kein Zustand zum Warten taugt; die Messungen unter `tests/e2e/messen/` takten ihre Eingaben mit `pause`.
- Fehler im Protokoll lassen den Fall scheitern (testarchitektur/75): Das Gerüst sammelt je Fall die Fehler des Hauptprozesses (Zeilen seines Loggers mit `level: "error"`) und der Oberfläche (Konsolenfehler und `pageerror` der App-Seiten unter `app://`). Einen Fehler, den der Fall absichtlich auslöst, erwartet er mit `expectMainError({ operation, message })` oder `expectRendererError({ message })` aus `tests/e2e/support/logged-errors.mjs`; ein unerwarteter Fehler lässt einen sonst grünen Fall am Ende scheitern, mit Trace und Bild, und die Meldung nennt die Fehler. Eine Erwartung, die nicht eintritt, lässt ihn ebenso scheitern, damit sie nicht veraltet. Was nur manchmal oder nur auf einem System kommt, erlaubt `allowMainError` mit `reason` (bei einem offenen Befund mit Ticket). Nicht gezählt werden Meldungen fremder Inhalte (HTML-Vorschau, Gäste des Studios) und was Electron oder Bibliotheken selbst auf die Konsole schreiben. Bei laufendem Trace (testarchitektur/73) zählt auch die CSP-Sperre nicht, die das Abholen von `blob:`-Adressen für die DOM-Bilder des Trace auslöst. Fehler zwischen zwei Fällen (Start der App, `beforeAll`) zählen zum nächsten Fall, der läuft: Ein übersprungener Fall (`test.fixme` oder `test.skip` zur Laufzeit) urteilt nicht, er meldet seine eigenen Fehler nur und bleibt in Quarantäne. Solange die Ausgangslage „claude fehlt“ besteht, ist der Fehler der ersten Abfrage der Sessions (`spawn claude ENOENT`) erlaubt. Stellt ein `beforeAll` `claude` wieder her, wartet das Gerüst vor dem Fall das Ende dieser Abfrage ab; der Fall darf dann nur ihren Fehler aus der Pause haben, derselbe Fehler im Fall selbst lässt ihn scheitern. `MINIMAP_E2E_ERRORS=warn` meldet nur, für den Übergang. Die Logik steht in `scripts/lib/e2e-log-errors.mjs`.
- `retries: 0` bleibt: Ein Fall, der erst beim zweiten Versuch besteht, ist ein Befund. Die CI wiederholt rote Fälle einzeln nur, um ihren Trace aufzuzeichnen; der Lauf bleibt rot (testarchitektur/73, [electron-testing.md, „Fehler eingrenzen“](electron-testing.md#fehler-eingrenzen)). Ob ein Fall wackelt, misst der nächtliche Flake-Lauf (`.github/workflows/flakes.yml`, testing/62); seine Flake-Liste je Fall (Läufe, Fehler, erste Meldung) steht in der Zusammenfassung des Laufs und im Artefakt `flakes-<system>` ([electron-testing.md, „Flakes und Quarantäne“](electron-testing.md#flakes-und-quarantäne)).
- Quarantäne: Eine Journey oder Eigenschaft, die in zehn Durchgängen ihres Systems mindestens zweimal scheitert, bekommt ein Ursachen-Ticket mit Fehlerbild, System und Häufigkeit und kommt in `test.fixme`, mit der Ticketnummer (`<bereich>/<NN>`, Bereich ein Ordner unter `.scratch/`) im Kommentar darüber. Die ESLint-Regel `e2e/fixme-with-ticket` prüft die Nummer in `tests/e2e/**`. Ist die Ursache behoben, nimmt das Ticket den Fall aus `test.fixme`; der nächste Flake-Lauf bestätigt das.
- Budget: Die Stufe `fake` dauert je System und Shard höchstens 10 % länger als der Grundwert. Grundwert (testing/41, gemessen mit der Suite vor dem Umzug): Dauer des Schritts „Prüfe Electron und erzeuge README-Screenshots“ (`run.mjs --screenshots --shard=<i>/3`, also die Stufe `fake` ohne Bau und Installation) im Workflow `electron-e2e.yml`, Median aus den fünf letzten grünen Läufen vom 14. Dezember 2026 (49238666390, 49241850013, 49248967691, 49255943532, 49274939481). Auf `main` gab es keinen grünen Lauf, der Workflow läuft dort nur von Hand; gemessen sind darum Läufe aus Pull Requests gegen `main`. Die Nachmessung nach dem Umzug (testing/55) steht aus, bis die Suite in CI läuft; ihre Werte kommen ins Ticket und hierher.

  | System | Teil 1/3 | Teil 2/3 | Teil 3/3 |
  | --- | --- | --- | --- |
  | Windows | 4,5 min | 3,1 min | 3,1 min |
  | macOS | 4,9 min | 3,2 min | 3,8 min |

## Mechanik

- **Specs:** `fakeSpecs` in `tests/e2e/playwright.config.mjs` findet `jobs/**/*.e2e.mjs` und `eigenschaften/*.e2e.mjs`; `stageSpecs` in `scripts/lib/e2e-plan.mjs` liest dieselben Ordner für `--files`, `--kern` und `--affected`. Playwright fährt sie alphabetisch nach Pfad, die Eigenschaften zuerst.
- **Hilfen:** unter `tests/e2e/support/` (Gerüst, Treiber, Rahmen Nordlicht, Wege durch die App, Terminal lesen und schreiben); was nur ein Job braucht, in seiner `ausgangslage.mjs`.
- **Rahmen:** `nordlicht()` bleibt um jede Datei; die Titel darunter sind `<Job> › <Use Case>`.
- **Zeit:** 120 s je Journey, 45 s je Eigenschaft (`minimapTest` in `tests/e2e/support/harness.mjs`).
- **Fallliste (testarchitektur/69):** Vor jeder Stufe fragt `tests/e2e/run.mjs` Playwright mit demselben Befehl und derselben Umgebung, nur mit `--list --reporter=json`, welche Fälle die Auswahl enthält (Stufe, Teil aus `--shard` oder `--part`, `--files`, `--kern`, `--affected`, `MINIMAP_E2E_GREP`). Danach muss jeder gelistete Fall bestanden sein: Fehlt einer im Bericht, lief er nicht (etwa nach gescheitertem `beforeAll` seiner Datei), ist er übersprungen (`test.skip`, deklariert oder zur Laufzeit) oder gescheitert, scheitert der Lauf, ebenso bei leerer Liste, bei einem Fehler außerhalb der Fälle (`errors` im Bericht, etwa beim Abbau des Workers), bei einer Abweichung vom Vertrag und bei einem Bericht, der nicht zum Schema passt. Nur ein Fall in `test.fixme` (Quarantäne mit Ticket, siehe oben) zählt nicht; die Ausgabe nennt ihn. Eine Zahl zum Nachziehen gibt es nicht mehr. Der Vergleich steht in `scripts/lib/e2e-expected.mjs`; Liste und Urteil legt `run.mjs` als `<stufe>[-<teil>]-list.json` und `-verdict.json` zu den Protokollen. Ein Fall, den es auf einem System nicht gibt, trägt ein Tag statt `test.skip`: `@nur-windows` nimmt `playwright.config.mjs` außerhalb von Windows mit `grepInvert` aus der Auswahl.
- **CI:** die ganze Stufe in drei Teilen je System (`--shard=<i>/3`); ein Entwurf fährt unter Linux nur die betroffenen Specs in ein bis drei Teilen (`--files=<Auswahl> --shard=<i>/<n>`, `testarchitektur/65`). Jeder Teil prüft gegen die Fallliste seines Teils.
- **Was geprüft wird:** steht je Job in seiner `job.md` und je Eigenschaft im Kopf ihrer Datei, nicht mehr als Fließtext in `electron-testing.md`.

## Herkunft

Bis Dezember 2026 lagen die Fälle der Stufe `fake` nach Ansichten und Tickets unter `tests/e2e/fake/`. testing/41–55 haben jeden Fall einer Journey zugeordnet, nach unten in einen Unit- oder Komponententest gezogen oder gestrichen; die Zuordnung steht als Tabelle im Ticket des jeweiligen Jobs. `tests/e2e/fake/` und das Rezept „E2E-Fall“ gibt es nicht mehr ([ADR 0022](adr/0022-e2e-prueft-journeys-nach-jobs.md)).
