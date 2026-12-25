# 16: Spur von Anforderung zu Ticket: Regeln nach `src/shared`, ein Ticket-Parser

**What to build:** Die Lückenregeln der Spur ziehen aus `scripts/lib/wertstrom.mjs` nach `src/shared/workflow/`, und Status, Kriterien und Belege liest derselbe Parser wie das Board.

**Type:** task

**Blocked by:** 15

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 12 · Entscheidungen 68, 141

**Anforderungen:** A13

[Erhebung](../../architecture/research/einordnung/g-projekt-kit.md), Folgeticket F5.

## Abnahmekriterien

- [ ] `scripts/lib/wertstrom.mjs` enthält nur noch den Bericht; `tests/unit/scripts/wertstrom.test.ts` läuft.
  - Prüfung: standard · Lauf des Tests · manual
- [ ] Ein Test liest jedes Ticket unter `.scratch/` mit beiden Wegen und vergleicht Status, Zahl der Kriterien und Zahl der belegten.
  - Prüfung: standard · Test ohne Abweichung, oder jede Abweichung als Kommentar im Ticket · manual
- [ ] `npm run wertstrom:spur` gibt für diesen Plan dasselbe aus wie vorher.
  - Prüfung: standard · Vergleich der Ausgabe vor und nach dem Umzug · manual

## Comments

- Neue Orte: Lückenregeln in `src/shared/workflow/plan-gaps.ts` (rein, ohne Text für Menschen: Art, Ort, Gegenstand), Bezug eines Board-Tickets zum Plan in `plan-trace.ts` (`traceTicket`). Die Wörter je Lücke stehen im Bericht `scripts/lib/wertstrom.mjs` (`withTexts`, `report`), weil deutscher Text unter `src/shared` nur im Katalog stehen darf und das Kit ihn nicht bündelt. 17 nimmt `readBoard`, `traceTicket`, `trace`, `withTexts` und `report`.
- `npm run wertstrom:spur` bündelt sich jetzt beim Start wie `ueberblick` und `workflows` (gemeinsam in `scripts/lib/bundled-command.mjs`), weil der Parser des Boards Module ohne Endung importiert. Den Basisordner liest er aus `.minimap/workflow.json`; eine unlesbare Datei nennt er und endet mit 1.
- Alter Leser gegen Board, alle 2337 Tickets (10 686 Kriterien): Status und Zahl der Kriterien überall gleich, Zahl der belegten in fünf Tickets um eins kleiner: agent-driven-interactions/78, mcp-server/07, sandbox-projekt/11, sandbox-projekt/14, workflow-board/62. Jedes Mal ein Beleg `screenshot` ohne ein einzelnes Bild unter `assets/`; das Board zählt ihn nicht, der alte Leser der Spur tat es. Es gilt die Regel des Boards.
- Ausgabe vorher und nachher: für diesen Plan byte-gleich, als Text und mit `--json`. Von allen 182 Plänen unter `.scratch/*/specs/` weicht einer ab, `agent-driven-interactions/specs/diagramme-ohne-app.md`: 45 statt 46 belegte Kriterien und eine Lücke mehr, wegen des Belegs in Ticket 78.
- Ein stehen gebliebener Platzhalter im Beleg (`test · <text> · abc1234`) zählt in der Spur weiter nicht, auf dem Board schon; heute steht in keinem Ticket einer.
- Befund SPUR-1 behoben: Die Spur liest präparierte Tickets in linearer Zeit. Alle Bereiche eines Tickets zusammen ergeben höchstens 1000 Kennungen; ein Bereich darüber oder rückwärts (`A3–A1`) ist die neue Lücke `bereich` und zählt für keine Anforderung. Bisher brach der erste mit `RangeError` ab, der zweite verschwand still. Heute steht in keinem Ticket einer; alle Pläne und Tickets unter `.scratch/` lesen sich wie vorher.
- Befund SPUR-N1 behoben, soweit er Bereiche betrifft: Unbekannte Kennungen aus einem Bereich wie `A1-A900` ergeben je Bereich eine Lücke `unbekannt`, die ihn so nennt, wie er im Ticket steht; einzeln genannte bleiben je eine Lücke. Offen ist der zweite Weg des Befunds: ein Plan mit 100 000 Anforderungen und 200 Tickets, die sie alle nennen (`linkRequirements`, `trace`).
- Befund SPUR-N2 behoben, soweit er gestrichene Kennungen betrifft: Für sie gilt dieselbe Regel wie für unbekannte, eine Lücke `gestrichen` je Nennung im Ticket. Sie steht jetzt bei den Lücken ihres Tickets, nicht mehr bei denen der Anforderungen.
- Angenommener Rest aus SPUR-N1 und SPUR-N2: Sehr große Pläne mal sehr viele Tickets wachsen weiter mit ihrem Produkt (`linkRequirements`, `trace`); ein Plan mit 100 000 Anforderungen und 200 Tickets, die sie alle nennen, braucht Gigabytes und bricht mit `--json` ab.
