# 55: Verknüpfung einer Session ändern

**What to build:** Ist eine Session mit dem falschen Ticket oder Feature verknüpft, lässt sich die Verknüpfung ändern oder lösen.

**Type:** task

**Blocked by:** 54

**Status:** ready-for-agent

## Entscheidungen

Wunsch des Nutzers am 2026-12-10: „Man kann sich vertan haben, das muss änderbar sein.“ Daraus (Lesart):

- **Ändern heißt umhängen:** Die Session kommt an das neue Ticket oder Feature und verschwindet aus allen bisherigen (`sessions:` in Tickets und `spec.md`), auch unter einer früheren ID (`replaces`). Erst wenn die neue Verknüpfung steht, wird die alte gelöst; scheitert das Lösen, sagt ein Hinweis es.
- **Lösen:** „Verknüpfung lösen“ entfernt sie aus allen; die Session steht danach unter „Ohne Ticket“ (oder „In anderer App“).
- **Wo:** im Dialog, der an Kachel und Kopf neben dem Chip über „Verknüpfung ändern …“ aufgeht, und im Kontextmenü einer Session im Baum („Verknüpfen …“ bzw. „Verknüpfung ändern …“). Im Baum durch Ziehen jeder obersten Session auf ein anderes Ticket oder Feature, oder auf „Ohne Ticket“ zum Lösen.
- Die Spalte eines Tickets bleibt bei allem, wie sie ist.

## Abnahmekriterien

- [ ] Änderung `unlinkSession` am Ticket (mehrere IDs, Feld `sessions` fällt weg, wenn es leer wird) mit Fixture; Anfrage, die IDs aus `sessions:` der `spec.md` entfernt.
- [ ] Der Store hängt eine Session um oder löst sie; die alte Verknüpfung geht erst nach der neuen.
- [ ] Dialog im Ändern-Modus: zeigt die jetzige Verknüpfung, bietet „Verknüpfung lösen“; Wahl eines anderen Ziels hängt um.
- [ ] Chip und Kontextmenü des Baums öffnen den Dialog.
- [ ] Ziehen im Baum: jede oberste Session (nicht im Feld) auf Ticket, Feature oder „Ohne Ticket“.
- [ ] Unit-Tests je Schicht; `GLOSSARY.md` nachgeführt.

## Comments

- 2026-12-10, angelegt aus dem Wunsch des Nutzers.
