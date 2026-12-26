---
stage: verify
---

# 64: Eine Nachricht wartet auf das Ende des Laufs

**What to build:** Wer im Lauf etwas nachreicht, das der Anbieter nicht annimmt, kann es trotzdem abschicken; es geht nach dem Lauf ab.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 15, 53, 89

**Anforderungen:** A1

## Anlass

Markt- und Produktreview vom 25.12.2026: Claude nimmt im Lauf keine Nachricht an. Der Text bleibt im Feld, bis man nach dem Lauf selbst sendet. Die Seite nennt es seit dem 25.12.2026 „Entwurf für danach“.

## Abnahmekriterien

- [x] Die Nachricht wartet am Rechner, ist im Chat zu sehen und lässt sich zurücknehmen.
  - Prüfung: review · Unit- und Komponententest · tests/unit/main/remote-control/waiting-messages.test.ts, tests/unit/renderer/src/phone/ChatRun.test.ts
- [x] Sie geht nur nach einem erfolgreichen Ende ab und genau einmal, auch wenn die Handyseite geschlossen ist.
  - Prüfung: critical · Unit-Test · tests/unit/main/remote-control/waiting-messages.test.ts

## Comments

**2026-12-26:** Der Nutzer will die Warteschlange („ja zur Warteschlange“). Gebaut nach Entscheidung 89: bis zu zehn Nachrichten, auch mit Anhängen. Sie liegen im Speicher des Rechners, nicht auf der Platte: Das Ende der Freigabe oder von Minimap verwirft sie. Am Rechner selbst sind sie nicht zu sehen. Mit echtem Claude am iPhone noch nicht geprüft.

**2026-12-26:** Gebaut, `Entwurf grün` für `dac7fc6196` ([Lauf 51937706664](https://github.com/MichaelKayos/Minimap/actions/runs/51937706664)).
