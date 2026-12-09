# 28: Nach `/clear` bleibt das alte Anhängen bestehen

**What to build:** Nach `/clear` bleibt das alte Anhängen bestehen.

**Type:** bug

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.6. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Nach `/clear` bleibt das alte Anhängen bestehen. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.6 (*inferred*). **Was:** Zuerst mit echtem `claude` nachstellen: Laufen nach `/clear` zwei `claude attach` für denselben Job, oder beendet Claude Code den alten? Erlaubt (entschieden am 9. Dezember 2026): höchstens zwei kurze Sessions in einem leeren Ordner unter dem Scratchpad, ohne Schreibrechte im Repo. Geht das nicht, bleibt das Kriterium offen für einen Menschen. Danach: Die Oberfläche meldet das Ende einer Kachel (`terminal.detach` beim Abbau des Terminals); der Lebenszyklus kennt den Übergang zur neuen ID.

## Abnahmekriterien

- [ ] Im Ticket steht das beobachtete Verhalten mit Version von Claude Code und Prozessliste.
- [ ] Ein Fall in der Fixture-Tabelle des Lebenszyklus: Nach dem Wechsel der ID ist höchstens ein Terminal je Job angehängt und kein Eintrag bleibt zurück.
- [ ] `src/main/terminal/CLAUDE.md` (Paket 0.7) nennt die Falle.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
