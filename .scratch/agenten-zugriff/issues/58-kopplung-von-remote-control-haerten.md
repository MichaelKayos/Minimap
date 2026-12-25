# 58: Kopplung von Remote Control härten

**What to build:** Fünf Lücken der Kopplung schließen, ohne das Protokoll zu ändern: Widerruf, Fehlversuche, Vergleich, Obergrenze der Frist, Verbindungen je Absender.

**Type:** task

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 11 · Entscheidungen 149, 169, 229, 224

**Anforderungen:** A11, A26

Was #358 schon bringt und was bleibt: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 12. Kriterium 4 kennt die Zeit der Kopplung noch nicht und kürzt deshalb ab dem Lesen; 59 ersetzt es durch die Frist ab der Kopplung und bringt den Abgleich, sobald es das Journal gibt. Zu Kriterium 5: Der Server zählt Verbindungen vor der Anmeldung (`maxConnections = 64` in `src/main/adapters/remote-control/index.ts`); die Zahl 8 hat der Nutzer mit E224 als Startwert gesetzt. Stand je Befund der ersten und der zweiten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 18 und 19.

**Baut auf:** Pull Request #358 (Remote Control), seit dem 24. Dezember in `main`

**Zweite Prüfung nicht bestanden (24. Dezember 2026):** Fünf neue Befunde der Stufe P1, und zwei der ersten Prüfung sind nur zum Teil behoben (erster [Bericht](../../architecture/research/einordnung/j-pruefung-http-remote-control.md)). Die zweite Fassung des Entwurfs vom 25. Dezember 2026 (E195 bis E208) hat die dritte Prüfung nicht bestanden ([Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md)): kein P0; „HTTP auf Loopback“ ist ohne offenen P1, fünf P1 betreffen Geräte am Tor. Freigegeben am 25. Dezember 2026 (E229): HTTP auf Loopback ist nach der dritten Prüfung ohne offenen P1.

**Zweite Fassung (25. Dezember 2026):** Die Kriterien sind nach den Befunden N1 bis N16 der [zweiten Prüfung](../../architecture/research/einordnung/l-zweite-pruefung-http-remote-control.md) und nach E195 bis E208 überarbeitet; welcher Befund wo steht, nennt die Erhebung in Teil 19.

**Runde 21 (25. Dezember 2026):** Die Entscheidungen E219 bis E224 und E234 bis E236 sind eingearbeitet. Stand je Befund der dritten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.5.

## Abnahmekriterien

- [ ] Ein Widerruf wirkt zuerst im Speicher und dann in der Datei; scheitert das Schreiben, bleibt das Gerät trotzdem widerrufen.
  - Prüfung: critical · Test mit einer Ablage, die beim Schreiben scheitert · manual
- [ ] Eine Einladung endet nach fünf falschen Codes, wie in #358. Solange eine Einladung offen ist, stehen jeder Fehlversuch und ihr Ende im Protokoll der App, mit Zeit und Adresse des Absenders, ohne den Code. Ohne offene Einladung weist `/pair` ab, ohne einen Code zu vergleichen, und schreibt je Absender höchstens eine Zeile je Minute.
  - Prüfung: critical · Test mit fünf falschen Codes; Test sucht den Code im Protokoll; Test: 1 000 Versuche ohne offene Einladung ergeben höchstens eine Zeile je Minute · manual
- [ ] Code und Token werden in fester Zeit verglichen.
  - Prüfung: review · Unit-Test; Suche nach `===` und `!==` auf Geheimnissen im Adapter · manual
- [ ] Beim Lesen des Bestands wird ein Ablauf, der mehr als 90 Tage in der Zukunft liegt, auf 90 Tage ab dem Lesen gekürzt und so gespeichert (E169).
  - Prüfung: critical · Test mit einem Ablauf knapp unter und knapp über 90 Tagen; Test: Der gekürzte Wert steht danach in der Datei · manual
- [ ] Von den 64 Verbindungen des Servers hält eine Absenderadresse höchstens 8 (Startwert, A26, E224), vor wie nach der Anmeldung; jede weitere wird geschlossen. Ein Rechner ohne Kopplung kann so nicht alle Verbindungen belegen.
  - Prüfung: standard · Test: acht offene Verbindungen einer Adresse, die neunte wird geschlossen, eine zweite Adresse wird bedient · manual

## Comments

**Umsetzung (25. Dezember 2026), was die Kriterien nicht nennen:**

