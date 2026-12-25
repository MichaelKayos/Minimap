# 01: Grundsätze und Ebenen des Harness grillen

**What to build:** Welche Grundsätze gelten für den Harness, den Minimap um die Schleifen der Anbieter legt, und welcher Baustein gehört auf welche Ebene?

**Type:** grilling

**Status:** resolved

[Leitidee und Ebenen](../spec.md#leitidee) · [FreeHand-Recherche](../research/freehand/uebernahme.md)

## Abnahmekriterien

- [x] Die fünf Leitideen der Spec sind angenommen, geändert oder verworfen, jeweils mit Grund.
  - Prüfung: standard · Entscheidungen stehen als nummerierte Punkte in der Spec · manual
  - Beleg: manuell · H1–H5 in der Spec
- [x] Jeder Baustein B1–B15 der Recherche hat eine Ebene (T, N, M, H) und ein Urteil: übernehmen, anpassen, zurückstellen oder nicht übernehmbar.
  - Prüfung: standard · Tabelle in der Recherche vollständig und mit der Spec abgestimmt · manual
  - Beleg: manuell · H6: Tabelle der Recherche gilt, B7 angepasst
- [x] Der Begriff „Harness“ ist entschieden und steht im `GLOSSARY.md` oder ist bewusst verworfen.
  - Prüfung: standard · Eintrag grenzt sich von „Laufzeit“ und „Agentenauftrag“ ab · manual
  - Beleg: manuell · H7, Eintrag **Harness** im Glossar
- [x] Die Zuordnung der bestehenden Bereiche zum Epic ist entschieden: verwandt bleiben oder wechseln.
  - Prüfung: review · `epic:` der Bereiche entspricht der Entscheidung · manual
  - Beleg: manuell · H8, `epic:` in sechs Bereichen gesetzt
- [x] Für jede Lücke gibt es ein Wayfinding- oder Bauticket. Bereits zugeschnittene Tickets anderer Bereiche werden verlinkt und nicht kopiert.
  - Prüfung: standard · keine doppelten Tickets über Bereiche hinweg · manual
  - Beleg: manuell · Lücken der Tabelle „Der Harness heute“: B6 → agent-harness/08, Last → agent-harness/09, Grenzen → laufgrenzen, Messung → harness-evaluation, Laufereignisse → 03, Werkzeuge → agentenwerkzeuge

## Comments

- 2026-12-19: [ADR 0029](../../../docs/adr/0029-ollama-als-eigener-anbieter.md) sagt, dieses Grilling nehme Ollama als Ausnahme zu Leitidee 1 auf (Ebene M, Minimap führt die Schleife). H1 bis H8 nennen sie nicht. Die Spec führt die Ausnahme jetzt unter Leitidee 1 und im Abschnitt „Für Ollama: die eigene Schleife“; ob H1 sie ausdrücklich nennt, steht unter den offenen Fragen der [Spec](../spec.md#offene-fragen). Status und Entscheidungen unverändert.
- 2026-12-23: H8 ist ersetzt (Entscheidung des Nutzers): Das Epic „Agent Harness“ ist aufgelöst, der Bereich bleibt für H1 bis H7. H1 nennt jetzt die Ausnahme Ollama (M3); die offene Frage dazu ist damit beantwortet. H2 hat den Nachtrag zu M2 und M4. Einzelheiten in der [Spec](../spec.md#entscheidungen-grilling-19-dezember-2026).

## Answer

Gegrillt am 19. Dezember 2026 mit dem Nutzer. Ergebnis: Entscheidungen H1–H8 in der [Spec](../spec.md#entscheidungen-grilling-19-dezember-2026). Leitideen 1, 2 (als Grundsatz, geprüft in 02), 3 und 5 (Pflicht ab Prüfstand) angenommen; 4 geändert zu einem Ereigniskatalog für alle Läufe mit Journalen als Wahrheit. Bausteine nach der Recherche, B7 auf den Katalog. „Harness“ intern im Glossar. Sieben Bereiche im Epic. Neue Lücken-Tickets: 08 und 09.
