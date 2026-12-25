# 42: Projektbezogene Anbieter- und Modellwahl anhand realer Aufgaben untersuchen

**What to build:** Ermitteln, welche reproduzierbaren Qualitäts- und Aufwandsmessungen in einem konkreten Projekt eine nachvollziehbare Wahl von Anbieter, Modell und Aufwand unterstützen.

**Type:** research

**Status:** needs-triage

## Anlass und Bezug

Individualsoftware – Wochenbriefing, 21.12.2026 (Ausgabe 02): [Uber SWE Benchmark: Scoring Coding Agents on Our Own Merged Pull Requests](https://www.uber.com/us/en/blog/uber-swe-benchmark/), 16.12.2026.

Uber berichtet über eine Bewertung an eigenen historischen Aufgaben. Öffentliche Rankings ersetzen keine projektbezogene Evaluation. Der bestehende Harness-Entwurf in #115 ist der Besitzer des wiederholbaren Prüfstands (harness-evaluation/01, /02). Dieser Auftrag fokussiert die Nutzungsentscheidung und zusätzliche Anforderungen an dessen Methodik.

Bezug: [Agent Providers](../spec.md), [Prüfstand für Übergaben (37)](37-pruefstand.md), [Ergebnisse vergleichen (39)](39-vergleich.md), [Kosten](../../kosten/spec.md), [Agent Harness, Draft #115](https://github.com/MichaelKayos/Minimap/pull/115) – `harness-evaluation/01` und `/02`.

Vorgeschlagene Priorität: P1 – vorbereitende Forschung; kein zweiter Harness-Prüfstand.

## Research-Fragen

- Welche realen Aufgabentypen sind für Minimap-Nutzer repräsentativ (Bug, Feature, Refactoring, Review/Test), welche Erfolgskriterien sind unabhängig vom Modell?
- Wie vermeiden wir Daten-/Lösungslecks aus Historie und Tests, messen Streuung und vergleichen nur unter vergleichbaren Umgebungen, Werkzeugen, Budgets und Freigaben?
- Wie wird eine aufgabenspezifische Empfehlung mit Qualität, Zeit, beobachteten Tokens, tatsächlich berichteten Kosten bzw. unbekannten Kosten bei Abos und Grenzen dargestellt, ohne universelle Rangliste?

## Abnahmekriterien

- [ ] Aus der Uber-Methodik sind Auswahl, Isolation, Testableitung, Validierung, Kostenmessung und Limitationen herausgearbeitet und auf #115 (bestehende Experimente und Besitzer) abgebildet; keine zweite Ausführungsmechanik.
- [ ] Eine kuratierte Vorschlagsliste von fünf bis acht historischen, öffentlichen bzw. synthetischen Aufgaben mit Ausgangs-SHA/Fixture, lösungsfreiem Auftrag, unabhängiger Erfolgsprüfung, Risiko, Datenschutz und Freigabebedarf ist erstellt. Aufgabenüberschneidungen mit #115 sind explizit markiert.
- [ ] Ein Messprotokoll definiert mindestens Ergebnisqualität, Regressionen, Zeit, Rückfragen, Wiederholungen/Streuung, Aufwand und Kostenherkunft; fehlende Kosten bleiben unbekannt statt null. Modell-, Harness-, Prompt- und Umgebungsunterschiede bleiben erkennbar.
- [ ] Eine Entscheidungsvorlage bewertet, für welche realen Anbieter-/Modellwahlfälle die Daten nützlich wären und welche Anforderungen als Ergänzung an #115 gehen; allenfalls ein Tabellenbeispiel mit als synthetisch gekennzeichneten Daten, keine echten kostenpflichtigen Läufe ohne gesonderte Freigabe.

## Ergebnis und Abgrenzung

`research/projektbezogene-agentenbewertung/ergebnis.md` mit Benchmark-Anforderungen, Aufgabenkatalog, Messschema und Übergabe an Harness-Evaluation. Das Ergebnis enthält beobachtete Fakten, Interpretation, Evidenzstärke, Grenzen und offene Entscheidungen getrennt. Nur Research; keine Produktcodeänderung, keine automatische Beauftragung oder Freigabe. Folge-Tickets erst nach Triage.

## Comments

- 2026-12-21: Als Research-Vorschlag aus den Montags-Reports (Ausgaben 01/02) erfasst. Quellenlinks aus der Nachsicht der öffentlich zugänglichen Primärquellen; keine fertige Recherche oder Umsetzungsentscheidung.
