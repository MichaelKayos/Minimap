---
stage: verify
---

# 16: Navigation und Links

**Früher:** `html-vorschau/02`

**What to build:** Ein Unterrahmen eines Fensters darf nur zu einer Adresse mit gültigem Ticket. Will er zu einer `http`/`https`-Adresse, erfährt es die Oberfläche als Anfrage; geöffnet wird nichts. [spec.md](../specs/html-vorschau.md) 4.3, Plan: [plan.md](../specs/html-vorschau-plan.md).

**Status:** ready-for-agent

**Blocked by:** 15

**Files:**
- Modify: `src/main/window-guards.ts`, `src/main/window-guards.test.ts`
- Create: `src/main/explorer/preview-frame-guard.ts`, `src/main/explorer/preview-frame-guard.test.ts`
- Modify: `src/shared/explorer.ts`, `src/shared/contract/preview.ts`, `src/main/windows.ts`

**Interfaces:**
- Consumes (01): `ticketOf(url)`, `targetOf(ticket)`, `TicketTarget`.
- Produces:

```ts
// src/shared/explorer.ts
export interface PreviewLinkRequest { slot: PreviewSlot; path: string; address: string }

// src/shared/contract/preview.ts – in der Oberfläche: api.preview.onLinkRequested(listener)
linkRequested: event('preview.link-requested', type<PreviewLinkRequest>())

// src/main/window-guards.ts
export type FrameNavigation = { action: 'allow' } | { action: 'ask'; address: string } | { action: 'deny' }
export function frameNavigation(target: string, isTicket: (ticket: string) => boolean): FrameNavigation

// src/main/explorer/preview-frame-guard.ts
/** Was eine verhinderte Navigation der Oberfläche meldet; `undefined`: nichts. */
export function linkRequestOf(frameUrl: string, address: string): PreviewLinkRequest | undefined
export function guardPreviewFrames(contents: WebContents): void
```

## Schritte

- [x] **1. Tests für `frameNavigation` in `window-guards.test.ts`, scheitern lassen.** Mit `isTicket = (t) => t === bekannt`:
  - `allow`: `frameUrl(bekannt, 1)`.
  - `ask` mit `address: 'https://example.com/hilfe'`: genau diese Adresse; ebenso `http://`.
  - `deny`: `frameUrl(unbekannt, 1)`, `https://user:geheim@example.com/`, `file:///C:/x.html`, `javascript:alert(1)`, `data:text/html,x`, `about:blank`, `minimap-preview://<bekannt>/andere.css`, `''`.
  Run: `npx vitest run src/main/window-guards.test.ts` → FAIL.
- [x] **2. `frameNavigation` schreiben** (mit `ticketOf` und dem vorhandenen `externalUrl`). Run → PASS.
- [x] **3. Tests für `linkRequestOf`.** Mit einem ausgestellten Ticket für `{ slot: 'secondary', entry: 'docs/Seite.html' }`: `linkRequestOf(frameUrl(ticket, 2), 'https://example.com/')` ist `{ slot: 'secondary', path: 'docs/Seite.html', address: 'https://example.com/' }` (Review 4). `undefined`, wenn die Adresse des Rahmens kein gültiges Ticket trägt.
- [x] **4. `preview-frame-guard.ts` schreiben.** `guardPreviewFrames` hängt an `will-frame-navigate`: Hauptrahmen übergehen (den schützt `will-navigate`); sonst `frameNavigation(details.url, (ticket) => targetOf(ticket) !== undefined)`; bei `allow` nichts tun, sonst `details.preventDefault()`. Bei `ask`: `linkRequestOf(details.frame?.url ?? '', address)` und, wenn es eine Anfrage gibt, `publish(contents, preview.linkRequested, anfrage)`. Vorher drosseln mit `rateLimit(LINKS_PER_WINDOW.limit, LINKS_PER_WINDOW.windowMs)` je `contents`; was darüber liegt, verfällt (Review 5). Die genauen Felder des Ereignisses in `node_modules/electron/electron.d.ts` nachsehen (`will-frame-navigate`).
  Test für die Drossel: die Entscheidung „melden oder nicht“ als reine Funktion mit einer Uhr prüfen, wie `window-guards.test.ts` es für `openOutside` tut: sechs Anfragen in zehn Sekunden ergeben fünf Meldungen.
