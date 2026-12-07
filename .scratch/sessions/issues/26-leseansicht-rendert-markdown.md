# 26: Leseansicht rendert Nachrichten als Markdown

**Früher:** `session-app/46`

**What to build:** In der Leseansicht, also bei Sessions aus der Claude-Desktop-App, aus einem fremden Terminal oder mit Ort *nirgends*, erscheinen alle Nachrichten vollständig als Markdown, die von Claude und deine eigenen. Dazu gehören Überschriften, Listen, Tabellen, Links, Inline-Code und Code-Blöcke mit Einfärbung, wie in der Dateivorschau. Bisher steht dort nur Klartext. Werkzeug-Aufrufe und Subagents bleiben eingeklappte Zeilen. [Spezifikation](../specs/session-app.md) Abschnitt 5.6.

**Blocked by:** dateien/09 (Markdown-Darstellung aus der Dateivorschau herauslösen)

**Status:** resolved

- [x] Nachrichten von Claude und vom Nutzer werden in der Leseansicht als Markdown gerendert, mit demselben Aussehen und denselben Sicherheitsregeln wie in der Dateivorschau
- [x] Ein Link in einer Nachricht führt das Fenster nie weg; Web-Adressen öffnen sich im Browser
- [x] Bis eine Nachricht gerendert ist, steht sie als Klartext da; schlägt das Rendern fehl, bleibt der Klartext
- [x] Live-Updates rendern nur neue oder geänderte Nachrichten neu; die Ansicht springt nicht, und wer unten liest, folgt weiter dem Ende
- [x] Die Oberfläche bleibt auch bei langen Sessions bedienbar (Rendern im Arbeits-Thread)
- [x] Gilt in beiden Hälften der geteilten Ansicht
- [x] Spezifikation 5.6 sagt „Nachrichten als Markdown“ statt „im Klartext“; in Ticket 27 steht unter `## Comments` ein Hinweis, dass dieser Punkt überholt ist
- [x] Ende-zu-Ende-Test: Eine Session mit Markdown im Transkript (Überschrift, Liste, Code-Block, Link) erscheint gerendert

## Comments

### Beim Abschluss (2026-12-02)

- Geprüft mit Typecheck, Vitest (Auswahl der noch darzustellenden Nachrichten) und der ganzen Ende-zu-Ende-Suite (41 grün). Die Leseansicht im Screenshot `docs/screenshots/leseansicht.png` ist neu erzeugt.
- Die Leseansicht stellt höchstens 5 Nachrichten pro Auftrag dar, die neueste zuerst. Läuft ein Auftrag in die Zeitgrenze von 20 s, bleiben diese 5 Nachrichten Klartext, solange die Ansicht offen ist.
- „Die Ansicht springt nicht“: Wer am Ende liest, folgt dem Ende. Wer weiter oben liest, behält seine Stelle; die Leseansicht hält dafür die oberste sichtbare Zeile selbst fest. Die Scroll-Verankerung von Chromium reichte nicht: Der neue Ende-zu-Ende-Test „lässt die Stelle stehen …“ zeigte damit noch 32 px Sprung (ganz ohne Verankerung 213 px).
- Nur mit dem synthetischen Transkript der Testumgebung geprüft, nicht an einer echten Session aus der Claude-Desktop-App.
