# Von der Idee zum Backlog

Stand 24.12.2026 · Richtung entschieden, Clickdummy noch nicht angenommen

## Problem

Unterwegs lässt sich kein Vorhaben beginnen, und wer auf einem Rechner plant und auf einem anderen bauen lässt, sieht den Fortschritt nicht an einer Stelle. Der Autopilot liest nur Tickets im ausgecheckten Branch, das Label `autopilot` auf GitHub wertet niemand aus, und die Pull Requests gleichen sich nur auf Knopfdruck ab. Quelle: Auftrag des Nutzers vom 24.12.2026.

## Ziel

Ein klarer Weg auf der Handyseite: Idee oder gewünschtes Ergebnis beschreiben, im Gespräch schärfen, als Draft-PR ablegen, an den Autopiloten auf einem anderen Rechner geben und im Backlog verfolgen.

## Anforderungen

- **A1** · muss · Auf der Handyseite beschreibt man eine Idee oder ein gewünschtes Ergebnis; daraus beginnt ein Gespräch mit einem Agenten. · Quelle: Auftrag
- **A2** · muss · Der Agent klärt offene Entscheidungen Frage für Frage; daraus entsteht ein Draft-PR mit Plan und Tickets. · Quelle: Auftrag
- **A3** · muss · Ein Autopilot auf einem anderen Rechner findet den übergebenen Draft-PR und arbeitet ihn ab. · Quelle: Auftrag
- **A4** · muss · Das Backlog auf der Handyseite zeigt die Pull Requests von GitHub mit Fortschritt und aktualisiert sich selbst. · Quelle: Auftrag

## Entscheidungen

Vom Nutzer am 24.12.2026.

1. **Übergabe über das Label:** „An Autopilot geben“ setzt `autopilot` am Draft-PR. Der andere Rechner sucht danach, holt den Branch in einen eigenen Worktree und arbeitet dessen Tickets ab; der Fortschritt landet im selben Pull Request. Ändert Q88 in [Autopilot über Rechner hinweg](../../always-on-agents/specs/rechneruebergreifend.md) (nur der ausgecheckte Branch).
2. **Rechte im Gespräch:** Nur für diesen Ablauf schreibt der Agent ohne Rückfrage, und nur im frisch angelegten Worktree. Befehle fragen weiter nach. Ausnahme zu Entscheidung 4 im [Ausbau](ausbau.md).
3. **Anlegen auf GitHub:** Den Draft-PR legt Minimap an, erst auf Antippen. Repository und Sichtbarkeit (öffentlich, privat) stehen davor da.
4. **Jedes Projekt:** Minimap bringt den Ablauf mit, unabhängig von Skills im Repository.

## Vorschläge im Clickdummy, noch zu entscheiden

[Clickdummy](../prototype/ausbau/README.md), Zustände `#idee` bis `#pr-frage`.

5. **Startseite:** Die Handyseite öffnet mit „Was soll entstehen?“. Unten stehen Idee, Sessions, Backlog und Gerät. Ein Feld für Idee und Ergebnis, keine Auswahl der Art.
6. **Eine Frage nach der anderen:** mit Empfehlung, Antworten zum Antippen und Freitext. Der Entwurf daneben zeigt Ergebnis, nummerierte Entscheidungen, offene Fragen und Tickets.
7. **Backlog nach Geschehen:** Braucht dich, Autopilot arbeitet, Wartet auf Autopilot, Zur Prüfung, In Arbeit. Ersetzt die Filter der Liste im Ausbau.
8. **Fortschritt:** erledigte von allen Tickets, dazu Stufe und CI, aus GitHub gelesen. Der Abgleich läuft nur, solange die Liste offen ist.
9. **Frage des Autopiloten:** Sie steht am Pull Request. „Frage klären“ beginnt auf diesem Rechner eine Session dazu; das Handy schreibt keinen Kommentar.

## Beim Bau zu klären

- Zwei Rechner können denselben Pull Request gleichzeitig beanspruchen; der Anspruch muss unteilbar sein.
- Das Label nur von Personen mit Schreibrecht im Repository gelten lassen: Tickets aus einem fremden Pull Request sind Anweisungen an einen Agenten ohne Aufsicht.
- Abgleich ohne unnötige Last: nur offene Pull Requests, mit Grund bei erreichtem Limit.
- Rückfragen von Claude lassen am Handy heute keinen Freitext zu, Rückfragen von Codex gar keine Antwort.

## Nicht enthalten

Zugriff auf Remote Control über das Internet, Merge vom Handy, Einstellungen des Autopiloten auf dem anderen Rechner.
