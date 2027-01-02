# 25: Format des Kanals als Vertrag

**What to build:** Das Format des Kanals ist beschrieben, trägt eine Nummer und hat Beispieldateien, an denen jedes Programm sich prüfen kann.

**Type:** task

**Status:** ready-for-agent

Plan: [Kanal in der Inbox](../specs/kanal-in-der-inbox.md)

**Anforderungen:** A2, A4

**Wo:** `.claude/skills/session-channel/`, Beispiele unter `fixtures/session-channel/`.

**Grenzen:** Das Format ändert sich nicht, es wird nur festgeschrieben. Ein Feld für „Frage an den Nutzer“ kommt aus Ticket 22. Beginnt nach dem ersten Release.

## Abnahmekriterien

- [ ] Nachricht, Rollen, Stand, Pause, Lesezeichen und Dokumente sind mit Pflichtfeldern und Grenzen beschrieben.
  - Prüfung: standard · Lesen · manual
- [ ] Der Kanal nennt die Nummer seines Formats. Ein Programm, das sie nicht kennt, sagt das und schreibt nichts.
  - Prüfung: critical · Test · manual
- [ ] Beispieldateien decken gültige, unvollständige und bösartige Nachrichten ab, und der Kanal-Befehl besteht sie.
  - Prüfung: critical · Test · manual
- [ ] Ein Kanal ohne Nummer gilt als das Format von heute.
  - Prüfung: critical · Test · manual
- [ ] Unbekannte Felder bleiben erhalten und werden nicht abgelehnt.
  - Prüfung: critical · Test · manual

## Comments
