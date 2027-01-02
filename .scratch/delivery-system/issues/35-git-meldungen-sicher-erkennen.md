---
stage: verify
---

# 35: Git-Meldungen in jeder Sprache sicher erkennen

**What to build:** Der Kanal-Befehl erkennt eine Sperre, einen Abbruch und eine Ablehnung auch auf einem Rechner, auf dem Git nicht Englisch spricht.

**Type:** bug

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md)

**Anlass:** Prüfung des Delivery Managers zu Ticket 34, 29.12.2026, drei kleine Befunde.

## Abnahmekriterien

- [x] Git antwortet dem Befehl immer auf Englisch, egal welche Sprache eingestellt ist.
  - Prüfung: critical · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel-verbindung.platform.test.ts`, „fragt Git immer auf Englisch“, vorher rot
- [x] Alle HTTP-Antworten 4xx außer 408 gelten als Ablehnung.
  - Prüfung: standard · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel-verbindung.platform.test.ts`, „unterscheidet Ablehnung und Abbruch“
- [x] Ein Repository, das „access-denied“ heißt, macht aus einem Abbruch keine Ablehnung.
  - Prüfung: standard · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel-verbindung.platform.test.ts`, „ein Name“, vorher rot

## Comments

- Der Test prüft, dass Git mit englischer Einstellung aufgerufen wird. Mit einem wirklich deutschen Git ist es nicht erprobt.
