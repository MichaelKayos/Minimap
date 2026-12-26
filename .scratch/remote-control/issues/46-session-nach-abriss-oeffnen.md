---
stage: verify
---

# 46: Session nach unklarem Ausgang öffnen

**What to build:** Eine native Session, deren letzter Lauf die Verbindung verlor, lässt sich öffnen und fortsetzen. Bisher blieb sie als Zeile ohne Status stehen, die nicht aufging.

**Type:** bug

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md)

**Anforderungen:** A1

## Abnahmekriterien

- [x] Nach einem Lauf mit unklarem Ausgang geht die Session auf; Status und Ort bleiben offen, damit Autopilot, Worktrees und Konten sie weiter für belegt halten.
  - Prüfung: critical · Unit-Test · `session-facts.test.ts`, `native-overview.test.ts`, `autopilot-sessions.test.ts`
- [ ] Die Session öffnet sich in der App und lässt sich dort fortsetzen.
  - Prüfung: review · echte App

## Comments

- 25.12.2026, vom Nutzer: „ich habe nun eine zombie session in der app, ich kann sie nicht öffnen“. Ursache: `native-overview.ts` ließ den Ort weg, und ohne Ort gilt eine Session als nicht öffenbar (`canOpen`). Warum die Verbindung um 20:03 abriss, ist offen; das Protokoll nennt keinen Grund.
- Erste Lösung (`ba85b2442`) meldete den Ort als „nirgends“. CI war rot (`autopilot-sessions.test.ts`): Der offene Ort schützt den Ordner vor einem zweiten Schreiber. Zurückgenommen; jetzt öffnet die Oberfläche eine native Session auch ohne Ort.
