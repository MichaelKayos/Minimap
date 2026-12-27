# The section "Zielarchitektur"

Place it as the first `##` section, so a reader meets the target before the details. Keep it to what guides a decision, about 150 lines; details stay in the ADRs and specs it links.

```markdown
## Zielarchitektur

<!-- zielarchitektur: stand=<short commit> datum=<YYYY-MM-DD> -->

<What the system should be, in two or three sentences.>

**Treiber**, wichtigste zuerst: 1. … 2. … 3. … (<source>)

### Ebene 1: Umfeld
### Ebene 2: Prozesse
### Ebene 3: Schichten im <Kern>
### Ebene 4: Querschnitte

### Weg dorthin

| Ziel | Heute | Stand | Ticket |

### Offen

| Frage | Empfehlung | Entscheidet |

### Verlauf

- <YYYY-MM-DD>: <change and reason, newest first>
```

Each level holds a Mermaid diagram and below it at most seven rules, each as "<rule> (<source>; prüft: <tool or „niemand“>)". Level 4 has one small diagram per topic.

- An element has one name on all levels, in the section and in the drawing.
- Its state follows the name in the diagram: nothing for `steht`, else `im Bau` or `geplant`. Everything `im Bau` or `geplant` has a row in "Weg dorthin".
- `prüft: niemand` is a finding worth a row there as well, when the rule matters to a driver.
- Paths and ADRs are relative links from the document.
- "Verlauf" keeps the last ten entries; older ones are in Git.
