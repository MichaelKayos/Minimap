---
stage: verify
---

# 38: Hauptchat und abgezweigte Session verbinden

**What to build:** Eine aus dem Hauptchat abgezweigte Session nennt ihre Herkunft, und der Hauptchat zeigt, was aus ihm entstand.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 21, 40

**Anforderungen:** A1

## Abnahmekriterien

- [x] Der Hauptchat führt zu den daraus entstandenen Sessions und umgekehrt.
  - Prüfung: standard · Komponententest · studio

## Comments

- Aus dem Review vom 25.12.2026. Offen: Soll der Hauptchat die Liste zeigen oder eine Zeile im Verlauf?
- 25.12.2026: [Clickdummy](../prototype/hauptchat/README.md) zeigt beides: A im Kopf (empfohlen), B als Zeilen im Verlauf (`&verlauf`). Wartet auf die Durchsicht des Nutzers.
- 25.12.2026, Entscheidung des Nutzers: A, der Knopf mit Zahl im Kopf. Gebaut am Handy (`SessionHeader.vue`) und am Rechner (`NativeChatOrigin.vue`). Am Handy stehen nur laufende Abzweigungen; schon früher abgezweigte Sessions tragen keine Herkunft.
