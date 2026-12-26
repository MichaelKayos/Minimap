---
stage: verify
---

# 80: Inbox auf dem Handy

**What to build:** Der Reiter „Inbox“ zeigt die Unterhaltungen mit den Agenten der offenen Projekte. Darin liest, antwortet und schreibt man und steuert offene Aufträge.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 90, 91, 92

## Abnahmekriterien

- [x] Die Liste nennt zuerst, was dich braucht, und der Reiter zählt es; ohne die Erweiterung gibt es ihn nicht.
  - Prüfung: review · Komponententest · tests/unit/renderer/src/phone/Inbox.test.ts
- [x] Eine Entscheidung geht erst mit einer gewählten Möglichkeit ab, eine Frage auch als Text; ohne offene Frage geht der Text an den Agenten.
  - Prüfung: review · Komponententest · tests/unit/renderer/src/phone/Inbox.test.ts
- [x] Geht eine Antwort verloren, schreibt derselbe Auftrag beim zweiten Mal nicht doppelt.
  - Prüfung: critical · Komponententest und echter Ordner · tests/unit/renderer/src/phone/Inbox.test.ts, tests/unit/main/ipc/plugins/inbox/phone-chats.test.ts
- [x] Stoppen und Verwerfen eines Auftrags fragen nach; gesteuert wird nur, was zur Unterhaltung gehört.
  - Prüfung: critical · Komponententest und echter Ordner · tests/unit/renderer/src/phone/Inbox.test.ts, tests/unit/main/ipc/plugins/inbox/phone-chats.test.ts
- [x] Ohne „Sessions starten“ nimmt der Server nichts an, auch wenn das Recht unterwegs entfällt; kein Pfad geht ans Handy.
  - Prüfung: critical · Servertest · tests/unit/main/adapters/remote-control/inbox-agents.test.ts, tests/unit/main/remote-control/inbox-agents.test.ts

## Comments

**2026-12-26:** Gebaut, `Entwurf grün` für `dac7fc6196` ([Lauf 51937706664](https://github.com/MichaelKayos/Minimap/actions/runs/51937706664)). Mit echten Agenten am iPhone noch nicht geprüft.
