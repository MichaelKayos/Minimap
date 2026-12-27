---
stage: verify
---
# 03: Sessions aller Konten lesen und unterscheiden

**What to build:** Raster, Verlauf, Verbrauch und Jobs zeigen die Sessions aller registrierten Konfigurationsordner, jede ihrem Konto zugeordnet.

**Type:** task

**Blocked by:** 01, 02, 04

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) Q8, Q13, R1, D5, D6 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

Weg nach [01](01-sessions-je-konfigurationsordner.md) und R1: SDK-Aufrufe je Konto in einem Worker-Thread mit eigener Umgebung; eigene Leser bekommen die Wurzel als Parameter. `process.env` wird zur Laufzeit nie geändert.

## Abnahmekriterien

- [x] Eine Session, die außerhalb von Minimap mit dem `CLAUDE_CONFIG_DIR` eines registrierten Kontos gestartet wurde, erscheint im Raster ihres Ordners (Q8).
  - Prüfung: standard · E2E oder Port-Test mit zwei Testordnern · manual
- [x] Ordner, die nicht registriert sind, liest Minimap nicht.
  - Prüfung: standard · Test mit nicht registriertem Ordner · manual
- [x] Dieselbe Session-ID in zwei Ordnern ergibt zwei Einträge, die Liste, Verträge und Oberfläche getrennt ansprechen (D5).
  - Prüfung: review · Test mit zwei Testordnern und gleicher ID · manual
- [x] Mit nur einem Konto bleiben Liste und Reihenfolge unverändert. Fällt ein weiteres Konto aus, bleiben die übrigen sichtbar.
  - Prüfung: standard · bestehende Tests der Sessionliste, Test mit defektem Ordner · manual
- [x] Umbenennen, Archivieren und Fortsetzen wirken im Ordner des Kontos der Session. Die Schreibreservierung unterscheidet auch Terminal- und Hintergrund-Sessions nach Konto.
  - Prüfung: review · Test mit gleicher Session-ID in zwei Ordnern · manual
- [x] Vor dem Entfernen eines Kontos zählt Minimap auch laufende Sessions aus Ordnern, die gerade nicht offen sind, und aus fremden Terminals.
  - Prüfung: standard · Test mit laufender Session in einem nicht offenen Ordner · manual
- [x] Nach dem Entfernen eines Kontos verschwinden seine Sessions aus dem Raster. Nach erneutem Hinzufügen erscheinen sie wieder (Q13).
  - Prüfung: standard · Test entfernen und hinzufügen · manual

## Comments

2026-12-20: Übergabe an den Autopilot.

2026-12-23: Mit dem Code nach dem Merge von main (`e828d7da6`) abgeglichen, Kriterien und Blocker angepasst (Entwurf, D1 bis D11).

2026-12-23: Gebaut in Welle 4, Prüfung am Ende. Commits `af3b1db25`, `9bfb5a37a`, `46e51d6d2`, `095b04814`, `460a11be7`, `97aa68dd3`. Trägt eine zweite Session dieselbe ID in einem anderen Konto, bekommt sie einen eigenen Namen in der App (`session-accounts.json`). Grenzen: Ein Kontoordner, der hängt, hält die Liste bis zu 30 s auf; die Schreibreservierung je Konto ist an der Reservierung selbst geprüft, nicht mit echten Starts.

2026-12-24: Prüfung: alle Kriterien erfüllt (`account-lists.test.ts`, `account-folders.test.ts`, `account-parts.test.ts`). Nach der Prüfung behoben: Ein hängender Ordner eines weiteren Kontos hält die übrigen nicht mehr auf, nach 5 s gilt es als nicht lesbar (`795d83558`); gleiche Kennungen werden erst vergeben, wenn alle Konten gelesen sind (`4ce361f17`). Grenzen: Hängt erst das Lesen nach der Ordnerprüfung, wartet die Liste bis zu 30 s. Mehrere hängende Netzlaufwerke zugleich können Dateizugriffe der App bremsen. `CI grün` auf `9f9dceb29` (Lauf 51530868447: Unit-Tests, ganze E2E-Suite und Coverage unter Linux, Plattform-Tests unter Windows; für macOS war bei GitHub kein Rechner frei).
