# 51: Sessions auch an Features verknüpfen

**What to build:** Eine Session hängt nicht nur an einem Ticket, sondern auch an einem Feature; im Session-Baum stehen solche Sessions direkt unter der Überschrift des Features, vor seinen Tickets.

**Type:** task

**Status:** ready-for-agent

## Entscheidungen

Mit dem Nutzer geklärt am 2026-12-10:

- **Wo verknüpfen:** im Dialog „Verknüpfen …“ (Kachel und Kopf), beim Start über „Neue Session“ im Board eines Features (auch „Mit Optionen …“) und durch Ziehen im Session-Baum.
- **Ticket und Feature zugleich:** Die Session steht beim Ticket. Jede Session steht im Baum genau einmal, wie bisher.
- **Reihenfolge:** Unter der Überschrift des Features zuerst seine Sessions (laufende, dann „n beendet“), dann die Tickets.

Daraus abgeleitet (Lesart, nicht einzeln gefragt):

- **Ablage:** `sessions:` im Frontmatter der `spec.md`, wie `sessions:` im Ticket und `epic:` in der `spec.md`. Ein Feature ohne `spec.md` bekommt eine mit Titel, Beschreibung und der Liste (wie beim Zuordnen eines Epics). Verknüpfen ergänzt nur, ohne den gelesenen Stand zu verlangen.
- **Wer sich verknüpfen lässt:** Nur Sessions, die noch an nichts hängen: oberste Sessions unter „Ohne Ticket“ oder „In anderer App“. Lösen und Umhängen gibt es nicht, wie bei Tickets heute. Nachkommen bleiben unter ihrer startenden Session.
- **Ziehen:** auf die Überschrift eines Features oder die Zeile eines Tickets (auch „Feature › NN Titel“; das verknüpft mit dem Ticket). Features, die noch nicht im Baum stehen, gehen über den Dialog.
- **Überschrift:** Ein Feature mit eigenen Sessions zeigt immer seine Überschrift. Ohne eigene Sessions bleibt es bei „Feature › NN Titel“ für ein Feature mit nur einem Ticket.
- **Chip an Kachel und Kopf:** Eine Session am Feature zeigt den Namen des Features; ein Klick öffnet sein Board.
- **Gescheitert:** Scheitert die Verknüpfung mit dem Feature, merkt Minimap sie wie eine mit einem Ticket („nicht verknüpft“, „Erneut verknüpfen“).

## Abnahmekriterien

- [ ] `Feature.sessions` liest `sessions:` aus dem Frontmatter der `spec.md`; der Vertrag trägt das Feld.
- [ ] Eine Anfrage verknüpft eine Session mit einem Feature: ergänzt die Liste in der `spec.md` (auch wenn sie sich seit dem Lesen geändert hat) oder legt die `spec.md` an; andere Felder und der Text bleiben.
- [ ] Der Session-Baum zeigt Sessions am Feature direkt unter seiner Überschrift vor den Tickets, mit „n beendet“, Suche und „braucht dich“ wie bei Tickets; eine Session an Ticket und Feature steht beim Ticket; Sessions über eine alte ID (`replaces`) finden ihr Feature.
- [ ] Der Dialog „Verknüpfen …“ bietet je Feature, das nicht eingestellt ist, auch das Feature selbst an, auch ohne offenes Ticket.
- [ ] „Neue Session“ im Board eines Features verknüpft die neue Session mit dem Feature, auch über „Mit Optionen …“.
- [ ] Eine Session aus „Ohne Ticket“ oder „In anderer App“ lässt sich auf die Überschrift eines Features oder die Zeile eines Tickets im Baum ziehen und hängt danach dort; das Ziehen an den Rand eines Feldes bleibt, wie es war.
- [ ] Der Chip an Kachel und Kopf zeigt für eine Session am Feature das Feature und öffnet sein Board; eine gescheiterte Verknüpfung mit einem Feature zeigt „nicht verknüpft“ mit „Erneut verknüpfen“.
- [ ] Unit-Tests je Schicht (Leser, Schreiben, Baum, Dialog-Regeln, Chip); `GLOSSARY.md` (Session-Baum) und `docs/agents/issue-tracker.md` (Feld `sessions` der `spec.md`) nachgeführt.

## Comments

- 2026-12-10, angelegt aus dem Wunsch des Nutzers; Entscheidungen oben.
