# 06: Kennzeichnung „automatisch“

**What to build:** Sessions, die der Wächter gestartet hat, tragen auf Karte, Kopfzeile und im Session-Baum den Zusatz „automatisch“ an der Herkunft.

**Type:** task

**Blocked by:** 01, 03

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q17, Q18.

## Abnahmekriterien

- [ ] Minimap merkt sich lokal die IDs der Sessions, die der Wächter gestartet hat.
- [ ] Herkunft als „CLI · Hintergrund · automatisch“ in Deutsch und Englisch, Text aus dem Katalog (Q17).
- [ ] Sonst verhalten sich diese Sessions wie jede andere; keine neue Benachrichtigung (Q18).
- [ ] Unit-Tests für die Zuordnung; e2e für eine automatisch gestartete Session im Raster.

## Comments
