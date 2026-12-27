# Reader · Prüfung des ersten Meilensteins

12. Dezember 2026 · [Ticket 45](../issues/45-markdown-reader-pruefen.md) · [Prüfziele](markdown-experience-review.md) · [Galerie](../../../fixtures/markdown/README.md)

**Ergebnis.** Die Datei lässt sich in allen drei Lesethemes mit Tastatur und in schmalen Feldern bedienen. Das Öffnen überschritt unter hoher Rechnerlast die Ziele aus Q77. Die Ergebnisse reichen für eine Überprüfung der Oberfläche. Eine Leistungsfreigabe auf Referenzhardware bleibt offen.

## Visueller Vergleich

Die sechs Aufnahmen zeigen dieselbe [README](../../../fixtures/markdown/README.md) als `docs/Pegelbuch.md` in der Web-Vorschau. Die Größen bezeichnen das gesamte Browserfenster in CSS-Pixeln. Die Seitenleiste belegt 252 px. Nach Escape liegt der Fokusrahmen wieder auf Aa.

| Lesetheme | 1280 × 900 | 1030 × 900 |
| --- | --- | --- |
| Minimap | [breit](../assets/markdown-experience/minimap-1280.png) | [schmal](../assets/markdown-experience/minimap-1030.png) |
| Paper | [breit](../assets/markdown-experience/paper-1280.png) | [schmal](../assets/markdown-experience/paper-1030.png) |
| Light | [breit](../assets/markdown-experience/light-1280.png) | [schmal](../assets/markdown-experience/light-1030.png) |

In beiden Breiten bleiben die Überschriften unterscheidbar. Bei 1030 px bricht der erste Absatz auf zwei Zeilen um. Die lange Befehlszeile scrollt innerhalb des Codeblocks. Fensterrahmen und Dateileiste bleiben beim Themewechsel dunkel. Die Oberfläche zeigt den Speicherzustand als Wort.

## Bildbetrachter und aktualisierte Messgrafik

Für [Ticket 50](../issues/50-markdown-bildbetrachter.md) wurden die sechs Aufnahmen erneut geprüft und ersetzt. Alle drei Wasserstände sind an der Kurve beschriftet. Der höchste Wert bleibt vollständig sichtbar. Der [Bildbetrachter](../assets/markdown-experience/bildbetrachter.png) zeigt das zweite freigegebene Bild mit seinem Titel.

Die drei Chromium-Tests für Galerie, Leseverlauf und Bildbetrachter bestanden. Die Bildfolge enthält zwei lokale Bilder und eine gesperrte externe Quelle dazwischen. Geprüft wurden Tastaturwechsel, Fokus nach Escape, Einpassen, Originalgröße, Zoom, Verschieben per Maus, Kopie und Explorer-Sprung. Der Web-Transport prüft PNG-Daten und berührt die echte Zwischenablage nicht. Die früheren Messungen unten gehören zum damaligen Stand der Grafik.

## Nachprüfung mit Projektbild

Die sechs Aufnahmen wurden für [Ticket 48](../issues/48-markdown-bildquelle.md) mit der lokalen [Grafik](../../../fixtures/markdown/chart.svg) erneuert und visuell geprüft. Das Bild erscheint in allen drei Lesethemes mit dem Alternativtext „Messverlauf“. Es bleibt bei 1030 und 1280 px innerhalb der Lesefläche. Der Absatz davor bricht bei 1030 px auf zwei Zeilen um. Die drei Tests in [markdown-reader.web.mjs](../../../tests/web/markdown-reader.web.mjs) bestanden in Chromium 159.0.8154.6.

Für die Nachprüfung zählt das Ladeereignis des Bildes als Öffnungsziel. Die ursprünglichen Reihen A und B weiter unten erfassten den Codeblock mit einem Platzhalter für das Bild. Wegen der unterschiedlichen Ziele lassen die Zeiten keinen isolierten Rückschluss auf die Kosten der Bilddekodierung zu.

| Aktion | Sechs Durchgänge in ms | Median 2–6 in ms |
| --- | --- | ---: |
| README mit Bild öffnen | 914, 538, 554, 708, 580, 519 | 554 |
| Zum Editor | 817, 52, 54, 46, 49, 50 | 50 |
| Zur Darstellung mit Bild | 62, 62, 58, 46, 50, 59 | 58 |
| 1000 Zeilen öffnen | 521, 459, 461, 494, 456, 564 | 461 |

Die Öffnungszeiten verfehlen weiterhin Q77. Nach dem ersten Wechsel blieben beide Richtungen des Moduswechsels unter 100 ms. Der Browser erhält Bildbytes vom lokalen Testtransport und zeigt sie isoliert über eine Blob-Adresse. Im Projekt begrenzt die Vorschau ein lokales Bild auf 20 MiB, ein eingebettetes Rasterbild auf 256 KiB und die Ansicht auf 64 Bilder mit zusammen höchstens 40 MiB.


## Messung unter Last

Windows 11 Pro 10.0.26300, Intel Core Ultra 9 185H, 22 logische Prozessoren, 63,5 GiB nutzbarer Arbeitsspeicher. Playwright mit einem Worker, Chromium 159.0.8154.6 ohne sichtbares Fenster, Vite-Entwicklungsserver auf localhost. Je Messreihe ein frischer Browserkontext bei 1280 × 900. Im virtuellen Explorer liegen echte Galerietexte. Dateisystem und Electron-IPC sind durch den Web-Transport ersetzt. Die App war vor der ersten Messung geladen.