- [x] **5. Vertrag und Typ ergänzen** (`PreviewLinkRequest`, `linkRequested`). `src/preload/contract.test.ts` zeigt, wie ein Ereignis zu `on…` wird; nichts weiter zu tun.
- [x] **6. `windows.ts`:** in `createWindow` nach dem `will-navigate`-Wächter `guardPreviewFrames(window.webContents)` aufrufen. Den Kommentar dort um den Rahmen ergänzen.
- [x] **7. Prüfen und committen.** `npm run typecheck && npm run lint && npm test` → grün. Commit: `HTML-Vorschau 02: Rahmen bleiben bei ihrem Ticket, Links als Anfrage`.

## Acceptance criteria

- [x] Ein Unterrahmen kommt nur zu einer Adresse mit gültigem Ticket
- [x] `http`/`https` ohne Zugangsdaten wird zur Anfrage an die richtige Hälfte, alles andere verfällt still
- [x] Höchstens fünf Anfragen je Fenster und zehn Sekunden
- [x] Der Hauptprozess öffnet aus einer verhinderten Navigation nie selbst etwas
- [x] `npm run typecheck`, `npm run lint`, `npm test` grün

## Comments

Umgesetzt auf `html-vorschau-16`. `npm run check` und `npm run quality:change -- --base 68f84120` grün (keine neue Meldung).

Abweichungen vom Plan, weil der Code inzwischen anders aufgebaut ist (siehe Kommentare in 15):

- **Tickets als Parameter.** Die Tickets sind kein Modulzustand mehr (`createPreviewTickets()` im Zusammenbau). Darum `linkRequestOf(tickets, frameUrl, address)` und `guardPreviewFrames(page, tickets, now = Date.now)`. `compose.ts` baut die Tabelle jetzt vor `createWindows` und reicht sie über `WindowParts.previewTickets` an die Fenster.
- **Ohne Electron-Typ.** `src/main/explorer` darf `electron` nicht importieren (architecture/31). `guardPreviewFrames` nimmt statt `WebContents` eine Seite mit `send` und `on('will-frame-navigate', …)` (Typ `FrameNavigationEvent`: `url`, `isMainFrame`, `frame`, `preventDefault`); `WebContents` erfüllt sie ohne Hülle.
- **Drossel über die öffentliche Funktion geprüft.** Statt einer eigenen reinen Funktion bekommt `guardPreviewFrames` eine Uhr; der Test schickt sechs Links in zehn Sekunden über eine nachgebaute Seite und zählt fünf Meldungen, danach wieder eine. Gezählt wird nur, was wirklich gemeldet würde (wie bei `openOutside`): verbotene Adressen und Rahmen ohne gültiges Ticket verbrauchen keine der fünf.
- **Pfade.** `window-guards.ts` und `windows.ts` liegen unter `src/main/windows/`, Tests unter `tests/unit/...`. `windows.test.ts` prüft den Anschluss im echten `createWindow` mit.
- `FrameNavigation` ist nicht exportiert (fallow: ungenutzter Typ).
- `tests/unit/main/ipc/contract-manifest.test.ts`: 139 statt 138 Einträge (das neue Ereignis).
- Die Kommentare zu `PreviewLinkRequest` und `linkRequested` sind kurz: Beide landen im Einstieg der Oberfläche, der sonst das Budget (`scripts/quality/entry-budget.json`) um 81 Bytes überschritt.
- Commit-Text nach Vorgabe `dateien/16: …` statt `HTML-Vorschau 02: …`.

Nicht geprüft: das Ereignis `will-frame-navigate` im echten Electron (kein E2E; der Rahmen erscheint erst mit Ticket 17). Die Oberfläche hört `api.preview.onLinkRequested` noch nicht ab; das Ereignis geht bis dahin ins Leere.
