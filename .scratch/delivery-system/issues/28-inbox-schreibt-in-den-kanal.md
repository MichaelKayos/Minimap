# 28: Inbox schreibt in den Kanal

**What to build:** Der Nutzer beantwortet Fragen und schreibt Nachrichten an das Team aus der Inbox.

**Type:** task

**Blocked by:** 27

**Status:** needs-triage

Plan: [Kanal in der Inbox](../specs/kanal-in-der-inbox.md)

**Anforderungen:** A3, A7, A8, A9

Der Nutzer steht als eigener Absender da (K1). Dafür braucht der Kanal eine Kennung für ihn, die keine Rolle benutzen darf; sie kommt mit 22 und 25.

## Abnahmekriterien

- [ ] Der heutige Kanal-Befehl liest die Nachricht ohne Änderung, und die gefragte Session wacht auf.
  - Prüfung: critical · Test gegen den Befehl des Skills · manual
- [ ] Nach einem Abriss geht die Nachricht genau einmal hinaus; ein gleichzeitiger Push anderer geht nicht verloren.
  - Prüfung: critical · Test · manual
- [ ] Vor der ersten Nachricht steht, wer mitlesen kann. Zugangsdaten und E-Mail-Adressen lehnt die Inbox ab wie der Befehl.
  - Prüfung: critical · Test · manual
- [ ] Die Regeln des Kanals gelten auch hier: Aufträge nur von Berechtigten, keine neuen in der Pause.
  - Prüfung: critical · Test · manual
- [ ] Kennung und Pfad der Nachricht liegen lokal fest, bevor gepusht wird; vor jedem neuen Versuch prüft die Inbox, ob sie schon im Branch steht.
  - Prüfung: critical · Test · manual
- [ ] Nur der Mensch schreibt über die Inbox; ein Agent kann diese Operation nicht aufrufen.
  - Prüfung: critical · Test · manual
- [ ] Eine Antwort des Nutzers schließt die Frage in der Inbox, im Dashboard und für den Kanal-Befehl gleich.
  - Prüfung: critical · Test gegen den Befehl des Skills · manual
- [ ] Antwortet er auf eine Frage nach Merge, Rechten, Geld oder neuem Push-Ziel, sagt die Inbox in einem Satz, dass das keine Freigabe ist und wo er sie gibt, möglichst mit Sprung in die Session.
  - Prüfung: critical · Test · manual

## Comments
