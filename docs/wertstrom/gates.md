# Gates

Ein Gate stützt sich auf Belege, nicht auf Zustimmung. Vier Arten von Nachweis, vom Workflow getrennt gehalten:

- **Automatisch:** Skript oder CI. Kein Mensch kann es überstimmen, nur mit Grund überspringen.
- **Agentenprüfung:** der Autor-Skill prüft seine eigenen Fertigkriterien. Zählt nie allein.
- **Unabhängige Prüfung:** neue Session ohne Vorwissen. Sie ändert am Gegenstand nichts. `prove-pr-done` setzt nach seiner eigenen Regel zusätzlich Label und Kommentar am Pull Request.
- **Mensch:** entscheidet und nennt den Grund.

| Gate | Automatisch | Unabhängige Prüfung | Mensch entscheidet | Belegt in |
| --- | --- | --- | --- | --- |
| **G1** Problem verstanden | `wertstrom:spur`: Abschnitt Problem vorhanden | `review-plan problem` | Ja, oder weiter forschen | Plan |
| **G2** Produktnutzen plausibel | Hypothese und Ziel vorhanden | `review-plan problem` | Weiter, parken, verwerfen | Plan |
| **G3** Scope und Anforderungen abgestimmt | Jede Anforderung mit Rang und Quelle | `review-plan anforderungen` | Ja, oder Anforderungen | Plan |
| **G4** Lösung validiert | entfällt | `review-plan loesung` am Clickdummy | Ja, oder Entwurf | Plan, Clickdummy |
| **G5** Architektur tragfähig | entfällt | `review-quality-attributes plan` | Ja, oder Technik | Plan, ADR |
| **G6** Work Items bereit | Kein Muss ohne Ticket | `trace-value`, `ready-for-orchestrator` gegen `DEFINITION_OF_READY.md` | Bereit, oder neu schneiden | Tickets |
| **G7** Implementierung abgeschlossen | `Entwurf grün` oder `CI grün` auf dem letzten Commit | `integration-review` | Fertig, oder Nacharbeit | Pull Request |
| **G8** Akzeptanzkriterien verifiziert | `wertstrom:spur --belegt`: jedes Kriterium mit gültigem Beleg | `prove-pr-done` | Fertig, oder Nacharbeit | Tickets |
| **G9** Qualitätsanforderungen erfüllt | `CI grün`, `npm run quality:change` | `review-quality-attributes aenderung`, `prove-pr-done` gegen `DEFINITION_OF_DONE.md` | Fertig, oder Nacharbeit | Pull Request |
| **G10** Release freigegeben | CI, Nachtlauf, Prüfsummen | `review-quality-attributes`, `release-readiness` | Freigeben, Nacharbeit, verschieben | Plan, Release |
| **G11** Kundennutzen evaluiert | entfällt | `evaluate-outcome` in neuer Session | Erreicht, teilweise, verfehlt, unbekannt | Plan |

Zwei Ausnahmen, beide mit weniger Nachweis und darum begrenzt:

- **`fast`:** Für G7 und G9 fehlen `integration-review` und `review-quality-attributes`. Unabhängig prüft nur `prove-pr-done`. Darum ist das Profil bei Verträgen, Daten, Rechten und Sicherheit nicht erlaubt.
- **`hotfix`:** Für G8 ersetzt `integration-review` den Lauf von `prove-pr-done`; es prüft zuerst, ob der Test die Störung zeigt.

## Menschliche Freigabe ist Pflicht

Bei Risiko, Kosten, Unumkehrbarem oder geschäftskritischen Folgen entscheidet immer ein Mensch, in jedem Profil:

- Merge auf `main` und Schließen von Tickets
- Bau der Pakete, Veröffentlichen, Zurückziehen
- Migration gespeicherter Daten, geänderte Rechte, neue Verträge (G5)
- Verwerfen einer Idee, Entfernen einer Funktion
- Überspringen eines Gates
- Push und Kommentare nach außen, soweit nicht schon beauftragt

## Eintragen

Der Schritt „Entscheidung festhalten“ schreibt vor jeder Folge die Zeile unter `## Gates` des Plans, bei einem Ticket ohne Plan unter `## Comments`. Format: [Planvorlage](../../.claude/skills/intake-work/plan-template.md). Ein wiederholtes Gate bekommt eine neue Zeile, die letzte zählt. Nur Minimap-Läufe haben zusätzlich ein Journal; es bleibt auf dem Rechner und enthält auch den Grund der Bestätigung. Geheimnisse, die der Lauf kennt, weist Minimap dort ab.
