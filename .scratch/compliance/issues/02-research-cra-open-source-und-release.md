# 02: CRA-Anwendbarkeit und Release-Nachweise untersuchen

**What to build:** Klären, welche Anforderungen des Cyber Resilience Act je nach Distribution und Geschäftsmodell für Minimap relevant sein könnten und welche bestehenden Release-Artefakte dafür fehlen.

**Type:** research

**Status:** needs-triage

## Anlass und Bezug

Individualsoftware – Wochenbriefing, 14.12. und 21.12.2026 (Ausgaben 01/02): CRA-Umsetzung und Open Source; [EU-Kommission: CRA Open Source](https://digital-strategy.ec.europa.eu/en/policies/cra-open-source), [EU-Kommission: CRA-Umsetzung](https://digital-strategy.ec.europa.eu/de/factpages/cyber-resilience-act-implementation).

Minimap ist ein quelloffenes Desktop-Programm. Die tatsächliche Einordnung hängt von Rolle, Bereitstellung, Vermarktung und ggf. Diensten ab; MIT-Lizenz allein entscheidet sie nicht. Keine Rechtsberatung oder automatische Einstufung.

Bezug: [Compliance](../spec.md), [Lizenzliste (01)](01-lizenzliste-gebuendelte-pakete.md), [Release-Sicherheitsprüfung (05)](../../release/issues/05-sicherheitsrichtlinie-und-pruefung.md), [Security](../../security/spec.md), [Release](../../release/spec.md).

Vorgeschlagene Priorität: P1 – releasebezogene Anwendbarkeitsklärung vor möglichen Maßnahmen.

## Research-Fragen

- Welche Unterschiede bestehen zwischen rein nichtkommerzieller OSS-Bereitstellung, kommerzieller Distribution, möglichen Hosted Services und Open-Source-Steward-Konstellationen?
- Welche zeitlichen Pflichten, Rollen, Ausnahmen und Nachweise sind aus Rechtsakt, Leitlinien und Umsetzungsmeldungen belastbar bzw. ungeklärt?
- Welche Artefakte bietet Minimap schon, welche sind conditional (z. B. Inventar/SBOM, Sicherheitsrisiken, Vulnerability Handling, Meldung, Update-/Supportpolitik, technische Dokumentation)?

## Abnahmekriterien

- [ ] Eine Quellenmatrix enthält anwendbaren Rechtsakt, offizielle Kommissionsleitlinien, Veröffentlichungs- und Anwendungsdaten, relevante Artikel/Abschnitte, Rollen und Ausnahmen; Primärquelle und Interpretationen getrennt.
- [ ] Mindestens drei Distributions-/Geschäftsmodellszenarien sind getrennt bewertet mit Begründung, Unsicherheit und Fragen für juristische Fachprüfung; keine endgültige Konformitätsaussage.
- [ ] Die Szenarien sind mit vorhandenen Repo-Artefakten und Release-/Security-Tickets verglichen. Jede mögliche Lücke nennt Besitzer, vorhandenen Nachweis, vorgeschlagenen Nachweis, Auslöser und Priorität; keine Doppelanlage zu Release 05 oder Compliance 01.
- [ ] Eine Entscheidungscheckliste für den Product Owner benennt unmittelbare, bedingte und zurückzustellende Folgearbeit; juristisch zu validierende Aussagen werden ausdrücklich markiert.

## Ergebnis und Abgrenzung

`research/cra/ergebnis.md` mit Anwendbarkeitsmatrix, Fristen, Artefaktinventar und Vorschlägen zur weiteren Triage. Das Ergebnis enthält beobachtete Fakten, Interpretation, Evidenzstärke, Grenzen und offene Entscheidungen getrennt. Nur Research; keine Produktcodeänderung, keine automatische Beauftragung oder Freigabe. Folge-Tickets erst nach Triage.

## Comments

- 2026-12-21: Als Research-Vorschlag aus den Montags-Reports (Ausgaben 01/02) erfasst. Quellenlinks aus der Nachsicht der öffentlich zugänglichen Primärquellen; keine fertige Recherche oder Umsetzungsentscheidung.
