# 184: Regel für Electron-Upgrades; Fuses auch im macOS-Paket prüfen

**What to build:** Regel für Electron-Upgrades; Fuses auch im macOS-Paket prüfen.

**Type:** task

**Blocked by:** [technik/181](181-app-schema-statt-file.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 5.4, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 4.4; Review 8.1; technik/45. **Was:** In `docs/abhaengigkeiten-aktualisieren.md`: Sicherheitsmeldungen von Electron lesen, Patches zeitnah nehmen, nie aus den drei unterstützten Hauptversionen fallen. Auf die aktuelle 45.x gehen (heute 45.5.0). `scripts/package/` prüft die Fuses auch im macOS-Paket.

## Abnahmekriterien

- [ ] Die Regel steht; Electron ist auf der aktuellen 45.x, `check:full` unter Linux grün.
- [ ] Das Skript für macOS ist geschrieben; sein Lauf bleibt offen für einen Mac.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
