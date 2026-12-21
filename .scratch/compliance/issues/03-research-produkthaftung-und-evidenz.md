# 03: Software-Produkthaftung und Nachvollziehbarkeit der Agentenlieferung untersuchen

**What to build:** Die neue deutsche Produkthaftungsregelung im Hinblick auf Minimap als Softwareprodukt und auf mit Minimap erstellte Kundenprodukte getrennt untersuchen.

**Type:** research

**Status:** needs-triage

## Anlass und Bezug

Individualsoftware – Wochenbriefing, 14.12.2026 (Ausgabe 01): [BGBl. 2026 I Nr. 321 – Gesetz zur Modernisierung des Produkthaftungsrechts](https://recht.bund.de/bgbl/1/2026/321/VO.html), [ProdHaftG](https://www.gesetze-im-internet.de/prodhaftg_2026/BJNR1410B0026.html), [EUR-Lex: Richtlinie (EU) 2024/2853](https://eur-lex.europa.eu/DE/legal-content/summary/defective-products-liability.html).

Anlass ist die Reform für digitale Produkte. Unterscheiden: eigene Release-Verantwortung, Agenten-/Drittanbieterbeziehungen und Verantwortung der Nutzer für deren Softwareentwicklung. Minimap wird nicht zur Haftungsfreistellung oder Rechtsberatung.

Bezug: [Compliance](../spec.md), [Verified Delivery](../../verified-delivery/spec.md), [Release](../../release/spec.md), [CRA-Research (02)](02-research-cra-open-source-und-release.md).

Vorgeschlagene Priorität: P1 – Risiken und Produktgrenzen verstehen, keine juristische Einstufung vorwegnehmen.

## Research-Fragen

- Welche Tatbestände, Rollen, zeitliche Abgrenzungen und möglichen OSS-Ausnahmen sind zu prüfen? Welche Aussagen sind rechtlich offen?
- Welche Daten können eine konkrete Version, Auftrag, Prüfstand, Freigabe und Update-/Fehlerbehandlung tatsächlich nachvollziehbar machen? Wo entstehen Datenschutz-/Aufbewahrungskonflikte?
- Welche Nachweise sind lediglich hilfreich, welche ggf. rechtlich relevant, und welche wären unverhältnismäßig oder erzeugen trügerische Sicherheit?

## Abnahmekriterien

- [ ] Aus dem Gesetzestext und der EU-Richtlinie sind einschlägige Artikel/Paragraphen, Stand, Rollen und offene Anwendungsfragen belegt; Ausnahmen und Übergangsregeln werden getrennt von CRA behandelt und zur juristischen Prüfung markiert.
- [ ] Mindestens drei Fälle (OSS-Distribution, mögliches kommerzielles Minimap-Angebot, reguliertes Kundenprodukt) sind hinsichtlich beteiligter Rollen und möglicher Risiken abgegrenzt, ohne Haftungsentscheidung zu behaupten.
- [ ] Eine Evidenzmatrix verknüpft mögliche Nachweisbedarfe mit bestehenden Prüfplan-, Beleg-, Review- und Release-Artefakten sowie fehlenden Informationen. Für jede vorgeschlagene neue Aufbewahrung sind Zweck, Datenminimierung, Zugriff und Löschoption erörtert.
- [ ] Empfehlung benennt sinnvolle Folgefragen und potenzielle Produktanforderungen (oder keine Änderung), deren Verantwortliche und erforderliche Freigaben. Keine Compliance-Zusage, kein automatisches Archivieren von Agententranskripten.

## Ergebnis und Abgrenzung

`research/produkthaftung/ergebnis.md` mit Fallmatrix, Evidenzbedarf und offenen Rechtsfragen. Das Ergebnis enthält beobachtete Fakten, Interpretation, Evidenzstärke, Grenzen und offene Entscheidungen getrennt. Nur Research; keine Produktcodeänderung, keine automatische Beauftragung oder Freigabe. Folge-Tickets erst nach Triage.

## Comments

- 2026-12-21: Als Research-Vorschlag aus den Montags-Reports (Ausgaben 01/02) erfasst. Quellenlinks aus der Nachsicht der öffentlich zugänglichen Primärquellen; keine fertige Recherche oder Umsetzungsentscheidung.
