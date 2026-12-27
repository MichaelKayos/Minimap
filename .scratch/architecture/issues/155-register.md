---
stage: verify
---

# 155: Gemeinsamen Session-Vertrag gegen zwei Speicher prüfen

**What to build:** Den von der Anwendung benötigten Ausschnitt mit JSON und einem isolierten SQLite-Register gegen dieselben Szenarien prüfen.

**Type:** task

**Blocked by:** 154, agent-providers/08

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Die Zuordnung von Gesamtbestand, Alias, Beziehung, Generation und Ereignis ist dokumentiert. Fehlende Garantien werden ausdrücklich als Lücke geführt.
- [x] Gemeinsame Tests prüfen Lesen nach Neustart, konkurrierende Änderungen, Fehler und doppelte Übernahme. Register-spezifische Transaktionen bleiben separat geprüft.
- [x] Die Probe wählt den Adapter ausschließlich im Zusammenbau. Ein Bericht nennt je Plattform verbleibende Freigabebedingungen und den Rückweg. Kein paralleles produktives Schreiben.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Der Vergleich in app/session-migration liest den Verlauf nach erneutem Öffnen. SQLite und Ersatz durchlaufen die Registerszenarien. Der Gesamtbestand in JSON garantiert keine separaten Registertransaktionen. agent-providers/08 bleibt in eigener Prüfung.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
