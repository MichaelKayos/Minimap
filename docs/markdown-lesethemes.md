# Lesethemes der Markdown-Vorschau

Stand 12. Dezember 2026. Gemessen in Chromium unter Windows mit der Web-Vorschau bei 1920 × 1080 und 200 % CSS-Zoom am Wurzelelement. Der [Browser-Test](../tests/web/markdown-theme.web.mjs) öffnet die virtuelle Datei `docs/leseprobe.md`, wechselt das Theme über Aa und liest die berechneten sRGB-Farben im Dokument. Die Tabelle nennt das Verhältnis der relativen Leuchtdichten nach WCAG, gerundet auf zwei Stellen.

| Farbpaare | Minimap | Light | Paper |
| --- | ---: | ---: | ---: |
| Fließtext auf Dokumentgrund | 15,99 | 15,09 | 10,98 |
| Link auf Dokumentgrund | 11,68 | 7,28 | 7,19 |
| Fokusrahmen auf Dokumentgrund | 11,68 | 7,28 | 7,19 |
| Inline-Code auf seiner Fläche | 12,22 | 12,47 | 9,09 |
| Schwächster gemessener Shiki-Kontrast | 6,10 | 6,10 | 6,10 |
| Markierter Text auf Auswahl | 11,02 | 7,28 | 8,72 |
| Auswahl auf Dokumentgrund | 11,02 | 7,28 | 7,61 |
| Markierter Shiki-Code auf Auswahl | 11,02 | 11,02 | 11,02 |
| Auswahl auf Shiki-Grund | 10,73 | 10,73 | 10,73 |

Shiki verwendet die Palette `dark-plus` auf einer dunklen Fläche in allen drei Themes. Die Messung erfasst alle Tokenfarben der Probe einschließlich TypeScript und Shell. Andere Sprachen können weitere Farben verwenden.

Alle drei Browser-Tests bestanden. Bei jedem Themewechsel blieben Scrollposition und Dialoghintergrund erhalten. Escape gab den Fokus an Aa zurück. Der Link zeigte einen durchgezogenen Fokusrahmen. Die beiden weiteren Tests prüften die Feldbreiten 320 und 1280 px und die lokalen Schriften bei gesperrten externen Anfragen.

Zum Wiederholen im Projektstamm einen freien Port 5174 sicherstellen, damit Playwright keine andere laufende Vorschau übernimmt.

```sh
npm run test:web -- --project=chromium --workers=1 markdown-theme.web.mjs markdown.web.mjs
```
