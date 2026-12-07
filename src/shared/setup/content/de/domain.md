# Fachbegriffe und Entscheidungen

Wie die Engineering-Skills die Fachdokumentation dieses Projekts beim Erkunden des Codes nutzen.

## Vor dem Erkunden lesen

- **`GLOSSARY.md`** im Wurzelordner, oder
- **`GLOSSARY-MAP.md`** im Wurzelordner, wenn es sie gibt: Sie verweist auf ein `GLOSSARY.md` je Kontext. Lies jedes, das zum Thema gehört.
- **`docs/adr/`**: Lies die ADRs, die den Bereich betreffen, in dem du gleich arbeitest. In Projekten mit mehreren Kontexten auch `src/<kontext>/docs/adr/`.

Fehlt eine dieser Dateien, **einfach weitermachen**. Nicht auf das Fehlen hinweisen und nicht vorschlagen, sie vorab anzulegen. Sie entstehen, wenn Begriffe oder Entscheidungen wirklich geklärt sind.

## Aufbau

Ein Kontext (die meisten Projekte):

```
/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-erste-entscheidung.md
│   └── 0002-zweite-entscheidung.md
└── src/
```

Mehrere Kontexte (es gibt `GLOSSARY-MAP.md` im Wurzelordner):

```
/
├── GLOSSARY-MAP.md
├── docs/adr/                          ← Entscheidungen für das ganze System
└── src/
    ├── bestellung/
    │   ├── GLOSSARY.md
    │   └── docs/adr/                  ← Entscheidungen des Kontexts
    └── abrechnung/
        ├── GLOSSARY.md
        └── docs/adr/
```

## Die Begriffe des Glossars verwenden

Wer ein Konzept des Projekts benennt (in einem Tickettitel, einem Umbau-Vorschlag, einer Hypothese, einem Testnamen), nimmt den Begriff, wie `GLOSSARY.md` ihn festlegt, nicht ein Synonym, das dort vermieden wird.

Fehlt ein Begriff im Glossar, ist das ein Zeichen: Entweder erfindest du Sprache, die das Projekt nicht spricht (überdenken), oder es gibt eine echte Lücke (notieren oder den Begriff ergänzen).

## Widersprüche zu ADRs nennen

Widerspricht ein Ergebnis einer bestehenden ADR, sag es ausdrücklich, statt sie still zu übergehen:

> _Widerspricht ADR-0007 (Bestellungen als Ereignisse), sollte aber neu bedacht werden, weil…_
