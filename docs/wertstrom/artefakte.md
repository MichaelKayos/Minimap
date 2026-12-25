# Artefakte und Spur

Jede Angabe steht genau einmal. Verbunden wird über Links, die es im Projekt schon gab; neu sind nur die Abschnitte im Plan, die Kennungen `A1`… und die Zeile `**Anforderungen:**` im Ticket.

| Glied | Ort | Verbunden durch |
| --- | --- | --- |
| Chance | `.scratch/ideen/NN-*.md`, Dossier unter `research/` | `ideas:` in `spec.md`, Link im Plan |
| Problem, Hypothese, Ziel | `.scratch/<bereich>/specs/<plan>.md` | Abschnitte desselben Plans |
| Anforderung | Plan, `## Anforderungen`, `A1`… | `Quelle:` zurück, Ticket vorwärts |
| Entwurf | Plan, `## Entwurf`; Clickdummy; `docs/adr/` | Link mit Kennung |
| Entscheidung | Plan, `## Entscheidungen` | „betrifft A1“ |
| Work Item | `.scratch/<bereich>/issues/NN-*.md` | `Plan:` und `**Anforderungen:** A1, A3` |
| Implementierung | Commits, Pull Request, `.minimap/pull-requests/` | Ticketnummer, `Beleg: commit` |
| Testnachweis | `Beleg:` unter dem Kriterium | Commit im Beleg |
| Release | Git-Tag, GitHub-Release | Commit im Tag enthalten (`git tag --contains`) |
| Wirkung | Plan, `## Wirkung` | Ziel desselben Plans |

- **Versionen:** Git. Kennungen bleiben für immer; eine entfallene Anforderung wird durchgestrichen.
- **Änderungen:** `define-requirements`, Schritt 4.
- **Status:** Ticket (`**Status:**`, `stage`), Pull Request (Stufe), Gate (letzte Zeile).
- **Abhängigkeiten:** `**Blocked by:**` und `blocked_by` im Datensatz des Pull Requests.

## Spur prüfen

```sh
npm run wertstrom:spur -- .scratch/<bereich>/specs/<plan>.md            # Tabelle und Lücken
npm run wertstrom:spur -- .scratch/<bereich>/specs/<plan>.md --json     # zum Weiterverarbeiten
npm run wertstrom:spur -- .scratch/<bereich>/specs/<plan>.md --streng   # Exit-Code 1 bei einer Lücke
npm run wertstrom:spur -- .scratch/<bereich>/specs/<plan>.md --belegt   # auch bei einem Kriterium ohne Beleg (G8)
```

In der App zeigt die Projektkarte dieselbe Spur in den Details eines Features: Anforderungen, Tickets, belegte Kriterien, Gates und das Urteil aus G11. Beide lesen mit `src/shared/workflow/plan-trace.ts`, Status, Kriterien und Belege mit dem Parser des Boards; die Lücken findet `plan-gaps.ts` daneben.

Der Befehl liest nur. Mit Exit-Code 1 endet er auch ohne Schalter und ohne Lücke, wenn sich eine Datei des Boards nicht lesen lässt, auch in einem fremden Bereich: Sie steht mit Grund auf stderr, und der Bericht ist dann unvollständig. Er meldet fehlende Abschnitte, Anforderungen ohne Rang oder Quelle, Muss-Anforderungen ohne Ticket, doppelte, unbekannte und gestrichene Kennungen in Tickets (aus einem Bereich wie `A1–A900` je eine Lücke für alle unbekannten und eine für alle gestrichenen, die den Bereich nennt), Bereiche von Kennungen, die sich nicht aufzählen lassen (rückwärts oder über 1000 Kennungen je Ticket), Häkchen ohne Beleg, geschlossene Tickets mit offenen Kriterien und Gates, die offen, nicht erfüllt oder ohne Beleg sind. Ein Beleg zählt nach derselben Regel wie in der App: Art, Text und Commit, nur `manuell` ohne Commit, `screenshot` mit einem Bild unter `assets/` statt eines Textes. Einen stehen gebliebenen Platzhalter `<…>` als Text zählt die Spur nicht, das Board schon. Ob ein Kriterium die Anforderung wirklich prüft, sieht er nicht; das tut `trace-value`.

Pläne aus der Zeit davor haben keine Kennungen. Sie werden nicht umgeschrieben; ergänzt wird, wer wieder daran arbeitet.
