# 02: Verbrauch je Session aus den Transkripten lesen

**What to build:** Ein reines Modul liest aus dem Transkript einer Session und ihrer Subagenten die Tokens je Modell, je Art und je Tag. Es liest stückweise weiter, wenn das Transkript wächst.

**Type:** task

**Blocked by:** 01

**Status:** needs-triage

## Abnahmekriterien

- [ ] Je Session: Summen je Modell für Eingabe, Ausgabe, Cache schreiben (5 min und 1 h getrennt), Cache lesen und Server-Werkzeuge (Websuche, Abruf), dazu die Zahl der Antworten. Alles auch je Kalendertag (lokale Zeit).
- [ ] Jede `message.id` zählt einmal, auch wenn sie in mehreren Zeilen steht. Das prüft ein Test mit einem Transkript, in dem eine Antwort als Denk- und als Werkzeugblock steht.
- [ ] Subagenten werden zur Session addiert und bleiben trotzdem einzeln abrufbar. Ob Doppelungen mit dem Transkript der Session möglich sind, richtet sich nach Ticket 01.
- [ ] Liest ab der letzten Stelle weiter (wie `transcripts.ts`), statt die Datei jedes Mal ganz zu lesen. Ein neu geschriebenes oder gekürztes Transkript liest das Modul ganz neu.
- [ ] Kaputte Zeilen, unbekannte Felder und Nachrichten ohne `usage` überspringt es ohne Fehler.
- [ ] Unit-Tests mit Fixtures, kein echtes `~/.claude`. Das Modul hat keinen Bezug zu Electron.

## Comments
