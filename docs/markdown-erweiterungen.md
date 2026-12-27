# Markdown-Erweiterungen

## Darstellung und Lizenz

Die reguläre Vorschau lädt `preview/markdown-extensions.ts` per dynamischem Import. Der Arbeits-Thread teilt den Parser für Dateien und Nachrichten. Die Agent-Inbox nutzt weiterhin nur den reduzierten Parser. HTML aus der Quelle bleibt maskiert.

Die folgenden Pakete verwenden die MIT-Lizenz, enthalten eigene Typdeklarationen und verlangen Markdown-it ab 15.0.3 innerhalb der Hauptversion 15. Die Projektversion ist 15.0.3.

| Funktion | Paket | Version |
| --- | --- | --- |
| Definitionslisten | `@mdit/plugin-dl` | 1.2.0 |
| Emoji-Kürzel | `@mdit/plugin-emoji` | 1.3.0 |
| Fußnoten | `@mdit/plugin-footnote` | 1.3.0 |
| Markierungen | `@mdit/plugin-mark` | 2.2.0 |
| Tiefstellung | `@mdit/plugin-sub` | 1.2.1 |
| Hochstellung | `@mdit/plugin-sup` | 1.2.1 |
| Aufgaben | `@mdit/plugin-tasklist` | 1.3.1 |

Die Plugins und ihre Abhängigkeiten `@mdit/helper` und `@mdit/plugin-inline-rule` stehen über die Paketliste in `.fallowrc.jsonc` in der Lizenzdatei des Builds. Die sieben Plugins sind im statischen Einstieg durch `scripts/quality/entry-budget.json` ausgeschlossen. Die dortige Byte-Grenze bleibt unverändert.

## Fußnoten und Weblinks

Eine Fußnote zeigt beim Fokussieren oder Zeigen mit der Maus bis zu 240 Zeichen als maskierten Text. Enter springt zum Inhalt, die Rücksprünge führen jeweils zur zugehörigen Erwähnung im selben Artikel. Das funktioniert auch bei mehrfach verwendeten Fußnoten und geteilten Ansichten. Die Weblink-Erkennung verwendet vollständige HTTP- und HTTPS-Adressen. Ein Dateiname wie `README.md` soll keine externe Adresse erhalten.

## Formelsatz

`@mdit/plugin-tex` 1.3.0 erkennt Dollarzeichen als Begrenzung für Inline- und Blockformeln. Erst bei einem entsprechenden Token lädt der Arbeits-Thread `katex` 0.19.1. Die Ansicht lädt das zugehörige CSS erst mit gerendertem Formelsatz. Code und die reduzierte Inbox bleiben unverändert. Nicht vertrauenswürdige Befehle, ungültige Formeln oder ein fehlgeschlagenes Nachladen lassen die maskierte Quelle stehen.

Beide Pakete stehen unter der MIT-Lizenz. Die 20 Schriftschnitte verteilen sich auf zwölf Schriftfamilien. Ihre TTF-Namenseinträge 13 nennen Design Science und Khan Academy, die reservierten Namen und die SIL Open Font License 1.1. [KaTeX-OFL.txt](../src/renderer/src/assets/fonts/KaTeX-OFL.txt) enthält diese Hinweise und die Lizenz. `node scripts/package/licenses.mjs` übernimmt sie mit den Programmlizenzen.

### Einstiegsmessung

Im Produktionsbuild vom 12. Dezember 2026 auf Basis von `4ea4365a5` lud der Einstieg 906 606 Bytes JavaScript. Die Grenze von 960 203 Bytes blieb unverändert. Die vier Berichte in `out/renderer/.vite` enthielten weder KaTeX noch das TeX-Plugin in `eagerPackages`. Der nachgeladene KaTeX-Code belegte 500 031 Bytes, das CSS 25 093 Bytes. Die zwanzig WOFF2-Dateien belegen zusammen 259 792 Bytes, die mitgelieferten WOFF- und TTF-Alternativen weitere 816 780 Bytes. Die Vite-Konfiguration hält auch die kleinste WOFF2-Datei separat, weil die Sicherheitsrichtlinie eingebettete Schriften nicht erlaubt. Das erzeugte CSS enthält keine data:-Adresse.

[Der Browser-Test](../tests/web/markdown-formulas.web.mjs) blockiert alle externen HTTP- und HTTPS-Anfragen. Chromium lud beim Öffnen der README keine KaTeX-Ressourcen. Mit der [Formelprobe](../fixtures/markdown/formulas.md) kamen die lokalen Schriften dazu. Bei 320 px blieb der horizontale Überlauf auf die breite Gleichung begrenzt. Die Tests erfassen auch Listen, Hinweise, Währungszeichen, direkt angegebenen Code und eine unvollständige Formel.

## Zulässige HTML-Schreibweisen

Dateien, Chat, Ticket und Canvas erkennen `<kbd>` mit einfachem Text sowie einen Block `<details>` mit einer einzeiligen `<summary>` als erstem Inhalt. Der Titel darf auf der ersten oder der nächsten nicht leeren Zeile stehen. Nur `details` akzeptiert das boolesche Attribut `open`. Der Inhalt kann Markdown, weitere Klappbereiche und Code mit wörtlichen Tags enthalten. Das vollständige einzeilige Paar darf kurzen Text enthalten.

Der Parser erzeugt dafür feste Markdown-Tokens, ohne HTML aus der Quelle zu übernehmen. Unbekannte Attribute, fehlende Endmarken und alleinstehende `summary` bleiben lesbarer Text. Die Agent-Inbox zeigt alle drei Elemente als Text.
