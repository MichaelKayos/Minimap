# 15: Inventar im Studio untersuchen

**What to build:** Die Inventaransicht trennt statische Hinweise, bestätigte Registrierungen und beobachtete Instanzen. Filter und Rückverweise funktionieren je Stand und Umgebung.

**Type:** task

**Plan:** [Quellnavigation](../specs/quellnavigation.md) · [Entscheidungen D1, D8, D11](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Anforderungen:** A1, A2, A3

**Blocked by:** 06, 07, 09

**Status:** ready-for-agent

## Umsetzungsschnitt

Bestandsfund und Laufzeitmeldung getrennt filtern. Nur Quellen des gewählten Standes anzeigen. Die Datei inventar.json aus der Werkbank ist ein Beispiel und darf weder importiert noch als aktuelle Laufzeit gelesen werden.

## Abnahmekriterien

- [ ] Die Wahl eines Watchers führt direkt zur richtigen Quelle und ihren Verbrauchern. Suchwechsel, leere Treffer und gelöschte Dateien lassen keine falsche Auswahl zurück.
  - Prüfung: standard · Bei identischen Dateinamen öffnet sich die richtige Revision · studio
- [ ] Eine Zuordnung zeigt vor der Übernahme den Unterschied. Ein fremder Branch verändert die lokale Fassung nicht.
  - Prüfung: standard · Die Modellrevision bleibt bei bloßer Ansicht unverändert · studio
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Studio-Test mit zwei Ständen, gleichnamigen Dateien, abgelaufener Beobachtung und Filterwechsel · studio

## Comments

23.12.2026 · #331 beginnt nach den Merges von #317 und #280 auf 565b2ce70. Die Anmeldungen von workflow.board und workflow.config sind als getrennte Fundstellen verifiziert. Die Navigationsfunktion bleibt offen.

![Gemeinsamer Wächter für workflow.config und workflow.board](assets/15-inventar-1.png)

22.12.2026 · Unter Studio → Produktmodell → Laufzeiten lassen sich Anbieter, beobachtete Instanzen und Verbraucher eines Dateiwächters filtern und aktualisieren. Quellnavigation mit Revision und der Zuordnungsdialog stehen aus. [Prüfweg und Grenzen](../research/integration-292.md).

21.12.2026 · Übergabe an den Autopilot. Projektion aus 06/07, keine Live-Prozesssuche.
