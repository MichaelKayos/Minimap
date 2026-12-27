# Plan template

Copy the block, keep the headings (the trace script `npm run wertstrom:spur` reads them) and leave out sections that are not known yet. Replace every `<…>`.

```markdown
# <Titel>

Stand <TT.MM.JJJJ> · Idee: [<NN>](../../ideen/<NN>-<slug>.md) · Profil: <fast|standard|discovery|komplex|hotfix>

## Problem

<Wer, in welcher Situation, was hakt, woran man es sieht. Je Aussage eine Quelle oder „Annahme“.>

## Hypothese

<Wir glauben, dass … für … zu … führt. Widerlegt ist sie, wenn …>

## Ziel

<Beobachtbare Veränderung beim Nutzer, Ausgangswert, Zielwert, Zeitpunkt der Messung, Quelle. Unbekanntes heißt „unbekannt“.>

## Umfang

<Kleinstes Inkrement, das die Hypothese prüft. Nicht enthalten: …>

## Anforderungen

- **A1** · muss · <Verhalten, prüfbar formuliert> · Quelle: <Beleg>
- **A2** · soll · <…> · Quelle: <…>

## Entwurf

<Links auf Ablauf, Clickdummy, ADR; je Link die Anforderungen, die er abdeckt.>

## Entscheidungen

1. <Entscheidung> · Grund · betrifft A1

## Gates

| Gate | Datum | Urteil | Wer | Beleg |
| --- | --- | --- | --- | --- |
| G1 | <JJJJ-MM-TT> | erfüllt | <login> | <Link> |
| G4 | <JJJJ-MM-TT> | übersprungen | <login> | <Begründung> |

## Wirkung

<Erst nach dem Release: Messung gegen das Ziel, Urteil, nächste Entscheidung.>
```

- **Requirement IDs** never change and are never reused. A dropped one stays, struck through with date and reason: `- ~~**A2** …~~ · entfallen <Datum>: <Grund>`.
- **Tickets** name their plan (`Plan:` line) and the requirements they deliver: `**Anforderungen:** A1, A3`.
- **Verdicts** in `## Gates`: `erfüllt`, `nicht erfüllt`, `übersprungen`, or `offen` for a gate a change has reopened; for G11 `erreicht`, `teilweise`, `verfehlt`, `unbekannt`. Open findings of a review go as a short list under the table. A repeated gate gets a new row; the last row of a gate counts.
