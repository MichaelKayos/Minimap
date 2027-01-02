# 105: Nur der Session-Dienst schreibt ins Register

**What to build:** Ein Session-Dienst im Kern besitzt das Register. Terminals, native Sessions, Schreibrecht und Listen der Anbieter melden ihm, was sie sehen; niemand sonst ändert einen Eintrag.

**Type:** task

**Blocked by:** 79, 102, 103, always-on-agents/30

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5, [Paket 20](../../architecture/pakete/20-session-kern-zielbild.md) Schritt 2 · Entscheidungen 368, 369, 381

**Anforderungen:** A9, A24, A25

Heute rufen sieben Dateien die Methoden des Registers selbst (Liste in 103). Dieses Ticket führt den Dienst ein und lenkt das Schreiben um, ohne eine Session anders zu starten. Schnittstelle, Zustände und Sperre beschreibt der Entwurf [Session-Dienst](../../architecture/specs/session-dienst.md). Der Dienst (`src/main/sessions/session-service.ts`) hat drei getrennte Sichten: Aufträge, Meldungen und Lesen. Eine Meldung nennt, was gesehen wurde, nie den Zustand; was im Eintrag steht, entscheidet der Dienst. Gebaut wird er einmal in `src/main/app/phases/providers.ts`.

Heute schreibt `flush` in `session-register.ts` erst im nächsten Microtask und protokolliert einen Fehler nur. Ab diesem Ticket gibt es eine Stelle für das Schreibrecht, gleich wer startet; die alten Startwege bleiben bis 106 und 107 und melden nur noch.

`nextAccess` bleibt der Schiedsrichter im Weg der Terminals (`src/main/sessions/CLAUDE.md`), `createSessionOwnership` vergibt weiter den Zaun, jetzt als Teil des Dienstes.

## Abnahmekriterien

- [ ] Außerhalb des Dienstes ändert niemand das Register: Die Liste der Schreiber aus 103 ist leer bis auf den Dienst. Andere Module bekommen nur `get`, `snapshot` und `subscribe`.
  - Prüfung: critical · Regeltest aus 103; Typecheck mit einer nur lesenden Sicht · manual
- [ ] Das Schreibrecht verhält sich wie vorher: höchstens ein Schreiber, steigender Zaun, gesperrt bei `unclear` und `unreconciled`, auch wenn der Schreiber vor dem Eintrag kommt (`pendingWriters`).
  - Prüfung: critical · `fixtures/session-access/cases.json` und die Tests von `ownership.ts` laufen unverändert · manual
- [ ] Zwei Meldungen zum selben Start ergeben in jeder Reihenfolge denselben Eintrag, etwa das Ende der PTY vor der Startbestätigung oder die Liste des Anbieters nach dem Ende.
  - Prüfung: critical · Test mit vertauschten Meldungen je Quelle · manual
- [ ] Jede Meldung nennt den Start, zu dem sie gehört (ein Zähler je Eintrag). Eine Meldung zu einem früheren Start ändert nichts. Bei einer Liste des Anbieters zählt der Beginn der Abfrage: Eine späte Liste setzt einen beendeten Chat nicht wieder auf „lebt“.
  - Prüfung: critical · Test: Ende und neuer Start, danach Meldung und Liste von vorher · manual
- [ ] Widersprechen sich Belege für das Ende, gilt der höhere: eigenes Prozessende, Harness, Liste des Anbieters, Ja des Nutzers.
  - Prüfung: critical · Test je Paar von Quellen · manual
- [ ] Der Dienst hat ein `commit()`, das auf das Speichern wartet und das Ergebnis zurückgibt; ein Fehler heißt `storage` und wird nicht nur protokolliert.
  - Prüfung: critical · Test mit gesperrter, voller und nicht beschreibbarer Datei · manual
- [ ] Lässt sich ein neuer Chat nicht im Register vermerken, startet kein Prozess, für jeden Weg des Starts. Die Oberfläche nennt den Grund und was zu tun ist; laufende Chats arbeiten weiter, und sobald die Datei wieder beschreibbar ist, gelingt der nächste Start ohne Neustart der App (E403).
  - Prüfung: critical · Test je Weg mit einer Datei, die erst abweist und dann annimmt · manual
- [ ] Stürzt der Kern mitten in einer Meldung ab, gilt nach dem Start der letzte gespeicherte Stand; was lebte, ist `unreconciled` oder `unclear`, nie frei.
  - Prüfung: critical · Test: Abbruch vor und nach dem Speichern, dann neu laden · manual
- [ ] Fenster, Handy, CLI und `sessions.watch` sehen dieselben Zustände in derselben Folge wie vorher. Die gespeicherte Form ändert sich nicht.
  - Prüfung: standard · Aufgenommene Folge vor und nach dem Umbau verglichen; betroffene E2E-Journeys · manual
- [ ] `docs/architecture.md` beschreibt den Dienst, seine Meldungen und wer sie schickt.
  - Prüfung: review · Dokument im Diff · manual

## Comments

- 2026-12-28, Leitung: In der Datei des Registers bleibt unter jedem Ordner eine Liste von Zeilen und `format: 1` (Grenzen in sessions/102). Eine ältere App ersetzte sonst den ganzen Ordner, sobald dort eine Session startet.
- 2026-12-28 (Entwurf des Session-Dienstes): Offen beim Nutzer: Ist die Registerdatei nicht beschreibbar, läuft heute alles ohne Speichern weiter. Nach dem Entwurf startet dann nichts mehr. Empfehlung: nichts Neues starten, den Grund nennen, Laufendes läuft weiter. Nur dieses Ticket hängt an der Antwort.
- 2026-12-28, geklärt (E403): Der Nutzer hat der Empfehlung zugestimmt.
- 2027-01-02 · In Fork #30 gebaut (`94bdcda451`). In #30 bündelt `session-service.ts` Registeränderungen und ordnet Meldungen dem jeweiligen Start zu. Alle 27 Tests in `session-service.test.ts` bestanden, darunter verspätete Meldungen, Neustart und konkurrierende Register. Offen bleiben der Regeltest für alle Schreiber und der Vergleich der Zustandsfolgen in Fenster, Handy, CLI und `sessions.watch`. Der Nachweis der grünen PR-CI für diesen Stand steht aus.
