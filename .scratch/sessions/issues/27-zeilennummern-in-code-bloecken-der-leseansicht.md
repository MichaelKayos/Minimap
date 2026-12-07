# 27: Zeilennummern in Code-Blöcken der Leseansicht

**Früher:** `session-app/49`

**What to build:** Code-Blöcke im gerenderten Markdown der Leseansicht einer Session zeigen links Zeilennummern, gezählt je Block ab 1. Der Rest einer Nachricht bleibt ohne Nummern. Die Leseansicht nutzt dieselbe Markdown-Darstellung wie die Datei-Vorschau in der Ansicht „Gerendert“. Dort sollen laut Ticket 48 keine Zeilennummern erscheinen, auch nicht in Code-Blöcken. Die Nummern müssen also nur in der Leseansicht eingeschaltet werden. Die Spalte sieht aus und verhält sich wie in Ticket 48.

**Blocked by:** dateien/10 (Zeilennummern in der Datei-Vorschau); dieselbe Spalte, dasselbe Verhalten beim Kopieren und Scrollen

**Status:** resolved

- [x] Jeder Code-Block in der Leseansicht zeigt Zeilennummern, je Block ab 1, mit und ohne erkannte Sprache
- [x] Text außerhalb von Code-Blöcken bekommt keine Nummern
- [x] Gerendertes Markdown in der Datei-Vorschau bleibt ohne Zeilennummern, auch in Code-Blöcken
- [x] Beim Markieren und Kopieren landen die Nummern nicht in der Zwischenablage
- [x] Beim waagerechten Scrollen eines Blocks mit langen Zeilen bleibt die Spalte stehen
- [x] Eine leere letzte Zeile am Ende eines Blocks bekommt keine Nummer
- [x] Die Leseansicht hält beim Erscheinen neuer Nachrichten ihre Stelle wie bisher
- [x] Ein Test (Unit oder E2E) prüft: Nummern je Block ab 1, keine Nummern außerhalb von Code-Blöcken, keine Nummern beim Kopieren, keine Nummern in „Gerendert“ der Datei-Vorschau

## Comments

- Die Nummern kommen per CSS (`::before` mit Zähler) an die Zeilen, die Shiki ausgibt. Sie stehen nicht im Text und kommen daher nicht in die Zwischenablage. Eingeschaltet sind sie nur in der Leseansicht. `MarkdownView` hat dafür den Schalter `lineNumbers`.
- Abweichung vom vereinbarten Unit-Seam: `renderMarkdown` hat keinen Schalter bekommen. Jeder Code-Block wird jetzt in Zeilen geteilt, auch ohne erkannte Sprache (über Shiki mit `text`), und ohne leere Zeile am Ende. Das gilt auch für „Gerendert“ in der Datei-Vorschau. Dort ist das nur am Aufbau des HTML zu sehen, nicht in der Anzeige.
- Der E2E-Test kann die gezeichneten Zahlen nicht lesen. Er prüft, dass jeder Block seinen Zähler auf 0 setzt und jede Zeile eine Nummer bekommt. Dass ein Block bei 1 beginnt, folgt daraus. Dass die Spalte beim waagerechten Scrollen stehen bleibt, ist nur einmal von Hand per Bildschirmfoto geprüft, nicht im Test.
- „Hält ihre Stelle“ deckt der bestehende E2E-Test aus 8022162 ab. Er besteht weiter, die Nummern ändern keine Höhe.
- Die Testdaten haben einen zweiten Code-Block bekommen. `docs/screenshots/leseansicht.png` ist neu aufgenommen und zeigt die Nummern.
