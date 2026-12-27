# Leseschriften der Markdown-Vorschau

Die Datei-Ansicht verwendet die variablen lateinischen WOFF2-Dateien für normale und kursive Schrift. Die Dateien stammen unverändert aus dem Verzeichnis `files` der angegebenen npm-Pakete. Jede Zeile zählt beide Schnitte vor der Kompression des Installationspakets.

| Schrift | Paket und Version | Bytes | Lizenzdatei |
| --- | --- | ---: | --- |
| Inter | `@fontsource-variable/inter@5.3.2` | 100 048 | Inter-OFL.txt |
| Source Serif 4 | `@fontsource-variable/source-serif-4@5.3.2` | 102 512 | SourceSerif4-OFL.txt |
| JetBrains Mono | `@fontsource-variable/jetbrains-mono@5.3.1` | 83 368 | JetBrainsMono-OFL.txt |

Zusammen belegen die sechs Dateien 285 928 Bytes. Die drei Pakete enthalten jeweils die SIL Open Font License 1.1 als `LICENSE`. Die Kopien liegen neben den Schriften in [assets/fonts](../src/renderer/src/assets/fonts/). `scripts/package/licenses.mjs` kopiert sie vor dem Packen nach `build/licenses`.

[Die Schriftdefinitionen](../src/renderer/src/styles/tokens.css) verweisen ausschließlich auf lokale Dateien. Fehlende Zeichen kommen aus den Systemschriften. Die Vorschau lädt die Schriften bei Bedarf. Der Browser-Test in [markdown.web.mjs](../tests/web/markdown.web.mjs) blockiert externe Anfragen und prüft beide Schnitte je Schrift.
