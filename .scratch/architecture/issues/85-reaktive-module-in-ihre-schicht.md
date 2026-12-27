---
stage: build
---
# 85: Reaktive Module der Oberfläche in ihre Schicht

**Früher:** `technik/157`

**What to build:** `78` führt Schichten in der Oberfläche ein: Reine Module (`*.ts` außerhalb von `stores/`, `composables/`, `components/`) importieren weder `vue` noch `pinia` noch einen Store. Die heutigen Verstöße kamen als 15 Einträge für `boundaries/dependencies` in 14 Dateien in `eslint-suppressions.json`. Mehrere dieser Module sind nicht rein, sondern halten reaktiven Zustand auf Modulebene oder geben Composables heraus: `now.ts`, `i18n.ts`, `announcer.ts`, `terminal-font.ts`, `popup-menu.ts`, `session-of.ts`. Andere brauchen `vue` nur für einen Typ oder eine Hilfe (`status-filter.ts`, `canvas/context.ts`, `canvas/document.ts`, `canvas/text-edit.ts`, `preview/edit-model.ts`), und zwei holen sich einen Store (`new-session-form.ts`, `preview/editor-session.ts`). Nach diesem Ticket liegt jedes davon in der Schicht, zu der es gehört, und die Liste der Unterdrückungen für diese Regel ist leer bis auf `main.ts`, den Einstieg.

**Type:** task

**Status:** resolved

**Blocked by:** 78

Bezug: [143](78-schichtbrueche-in-der-oberflaeche.md), Kommentar der Umsetzung (reaktive Module unter den Unterdrückungen); [Review](../../../docs/review/foundation-review.md), Abschnitt zu den Schichten der Oberfläche. Plan: [Fundament](../specs/fundament.md), Welle 4 (Nacharbeit).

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

- [x] Die Tabelle der 13 Dateien steht unter `## Comments`.
- [x] `eslint-suppressions.json` enthält für `boundaries/dependencies` unter `src/renderer` nur noch `main.ts`; `tests/lint/unterdrueckungen.test.ts` ist entsprechend gekürzt.
- [x] Die Tests der verschobenen Module laufen am neuen Ort ohne geänderte Erwartungen.
- [x] E2E-Stufe `fake` ist grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus `78` (14 Dateien mit Unterdrückung für die neue Schichtregel, darunter Module mit reaktivem Zustand).
- 2026-12-09, umgesetzt. Der „Entwurf“ passte; 12 von 13 Dateien lagen noch in der Oberfläche, `popup-menu.ts` war schon mit user-interface/03 nach `composables/use-popup-menu.ts` gezogen. Die Tabelle (`src/renderer/src/`, Tests spiegeln in `tests/unit/renderer/src/`):

  | Datei | braucht | wohin |
  | --- | --- | --- |
  | `popup-menu.ts` | `vue`, gibt `use…` heraus | schon erledigt (user-interface/03): `composables/use-popup-menu.ts` |
  | `now.ts` | `ref` auf Modulebene, eine Uhr für alle | `composables/use-now.ts` |
  | `i18n.ts` | `ref`/`computed` auf Modulebene (Sprache, Katalog), `m()` auch außerhalb von Komponenten | `composables/use-i18n.ts` (kein Store: `m()` läuft ohne aktives Pinia, auch in Hauptfenster-Code und Tests) |
  | `announcer.ts` | `ref`, `nextTick` (Live-Bereich) | `composables/use-announcer.ts` samt `buildAnnouncement` (39 Zeilen, ein Zweck) |
  | `terminal-font.ts` | `ref` auf Modulebene (`terminalFontReady`) | `composables/use-terminal-font.ts` |
  | `session-of.ts` | `computed`, gibt `useSessionOf` heraus | `composables/use-session-of.ts` |
  | `status-filter.ts` | `ref`/`watch` nur für `useStatusFilter` | geteilt: `useStatusFilter` nach `composables/use-status-filter.ts`, die reinen Funktionen bleiben; der Test teilt sich entsprechend |
  | `canvas/context.ts` | `inject`/`InjectionKey`; `colorKey`/`markerId` sind rein | geteilt: `composables/use-canvas-context.ts`, die zwei reinen Funktionen in `canvas/marker-id.ts` |
  | `canvas/document.ts` | `ref`/`computed`/`shallowRef` (ganzer Zustand der Canvas-Datei) | `composables/use-canvas-document.ts` |
  | `canvas/text-edit.ts` | `ref` (offenes Textfeld) | `composables/use-text-edit.ts` |
  | `preview/edit-model.ts` | `ref`/`computed`/`shallowRef` (Stand der Datei) | `composables/use-edit-model.ts` |
  | `preview/editor-session.ts` | nur den Typ `EditGuard` aus `stores/editing` | bleibt rein in `preview/`; `EditGuard` und `HeldDraft` stehen jetzt in `edit-guard.ts` (rein), der Store importiert sie von dort |
  | `new-session-form.ts` | nur die Typen `DialogPreset`/`TicketLink` aus `stores/dialogs` | bleibt rein; die Typen stehen in `dialog-preset.ts`, der Store importiert sie von dort |

  Die Importe (Quelltext, Tests, `vi.mock`) zog ein Skript nach; die Tests der verschobenen Module liegen unter `tests/unit/renderer/src/composables/` mit unveränderten Erwartungen (nur Importe und Dateinamen). Ein Ergebnis davon: `status-filter.test.ts` verlor den Block `useStatusFilter`, der als `use-status-filter.test.ts` weiterläuft.