- Ein Entzug, der sich nicht speichern lässt, übersteht das Aus- und Einschalten der Freigabe und wird dabei nachgeholt. Endet Minimap vorher, liest der nächste Start die alte Datei. Diese Lücke schließt erst der Abgleich mit dem Journal (59).
- Das Protokoll nennt jedes Ende einer Einladung genau einmal: durch fünf falsche Codes, eine gespeicherte Kopplung, ein Gerät, das sich nicht speichern ließ, Ablauf, Ersetzen, das Entfernen aller Geräte oder das Ausschalten der Freigabe. Wo keine Anfrage sie beendete, steht kein Absender.
- Sind schon 16 Geräte gekoppelt, zählen falsche Codes jetzt auch; vorher wies der Server ab, ohne zu vergleichen.
- Eine Anfrage ohne Code in gültiger Form zählt wie bisher nicht als falscher Code; bei offener Einladung steht jede im Protokoll.

**Befunde der Freigabe-Prüfung an der Oberfläche (2026-12-25), REL-27 bis REL-33:**

- REL-27, REL-28: Lässt sich ein neues Recht nicht speichern, antwortet die Freigabe mit dem eigenen Grund `right-not-granted` statt mit einem Fehler (`src/main/remote-control/shares.ts`); der Schreibfehler steht im Protokoll. Das Häkchen folgt nur noch dem Stand des Rechners, nicht dem Klick.
- REL-29: Der Hinweis auf einen ungespeicherten Entzug bleibt über weitere Aktionen stehen, bis eine Änderung an den Geräten gespeichert ist. „Erneut versuchen“ fehlt für ein einzelnes Gerät, solange die Freigabe aus ist: Dann nimmt sie nichts an. Grenze: Speichert eine neue Kopplung, das Einschalten oder ein anderes Fenster den Entzug mit, erfährt der Dialog das nicht; der Hinweis steht dann bis zur nächsten Änderung.
- REL-30: Knöpfe und Häkchen sperren mit `aria-disabled` und behalten den Fokus. Verschwindet der Knopf mit der Antwort, geht der Fokus auf den Dialog; „Schließen“ gibt ihn an den Knopf in der Titelleiste zurück.
- REL-31, REL-32: Die Knöpfe stehen in einer Zeile mit 8 px Abstand und Umbruch; das Ablaufdatum folgt der Sprache der App.
- REL-33: „Token erneuern“ gibt den Fokus zurück (`return-focus` in `McpEndpoint.vue`).
- Belegt mit `RemoteControl.test.ts`, `RemoteDevices.test.ts`, `McpEndpoint.test.ts` und `shares.test.ts` (vorher rot), dazu Fokus, Häkchen, Datum und Abstand in Chrome mit den echten Komponenten und nachgestelltem Rechner. Nicht geprüft: die laufende App und ein echter Schreibfehler auf der Platte.

**Freigabe-Prüfung der Behebung (2026-12-25), TUEREN-1 und TUEREN-2:**

- TUEREN-1: Der Hauptprozess ist die eine Quelle. Jede Antwort der Freigabe nennt in `unsaved` den Entzug, der gilt, aber nicht in der Datei steht (`removal-unsaved` oder `right-unsaved`), auch bei ausgeschalteter Freigabe, nach gescheitertem Einschalten und in jedem Fenster. Der Dialog zeigt nur noch die letzte Antwort. Damit fällt die Grenze unter REL-29 weg: Speichert eine neue Kopplung, das Einschalten oder ein anderes Fenster den Entzug mit, verschwindet der Hinweis.
- „Erneut versuchen“ wiederholt nicht mehr die alte Aktion, sondern schreibt nur den ausstehenden Entzug (`save`). Es geht auch bei ausgeschalteter Freigabe, jetzt auch nach dem Entfernen eines einzelnen Geräts, und trifft keine neu gekoppelten Geräte.
- Während ein Entzug noch geschrieben wird, gilt er ebenfalls als ungespeichert; ein Fenster, das genau dann fragt, zeigt den Hinweis bis zu seiner nächsten Abfrage.
- TUEREN-2: Der Test zu REL-31 heißt nur noch nach der gemeinsamen Zeile. Den Abstand belegt kein Test.
- Belegt mit `unsaved-withdrawal.test.ts` (echter Server, echte Kopplung, scheiterndes Schreiben) und `RemoteControl.test.ts`, vorher rot. Nicht geprüft: die laufende App und ein echter Schreibfehler auf der Platte.
