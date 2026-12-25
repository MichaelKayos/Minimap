---
title: "Von der Idee bis fertig"
revision: e97acd331
sources:
  - docs/wertstrom.md
  - docs/agents/issue-tracker.md
  - DEFINITION_OF_DONE.md
---

# Von der Idee bis fertig

**Eine Idee wird zu einem Ticket, ein Agent baut es, die Technik prüft es, und fertig ist es erst, wenn ein Mensch es abnimmt.**

```mermaid
flowchart LR
  I["Idee"] --> T["Ticket: Was soll gehen?"]
  T --> B["Ein Agent baut es"]
  B --> P["Automatische Prüfung"]
  P -->|"rot"| B
  P -->|"grün"| D["Ein Mensch nimmt ab"]
  D -->|"passt noch nicht"| B
  D -->|"passt"| F["Fertig"]
```

Es ist wie beim Handwerker: Die Kundin sagt, was sie braucht, er baut und prüft es selbst, aber die Abnahme unterschreibt sie.

## Wo der Mensch entscheidet

- **Am Anfang:** was gebaut wird und warum. Das steht in der [Roadmap](../roadmap.md).
- **Am Ende:** ob es passt. Nur ein Mensch schließt ein gebautes Ticket; ein Agent legt es in die Spalte „Verify“.
- **Dazwischen**, wenn viel daran hängt: Der [Wertstrom](../../wertstrom.md) hat dafür elf feste Stellen, G1 bis G11. Eine kleine Korrektur überspringt die meisten.

## Was oft verwirrt

- **Gebaut ist nicht fertig.** Ein Ticket in „Verify“ läuft vielleicht schon in Minimap, aber niemand hat gesagt, dass es passt.
- **Gemergt ist nicht abgenommen.** Ein Pull Request bringt den Code ins Produkt; die Tickets darin warten weiter auf die Abnahme.
