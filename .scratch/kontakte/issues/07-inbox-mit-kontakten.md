# 07: Inbox zeigt Kontakte

**What to build:** Die Inbox zeigt Absender und Empfänger mit Kontaktnamen und Initialen, schreibt mit Ich-Kontakt als `human:<eigene-id>`, liest `human:owner` als Alias, nimmt Personenkontakte als Empfänger und öffnet Kontaktkarten aus Nachrichten und Erwähnungen.

**Type:** task

**Blocked by:** 05, 06

**Status:** needs-triage — wartet auf Abnahme des Clickdummys 01

[Plan](../spec.md) V3–V6 · [Inbox-Vertrag](../../agent-inbox/specs/inbox-v2-vertrag.md)

## Abnahmekriterien

- [ ] Vertragsänderung (ADR oder Eintrag im Inbox-Vertrag) vor dem Bau festgehalten.
- [ ] Mit Zuordnung schreibt die Inbox `from: human:<eigene-id>`; `human:owner` und die eigene ID gelten beide als „ich“ (Zählung „braucht dich“, Rückweg von Fragen). Ohne Zuordnung wie bisher. Gespeicherte Nachrichten bleiben unverändert.
- [ ] `agent:<id>` erscheint mit dem Namen des verknüpften Kontakts, sonst mit dem Profilnamen.
- [ ] Im Composer lassen sich Kontakte mit `@` erwähnen; die Erwähnung verlinkt die Kontaktkarte (E14).
- [ ] Die Empfängerauswahl zeigt Personenkontakte; eine Zustellung an einen Menschen startet keinen Turn und zählt nur bei dessen Ich-Kontakt als offen, bis dieser Mensch im Chat antwortet (V6, E8).
- [ ] Kontakte ändern `allowed_targets`, Rechte und die Aktivierung von Agenten nicht (Test).
- [ ] Unbekannte `human:<id>` erscheinen als ID mit dem Wort *unbekannt*.

## Comments
