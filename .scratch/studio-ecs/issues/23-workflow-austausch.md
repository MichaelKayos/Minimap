# 23: Workflow-Austausch und Skill-Ausgabe

**What to build:** Bibliothek, BPMN-Austausch, Workflow-Paket und Skill-Ausgabe aus PR #276 zeigen Herkunft und Bindungen im ECS.

**Type:** task

**Plan:** [Entscheidungen D6, D11, D15](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 17, 20, workflows/29, workflows/30, workflows/31, workflows/32

**Status:** ready-for-agent

## Umsetzungsschnitt

Die bestehende Paketausgabe mit den Workflow-Skill-Operationen aus #276 verbinden. Den externen Schreibweg nur nach Diff und ausdrücklicher Aktion verwenden. In einer temporären Umgebung Rechte, Fremdordner und unvollständigen Import abprüfen.

## Abnahmekriterien

- [ ] Import prüft fehlende Typen und weist auf drohenden Verlust hin. Ein Paket überträgt weder Laufjournal noch lokale Berechtigungen.
  - Prüfung: critical · Das importierte Paket enthält keine privaten Rechte · manual
- [ ] Nur veröffentlichte Workflows liefern Skills. Vergleich und Klick sind vor dem Schreiben erforderlich. Fremde Dateien bleiben unverändert.
  - Prüfung: critical · Der fremde Ordner bleibt bytegleich · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Rundlauf mit gebundenem Teilprozess, verändertem Skill-Ordner und verweigerter Ausgabe · manual

## Comments

21.12.2026 · Übergabe an den Autopilot. Skill-Ausgabe aus #276 als Fremdblocker.
