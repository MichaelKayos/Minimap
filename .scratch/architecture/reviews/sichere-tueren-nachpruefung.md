# Nachprüfung: Sichere Türen, Kopplung (agenten-zugriff/58)

Geprüft und gegengeprüft am 25. Dezember 2026 durch die Review-Sitzung auf `7581b96a2`, gemergt mit `0ad887390`, gegen den alten Stand `8817b14c4`. **Ergebnis: Beide P1 aus `sichere-tueren.md` sind weg**, die Befunde 3 und 4 auch.

- **Befund 1 (Protokoll):** Eigene Proben: alt 6 von 8 rot, neu alle grün. Jedes Ende der Einladung steht genau einmal im Protokoll, auch Ausschalten und Beenden.
- **Befund 2 (Widerruf kommt zurück):** 3780 Wettläufe mit fünf Arten von Platte: neu 0 Rückfälle, alt auf normaler Platte 119 von 252. Eigene Zufallsprobe des Gegenprüfers: neu 0, alt 291 von 600 Folgen.
- Drei `expect(`-Zeilen in hardening.test.ts prüfen jetzt den genauen Grund statt nur irgendeinen Fehler; keine ist schwächer.

## KOPPLUNG-N2. P2 · Anfragen ohne Code verdrängen bei offener Einladung das ganze App-Protokoll

**Stelle:** src/main/adapters/remote-control/pairing-log.ts, `failed()`; identity.ts, `exchange()` (`no-code`); src/main/diagnostics/logger.ts:23

**Befund:** Bei offener Einladung schreibt jede Anfrage ohne Code eine Zeile, und `no-code` zählt nicht zu den fünf Versuchen. Nachgestellt über 127.0.0.1: Nach 16 800 Anfragen in 1,8 s sind die älteren Zeilen aus beiden Protokolldateien (je 1 MiB) verschwunden, auch eine Zeile `wrong-code`. Ein ungekoppeltes Gerät im selben Netz kann so seine Spuren und alle übrigen Fehlerzeilen löschen. Neu durch die Behebung. Kein P1: Es entsteht kein Zugang, der Platz ist begrenzt, und das Verhalten folgt der Entscheidung „ohne Drossel“.

**Vorschlag:** Die Zeilen der Kopplung in eine eigene Datei schreiben. Das ändert am Wortlaut des Kriteriums nichts. Eine Sammelzeile je Minute wäre eine Drossel und bräuchte den Nutzer.

**Behebung von KOPPLUNG-N1 und N2:** behoben mit `c463ab5cd`, nachgeprüft und gegengeprüft. Dass `wrong-code` in main.log bleibt, trägt: Es ist auf fünf je Einladung begrenzt.

## KOPPLUNG-N3. P2 · Viele Absender ohne offene Einladung verdrängen main.log weiterhin

**Stelle:** src/main/adapters/remote-control/pairing-log.ts, `uninvited()`; Kommentar an `fileOf` in src/main/diagnostics/logger.ts; docs/remote-control.md:22.

**Befund:** Die Drossel gilt je Absender, ihre Zahl ist offen. Nachgestellt: Bei 254 Adressen ist eine ältere Zeile nach 61 Minuten weg, bei 20 000 privaten Adressen in der ersten Minute. Älter als die Behebung. Ein Zugang entsteht nicht, der Platz bleibt begrenzt, die Freigabe muss laufen.

**Vorschlag:** Auch `no-invitation` nach pairing.log schreiben, die Drossel behalten. Nachziehen: hardening.test.ts:143, den Kommentar am Port, docs/remote-control.md:22, docs/twelve-factor.md:29.
