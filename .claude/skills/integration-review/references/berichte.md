# Berichte, Verlauf und Tickets

## Wiederholbare Ablage

Beachte `docs/agents/issue-tracker.md`. Verwende standardmäßig den gemeinsamen Bereich `.scratch/integrationsreview/`. Bei der ersten Verwendung eine `spec.md` mit gültigem Frontmatter anlegen. Beispiel

```markdown
---
title: "Integrationsreview"
description: "Wiederkehrende Prüfung der Nutzerwege, der Zusammenarbeit zwischen Bereichen und der Freigabereife."
---

# Integrationsreview
```

Bestehende Metadaten, Verknüpfungen und Inhalte erhalten. Pro Lauf eine freie Kennung aus Datum, kurzem Gegenstand und kurzem Commit bilden. Bei Kollision eine laufende Nummer ergänzen. Einen begonnenen Lauf nur bei passendem Auftrag und Stand fortsetzen.

- In `spec.md` einen verlinkten Eintrag mit Gegenstand, Datum, Stand, Urteil und Vorgänger ergänzen.
- Berichte unter `specs/<Laufkennung>/`, bereinigte Belege unter `assets/<Laufkennung>/` ablegen. Frühere Läufe nicht überschreiben.
- `pruefprotokoll.md` laufend pflegen. Stand, Umfang, Aufgaben, Prüfer, Abdeckung, Befehle, Ergebnisse, Belegpfade, offene Fragen und nächste Schritte erfassen. Darin zwischen geprüft, nicht anwendbar, blockiert und ungeprüft unterscheiden.
- Den letzten vergleichbaren Lauf anhand seines Umfangs wählen. Frühere Befund-IDs wiederverwenden. Zwischen neu, weiterhin offen, behoben, wieder aufgetreten und nicht erneut geprüft unterscheiden. Nur mit neuem Beleg als behoben einstufen. Geänderte Ticketstände separat lesen.

## Berichte

Schreibe die Projektunterlagen auf Deutsch. Das Produktreview ist die zusammenhängende Bewertung und verlinkt auf die Belege. Pflege jeden Befund an einer Stelle und verweise über seine ID darauf.

| Datei | Inhalt |
| --- | --- |
| `produktreview.md` | Zielgruppen, Nutzerwert, Stärken, Reibung, wichtigste Befunde und Veränderungen seit dem letzten Lauf |
| `design-und-ux.md` | Bedienung, Gestaltung, Barrierefreiheit, Sprache, Einstieg und Dokumentation |
| `integration.md` | Nutzerwege, Übergangsmatrix, Zustandswechsel und Fehlerfälle |
| `architektur.md` | Verantwortlichkeiten, Schnittstellen, Änderbarkeit und technische Schulden |
| `zuverlaessigkeit-und-sicherheit.md` | Wiederanlauf, Integrität, Rechte, Vertrauen und Datenschutz |
| `performance.md` | Messungen, Vergleich, Grenzen und mögliche Engpässe |
| `testabdeckung.md` | Tests, CI, Attrappen, Plattformen, fehlende Nachweise und Gegenprüfung |
| `verbesserungsplan.md` | Reihenfolge, Nutzen, Abhängigkeiten, Aufwand und Nachweis je Welle |
| `release-readiness.md` | Urteil, Mindestmaßnahmen, Abnahmecheckliste und offene Plattformprüfungen |

Bei kleinem Umfang dürfen die Themen als verlinkbare Abschnitte in einem Bericht zusammenstehen. Für umfassende Reviews die einzelnen Dateien verwenden. Keine leeren Platzhalterberichte.

## Befunde

Vergib stabile, bereichsweit eindeutige IDs wie `IR-001`. Dokumentiere pro Befund Titel, Kategorie, Schweregrad, betroffenen Bereich, Nutzerfolge, erwartetes und tatsächliches Verhalten, Beleg oder Reproduktion, Commit und Fundstelle, mögliche Gegenargumente, Vertrauensgrad, Empfehlung, messbares Abnahmekriterium, Aufwand, Abhängigkeiten, Ticket und Freigaberelevanz.

