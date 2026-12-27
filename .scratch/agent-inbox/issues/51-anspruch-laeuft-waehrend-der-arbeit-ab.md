---
stage: verify
---

# 51: Der Anspruch eines externen Agenten läuft während der Arbeit ab

**What to build:** Ein externer Agent, der ohne `lease_ms` länger als 60 Sekunden arbeitet, bekommt sein `completed` abgelehnt, und der Auftrag wird unklar. Weder das Werkzeug noch der Skill nennt die Frist.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Ein externer Agent, der ohne `lease_ms` länger als 60 Sekunden arbeitet, bekommt sein `completed` abgelehnt, und der Auftrag wird unklar. Weder das Werkzeug noch der Skill nennt die Frist.

## Abnahmekriterien

- [x] `started` und die neue Phase `working` verlängern den Anspruch auf `lease_ms` ab jetzt, ohne Angabe 15 Minuten, und verkürzen ihn nie.
  - Beleg: test · claims-lifecycle.test.ts prüft beide Phasen und die nie verkürzte Frist, die Vorgabe von 15 Minuten steht in mcp-tools.ts. · 934c13d62
- [x] Ein eigener Turn bleibt durch Turn- und Kettengrenze beschränkt.
  - Beleg: test · claims-lifecycle.test.ts: „started“ mit lease_ms lässt die Frist eines eigenen Turns unverändert. · 934c13d62
- [x] Ohne Lebenszeichen wird begonnene Arbeit nach Ablauf weiterhin unklar.
  - Beleg: test · claims-lifecycle.test.ts und dispatch.test.ts lassen begonnene Arbeit ohne Lebenszeichen ablaufen, sie wird unklar. · 934c13d62
- [x] Werkzeugtext, Skill und [Anleitung](../../../docs/agents/agent-inbox-v2-mcp.md) nennen Frist, Verlängerung und Folge.
  - Beleg: test · mcp-tools.ts, setup-content.ts und agent-inbox-v2-mcp.md nennen Frist, Verlängerung und Folge. · 934c13d62
- [x] Tests stellen den Fehler nach und bestehen nach der Behebung.
  - Beleg: test · claims-lifecycle.test.ts schließt nach fast neun Sekunden bei einer Anfangsfrist von einer Sekunde ab. · 934c13d62

## Comments

- 2026-12-22 · Aus der Review der Inbox und dem Abgleich mit [Landline](https://github.com/darkshadoww/landline) (nur dessen Dokumentation ausgewertet, nicht der Code).
- 2026-12-22 · Umgesetzt, [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51132832452) auf 934c13d62. Typprüfung, ESLint und `quality:change` lokal grün. `check:fast` hatte unter Last fünf Zeitüberschreitungen, die fünf Dateien bestehen einzeln. `run.mjs --affected`: 220 von 221 bestanden; `ticket-pruefen` („Chat true“) scheiterte am Aufklappen des Umfangs auf dem Board und bestand danach zweimal einzeln.
- 2026-12-22 · Nicht geprüft: ein echter externer Agent mit langer Arbeitszeit, die Tests stellen die Uhr.
