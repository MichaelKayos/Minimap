# 82: extension-development: Werkzeuge als eigene Operationen, Entwicklungsordner als Einstellung

**What to build:** Die Werkzeuge „extensions“ werden Operationen, die die Erweiterung selbst zum Katalog beiträgt. Der Entwicklungsordner wird eine Einstellung, die Rechte trägt und die nur die Ordnerwahl setzt (E213); den Wechsel beobachtet der Lader des Kerns selbst.

**Type:** task

**Blocked by:** agenten-zugriff/48, agenten-zugriff/41, 54, 55, app-rahmen/122, app-rahmen/140, 60, 61, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 88, 137, 161, 162, 165, 183, 213, 193

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (5 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `extension-development`: `ports.extensionTools`, `extensionToolAnswers`, `userExtensions`, `extensionHost`, `extensionProfile`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Nach Befund 16 der ersten Prüfung hat `trust-exemption` nur zwei Abfragen (`src/shared/capabilities/trust-exemption.ts`); den Wechsel trägt deshalb die Einstellung (E193, E213). Heute kommt der Ordner nur aus dem Dialog, „kein Pfad kommt über den Vertrag“ (`src/main/ipc/plugins/extension-development/development.ts:15-16`), und die Ausnahme gilt nur, solange die Erweiterung läuft (`development.ts:14`). Wie der Handler der Ordnerwahl schreibt, ist Vorschlag V6 der Einordnung (`settings.setChosen` mit dem Kontext der Anfrage und einer Wurzel der Art `chosen`; nach Befund 14 der dritten Prüfung nimmt die Methode den Kontext, damit „dieselbe Anfrage“ und die Art des Aufrufers am Typ prüfbar sind). Die Kennungen `extension-development.*` sind Vorschläge der Einordnung; eine beigetragene Operation muss mit der Kennung der Erweiterung beginnen (`src/shared/plugins/define.ts:255` auf #351). Den Wert zieht app-rahmen/140 in Schritt 7 aus `extension-development.json` in die Ablage der Schicht und legt die Definition dafür im Kern an; dieses Ticket zieht die Definition in die Daten von `extension-development`, sodass sie mit der abgeschalteten Erweiterung aus `settings.list` fällt und der Wert liegen bleibt (E213; so hält es 94 für die übrigen Kern-Erweiterungen). Die Ordnerwahl als Operation baut 55 in Schritt 9, dort noch unter dem Namen ihres Eintrags im Fenstervertrag; hier bekommt sie die Kennung mit dem Präfix der Erweiterung und schreibt in die Einstellung statt in die Datei.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Die Fragen der Werkzeuge beantworten Handler von Operationen der Erweiterung; eine eigene Pipe und eigene Dateien für `--mcp-config` gibt es nicht mehr, die Werkzeuge erscheinen im Server `minimap`. Ihre Kennungen beginnen mit `extension-development.`, der Kennung der Erweiterung.
  - Prüfung: critical · Test: Aufruf über MCP gegen den Katalog; kein eigener Server im Zusammenbau · manual
- [ ] Der Entwicklungsordner ist eine Einstellung der Schicht, die Rechte trägt (E88, E165); ihre Definition trägt `extension-development` bei. Gesetzt wird sie nur von der Ordnerwahl `extension-development.chooseFolder` (nur der Mensch): Dialog, Prüfung der `extension.json` im gewählten Ordner, dann Schreiben. Die Operation nimmt keinen Pfad als Eingabe, und über `settings.set` ist der Schlüssel für keinen Aufrufer schreibbar (E213). Der Handler schreibt mit `settings.setChosen(context, key, root)`: Der Dienst nimmt nur eine Wurzel der Art `chosen`, die `system.chooseFolder` in der Anfrage dieses Kontexts ausgestellt hat, und nur von einem Aufrufer der Art `owner` (Vorschlag V6 der Einordnung). Der Lader des Kerns beobachtet den Wert und gleicht selbst ab; die Erweiterung ruft weder `exemptionChanged` noch `refresh` und hält `extensionProfile` nicht. Die Fähigkeit `trust-exemption` entfällt (E193).
  - Prüfung: critical · Test: Ordner wählen, Ausnahme gilt ohne Neustart; Test: `settings.set` auf den Schlüssel wird für `owner`, `plugin` und `minimap-agent` abgewiesen; Test: Ein Ordner ohne gültige `extension.json` wird nicht gespeichert; Test: `setChosen` mit einer Wurzel aus einer früheren Anfrage und mit einem Aufrufer, der nicht `owner` ist, wird abgewiesen · manual
- [ ] Die Grants der Werkzeuge (`grants()`, `grant(key, grant)`) fallen mit dem eigenen Server: Das Tor kennt den Aufrufer am Token.
  - Prüfung: standard · Suche nach `grant(` im Haupt-Teil ohne Treffer · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `extension-development`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual
- [ ] Ist `extension-development` aus, gilt keine Ausnahme von der Vertrauensfrage: Die Erweiterung im Entwicklungsordner fragt dann wie jede andere. Der gespeicherte Ordner bleibt liegen und gilt wieder, sobald die Erweiterung an ist (E213).
  - Prüfung: critical · Test mit dem Schalter der Erweiterung: aus, an, wieder aus · manual

## Comments
