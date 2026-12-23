---
stage: verify
---

# 15: PR-Vorlagen für Sessions ergänzen

**What to build:** PR beschreiben, prüfen, Feedback bearbeiten, Konflikte lösen und nachprüfen als Vorlagen anbieten.

**Type:** task

**Blocked by:** 10

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Skill-Aufträge sind vor Ausführung editierbar. Kontextwechsel eröffnet eine neue Session mit Zusammenfassung. Die originale Session bleibt unverändert.
- [x] Vorschau und Start lösen {{pr}}, {{branch}}, {{base}} und {{comments}} konsistent auf. Nur ausgewählte Kommentare werden übergeben.
- [x] Eine Vorlage startet weder Merge noch Veröffentlichung und hebt keine Schreibsperre auf.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-21 · [Interview](../specs/entscheidungen.md), Fragen 47–57, 64, 92–94.

2026-12-21 · Welle 3 · 97f5389e9 · Vorlagen, Sessionverlauf und Übergabe an anderen PR. Nur gewählte Kommentare und die bewusst eingetragene Zusammenfassung werden übernommen. Keine automatische Übergabe privater Verläufe. [Prüfstand von PR 112](../specs/pruefung.md).

2026-12-21 · [CI für dea6cdda7](https://github.com/MichaelKayos/Minimap/actions/runs/50825007350) grün, einschließlich Tests, Abdeckung, Qualitätsprüfung, Build und Linux-E2E. Lokal unter Windows meldete `npm run check` bei `vue-tsc` den Fehler `RangeError: Maximum call stack size exceeded` (Exit-Code 1). Die vollständige Typprüfung mit `--noEmit --incremental false -p tsconfig.web.json` bestand.
