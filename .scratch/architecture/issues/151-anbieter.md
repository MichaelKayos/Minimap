---
stage: verify
---

# 151: Anbietereinstellungen und Freigaben trennen

**What to build:** Die Zugriffe von providers/preferences und providers/policy hinter abgestimmten Ports zusammenführen.

**Type:** task

**Blocked by:** 147

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Ein Wechsel der Instanz oder des Ordners überträgt keine Freigabe. Unlesbare Regeln erweitern keine Rechte.
- [x] Einstellungen und Ordnerregel werden auch bei einem Fehler zwischen zwei Schreibvorgängen konsistent oder mit expliziter Ablehnung behandelt.
- [x] Tests prüfen konkurrierende Fenster, Neustart und Widerruf. Zugangsdaten gelangen in keinen dieser Bestände.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Der Anbietertest unterbricht zwischen beiden Schreibschritten. Der Aufrufer erhält storage, die bisherige Sperre bleibt. Die beiden Dateien bilden keine gemeinsame Transaktion. Der Neustart wurde mit neu erzeugtem Zugang geprüft.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
