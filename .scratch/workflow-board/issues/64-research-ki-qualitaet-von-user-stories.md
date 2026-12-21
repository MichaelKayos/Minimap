# 64: KI-gestützte Qualitätsprüfung von User Stories untersuchen

**What to build:** Untersuchen, welche formalen, fachlichen und verifikationsbezogenen Qualitätsmängel ein Agent bei Markdown-Tickets zuverlässig erkennt und welche zwingend durch den Menschen entschieden werden müssen.

**Type:** research

**Status:** needs-triage

## Anlass und Bezug

Individualsoftware – Wochenbriefing, 21.12.2026 (Ausgabe 02): [IREB RE Magazine: Comparing Human and Large Language Model Evaluations of User Story Quality](https://re-magazine.ireb.org/articles/comparing-human-and-large-language-model-evaluations-of-user-story-quality), 15.12.2026; ergänzend 14.12.2026 (Ausgabe 01): [IREB AI4RE](https://cpre.ireb.org/de/ai-micro-credentials/ai4re).

Minimap nutzt Markdown-Tickets zur Auftragsklärung. Die Studie liefert Anlass, strukturbezogene Prüfung und semantische Bewertung nicht gleichzusetzen. Der Bericht ist ein Research-Signal, kein Nachweis für Minimaps Datenbestand.

Bezug: [Workflow-Board](../spec.md), [Ticketformat](../../../docs/agents/issue-tracker.md), [Prüfplan je Kriterium](../../verified-delivery/issues/16-pruefplan.md), [Studio-Methoden, Draft #163](https://github.com/MichaelKayos/Minimap/pull/163).

Vorgeschlagene Priorität: P1 – unmittelbar relevant für Triage und verifizierbare Umsetzung.

## Research-Fragen

- Welche Kriterien sind deterministisch prüfbar (existierende Felder, Format, widersprüchliche IDs), welche nur als Hinweis (Einzelziel, Mehrdeutigkeit, Mehrwert, Testbarkeit) und welche erfordern fachliche Freigabe?
- Erkennt der Agent unzureichende Kriterien auch bei technischen Tasks, Bugs und Research-Tickets, ohne User-Story-Syntax zu erzwingen?
- Wie sollen Unsicherheit, Belege und Gegenbeispiele im Triage-Workflow sichtbar werden, ohne automatische Statusübergänge oder Scheinsicherheit?

## Abnahmekriterien

- [ ] Die sieben Qualitätskriterien der IREB-Studie, Datensatz, Bewertungsverfahren, Grenzen und Übertragbarkeit sind aus der Primärquelle dokumentiert; formale, semantische und verifikationsbezogene Kriterien sind getrennt.
- [ ] Ein anonymisierter bzw. synthetischer Korpus von mindestens 20 repräsentativen Minimap-Tickets (gute und bewusst defekte Beispiele aus task, bug, research) mit manuell begründeter Referenzbewertung ist abgelegt; keine privaten Projektinformationen werden an Anbieter gesendet.
- [ ] Deterministische Regeln, ein Agenten-Review mit festen Kriterien und die menschliche Referenz werden verglichen: Fehlalarme, übersehene Mängel und strittige Fälle pro Kriterium; Bewertung nicht aus dem Modellurteil allein ableiten.
- [ ] Eine Entscheidungsvorlage legt fest, was als Hinweis, menschliche Prüffrage oder nachweisbarer formaler Befund taugt und welche Funktionen ggf. als Folge-Tickets ins bestehende Board gehören. Keine automatische Freigabe oder Änderung von Ticketstatus.

## Ergebnis und Abgrenzung

`research/user-story-qualitaet/ergebnis.md` mit Quellenregister, Kriterienmatrix, Referenzfällen, Vergleich und Empfehlung (übernehmen/anpassen/zurückstellen). Das Ergebnis enthält beobachtete Fakten, Interpretation, Evidenzstärke, Grenzen und offene Entscheidungen getrennt. Nur Research; keine Produktcodeänderung, keine automatische Beauftragung oder Freigabe. Folge-Tickets erst nach Triage.

## Comments

- 2026-12-21: Als Research-Vorschlag aus den Montags-Reports (Ausgaben 01/02) erfasst. Quellenlinks aus der Nachsicht der öffentlich zugänglichen Primärquellen; keine fertige Recherche oder Umsetzungsentscheidung.
