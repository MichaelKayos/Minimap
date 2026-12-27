# 66: Fußzeile: gespiegelte Zahlen, Einklappen, Aufwand und Board in der Titelzeile

**What to build:** Die zweite Zeile der Fußzeile eines Session-Feldes spiegelt Kontext mit Tokens, Kosten sowie Session- und Wochen-Limit aus der Statuszeile von Claude Code; die Fußzeile lässt sich einklappen, und Aufwand und Board-Zahl stehen in der Titelzeile des Fensters. Spezifikation: [specs/fusszeile.md](../specs/fusszeile.md), Entscheidungen 3 bis 9.

**Type:** feature

**Blocked by:** 65, kosten/02, kosten/03 (Kontext, Tokens, Kosten), kosten/11 (Limits)

**Status:** needs-triage

## Abnahmekriterien

- [ ] Die zweite Zeile zeigt Kontext (Balken, Prozent, Tokens), Session-Limit (Prozent, wie lange es reicht), Wochen-Limit (Prozent, bis wann) und Kosten, sobald es eine Quelle gibt; ohne Quelle fällt die Angabe weg, ohne „–“.
- [ ] Die Balken sind neutral. Ein Limit ab 90 % zeigt ⚠, kräftigeren Balken und fette Zahl, ohne Statusfarbe.
- [ ] Die Fußzeile hat zwei Zeilen und lässt sich auf eine einklappen; jedes Feld merkt sich die Wahl über einen Neustart hinweg. Vorschau und Feld rechnen mit der jeweiligen Höhe.
- [ ] Aufwand des aktiven Feldes und die Zahl zur Prüfung im Board stehen einmal rechts in der Titelzeile des Fensters, nicht in den Fußzeilen.
- [ ] In schmalen Feldern fallen Notizen, Balken und Woche in fester Reihenfolge weg; Kontext bleibt.

## Comments

- 2026-12-18: Aus 65 abgetrennt. Clickdummy: [prototype/fusszeile/](../prototype/fusszeile/README.md).
