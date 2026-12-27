---
description: "Klären, wie mehrere Codex-Konten je CODEX_HOME laufen und ob der Codex-Chat zur CLI-Anmeldung wechselt."
---
# 12: Mehrere Codex-Konten

**What to build:** Ein Grilling entscheidet, wie mehrere Codex-Konten je `CODEX_HOME` registriert werden und was mit der eigenen Chat-Anmeldung von Minimap geschieht.

**Type:** grilling

**Blocked by:** ein zweites Codex-Konto des Nutzers oder [16](16-codex-chat-mit-anmeldung-der-cli.md) (D27)

**Status:** needs-info

**Plan:** [Entwurf](../specs/konten.md) Q12, Offene Frage 3 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

Die Chat-Anmeldung von Minimap legt ChatGPT-Tokens verschlüsselt in den App-Daten ab (`src/main/adapters/codex/credentials.ts`). Das widerspricht ADR 0037 und ist in den Bedingungen von OpenAI nicht geregelt. Das App-Server-Protokoll kennt experimentell `accountSession/add`.

## Abnahmekriterien

- [ ] Entschieden ist, wie weitere Codex-Konten je `CODEX_HOME` eingetragen, angemeldet und gewählt werden. Der Chat behält bis Ticket 16 seine eigene Anmeldung (D18).
  - Prüfung: review · Entscheidung im Entwurf, ADR bei Bedarf · manual
- [ ] Die Bedingungen von OpenAI zur Anmeldung durch Dritte sind mit Primärquelle festgehalten, Unklares ist als offen markiert.
  - Prüfung: critical · Bestätigung durch den Nutzer · manual

## Comments

2026-12-20: Grilling mit dem Nutzer.

2026-12-24: Ruht (D27). Der Nutzer hat ein Codex-Konto; ein zweites ginge vorerst nur im Terminal.
