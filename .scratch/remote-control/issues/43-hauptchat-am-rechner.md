---
stage: verify
---

# 43: Hauptchat am Rechner

**What to build:** Der Hauptchat eines Projekts steht am Rechner als eigener Eintrag „Chat“ fest in der Seitenleiste und lässt sich dort auch beginnen.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 20, 41

**Anforderungen:** A1

## Abnahmekriterien

- [x] „Chat“ öffnet den Hauptchat des Projekts; ohne einen steht dort das leere Eingabefeld, und die erste Nachricht beginnt ihn.
  - Prüfung: standard · Komponententest · Clickdummy `#rechner`, `#rechner-neu`
- [x] In der Liste der Sessions steht er nicht noch einmal.
  - Prüfung: standard · Komponententest · Clickdummy `#rechner`
- [x] Rechner und Handy führen dasselbe Gespräch, nie zwei nebeneinander.
  - Prüfung: critical · Unit-Test · gleichzeitiger Start

## Comments

- [Clickdummy](../prototype/hauptchat/README.md), wartet auf die Durchsicht des Nutzers.
- 25.12.2026, Entscheidung des Nutzers: „Chat“ steht fest über den Sessions. Gebaut in `SidebarMainChat.vue`; der gleichzeitige Start steht in `main-chat.test.ts`. In der echten App noch nicht geprüft.
- 26.12.2026: Der feste Eintrag „Chat“ am Rechner ist entfallen, siehe Ticket 72.
