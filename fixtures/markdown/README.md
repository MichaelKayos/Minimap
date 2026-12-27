# Pegelbuch

Pegelbuch protokolliert den Wasserstand eines Flusses. Die Messstation speichert jede Probe lokal.

![Messverlauf](chart.svg)

Der Pegel steigt von 12 auf 28 cm und sinkt anschließend auf 20 cm.

## Erste Schritte

1. [Messregeln](spec.md) lesen.
2. [Berechnung und Datenfluss](technical.md) prüfen.
3. [Alte Fassung](review-before.md) und [neue Fassung](review-after.md) vergleichen.

[Projektseite](https://example.org/pegelbuch) · [Zurück zum Anfang](#pegelbuch)

## Vorschau prüfen

[Schriftprobe](typography.md) bei 200 % Zoom und im schmalen Feld öffnen. Mit Tab die Links
durchgehen und den Fokus prüfen. [Grenzfälle](edges.md) und [leere Datei](empty.md) öffnen.
[Defekter Kopf](invalid-yaml.md) und [defektes Diagramm](invalid-diagram.md) enthalten absichtliche Fehler.

## Große Dateien erzeugen

Im Projektstamm mit Node aus zehn Zeilen pro Abschnitt 1000 Zeilen erzeugen.
Für über 20 MiB die Wiederholungszahl auf 100000 erhöhen und einen neuen Dateinamen wählen.

```sh
node -e "const fs=require('node:fs'); const s=fs.readFileSync('fixtures/markdown/section.md','utf8').replaceAll('\r\n','\n'); fs.writeFileSync('pegel.md',s.repeat(100),{flag:'wx'})"
```
