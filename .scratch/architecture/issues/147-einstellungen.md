---
stage: verify
---

# 147: Einstellungen als ersten vertikalen Schnitt umstellen

**What to build:** createSettings mit einem schmalen Port, einem JSON-Adapter und einem Speicherersatz verdrahten.

**Type:** task

**Blocked by:** 146

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Laden und Speichern eines typisierten Schlüssels verwenden keine Dateinamen oder rohen JSON-Objekte im Aufrufer. createSettings bleibt einziger fachlicher Schreiber.
- [x] Startsprache, Vorgaben, unbekannte Schlüssel und bisheriges Verhalten bei fehlgeschlagenem Speichern sind geprüft. Ein verzögerter Schreibvorgang überlebt geordnetes Beenden.
- [x] JSON und Ersatz bestehen dieselbe Suite. Nur der Zusammenbau wählt die Umsetzung, auch im Test. Das Rezept für weitere Bereiche ist dokumentiert.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Die Tests im Bereich settings prüfen die JSON-Fixture und das Einzelupdate. Der gemeinsame Speichertest und app/settings-shutdown belegen Reihenfolge und Abschluss. Anleitung in docs/howto/profilspeicher.md.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
