# 48: `SessionAccess`: die Regel „wer darf anhängen“ als reine Funktion

**What to build:** `SessionAccess`: die Regel „wer darf anhängen“ als reine Funktion.

**Type:** task

**Blocked by:** [sessions/46](46-offener-start-blockiert-anhaengen.md), [terminal/28](../../terminal/issues/28-nach-clear-bleibt-altes-anhaengen.md), [terminal/29](../../terminal/issues/29-start-terminal-haengt.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.6, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.5. **Was:** Eine reine Funktion in `src/shared` für den Zugang zu einer Session: reserviert, wird fortgesetzt, wird gestoppt, angehängt, endet. Sie ersetzt die Kette `mayAttach → resumeClaimFor → undisturbedByStop → terminalsEnded → attachTerminal` und die 13 Halter auf Modulebene in `terminals`, `start-terminal`, `resume`, `new-session`, `stop`, `rename`. Erzeugt im Zusammenbau. Mit Fixture-Tabelle; die Invariante „je Session höchstens ein Prozess, der schreibt“ wird nach jedem Schritt geprüft.

## Abnahmekriterien

- [ ] Die Tabelle deckt: zwei Fenster wollen dieselbe Session; Anhängen während Stoppen, Fortsetzen und Umbenennen; Neuladen mitten im Anhängen; `/clear`; Start in einem anderen Fenster.
- [ ] Die Tests der Route kommen ohne Mock der Geschwister aus.
- [ ] Das Verhalten in E2E (`07-terminal-anhaengen`, `06-rueckfragen`) ist unverändert.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
