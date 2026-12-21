# 04: Eignung für regulierte Kundenprojekte: DORA und Maschinen-Software untersuchen

**What to build:** Ein getrenntes Screening für Finanz- und Industrieprojekte durchführen und entscheiden, ob Minimap überhaupt zusätzliche projektbezogene Compliance-Methoden unterstützen sollte.

**Type:** research

**Status:** needs-triage

## Anlass und Bezug

Individualsoftware – Wochenbriefing, 21.12.2026 (Ausgabe 02): [EBA: DORA-Designation 2026](https://eba.europa.eu/publications-and-media/press-releases/eba-eiopa-and-esma-designate-19-ict-third-party-providers-critical-based-their-2026-dora-designation), [Verordnung (EU) 2023/1230](https://eur-lex.europa.eu/eli/reg/2023/1230/oj?locale=de), [DKE: DIN EN 50742 (2027-02 / EN 50742:2026)](https://www.dke.de/de/normen-standards/dokument?id=7249978&type=dke%7Cdokument).

Die EBA-Liste und die Maschinenregelungen betreffen unterschiedliche Rollen und Produkte. Weder aus einer Anbieterwahl noch aus der Nutzung eines Entwicklungswerkzeugs folgt automatisch eine eigene regulatorische Einstufung. Keinen Ersatz für spezialisierte Safety-/Compliance-Systeme entwerfen.

Bezug: [Compliance](../spec.md), [CRA-Research (02)](02-research-cra-open-source-und-release.md), [Produkthaftung (03)](03-research-produkthaftung-und-evidenz.md), [Verified Delivery](../../verified-delivery/spec.md), [Agent Providers](../../agent-providers/spec.md).

Vorgeschlagene Priorität: P2 – optionale Markt-/Nutzerresearch, nicht Voraussetzung für den Desktop-Release.

## Research-Fragen

- Finanz: Wann betreffen DORA und Dienstleisterrisiken ein Kundenprojekt, welche Anbieter- und Nachweisfragen könnten bei agentischen Sessions entstehen?
- Industrie: Wann fällt Software in den Maschinen-/Sicherheitskontext, welche Unterschiede bestehen zwischen Verordnung, Norm und projektspezifischer Risikobeurteilung (inkl. Normenstatus)?
- Gibt es belegbaren Nutzerbedarf für sichere, optionale Vorlagen, Anbieterinventar, Änderungenachweise oder Freigabepunkte, statt eines eigenen Compliance-Produkts?

## Abnahmekriterien

- [ ] Zwei getrennte Anwendbarkeits-Screenings benennen Primärquellen, Stand, Rollen und relevante Auslöser; DORA-Designation und EN-Normenstatus werden korrekt eingeordnet, Rechtsfragen bleiben offen bis Fachprüfung.
- [ ] Je Branche mindestens ein synthetischer Einsatzfall und ein Nicht-Anwendungsfall; potenzieller Nachweisbedarf, bestehende Fähigkeiten, Verantwortung des Kunden, des Anbieters bzw. von Minimap sowie Datenschutzgrenzen sind transparent.
- [ ] Eine zielgruppenspezifische Research-Fragenliste für Interviews mit RE/QA, Security/Compliance und Projektleitung beschreibt, welche Evidenz nötig wäre, um Nutzerbedarf zu bestätigen. Keine fiktiven Interviews als Fakten ausgeben.
- [ ] Go/reshape/defer/no-go je Branche mit nachvollziehbarer Begründung, Risiko, Kosten und höchstens wenigen optionalen Folgeideen. Keine branchenspezifische Funktionsentwicklung, keine Zulassungs- oder Konformitätszusage.

## Ergebnis und Abgrenzung

`research/regulierte-kundenprojekte/ergebnis.md` mit Branchen-Screenings, Nutzerhypothesen, Validierungsplan und Entscheidung. Das Ergebnis enthält beobachtete Fakten, Interpretation, Evidenzstärke, Grenzen und offene Entscheidungen getrennt. Nur Research; keine Produktcodeänderung, keine automatische Beauftragung oder Freigabe. Folge-Tickets erst nach Triage.

## Comments

- 2026-12-21: Als Research-Vorschlag aus den Montags-Reports (Ausgaben 01/02) erfasst. Quellenlinks aus der Nachsicht der öffentlich zugänglichen Primärquellen; keine fertige Recherche oder Umsetzungsentscheidung.
