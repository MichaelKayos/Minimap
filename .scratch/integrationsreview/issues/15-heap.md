---
stage: verify
---

# 15: Speicherabbruch der Typprüfung eingrenzen

**What to build:** Speicherspitze je Teilprojekt unter gleichen Bedingungen gegen main messen und die Ursache beheben.

**Type:** research

**Status:** resolved

[IR-15](../specs/befunde.md) · P1 · CI · Fehler im Prüflauf · 1–2 PT · Sicherheit hoch für Ausfall · Vor Merge ja

## Auswirkung

Auf macOS bricht die Prüfkette vor den Qualitätsnachweisen ab.

## Ziel

Speicherspitze je Teilprojekt unter gleichen Bedingungen gegen main messen und die Ursache beheben.

## Schritte zum Nachstellen

Job 151239606562 mit Node 24.23.0 auf macOS arm64 wiederholen. V8 meldet heap out of memory und Exit 134.

package.json, Skript typecheck und .github/workflows/checks.yml. Der Sammelbefehl enthält vier Compilerläufe. Das Protokoll grenzt den Teilschritt nicht eindeutig ein.

## Abnahmekriterien

- [x] Zeit und maximale Speichernutzung je Teilprojekt für beide Stände protokolliert. Alle vier Prüfungen zweimal in Folge grün.
- [x] Der gesamte Job besteht bei unverändertem Produktbudget und unveränderter Testauswahl.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Keine zwingende Vorarbeit innerhalb dieses Bereichs. [Prüfstand und Belege](../specs/pruefprotokoll.md).

14.12.2026 · [Messwerte](../specs/welle-c-messwerte.md) für beide Node-Versionen, beide Stände und vier Teilprojekte. Früher Messlauf bei TS2304 in der Messhilfe abgebrochen, danach zweimal pro Konfiguration und vollständige Jobs bestanden.

Fehlgeschlagene Läufe von `npm run check` während der Integration:

- Lint, Exit 1 · `tests/e2e/fake/30-autopilot-start.e2e.mjs:102:27: error eslint(no-empty-pattern): Empty object binding pattern`. Auf `test.info()` umgestellt.
- Qualität, Exit 1 · `tests/unit/main/adapters/codex/ownership.test.ts:6 → src/main/sessions/index.ts (test-adapters → main)`. Den Registry-Fall in die App-Tests verschoben.

Danach bestanden `npm run check`, `npm run quality:change -- --base abb81a62a` und alle 19 GitHub-Prüfungen auf `ff2e04914`. [Protokoll, Erstläufe und Grenzen](../specs/welle-c-pruefung.md). Zur gemeinsamen Abnahme offen.

14.12.2026 · Nach gemeinsamer Prüfung und ausdrücklicher Zustimmung auf `0e53c159d` geschlossen. Speichervergleich, zwei vollständige Durchgänge je Konfiguration und erfolgreiche Prüfketten abgenommen. [Abnahmegrundlage](../specs/welle-c-pruefung.md).
