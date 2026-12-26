---
stage: build
---

# 73: Safari zeigt nur „Disconnected“ statt der Warnung zum Zertifikat

**What to build:** Lehnt Safari das Zertifikat des Rechners ab, zeigt es seine eigene Warnung und nicht die Ersatzseite des Service Workers.

**Type:** bug

**Blocked by:** -

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Service Worker fängt keine Anfragen ab; Benachrichtigungen öffnen weiter die Session.
  - Prüfung: standard · Unit-Test · tests/unit/main/adapters/remote-control/install.test.ts
- [ ] Nach dem Löschen der Website-Daten zeigt Safari am iPhone die Warnung und danach die Seite.
  - Prüfung: standard · am Gerät · manual

## Comments

- 26.12.2026: Gemeldet: In Safari steht nur „Disconnected. Check the PC and network.“, die App auf dem Homescreen erreicht den Rechner. Der Worker fing jede gescheiterte Navigation ab; bei abgelehntem Zertifikat scheitert auch sein eigenes `fetch`. Dass das Zertifikat der Auslöser ist, ist am Gerät noch nicht bestätigt.
