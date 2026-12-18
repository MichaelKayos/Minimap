# Visuelle Abnahme der Markdown-Erfahrung

Stand 12. Dezember 2026. [Entscheidungen Q1–Q100](markdown-experience.md) bestätigt. Der Nutzer hat B · Workspace gewählt. Die folgenden Punkte sind Abnahmeziele für das Produkt.

## Rundgang

1. [Clickdummy](../prototype/markdown-experience/index.html) lokal im Browser öffnen. Die Beispieldatei Vorschau.md beginnt in B. Beim selben Absatz A, B und C vergleichen. Auf Zeilenlänge, Titel und Abstand zwischen Text und Code achten.
2. Unter Aa Paper oder Light wählen. Im Dateimenü GLOSSARY.md öffnen, eine Überschrift über die Lupe anspringen und im Fokusmodus lesen. Mit Esc zurückkehren.
3. Über den Pfeil zurück zur Vorschau. Die Prüfliste ändern und das Diagramm vergrößern. In Split eine Überschrift bearbeiten. Die Vorschau und die Gliederung müssen folgen.
4. Im Lesemodus einen Satz markieren, kommentieren und im Review auswählen. Auftrag prüfen und Übergabe simulieren. Gerenderten Vergleich und Quelltext vergleichen.
5. Im Konfliktbeispiel eine Fassung wählen und das Ergebnis vor der simulierten Zusammenführung anpassen. Das Fenster schmaler ziehen und die Leiste erneut prüfen.

## Grenzen des Clickdummys

Die HTML-Datei enthält Markdown-it mit Lizenz, eine Beispieldatei und Momentaufnahmen von PRODUCT.md, GLOSSARY.md, docs/architecture.md, ADR 0001 und der HTML-Vorschau-Spezifikation. Sie lädt nichts aus dem Netz. Die Auswahl der Schrift hängt von lokal vorhandenen Fonts ab. Die Knöpfe zum Kopieren können auf bewussten Klick in die Zwischenablage schreiben. Neuladen verwirft alle Änderungen.

Die deutsche Studie demonstriert Interaktionen. Split nutzt ein Textfeld und prozentuale Scrollkopplung, die Suche durchsucht Überschriften. Verweise funktionieren für ausgewählte Ziele. Die Verankerung sucht wörtliche Treffer. Diagramm, Formel, Vergleich und Konflikt sind feste Beispiele. Die Übergabe erzeugt eine Vorschau ohne Agentenanbindung. Es gibt keine Speicherung, echte Dateibeobachtung oder Versionshistorie. Die Studie ersetzt weder die Testgalerie noch die Messungen und Plattformprüfungen der späteren Implementierung.

## Abnahmeziele aus Q100

- [ ] Eine README hat eine klare visuelle Hierarchie.
- [ ] Lange Spezifikationen lassen sich schnell erschließen und navigieren.
- [ ] Technische Inhalte bleiben lesbar.
- [ ] Lesen und Schreiben erhalten die aktuelle Stelle.
- [ ] Änderungen durch Agenten sind nachvollziehbar.
- [ ] Rückmeldungen lassen sich im Dokument erstellen und gezielt übergeben.
- [ ] Kleine Felder bleiben ruhig und bedienbar.
- [ ] Dokumente lösen keine unbemerkten externen Aktionen aus.
- [ ] Konflikte erhalten lokale Änderungen.
- [ ] Die Ansicht fügt sich in Minimap ein.

## Ergebnis der Variantenwahl

B · Workspace ist die Referenz für Lesen und Bearbeiten. Die [Umsetzung](markdown-experience-plan.md) folgt in sechs Stufen. Die Auswahl der Variante lässt die spätere Funktionsabnahme offen.

## Sichtprüfung nach der Integration

Die folgenden Aufnahmen zeigen das virtuelle Beispielprojekt im Web-Transport mit der integrierten Oberfläche von PR 34. Das Beispieldokument und die Rückmeldung existieren ausschließlich im Browser. Die [frühere Messreihe](markdown-experience-reader.md) dokumentiert den Reader vor der vollständigen Integration.

| Ansicht | Fenster mit 1030 px | Fenster mit 1280 px |
| --- | --- | --- |
| Lesen | [Lesefläche](../assets/markdown-experience/workspace-reader-1030.png) | [Lesefläche](../assets/markdown-experience/workspace-reader-1280.png) |
| Geteilt | [Kompakte Leiste](../assets/markdown-experience/workspace-split-1030.png) | [Editor, Vorschau und Gliederung](../assets/markdown-experience/workspace-split-1280.png) |
| Rückmeldungen | Die schmale Ansicht verwendet ein Overlay. | [Markierter Absatz und Frage](../assets/markdown-experience/workspace-review-1280.png) |

Die beiden Werkzeugleisten blieben nach der Politur jeweils einzeilig. In den geprüften Layouts ragte die Lesefläche nicht horizontal über das Dokumentfeld hinaus. Im Chromium-Test bei 350 px Feldbreite und 200 % CSS-Zoom blieben die Werkzeuge erreichbar.

Die beiden Fälle in [markdown-overhaul.web.mjs](../../../tests/web/markdown-overhaul.web.mjs) prüfen eine simulierte Terminal-Übergabe und einen Entwurf im nativen Codex-Chat. Beim nativen Weg bestätigt der Test, dass erst das Senden einen Lauf auslöst und der anschließende Vergleich die Rückmeldungen zuordnet. Es fand kein Versand an einen echten Anbieter statt.
