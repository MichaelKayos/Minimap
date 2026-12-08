# 144: Zustand der Seitenleiste aus `localStorage` in die App-Daten

**What to build:** `SidePanel.vue` hält Zustand in `localStorage`, als einzige Stelle der Oberfläche. Der Speicher der Webview hängt am Ursprung der Seite und unterscheidet sich je Engine; bei einem Wechsel des Ursprungs wäre der Zustand weg.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 5.3. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- `src/renderer/src/components/SidePanel.vue:59,71`.
- Über den Vertrag in die App-Daten, wie Breite und Einklappen der Seitenleiste (`sidebar-width.ts`, `sidebar-collapsed.ts`).
- Einmalige Übernahme des alten Werts beim ersten Start.
- Lint: `localStorage`, `sessionStorage` und `indexedDB` in `src/renderer` verbieten.

## Abnahmekriterien

- [ ] Kein `localStorage` in `src/renderer` (Lint mit Test).
- [ ] Der Zustand überlebt einen Neustart (Komponententest gegen den Fake; E2E-Stufe `fake`).
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 5.3.