Unterscheide bestätigten Defekt, Integrationslücke, Bedienproblem, gestalterische Inkonsistenz, technische Schuld, fehlende Fähigkeit und ungeprüftes Risiko. Markiere eine geplante Erweiterung als solche. Nenne bei unbekannter Ursache nur das bestätigte Symptom.

| Stufe | Maßstab |
| --- | --- |
| P0 | Freigabestopper, etwa Datenverlust oder schwere Verletzung von Rechten oder Integrität |
| P1 | Wesentlicher Nutzerweg scheitert oder ist erheblich erschwert |
| P2 | Spürbarer Qualitätsgewinn bei funktionierendem Kernweg |
| P3 | Kleinere Verfeinerung oder spätere Gelegenheit |

Priorisiere nach Auswirkung, Reichweite, Häufigkeit und Wiederherstellbarkeit. Bewerte die Belegstärke getrennt. Widersprüche zwischen Prüfern anhand von Produktziel und Evidenz auflösen.

## Verbesserungsplan und Tickets

Trenne zwingende Maßnahmen vor Freigabe, dringend empfohlene Verbesserungen, Folgeversion und längerfristige Investitionen. Gruppiere zusammenhängende Ursachen in umsetzbare Wellen. Pro Welle Nutzen, Komponenten, Reihenfolge, Parallelisierbarkeit, Aufwandsspanne mit Annahmen und konkrete Nachprüfung nennen.

Suche vor dem Anlegen in allen `.scratch/*/issues/` und Plänen nach derselben Ursache. Existierende Arbeit verlinken. Bei bestätigter Regression eines geschlossenen Tickets den früheren Fall referenzieren und nur den neuen Bedarf erfassen. Frühere Tickets nicht automatisch ändern oder wieder öffnen.

Für validierte, eigenständig umsetzbare Verbesserungen ohne bestehendes Ticket jeweils die nächste freie Nummer in `.scratch/integrationsreview/issues/` verwenden. Nur der Orchestrator vergibt Nummern. Direkt vor dem Schreiben nochmals auf Kollisionen prüfen. Keine Tickets für bloße Vermutungen. Fehlende Nachweise als Prüfpunkte führen.

Verwende das aktuelle Trackerformat mit passender Überschrift, `**What to build:**`, `**Type:**`, gegebenenfalls `**Blocked by:**`, `**Status:** needs-triage`, offenen Abnahmekriterien und `## Comments`. Bei Fehlern Reproduktion und Regressionstest ergänzen. Verlinke Befund und Ticket in beide Richtungen. Keine automatische Ausführung, kein `stage`, keine Freigabe zur Umsetzung.

## Urteil und Übergabe

- **GO** bei hinreichend geprüften Kernwegen ohne offene zwingende Maßnahmen.
- **CONDITIONAL GO** nur mit klar benannten, vor Freigabe überprüfbaren Bedingungen.
- **NO-GO** bei offenen Blockern, nicht vertretbarem Risiko oder fehlender Grundlage für eine verantwortbare Freigabe.

Beziehe das Urteil explizit auf den geprüften Umfang. Bei einem periodischen Review ohne anstehenden Merge die Einsatzreife bewerten. Plattformmatrix für Windows, macOS und Linux mit tatsächlichen Nachweisen und Lücken angeben. CI allein reicht für kein Urteil.

Schließe mit einer kurzen englischen Zusammenfassung ab, sofern keine andere Sprache gewünscht ist. Nenne Urteil und Begründung, Produktstärken, bis zu zehn priorisierte Probleme, Integrationsrisiken, wichtigste UX-Chancen, Mindestmaßnahmen, Wellen, Aufwand, ungetestete Bereiche und Links zu Berichten und Tickets. Erfinde keine Befunde, um eine Rangliste zu füllen. Warte vor der Umsetzung auf einen neuen Auftrag.
