# 192: Startzeit seit 74df3844 suchen

**What to build:** Herausfinden, welcher Commit auf feature/fundament seit `74df3844` den Start um rund 50 ms verlangsamt hat, und ihn beheben oder begründen.

**Type:** task

**Blocked by:** –

**Status:** needs-triage

## Entwurf

Bezug: technik/180, Paket 6.18 der Politur (Comments vom 10. Dezember 2026). Gemessen unter Linux mit xvfb, je 7 abwechselnde Starts, Median `usable`: vor technik/180 (`74df3844`) 377 ms, feature/fundament 431 ms, mit der Startseite wieder im Einstieg 424 ms, ganz ohne Nachladen 442 ms. Das Nachladen aus technik/180 ist damit nicht die Ursache; der Verlust kommt aus anderen Commits zwischen `74df3844` und dem Stand nach Welle 6.

**Was:** `git bisect` über `74df3844..HEAD` auf `usable` (je Schritt ein Build und rund 5 Starts, Skripte wie in technik/180), auf ruhiger Maschine. Den gefundenen Commit beheben oder den Preis im Ticket begründen.

## Abnahmekriterien

- [ ] Der Commit (oder die Commits), die den Start verlangsamen, sind mit Messung benannt.
- [ ] `usable` liegt wieder höchstens auf dem Stand von `74df3844`, oder der Preis ist im Ticket begründet und vom Menschen angenommen.

## Comments
