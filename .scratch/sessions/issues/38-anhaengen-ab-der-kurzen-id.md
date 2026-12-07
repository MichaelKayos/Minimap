# 38: Anhängen ab der kurzen ID

**What to build:** Klären, ob `claude attach` schon starten kann, sobald die kurze ID aus `claude --bg` da ist, parallel zum Finden der vollen ID, und was das beim Start einer Session spart.

**Type:** research

**Status:** needs-triage

## Herkunft

Beim Bau von `sessions/28` notiert, aber nicht untersucht: `attachNow` braucht nur die kurze ID. Heute wartet der Start, bis die volle ID gefunden ist. `mayAttach` und `reserved` in `new-session.ts` müssen dabei weiter verhindern, dass ein anderes Fenster die Session übernimmt.

## Abnahmekriterien

- [ ] Befund unter „Comments“: geht es, und wie viel Zeit spart es beim Schnellstart (kalt und warm), mit Messung
- [ ] Bei „ja“: ein Bau-Ticket in diesem Bereich; bei „nein“: der Grund

## Comments
