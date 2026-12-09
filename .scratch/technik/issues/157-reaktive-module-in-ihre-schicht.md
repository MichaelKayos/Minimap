---
stage: build
---
# 157: Reaktive Module der Oberfläche in ihre Schicht

**What to build:** `143` führt Schichten in der Oberfläche ein: Reine Module (`*.ts` außerhalb von `stores/`, `composables/`, `components/`) importieren weder `vue` noch `pinia` noch einen Store. Die heutigen Verstöße kamen als 15 Einträge für `boundaries/dependencies` in 14 Dateien in `eslint-suppressions.json`. Mehrere dieser Module sind nicht rein, sondern halten reaktiven Zustand auf Modulebene oder geben Composables heraus: `now.ts`, `i18n.ts`, `announcer.ts`, `terminal-font.ts`, `popup-menu.ts`, `session-of.ts`. Andere brauchen `vue` nur für einen Typ oder eine Hilfe (`status-filter.ts`, `canvas/context.ts`, `canvas/document.ts`, `canvas/text-edit.ts`, `preview/edit-model.ts`), und zwei holen sich einen Store (`new-session-form.ts`, `preview/editor-session.ts`). Nach diesem Ticket liegt jedes davon in der Schicht, zu der es gehört, und die Liste der Unterdrückungen für diese Regel ist leer bis auf `main.ts`, den Einstieg.

**Type:** task

**Status:** ready-for-agent

**Blocked by:** 143

Bezug: [143](143-schichtbrueche-in-der-oberflaeche.md), Kommentar der Umsetzung (reaktive Module unter den Unterdrückungen); [Review](../../../docs/review/foundation-review.md), Abschnitt zu den Schichten der Oberfläche. Plan: [Fundament](../specs/fundament.md), Welle 4 (Nacharbeit).

## Entwurf

- **Je Datei entscheiden**, unter `## Comments` als Tabelle (Datei, was sie aus `vue`/`pinia`/Store braucht, wohin):
  - Hält sie reaktiven Zustand für die ganze App (`now.ts`, `i18n.ts`, `announcer.ts`, `terminal-font.ts`): ein Store unter `stores/` oder ein Composable unter `composables/`, je nachdem, ob mehrere Komponenten denselben Stand teilen.
  - Gibt sie ein `use…` für eine Komponente heraus (`popup-menu.ts`, `session-of.ts`): nach `composables/`.
  - Braucht sie `vue` nur für einen Typ oder eine kleine Hilfe: der reine Teil bleibt rein und nimmt Werte als Parameter; ein reaktiver Rest zieht in ein Composable.
  - Holt sie sich einen Store (`new-session-form.ts`, `preview/editor-session.ts`): der Store kommt als Parameter von der Komponente, oder das Modul wird selbst Teil des Stores.
- Verhalten bleibt gleich; die Tests der Module ziehen mit und spiegeln den neuen Ort.
- Jeder Eintrag, der wegfällt, verschwindet aus `eslint-suppressions.json` und aus der Liste in `tests/lint/unterdrueckungen.test.ts`. Keine neue Unterdrückung, keine gelockerte Regel.
- `main.ts` bleibt als Einstieg, der `vue` und `pinia` aufsetzt. Ob der Einstieg eine eigene Ausnahme in `eslint.config.js` bekommt statt eines Eintrags in der Liste, steht als Vorschlag unter `## Comments`; geändert wird das hier nicht.
- Nicht Teil davon: das Aufräumen der Ordner der Oberfläche insgesamt (kommt danach); `useWindowKey` und der Overlay-Stapel.

## Abnahmekriterien

- [ ] Die Tabelle der 13 Dateien steht unter `## Comments`.
- [ ] `eslint-suppressions.json` enthält für `boundaries/dependencies` unter `src/renderer` nur noch `main.ts`; `tests/lint/unterdrueckungen.test.ts` ist entsprechend gekürzt.
- [ ] Die Tests der verschobenen Module laufen am neuen Ort ohne geänderte Erwartungen.
- [ ] E2E-Stufe `fake` ist grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus `143` (14 Dateien mit Unterdrückung für die neue Schichtregel, darunter Module mit reaktivem Zustand).
