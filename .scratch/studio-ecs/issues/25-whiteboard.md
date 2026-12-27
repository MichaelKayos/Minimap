# 25: Whiteboard-Platzierungen anbinden

**What to build:** Mehrere Whiteboards, Listen und interaktive Abläufe zeigen dasselbe fachliche Objekt über unabhängige Platzierungen.

**Type:** task

**Plan:** [Entscheidungen D3, D9, D14](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 01, 13, 24, whiteboard-canvas/27, whiteboard-canvas/28

**Status:** ready-for-agent

## Umsetzungsschnitt

Auf Platzierungen und bestätigte Auswahlen aus #79 aufsetzen. Quelle und Platzierung haben unterschiedliche Eigentümer. Aktuelle und fixierte Referenz gemeinsam prüfen. Private Inhalte auch bei verschachtelten Kopien ausfiltern.

## Abnahmekriterien

- [ ] Ein aktueller und ein fixierter Verweis zeigen Revision 8 und 7 gleichzeitig. Verschieben, Löschen einer Platzierung und Kopieren der Quelle wirken getrennt.
  - Prüfung: standard · Nach Löschen von B existiert der Quellschritt weiter · studio
- [ ] Eine geänderte Auswahl zeigt vor Übergabe die Reihenfolge und den Kontext. Entfernte und private Quellen legen keine Vorschauinhalte offen.
  - Prüfung: standard · Die Vorschau enthält nur bestätigte Quellen · studio
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Zwei Boards mit einem gemeinsamen Schritt, Rückweg und einer privaten Unterquelle · studio

## Comments

21.12.2026 · Übergabe an den Autopilot. Bezug und Auswahl aus #79 fehlen noch.
