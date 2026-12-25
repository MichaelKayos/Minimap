# 11: Benutzerdokumentation als prüfbares Lieferergebnis untersuchen

**What to build:** Evaluieren, wie Benutzerinformationen passend zur ausgelieferten Version geprüft werden können und welche Qualitätsnachweise ein handhabbarer, optionaler Prozess in Minimap benötigt.

**Type:** research

**Status:** needs-triage

## Anlass und Bezug

Individualsoftware – Wochenbriefing, 14.12.2026 (Ausgabe 01): [ISO/IEC/IEEE 26513:2026 – Testing and reviewing of information for users](https://www.iso.org/standard/89070.html).

Das in-app Handbuch wird in #109 entwickelt. Eine erreichbare Anleitung belegt noch nicht, dass die beschriebenen Schritte zur Produktfassung passen. Dieses Research behandelt Prüfmethodik und Änderungsbezug.

Bezug: [User Manuals](../spec.md), [Handbuch, Draft #109](https://github.com/MichaelKayos/Minimap/pull/109), [Prüfen und Abnehmen](../../verified-delivery/spec.md), [Release-Stand der Doku (04)](../../release/issues/04-doku-am-release-stand.md), [Studio-Methoden, Draft #163](https://github.com/MichaelKayos/Minimap/pull/163).

Vorgeschlagene Priorität: P2 – Dokumentation mit der Produktabnahme zusammenführen, nicht Handbuch-UI erneut bauen.

## Research-Fragen

- Welcher Mix aus fachlicher Durchsicht, reproduzierbaren Schrittprüfungen, visueller Prüfung, Verständlichkeit, Sprache, Zugänglichkeit und Änderungsabgleich ist sinnvoll?
- Welche Checks kann ein Agent unterstützen, und wann muss der Mensch Nutzung, Korrektheit oder Risiko bestätigen?
- Welche Referenzen zur ausgelieferten Revision und zu Journeys braucht die Doku, ohne ein zweites Dokumentationssystem anzulegen?

## Abnahmekriterien

- [ ] Die 26513-Ausgabe ist hinsichtlich Geltungsbereich und veröffentlichter Methodik mit Quellen erfasst; nicht öffentlich zugängliche Norminhalte bleiben offen und werden nicht als nachgewiesene Anforderungen dargestellt.
- [ ] Mindestens drei repräsentative Handbuch-Aufgaben aus #109 / aktuellen Projektinformationen werden gegen eine festgehaltene Produktfassung geprüft, einschließlich mindestens einer absichtlich veralteten oder fehlenden Anleitung. Dokumentierte Ergebnisse unterscheiden echte Bedienung, redaktionellen Befund und ungeprüften Fall.
- [ ] Ein beispielhafter Dokumentations-Prüfplan ordnet Qualitätskriterien, Verfahren, Beleg, Revision, Verantwortung und Auslöser zur Wiederprüfung zu; Wiederverwendung von Verified Delivery und Release 04 wird bewertet.
- [ ] Empfehlung nennt konkrete schlanke Gate-/Methodenkandidaten und Abgrenzung zum Handbuch-Renderer, zur Suche und zur Kontexthilfe aus #109. Kein neues UI oder verpflichtendes Gate ohne Entscheidung.

## Ergebnis und Abgrenzung

`research/dokumentationsqualitaet/ergebnis.md` mit Kriterien, Fallprüfung, Nachweiskonzept und Empfehlung. Das Ergebnis enthält beobachtete Fakten, Interpretation, Evidenzstärke, Grenzen und offene Entscheidungen getrennt. Nur Research; keine Produktcodeänderung, keine automatische Beauftragung oder Freigabe. Folge-Tickets erst nach Triage.

## Comments

- 2026-12-21: Als Research-Vorschlag aus den Montags-Reports (Ausgaben 01/02) erfasst. Quellenlinks aus der Nachsicht der öffentlich zugänglichen Primärquellen; keine fertige Recherche oder Umsetzungsentscheidung.
