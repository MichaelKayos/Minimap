# Remote Control ausbauen

Stand 24.12.2026 · Handyseite und Leseansicht am Rechner angenommen

## Problem

Das Handy zeigt heute laufende Sessions der offenen Projekte und lässt native Chats und verbundene Terminals bedienen. Pull Requests fehlen, eine neue Session lässt sich nicht starten. Eine externe Session zeigt nur ihre letzten Nachrichten als reinen Text und ein gesperrtes Eingabefeld. Quelle: Auftrag des Nutzers vom 24.12.2026.

## Anforderungen

- **A1** · muss · Das Handy zeigt alle laufenden Sessions. · Quelle: Auftrag
- **A2** · muss · Das Handy zeigt alle Pull Requests und ihre Details. · Quelle: Auftrag
- **A3** · muss · Vom Handy lässt sich eine neue native Session starten und bedienen. · Quelle: Auftrag
- **A4** · muss · Eine Session, in die man nicht schreiben kann (etwa ein externes Terminal), hat eine bessere Ansicht, auf dem Handy und am Rechner. · Quelle: Auftrag, Rückmeldung vom 24.12.2026

## Entscheidungen zur Handyseite

Vom Nutzer am 24.12.2026 mit dem [Clickdummy](../prototype/ausbau/README.md) angenommen.

1. **Umfang der Liste:** Auch Sessions aus Projekten, die in keinem Fenster offen sind, stehen darin, nur lesbar. Heute fehlen sie.
2. **Nur lesen:** Voller Verlauf statt letzter Nachrichten, die offene Frage mit ihren Antworten, kein gesperrtes Feld. Am unteren Rand stehen Grund und Ausweg „In neuem Chat fortsetzen“. Die externe Session läuft unberührt weiter; läuft sie gerade, arbeitet der neue Chat in einem eigenen Worktree.
3. **Rechte:** „Sessions starten“ ist ein eigenes Recht je Gerät, anfangs aus, vergeben am Rechner wie heute die Freigaben.
4. **Berechtigungen beim Start:** nur „Nur lesen“ und „Mit Freigabe“. „Arbeitsordner freigeben“ und „Ohne Rückfragen“ bleiben am Rechner. Ergänzt um „Erst fragen“ (Befehle mit Rückfrage), siehe [Entscheidung 14](idee-bis-pr.md).
5. **Pull Requests:** lesen und eine Session dazu starten. Kein Merge, keine Freigabe, kein Kommentar vom Handy.
6. **Gestaltung:** Die Handyseite nutzt Tokens, Texte und Komponenten der App statt eigener Farben. Technisch heißt das: ein gebautes Vue-Bündel statt der Zeichenkette in `src/main/adapters/remote-control/page.ts`. Der Zuschnitt des Bündels ist offen.

## Entscheidungen zur Leseansicht am Rechner

Vom Nutzer am 24.12.2026 mit dem [Clickdummy](../prototype/leseansicht/README.md) angenommen.

7. **Ein Ort für die Wege:** Unten, wo sonst das Eingabefeld steht, stehen „Nur lesen“, der Ort und die Knöpfe. Die Zeile über dem Verlauf und „Übernehmen“ im Kopf entfallen.
8. **Zwei Wege:** „In neuem Chat fortsetzen“ öffnet einen getrennten Chat daneben. „Übernehmen“ kopiert wie heute `/bg` und holt dieselbe Session hierher; es bleibt auf Claude im Terminal beschränkt. Bei beendeten Sessions ist „Fortsetzen“ der Hauptknopf.
9. **Offene Frage:** Sie steht mit ihren Antworten im Verlauf, beantwortet wird sie dort, wo die Session läuft.
10. **Werkzeuge:** Eine Zeile lässt sich aufklappen und nennt Datei oder Befehl je Aufruf.
11. **Verlauf:** Deine Nachrichten haben eine eigene Fläche. Die Statuszeile am Ende entfällt, der Status steht im Kopf.

## Rückmeldung vom iPhone

Vom Nutzer am 24.12.2026 beim Ausprobieren der gebauten Version.

12. **Neue Session ist ein Chat:** „Neue Session“ öffnet direkt die Chatansicht mit dem Eingabefeld am unteren Rand, kein Formular. Die Auswahl steht in einer Zeile darüber.
13. **Reiter oben:** Sessions, Pull Requests und Gerät stehen am oberen Rand, auch über einem geöffneten Chat.
14. **Kurzer Zugangscode:** zum Abtippen ohne QR-Code. Umsetzung: sechs Ziffern, einmal, 30 Minuten, Ende nach fünf falschen.
15. **iPhone:** Der QR-Code führt in den normalen Browser und meldet dort an. Umsetzung: Die Seite löst den Code auf iPhone und iPad erst nach der Wahl „In Safari öffnen“ oder „Hier verbinden“ ein.

Befund: In `ReadingRow.vue` greifen die Stile für `.message-body` nicht, sobald das Markdown gerendert ist. Darum fehlt deinen Nachrichten heute die Fläche.

## Nicht enthalten

Zugriff über das Internet, Push-Nachrichten bei geschlossener Seite.

## Neu genutzte Fähigkeiten

| Fähigkeit | Tickets | Stand |
|---|---|---|
| Eine offene Frage steht vor der Antwort im Transkript von Claude Code | 06, 09 | belegt am 24.12.2026 mit Claude Code 2.1.358: Frage sofort im Transkript, Antwort 63 Minuten später |
| Der lokale Server liefert ein gebautes Vue-Bündel, auch aus dem Paket | 03 | belegt am 24.12.2026 aus dem Linux-Paket, dem Dev-Lauf und im E2E-Ablauf |
| Nativer Chat startet ohne Fenster, das ihn anfragt | 10 | belegt mit Ersatz-Anbieter (E2E Job 18); mit echtem Anbieter offen |
