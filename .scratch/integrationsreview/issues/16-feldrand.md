---
stage: verify
---

# 16: Äußeres Ablageziel auf macOS zuverlässig prüfen

**What to build:** Koordinaten, Fokus, sichtbare Ziele und Layoutwechsel während der Geste aufzeichnen und den nachgewiesenen Auslöser korrigieren.

**Type:** research

**Status:** resolved

[IR-16](../specs/befunde.md) · P1 · Fenster und QA · Fehler im Prüflauf · 1–2 PT · Sicherheit hoch für Ausfall · Vor Merge ja

## Auswirkung

Die Abnahme für das Verschieben an den äußeren Feldrand scheitert unter macOS.

## Ziel

Koordinaten, Fokus, sichtbare Ziele und Layoutwechsel während der Geste aufzeichnen und den nachgewiesenen Auslöser korrigieren.

## Schritte zum Nachstellen

Job 151239593837 erreicht outer-right nicht. Den Drag im selben Fenstermaß mit und ohne vorherige Fälle wiederholen.

tests/e2e/fake/14b-felder-teilen-und-vergroessern.e2e.mjs:195 ff. Der lokale Windows-Fall 89 bestand. Ob Test oder App aussetzt, ist offen.

## Abnahmekriterien

- [x] Rechts und unten sind Ziele vor dem Loslassen sichtbar. Die resultierende Teilung reicht über die gesamte Gegenachse.
- [x] Zehn Wiederholungen unter macOS und der vollständige Abschnitt bestehen ohne aufgeweichte Erwartung. Windows bleibt grün.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Keine zwingende Vorarbeit innerhalb dieses Bereichs. [Prüfstand und Belege](../specs/pruefprotokoll.md).

14.12.2026 · Beide Richtungen, Abbruch, schnelle und langsame Geste getestet. Je zehn Durchgänge und vollständige Abschnitte bestanden unter macOS und Windows. Der historische Ausfall war nicht eindeutig reproduzierbar. Keine Änderung der Produktoberfläche.

Fehlgeschlagene Läufe von `npm run check` während der Integration:

- Lint, Exit 1 · `tests/e2e/fake/30-autopilot-start.e2e.mjs:102:27: error eslint(no-empty-pattern): Empty object binding pattern`. Auf `test.info()` umgestellt.
- Qualität, Exit 1 · `tests/unit/main/adapters/codex/ownership.test.ts:6 → src/main/sessions/index.ts (test-adapters → main)`. Den Registry-Fall in die App-Tests verschoben.

Danach bestanden `npm run check`, `npm run quality:change -- --base abb81a62a` und alle 19 GitHub-Prüfungen auf `ff2e04914`. [Protokoll, Erstläufe und Grenzen](../specs/welle-c-pruefung.md). Zur gemeinsamen Abnahme offen.

14.12.2026 · Nach gemeinsamer Prüfung und ausdrücklicher Zustimmung auf `0e53c159d` geschlossen. Vorschau, Ausführung und Abbruch in beiden Richtungen mit zehn Durchgängen je System sowie vollständigen Abschnitten geprüft. [Abnahmegrundlage](../specs/welle-c-pruefung.md).
