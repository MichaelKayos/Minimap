# 57: Ausführbare Pläne und erlaubte Wirkungen trennen

**What to build:** Binde die explizite Aktivierung einer Tabellenkopie an die geprüfte Fassung und die freigegebenen Wirkungen des Eigentümers. Nutze die bestehende Regel für lokale Rücknahme.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 05, 52, 56, erweiterungen/51

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Die Vorschau besitzt keinen ausführbaren Adapter. Eine Anzeige kann keine Berechtigung erteilen.
  - Prüfung: critical · Ein zählender Adapter erhält während der Vorschau null Aufrufe · manual
- [ ] Eine Änderung von Plan, Projekt oder Freigabe vor Ausführung führt zur erneuten Prüfung. Bereits bestätigte Zielzuordnungen bleiben geschützt.
  - Prüfung: critical · Widerruf während einer wartenden Wirkung verhindert den Aufruf · manual
- [ ] Nach Zurücksetzen greift beim nächsten Aufruf die Vorgabe. Ein laufender Aufruf mischt keine Fassungen.
  - Prüfung: review · Der begonnene Aufruf nutzt Fassung A, der nächste nach Rücknahme die Vorgabe · manual

## Comments

22.12.2026 · Die Vorgänger im Plan müssen vor der automatischen Abholung abgenommen sein.
