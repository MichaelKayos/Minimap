# 13: Ausgangsstand der Ereignisintegration prüfen

**What to build:** Den tatsächlichen Zielstand für die Korrekturen aus #288 festhalten und die widersprüchlichen Ticketnummern zuordnen.

**Type:** review

**Plan:** [Umsetzungsplan · A](../../architecture/specs/plugin-app-core.md#a-ereignisse-und-workflows) · [Review · #288](../../architecture/research/plugin-app-core/README.md)

**Status:** needs-triage

## Umfang

PR #288, zuletzt 11c648cd7. Basis ist 11c648cd7 oder ein nachweislich gleichwertiger Nachfolger. Im Integrationsordner zuerst die Änderungen zu architecture/123, 124, 128, 129, 133, 134, 136 und 137 nach Dateititel und Code prüfen. Im parallelen Persistenzentwurf werden dieselben Nummern anders verwendet. Keine Umnummerierung fremder Arbeit und kein Merge im Rahmen dieses Tickets.

## Abnahmekriterien

- [ ] Für jeden der acht Bezüge nennt das Protokoll Commit, vorhandene Datei, zuständiges Modul und gültige Ticketkennung.
  - Prüfung: critical · Ein namensgleiches Ticket ohne fachlichen Bezug wird als Kollision erkannt und schaltet nichts frei. · manual
- [ ] Im Stand des ausführenden Ordners sind Katalog, Trigger, Eingriffe, Git-Port und gemeinsamer Dateiwächter tatsächlich vorhanden. Fehlendes hält diese Prüfung offen.
  - Prüfung: critical · Stichprobe über definePlugin, createGates, den Workflow-Auslöser und zwei Verbraucher eines Dateiwächters im selben Checkout. · manual
- [ ] Die aktuellen Regressionsergebnisse und der konkrete Arbeitszweig für die Folgeaufträge sind protokolliert.
  - Prüfung: critical · Die sieben A-Fälle sind mit ihrem Ist-Ergebnis erfasst. Eine bereits korrigierte Abweichung erhält einen positiven Gegenbeleg. · manual

## Comments

21.12.2026 · [Nachprüfung auf #288 bei 9de4b1976](../../architecture/research/plugin-app-core/ausgangsstand.md#nachprüfung-auf-dem-neueren-ereigniszweig). Die elf Watcher-Fälle bestehen auf Windows. A1–A7 bleiben offen. Den gemeinsamen Stand erneut prüfen, sobald die Pfadkorrektur enthalten ist.

21.12.2026 · [Vorprüfung am gemeinsamen Stand abe4cc3e0](../../architecture/research/plugin-app-core/ausgangsstand.md) mit acht Zuordnungen und der Gegenprobe zu den Windows-Testpfaden. Die Abnahme bleibt offen.

21.12.2026 · Prüfauftrag an eine Person. Der Abschluss verlangt den bezeichneten Stand und die dokumentierte Entscheidung.