Jede Runde öffnet zuerst die README (30 Zeilen, 1196 UTF-8-Bytes) mit Shell-Codeblock. Anschließend wechselt sie in CodeMirror und wieder zur Darstellung. Zuletzt öffnet sie [100 Wiederholungen eines Protokollabschnitts](../../../fixtures/markdown/section.md) mit 1000 Zeilen und 28 700 UTF-8-Bytes. Der Test misst mit `performance.now()` vom programmgesteuerten Klick bis zum nächsten Animationsframe nach dem ersten Frame mit dem jeweiligen Zielelement. Ziele sind der eingefärbte Block, der bearbeitbare Editor, wieder der Block und die hundertste H2. Das ist eine Näherung für sichtbare Inhalte.

| Aktion | Ziel Q77 | Erstaufruf A / B | Median A / B der Runden 2–6 | Befund |
| --- | ---: | ---: | ---: | --- |
| README öffnen | < 150 ms | 1501 / 633 ms | 949 / 480 ms | In beiden Reihen verfehlt |
| 1000 Zeilen öffnen | < 300 ms | 408 / 427 ms | 361 / 382 ms | In beiden Reihen verfehlt |
| Zum Quelltext wechseln | < 100 ms | 628 / 454 ms | 34 / 40 ms | Erstaufruf zu langsam |
| Zur Darstellung zurückkehren | < 100 ms | 25 / 18 ms | 14 / 14 ms | In allen Runden erreicht |

A entstand vor der unten beschriebenen Änderung der Stilreihenfolge, B danach. Die Last war in beiden Reihen hoch. Alle zehn CPU-Stichproben in A und alle 13 in B meldeten 100 % (`Win32_Processor.LoadPercentage`). Der freie Speicher lag zwischen 16,7 und 20,9 GiB. Ein Vergleich bei ruhigem Rechner und mit paketierter App steht aus. Die Unterschiede zwischen A und B lassen sich keiner einzelnen Änderung zuschreiben.

<details>
<summary>Einzelwerte in Millisekunden</summary>

| Reihe | README | Quelltext | Darstellung | 1000 Zeilen |
| --- | --- | --- | --- | --- |
| A | 1501, 949, 438, 1048, 498, 1389 | 628, 34, 40, 31, 37, 30 | 25, 14, 14, 16, 14, 14 | 408, 845, 361, 338, 363, 353 |
| B | 633, 617, 415, 429, 484, 480 | 454, 42, 40, 31, 26, 40 | 18, 15, 14, 19, 11, 13 | 427, 376, 346, 386, 407, 382 |

</details>

## Funktionsprüfung und Grenzen

- **Q75.** Bei 200 % CSS-Zoom und 320 px Feldbreite blieb die gemessene Inhaltsbreite von Kopfzeile, Abschnittspfad und Lesebereich innerhalb der jeweiligen Fläche. Die Gliederung öffnete per Enter. Escape gab den Fokus zurück. Mit reduzierter Bewegung war die Übergangszeit am Pfeil der Eigenschaften 0 s. Die [Kontrastmessung](../../../docs/markdown-lesethemes.md) ergab in dieser Wiederholung mindestens 10,98 für Fließtext, 7,19 für Link und Fokus sowie 6,10 für die getesteten Shiki-Farben. Eine Prüfung mit Screenreader und Betriebssystemzoom steht noch aus.
- **Q92.** Alle sechs Chromium-Tests bestanden in Reihe B. Sie prüfen unter anderem Schriftgrößen, lokal geladene Schriften, Schriftenwechsel, lange Codeblöcke und Tabellen sowie die Lesestelle beim Themewechsel. Bei ungültigem Mermaid blieben Code und Fehlergrund sichtbar. Die [Leistenprüfung](../../../tests/web/markdown-toolbar.web.mjs) und [Gliederungsprüfung](../../../tests/web/markdown-outline.web.mjs) decken Hover, Tastaturrückgabe und Größenwechsel im Glossar ab. Die Screenshotvergleiche erfolgen von Hand.
- **Korrigierte Prüfprobleme.** Der Themetest suchte die Lesefläche direkt unter dem Vorschaufenster. Er verwendet nun das Theme-Attribut im Dokumentlayout. Vite konnte bei einem erneuten Lauf den zweiten, externen Stil von MarkdownView nicht immer zuordnen. Der externe Stil steht jetzt zuerst. Kontrast und Layout wurden danach erneut gemessen.
- **Q95 und Q100.** Geprüft sind die Grundfunktionen des Readers mit der README, dem Glossar und technischen Beispielen. Die langen Dateien, der Fokusmodus und ungespeicherte Eingaben haben eigene Komponententests. Suche, Eingabeverzögerung, Bildrate, Kommentare, Diff, Konfliktauflösung und der vollständige [Rundgang](markdown-experience-review.md) bleiben gesonderte Prüfungen. Die Web-Vorschau arbeitet ohne reale Schreibvorgänge und laufende Claude-Prozesse.

## Wiederholen

Im Projektstamm Port 5174 freihalten, damit Playwright den zu prüfenden Worktree startet. Die Messwerte erscheinen im Terminal. Der Test bricht bei funktionalen Fehlern ab und protokolliert die Zeiten ohne Zeitschranke für die einzelnen Aktionen.

```sh
npm run test:web -- --project=chromium --workers=1 markdown-reader.web.mjs markdown-theme.web.mjs markdown.web.mjs
```

Die Aufnahmen liegen standardmäßig in den Playwright-Artefakten. Mit der Umgebungsvariable `MARKDOWN_REVIEW=1` schreibt der Chromium-Lauf stattdessen die sechs Referenzbilder in [den Projektordner](../assets/markdown-experience/). Vor dem Übernehmen jede Aufnahme prüfen.
