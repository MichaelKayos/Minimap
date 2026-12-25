# 65: Requirements-Traceability vom Bedarf bis zur Abnahme untersuchen

**What to build:** Untersuchen, wie ein schlanker, versionierter Nachweis vom Nutzerbedarf über Anforderungen und Entscheidungen bis zu Ticket, Prüfkriterium und Abnahme mit Minimaps vorhandenen Artefakten gelingen kann.

**Type:** research

**Status:** needs-triage

## Anlass und Bezug

Individualsoftware – Wochenbriefing, 14.12.2026 (Ausgabe 01): [ISO/IEC/IEEE DIS 29148](https://www.iso.org/standard/94091.html), [veröffentlichte Ausgabe 29148:2018](https://www.iso.org/standard/72089.html), IREB AI4RE; 21.12.2026 (Ausgabe 02): IREB-Studie zur User-Story-Qualität.

Nicht alle links in einem Board sind fachliche Traceability. Die DIS-Fassung ist als Entwurf zu behandeln; das Research muss veröffentlichte Norm und Entwurf trennen und darf keine Konformität behaupten.

Bezug: [Anforderungen importieren](../specs/anforderungen-importieren.md), [Ticketformat](../../../docs/agents/issue-tracker.md), [Verified Delivery](../../verified-delivery/spec.md), [Projektkarte, Draft #268](https://github.com/MichaelKayos/Minimap/pull/268), [Studio-Methoden, Draft #163](https://github.com/MichaelKayos/Minimap/pull/163), [Studio ECS, Draft #292](https://github.com/MichaelKayos/Minimap/pull/292).

Vorgeschlagene Priorität: P1 – Voraussetzung für belastbare Übergaben und Änderungsfolgen.

## Research-Fragen

- Welche Rück- und Vorwärtsbezüge braucht eine Person für Herkunft, Änderungsanalyse und Abdeckung, welche sind aus bestehenden Artefakten ableitbar?
- Wie bleiben Bezug und abgenommene Fassung bei Rename, Split, Zusammenführung, fehlender Quelle oder neuer Anforderungsfassung unterscheidbar?
- Reichen Markdown-Referenzen und bestehende Modellentscheidungen oder braucht es zusätzliche Semantik? Keine zweite Projektkarte oder Artefaktverwaltung.

## Abnahmekriterien

- [ ] Die öffentlich belegbaren Anforderungen und Methoden aus ISO/IEC/IEEE 29148 und IREB sind mit Versionsstatus, Geltungsbereich, Quellen und offenen Normtextfragen dokumentiert; Entwurf nicht als geltende Norm ausgeben.
- [ ] Eine Ist-Matrix zeigt Bedarf, Anforderung, Entscheidung, Akzeptanzkriterium, Prüffall, Beleg und Release-Fassung mit bestehenden Pfaden bzw. den geplanten Modellen aus #163/#268/#292; Lücken und Überschneidungen sind benannt.
- [ ] Drei Beispielketten aus repräsentativen Minimap-Tickets oder synthetischen Projekten zeigen normale Lieferung, Anforderungsänderung nach Abnahme und fehlerhafte/fehlende Referenz mit Auswirkungsanalyse.
- [ ] Mindestens zwei Ansätze (nur bestehende abgeleitete Verweise, ergänzende typisierte/versionierte Bezüge) sind hinsichtlich Arbeitsaufwand, Portabilität, Verlässlichkeit und Nutzerwert verglichen; Vorschlag mit ausdrücklich nicht benötigten Daten und zugehörigem Besitzer.

## Ergebnis und Abgrenzung

`research/requirements-traceability/ergebnis.md` mit Begriffsmatrix, Beispielen, Variantenvergleich und Entscheidungsvorschlag. Das Ergebnis enthält beobachtete Fakten, Interpretation, Evidenzstärke, Grenzen und offene Entscheidungen getrennt. Nur Research; keine Produktcodeänderung, keine automatische Beauftragung oder Freigabe. Folge-Tickets erst nach Triage.

## Comments

- 2026-12-21: Als Research-Vorschlag aus den Montags-Reports (Ausgaben 01/02) erfasst. Quellenlinks aus der Nachsicht der öffentlich zugänglichen Primärquellen; keine fertige Recherche oder Umsetzungsentscheidung.
