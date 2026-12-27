# 06: Abstände als Tokens im Design-System

**What to build:** Entscheiden, ob und wie die Abstandsskala aus `DESIGN.md` als Variablen in `styles/tokens.css` kommt, und wie eine Leitplanke neue feste px-Abstände verhindert, ohne alle bestehenden auf einmal umzubauen.

**Type:** grilling

**Status:** needs-triage

## Befund

- `DESIGN.md:78-84` nennt eine Skala `spacing` (`xs` 4 px, `s` 8 px, `m` 12 px, `l` 14 px, `xl` 24 px, `page`). `src/renderer/src/styles/tokens.css:163-166` hat Variablen für Radien, aber keine für Abstände; nur `--page-inline` (`:174`) entspricht `page`.
- In `.vue`-Dateien unter `src/renderer/src/components/` stehen 1.577 feste px-Werte bei `padding`, `margin` und `gap`, nur 9 über `var(--…)`; dazu 56 unter `styles/`. Häufig sind 8 px (241), 6 px (185), 4 px (127), 12 px (78), 10 px (70), 2 px (50), 5 px (37). Beispiel: `src/renderer/src/components/workflow/BoardTicketList.vue:91`, `:113`, `:174`, `:193`.
- 6 px, 10 px, 2 px und 5 px kommen in der Skala nicht vor. Ein Umbau ohne Entscheidung würde entweder Abstände sichtbar ändern oder die Skala aufweichen.
- `tests/lint/gestaltung.test.ts:17-18` hält feste Farben und Schriften fern, Abstände nicht. Ohne Leitplanke wächst die Zahl mit jeder Komponente.

## Abnahmekriterien

- [ ] Entschieden und im Ticket festgehalten: die Skala (welche Stufen, ob 2, 5, 6 und 10 px eine Stufe bekommen oder auf die nächste fallen) und die Namen der Variablen.
  - Prüfung: critical · Nutzer bestätigt die Skala · manual
- [ ] Entschieden: Form der Leitplanke (Lint-Test mit Ratsche „Zahl darf nur sinken“ oder Regel nur für neue Dateien) und Reihenfolge des Umbaus je Bereich, als Folgetickets in diesem Bereich.
  - Prüfung: standard · Folgetickets angelegt, je eine Session groß · manual
- [ ] `DESIGN.md` und `tokens.css` widersprechen sich danach nicht mehr, oder der Widerspruch ist als Folgeticket erfasst.
  - Prüfung: standard · Abgleich beider Dateien · manual

## Comments
