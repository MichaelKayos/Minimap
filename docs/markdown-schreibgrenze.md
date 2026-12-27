# Schreibgrenze für Markdown

**Entscheidung vom 12. Dezember 2026.** Die Schreibgrenze bleibt bei 1 MiB (1 048 576 Bytes einschließlich Dateiform). Die größere Vorschau bleibt schreibgeschützt. Bei 5 MiB überschritten alle drei Eingaben und Vorschauaktualisierungen die [Ziele Q77 und Q78](../.scratch/dateien/specs/markdown-experience.md). Auch die Verträge für Speichern, Entwurf und Historie reichen für diese Größe nicht aus.

## Messung

Windows 11 Pro 10.0.26300, Intel Core Ultra 9 185H, 22 logische Prozessoren, 63,5 GiB nutzbarer RAM. Vor dem Start meldete Windows 100 % CPU-Last und 18,4 GiB freien RAM. Chromium 159.0.8154.6 lief ohne sichtbares Fenster, mit einem Playwright-Worker und einem neuen Browserkontext je Größe bei 1280 × 900 CSS-Pixeln. Stand `efe9814b2`, lokale Web-Vorschau über Vite.

**Nur im Versuch** übergibt der Web-Transport die vollständigen 2 und 5 MiB ohne das Kennzeichen für den großen Lesemodus. Er ersetzt im Arbeitsspeicher die Beispieldatei `docs/aufbau.md`. Die Produktgrenzen und die Projektdateien bleiben unverändert. Die Texte bestehen aus einer Überschrift und gleich langen ASCII-Absätzen, insgesamt exakt 1, 2 oder 5 MiB. Es gibt keine Bilder oder Diagramme. Die Browserprobe nutzt den echten Worker, CodeMirror, die geteilte Ansicht und den DOM-Abgleich. Der Transport simuliert Dateizugriff und App-Daten. Er misst weder Electron-IPC noch dauerhafte Sicherungen oder Git.

| Größe | Öffnen | Wechsel in Split | Eingabe X / Y / Z | Median | Live-Vorschau X / Y / Z | Median |
| --- | ---: | ---: | --- | ---: | --- | ---: |
| 1 MiB | 2224 ms | 1210 ms | 40 / 23 / 23 ms | 23 ms | 237 / 224 / 195 ms | 224 ms |
| 2 MiB | 3189 ms | 1842 ms | 65 / 30 / 49 ms | 49 ms | 381 / 426 / 344 ms | 381 ms |
| 5 MiB | 3962 ms | 4398 ms | 125 / 116 / 67 ms | 116 ms | 762 / 780 / 687 ms | 762 ms |

Jede Eingabe ersetzt den letzten Buchstaben der ersten Überschrift. Die Größe bleibt gleich. Der Browser misst mit `performance.now()` vom Klick bis zum nächsten Animationsframe nach dem ersten Frame mit Überschrift beziehungsweise Editor. Bei der Eingabe zählt die Zeit ab `beforeinput` bis zum ersten Frame mit geändertem Quelltext und für die Vorschau bis zum Folgeframe nach der geänderten Überschrift. Die Werte sind Näherungen für die sichtbare Reaktion.

Q77 nennt unter 50 ms für die Eingabe und unter 100 ms für Moduswechsel und Vorschau. Schon bei 1 MiB lag die Live-Vorschau darüber. Beim [früheren Versuch mit kleineren Dokumenten](markdown-editor.md) lagen die Mediane der warmen Vorschau bei 43 ms für die README und 94 ms für 1000 Zeilen. Die Auslastung, synthetischer Text und geringe Stichprobenzahl erlauben keine Aussage über typische Desktop-Zeiten. Sie belegen auch keine ausreichende Reserve für eine Freigabe.

## Speicherbedarf

