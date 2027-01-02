# 30: Lokale Session nimmt am Kanal teil

**What to build:** Eine Session in Minimap bekommt die Nachrichten ihrer Rolle und antwortet, ohne den Kanal-Befehl selbst aufzurufen.

**Type:** task

**Blocked by:** 15, 28

**Status:** needs-triage

Plan: [Kanal in der Inbox](../specs/kanal-in-der-inbox.md)

**Anforderungen:** A4, A7, A11

Eine Rolle hat genau eine Session. Welche Nachricht eine Session weckt, folgt den Regeln des Kanals; starten darf Minimap nur, was der Nutzer erlaubt hat. Vorher zu entscheiden: K4. Eine Rolle ist eine Session für alle Fäden, ADR 0066 im Hauptprojekt gibt dagegen jedem Faden je Agent eine eigene.

## Abnahmekriterien

- [ ] Eine Frage an die Rolle erreicht ihre Session, und ihre Antwort steht im Kanal.
  - Prüfung: critical · Test · manual
- [ ] Läuft dieselbe Rolle schon außerhalb, lehnt Minimap die Teilnahme ab und sagt es.
  - Prüfung: critical · Test · manual
- [ ] Niemals schreiben zwei Prozesse in eine Session.
  - Prüfung: critical · Test · manual
- [ ] Der Nutzer verbindet die Rolle selbst mit einem Chat; Wecken ist ab Werk aus und je Rolle einschaltbar.
  - Prüfung: critical · Test · manual

## Comments