- Abweichung vom Wortlaut des Entwurfs: Zwei Composables hätten eine Einstellung von `.fallowrc.jsonc` gebraucht (fallow rechnet `composables/` zur Zone `renderer`, die `canvas/`, `preview/` und `search/` nicht importieren darf). Die Zonenregel habe ich nicht gelockert; stattdessen liegt `use-canvas-context.ts` `theme` als `'light' | 'dark'` (statt des Typs `CanvasTheme` aus `canvas/colors.ts`), und `editor-session.ts` bleibt in `preview/`. Offen für einen späteren Schnitt: eine eigene Zone `renderer-composables` in `.fallowrc.jsonc`, die Stores und Komponenten kennt (dann könnte `CanvasTheme` wieder importiert werden).
- Vorschlag zu `main.ts` (nicht geändert): Eine eigene Ausnahme in `eslint.config.js` für den Einstieg (`src/renderer/src/main.ts` darf `vue` und `pinia` importieren) statt der zwei Einträge in `eslint-suppressions.json` und des Schlüssels in `tests/lint/unterdrueckungen.test.ts`; das gehört zu 86, das `main.ts` eine eigene Schicht gibt.
- Nachgewiesen: `eslint-suppressions.json` verlor 12 Schlüssel (12 Einträge, je Zähler 1) für `boundaries/dependencies` unter `src/renderer`; es bleibt `main.ts` (2). `VITEST_MAX_WORKERS=1 npm run check` Exit 0 (fallow: keine Grenzverletzung); `npm run quality:change -- --base feature/fundament`: „No introduced issues in 214 changed files“, Exit 0.
- Nicht geprüft: E2E-Stufe `fake` (nicht ausgeführt; das Kriterium bleibt offen, die Koordination führt sie nach dem Merge aus). Nichts für Windows oder macOS behauptet.
- 2026-12-09, Review: Alle Kriterien halten. Geprüft: `eslint-suppressions.json` hat unter `src/renderer` nur noch `main.ts` (2), `tests/lint/unterdrueckungen.test.ts` gekürzt; `npx eslint src/renderer/src` ohne Fehler; die Tests der verschobenen Module (`tests/unit/renderer/src/composables/`, `status-filter`, `new-session-form`, `stores/editing`, `stores/new-session`, Liste der Unterdrückungen) grün, 13 Dateien, 138 Tests; `git show -M` zeigt in den Tests nur Importe und Pfade, der Block `useStatusFilter` zog unverändert nach `use-status-filter.test.ts`. Keine neue Unterdrückung, `eslint.config.js` und `.fallowrc.jsonc` unverändert. E2E-Stufe `fake` nachgewiesen durch den Lauf der Koordination auf 3fe22702 (`npm run test:e2e`, Exit 0: fake 103 bestanden, 6 übersprungen; real 3, sprache 1, englisch 1), darum angekreuzt. Zur Abweichung: Das doppelte `'light' | 'dark'` in `use-canvas-context.ts` ist vertretbar, weil es kommentiert ist und ein Auseinanderlaufen mit `CanvasTheme` beim Typprüfen auffiele (`CanvasView.vue` übergibt ein `CanvasTheme`); sauberer wäre später ein Ort für den Typ außerhalb von `canvas/` oder die vorgeschlagene Zone für Composables. Hinweis ohne Folge: `preview/editor-session.ts` bleibt über `createEditModel` mittelbar reaktiv; die Regel verbietet Composables in reinen Modulen nicht, und der Entwurf verlangte für diese Datei nur das Lösen vom Store.
