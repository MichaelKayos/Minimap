# 17: Knopf, Einrichtung und erster Auftrag vom Handy

**What to build:** Der Knopf im Backlog öffnet die Einrichtung oder die Factory-Ansicht, und der erste Auftrag geht im Wortlaut an die Inbox.

**Type:** task

**Blocked by:** 15, 16

**Status:** needs-triage

Plan: [Factory am Backlog](../specs/factory-am-backlog.md) · Entscheidungen F1, F2, F3

**Anforderungen:** A1, A5, A11

Einrichten braucht ein eigenes Recht je Gerät, anfangs aus. Neue Rechte und Schreibwege vom Handy sind eine Sicherheitsgrenze: Profil `komplex`, mit Prüfung der Qualitätsmerkmale vor dem Bau.

## Abnahmekriterien

- [ ] Ohne Factory führt der Knopf zur Einrichtung, danach zur Factory-Ansicht.
  - Prüfung: standard · Komponententest · manual
- [ ] Ohne das Recht sagt die Seite, was fehlt, und der Rechner lehnt den Aufruf ab.
  - Prüfung: critical · Test am Kern · manual
- [ ] Doppeltes Tippen oder ein Verbindungsabriss richtet nichts zweimal ein und sendet den Auftrag einmal.
  - Prüfung: critical · Test · manual
- [ ] Der erste Auftrag erreicht die Inbox Zeichen für Zeichen.
  - Prüfung: critical · Test · manual

## Comments
