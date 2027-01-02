---
stage: verify
---

# 33: Ein kurz unlesbares Git-Objekt hält unter Windows niemanden auf

**What to build:** Kann Git unter Windows ein Objekt einen Augenblick lang nicht lesen, versucht es der Kanal-Befehl noch einmal, statt abzubrechen.

**Type:** bug

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md)

**Anlass:** Volle CI von #372 im Hauptprojekt, Windows, zweimal rot: `git read-tree: fatal: unable to read tree`. Die Behebung aus Ticket 32 genügte nicht. Auftrag des Delivery Managers vom 29.12.2026.

**Ursache, unter Windows gemessen:** Legt ein zweiter Befehl im selben Klon dasselbe Objekt neu ab, ist die Datei kurz gesperrt oder fehlt ganz. Beim Nachsehen direkt danach war sie meist schon wieder lesbar, spätestens nach 100 Millisekunden. Git meldet das mit verschiedenem Wortlaut.

**Behebung:** Schritte, die nur im eigenen Klon wirken, laufen bei jedem Fehler bis zu achtmal, mit wachsender Pause, zusammen knapp drei Sekunden. Der Push läuft nur bei den bekannten Meldungen noch einmal. Danach scheitert der Befehl weiter mit dem Grund.

## Abnahmekriterien

- [x] Ein kurz unlesbares Objekt hält weder Lesen noch Senden auf, und die Nachricht kommt genau einmal an.
  - Prüfung: critical · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel-lesen.platform.test.ts`, „sendet, wenn … kurz nicht lesen kann“, vorher rot
- [x] Ein dauerhaft unlesbares Objekt meldet der Befehl, ohne zu senden.
  - Prüfung: critical · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel-lesen.platform.test.ts`, „meldet ein dauerhaft unlesbares Objekt“
- [x] Unter Windows scheitert beim gleichzeitigen Senden kein Aufruf mehr.
  - Prüfung: critical · Belastungslauf unter Windows, alt gegen neu · manual
  - Beleg: ci · Lauf 52581404017 im Fork, Windows Server 2025, je vier Durchgänge zu sieben Minuten: alt 8 Fehler in 1050 Aufrufen, neu keiner in 1038, obwohl die Sperre dort sechsmal auftrat
- [ ] Die Plattformtests der vollen CI sind unter Windows grün.
  - Prüfung: critical · volle CI · manual

## Comments

- Eine erste Fassung erkannte die Sperre nur am Wortlaut. Der erste Windows-Lauf (52580448823) zeigte eine weitere Meldung und widerlegte sie.
- Der Belastungslauf lag auf dem Wegwerf-Branch `ci/kanal-windows-1`, mit dem Ja des Nutzers. Er wird nicht gemergt.
