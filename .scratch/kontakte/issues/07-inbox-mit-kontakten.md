# 07: Inbox zeigt Kontakte

**What to build:** Die Inbox zeigt Absender und Empfänger mit Kontaktnamen und Initialen, löst `human:owner` auf den eigenen Kontakt auf und öffnet Kontaktkarten aus Nachrichten und Erwähnungen.

**Type:** task

**Blocked by:** 05, 06

**Status:** ready-for-agent

[Plan](../spec.md) K5–K8 · [Inbox-Vertrag](../../agent-inbox/specs/inbox-v2-vertrag.md)

## Abnahmekriterien

- [ ] `human:owner` erscheint mit Name und Initialen des eigenen Kontakts; ohne Zuordnung wie bisher. Gespeicherte Nachrichten bleiben unverändert.
- [ ] `agent:<id>` erscheint mit dem Namen des verknüpften Kontakts, sonst mit dem Profilnamen.
- [ ] Im Composer lassen sich Kontakte mit `@` erwähnen; die Erwähnung verlinkt die Kontaktkarte.
- [ ] Die Empfängerauswahl zeigt keine anderen menschlichen Kontakte (K8); Kontakte ändern Zustellung, `allowed_targets` und Rechte nicht (Test).
- [ ] Unbekannte `human:<id>` erscheinen als ID mit dem Wort *unbekannt*.

## Comments
