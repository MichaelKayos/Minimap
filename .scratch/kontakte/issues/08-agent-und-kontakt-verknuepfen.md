# 08: Agentenprofil und Kontakt verknüpfen

**What to build:** Agentenprofil und Agentenkontakt zeigen einander, und aus einem Agentenprofil ohne Kontakt lässt sich einer anlegen.

**Type:** task

**Blocked by:** 02, 03, 06

**Status:** needs-triage — wartet auf Abnahme des Clickdummys 01

[Plan](../spec.md) E2, V3

## Abnahmekriterien

- [ ] Das Agentenprofil zeigt den verknüpften Kontakt mit Link zur Karte, sonst „Kontakt anlegen“, das `kind: agent` und `agent: <id>` vorbelegt.
- [ ] Personenkontakte mit verbundenem Agenten stehen am Profil unter „Verbunden mit“.
- [ ] Eine verwaiste oder doppelte Verknüpfung erscheint an Profil und Kontakt als Wort.
- [ ] Das Agentenprofil (`.minimap/agents/<id>.md`) wird dabei nicht geändert.

## Comments
