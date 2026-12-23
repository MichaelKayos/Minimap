---
stage: verify
---

# 163: Studio-Zuordnung und Übergaben kapseln

**What to build:** Session-Zuordnung, Übergabejournal und Werkzeugzuordnung über typisierte Operationen führen.

**Type:** task

**Blocked by:** 147

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Tests prüfen getrennte Umgebungen und stabile Zuordnung nach Neustart.
- [x] Die Wiederholung einer bereits bestätigten Übergabe erzeugt keine zweite Zustellung. Ein Schreibfehler bleibt erkennbar.
- [x] Aufnahmen und temporäre Werkzeugkonfiguration liegen weiterhin außerhalb der JSON-Zuordnung.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Die Tests zu Studio, Gateway, Übergaben und den Studio-Routen prüfen konkurrierende Änderungen und Wiederholung. Die Zuordnungen bleiben lokal. Für neue ECS-Daten gilt der gesonderte Abgleich.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
