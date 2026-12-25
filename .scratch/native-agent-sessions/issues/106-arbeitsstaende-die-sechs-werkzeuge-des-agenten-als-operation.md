# 106: Arbeitsstände: die sechs Werkzeuge des Agenten als Operationen, alle anderen weisen `minimap-agent` ab

**What to build:** Ein `minimap-agent` erreicht Arbeitsstände im Katalog nur über seine sechs Werkzeuge (`list`, `read`, `load`, `history`, `suggest`, `progress`) mit der Identität aus der Bindung seiner Session; jede andere Operation des Bereichs weist ihn ab.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 107, 120, 146

**Anforderungen:** A2, A4, A11, A23

Steht vor allen Gruppen des Bereichs: Frage W1 der [Einordnung](../../architecture/research/einordnung/b-arbeitsstaende.md), entschieden mit E120. Heute antwortet jede Route des Bereichs mit der Sicht und den Rechten des Nutzers; ohne diese Regel wäre das Rechtemodell der Arbeitsstände über den Katalog umgangen. Die Erhebung ordnet die Einträge nach Name, Kommentar und Route ein, nicht nach dem Dienst `src/main/work-contexts/`; das Kriterium „am Dienst bestätigt“ trägt hier die ganze Einordnung. Ob die sechs Operationen als Werkzeuge im Server `minimap` erscheinen und der eigene MCP-Zugang (`workContextMcp.*`) entfällt, entscheidet nicht dieses Ticket (Hinweis H2 der Erhebung).

## Abnahmekriterien

- [ ] Die sechs Werkzeuge aus `src/main/work-contexts/agent-tools.ts` sind Operationen des Katalogs mit eigenen Kennungen, verschieden von `workContexts.list`, `workContexts.read` und `workContexts.history` des Nutzers. Wer der Agent ist und was er sieht, bestimmt die Bindung seiner Session im Kern (`recipientOf`), nie ein Argument; ohne bestätigte Bindung antwortet jede mit einem geschlossenen Grund.
  - Prüfung: critical · Test mit gebundener Session, ohne Bindung und mit der Kennung einer fremden Session als Argument · manual
- [ ] Ein `minimap-agent` liest über diese Operationen nur, was Abschnittsrechte und Freigaben seiner Bindung erlauben; ein privater Abschnitt des Nutzers erscheint in keiner Antwort.
  - Prüfung: critical · Test mit einem Stand mit privatem und freigegebenem Abschnitt · manual
- [ ] `suggest` und `progress` schreiben als Beitrag des Agenten über die vorhandenen Einstiege des Dienstes; offene Fenster erfahren die neue Revision und neue Vorschläge wie heute.
  - Prüfung: standard · Die bestehenden Tests von `agent-tools` laufen gegen die Operationen · manual
- [ ] Der heutige Weg der Werkzeuge über den Adapter der Session ruft dieselben Handler wie die Operationen; die Rechte prüft eine Stelle, nicht zwei.
  - Prüfung: standard · Test: ein Handler, zwei Wege, gleiche Antwort · manual
- [ ] Eine Regel am Bereich weist `minimap-agent` für jede andere Operation der Arbeitsstände mit einem geschlossenen Grund ab, auch mit `control`. Ein Test zählt die Operationen des Bereichs und scheitert, wenn eine neue ohne diese Regel dazukommt.
  - Prüfung: critical · Test je Art von Aufrufer; Regeltest über den Katalog · manual
- [ ] `external` handelt als Nutzer mit der Stufe seines Tokens: Er bekommt dieselbe Sicht wie das Fenster, auch auf private Abschnitte.
  - Prüfung: critical · Test: `external` mit `see` liest einen privaten Abschnitt, `minimap-agent` nicht · manual

## Comments
