# 42: Monitor mit Kindläufen, eindeutiger Steuerung und Ergebnis

**What to build:** Der Laufmonitor zeigt Aufrufe als Kindläufe mit Drilldown und Brotkrume, Instanzen einer Mehrfachaufgabe als Zeilen mit „Session öffnen“, eine eindeutige Steuerung (läuft: Pause; pausiert: Fortsetzen) und das Ergebnis eines fertigen Laufs als Überschrift.

**Type:** task

**Blocked by:** 38, 39

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E6 · Befunde F5, F17, F23, F24 · Einstieg `monitor/RunMonitor.vue`, `RunInspector.vue`, `RunControls.vue`, `RunHistory.vue`, `EvidenceSession.vue`

## Abnahmekriterien

- [ ] Während ein Lauf läuft, bietet die Steuerung „Pause“ und kein aktives „Fortsetzen“; pausiert umgekehrt.
  - Prüfung: standard · Komponententest je Zustand · manual
- [ ] Ein Aufrufknoten im Lauf listet seine Kindläufe mit Statuswort; ein Klick öffnet den Kindlauf, die Brotkrume führt zurück.
  - Prüfung: standard · E2E-Journey mit verschachteltem Lauf · manual
- [ ] Ein fertiger Lauf zeigt oben sein Ergebnis (benannter Endzustand und Zusammenfassung, siehe 44) statt der Liste aller Knotennamen; Verlauf und Bibliothek zeigen dasselbe Wort.
  - Prüfung: standard · Komponententest · manual
- [ ] Die Statusleiste eines Laufs zählt Aufgaben („7 von 11“), nicht Gateways.
  - Prüfung: standard · Komponententest · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E6). Offen vor dem Bau: keine über die Blocker hinaus. Prüftiefen sind Vorschläge.