Die Werte zeigen den belegten JavaScript-Heap des Seitenkontexts über `Runtime.getHeapUsage` in MiB. Die letzte Spalte stammt aus `Memory.getDOMCounters` nach einer angeforderten Speicherbereinigung. Es handelt sich um Stichproben, ohne gesonderte Worker-Heaps, native Browseranteile und Hauptprozess. Sie geben weder einen Höchstwert noch den gesamten Arbeitsspeicher der App an.

| Größe | Vor Öffnen | Reader | Split | Nach Eingaben | Nach Bereinigung | DOM-Knoten |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 MiB | 15,2 | 19,5 | 20,2 | 29,5 | 21,4 | 8377 |
| 2 MiB | 15,8 | 19,0 | 33,8 | 41,0 | 24,8 | 14521 |
| 5 MiB | 15,1 | 26,4 | 88,6 | 117,6 | 35,3 | 32956 |

## Schutz der Datei und Folgeprüfung

- Die reguläre Vorschau liest Markdown bis 5 MiB abschnittsweise mit Darstellung auf Wunsch, danach bis 20 MiB als große Leseansicht. Über 20 MiB zeigt sie den Anfang und weist auf die Kürzung hin. Der Editor nimmt weder gekürzte Fassungen noch solche oberhalb der Schreibgrenze an.
- Manuelles und automatisches Speichern nutzen denselben Grenzwert. Vor dem Ersetzen prüft der Hauptprozess den erwarteten Hash und die Bytezahl des neuen Inhalts mit BOM und Zeilenenden. Der Test mit einem vier Byte langen UTF-8-Zeichen prüft die exakte Grenze und ein zusätzliches Byte. Eine externe Vergrößerung auf 5 MiB lässt die Datei auch nach dem Versuch, sie mit einer kleineren Fassung zu überschreiben, unverändert. Beim Abbruch der Überschreibfrage bleibt der lokale Entwurf erhalten.
- Der IPC-Vertrag akzeptiert beim Speichern höchstens 2 097 152 UTF-16-Einheiten, damit der Hauptprozess bis dahin eine verständliche Größenmeldung liefern kann. Dasselbe Textlimit prüfen die Sicherung von Entwurf und Basis sowie der lokale Versionsvertrag. Die Tests verwerfen 5 MiB ASCII an allen drei Grenzen. Zeichenlänge und Größe der kodierten Datei sind unterschiedliche Größen.
- Die Entwurfssicherung überträgt zusätzlich zum geänderten Text die gemeinsame Basis. Die erste Änderung wird sofort gesichert, weitere Eingaben werden 250 ms gebündelt. Die Projektdatei bleibt bei ausgeschalteter Automatik unangetastet. Bei aktivierter Automatik wartet Minimap eine Sekunde und pausiert bei Konflikten. Die Historie speichert die vorherige Fassung getrennt. Ihre [Aufbewahrungsregeln](markdown-historie.md) heben die Schreibgrenze nicht an.
- Vor einer späteren Erhöhung sind Live-Renderaufwand, Speicherbedarf mit Worker und Hauptprozess, die aktive Sicherung samt Historie und der Konfliktweg in der paketierten App erneut zu messen. Erst danach Vorschau, IPC-Schemas, Autorisierung zum Bearbeiten und den gemeinsamen Speicherweg zusammen umstellen.

## Wiederholen

Im Projektstamm Port 5174 freihalten. Die Messreihe ist ausdrücklich zuschaltbar und enthält keine Zeitgrenze für die Freigabe eines einzelnen Messwerts. PowerShell setzt die Variable für den aktuellen Prozess.

```powershell
$env:MARKDOWN_SIZE_STUDY = '1'
npm run test:web -- --project=chromium --workers=1 markdown-size.web.mjs
Remove-Item Env:MARKDOWN_SIZE_STUDY
```

[Browserprobe](../tests/web/markdown-size.web.mjs) · [Datenquelle](../tests/web/sample-data.ts) · [Speichertests](../tests/unit/main/explorer/save.platform.test.ts) · [Editor und Konflikte](../tests/unit/renderer/src/composables/use-edit-model.node.test.ts) · [Vertrag](../tests/unit/shared/contract/preview.test.ts)
