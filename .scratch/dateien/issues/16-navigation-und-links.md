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

- [ ] **1. Tests für `frameNavigation` in `window-guards.test.ts`, scheitern lassen.** Mit `isTicket = (t) => t === bekannt`:
  - `allow`: `frameUrl(bekannt, 1)`.
  - `ask` mit `address: 'https://example.com/hilfe'`: genau diese Adresse; ebenso `http://`.
  - `deny`: `frameUrl(unbekannt, 1)`, `https://user:geheim@example.com/`, `file:///C:/x.html`, `javascript:alert(1)`, `data:text/html,x`, `about:blank`, `minimap-preview://<bekannt>/andere.css`, `''`.
  Run: `npx vitest run src/main/window-guards.test.ts` → FAIL.
- [ ] **2. `frameNavigation` schreiben** (mit `ticketOf` und dem vorhandenen `externalUrl`). Run → PASS.
- [ ] **3. Tests für `linkRequestOf`.** Mit einem ausgestellten Ticket für `{ slot: 'secondary', entry: 'docs/Seite.html' }`: `linkRequestOf(frameUrl(ticket, 2), 'https://example.com/')` ist `{ slot: 'secondary', path: 'docs/Seite.html', address: 'https://example.com/' }` (Review 4). `undefined`, wenn die Adresse des Rahmens kein gültiges Ticket trägt.
- [ ] **4. `preview-frame-guard.ts` schreiben.** `guardPreviewFrames` hängt an `will-frame-navigate`: Hauptrahmen übergehen (den schützt `will-navigate`); sonst `frameNavigation(details.url, (ticket) => targetOf(ticket) !== undefined)`; bei `allow` nichts tun, sonst `details.preventDefault()`. Bei `ask`: `linkRequestOf(details.frame?.url ?? '', address)` und, wenn es eine Anfrage gibt, `publish(contents, preview.linkRequested, anfrage)`. Vorher drosseln mit `rateLimit(LINKS_PER_WINDOW.limit, LINKS_PER_WINDOW.windowMs)` je `contents`; was darüber liegt, verfällt (Review 5). Die genauen Felder des Ereignisses in `node_modules/electron/electron.d.ts` nachsehen (`will-frame-navigate`).
  Test für die Drossel: die Entscheidung „melden oder nicht“ als reine Funktion mit einer Uhr prüfen, wie `window-guards.test.ts` es für `openOutside` tut: sechs Anfragen in zehn Sekunden ergeben fünf Meldungen.
- [ ] **5. Vertrag und Typ ergänzen** (`PreviewLinkRequest`, `linkRequested`). `src/preload/contract.test.ts` zeigt, wie ein Ereignis zu `on…` wird; nichts weiter zu tun.
- [ ] **6. `windows.ts`:** in `createWindow` nach dem `will-navigate`-Wächter `guardPreviewFrames(window.webContents)` aufrufen. Den Kommentar dort um den Rahmen ergänzen.
- [ ] **7. Prüfen und committen.** `npm run typecheck && npm run lint && npm test` → grün. Commit: `HTML-Vorschau 02: Rahmen bleiben bei ihrem Ticket, Links als Anfrage`.

## Acceptance criteria

- [ ] Ein Unterrahmen kommt nur zu einer Adresse mit gültigem Ticket
- [ ] `http`/`https` ohne Zugangsdaten wird zur Anfrage an die richtige Hälfte, alles andere verfällt still
- [ ] Höchstens fünf Anfragen je Fenster und zehn Sekunden
- [ ] Der Hauptprozess öffnet aus einer verhinderten Navigation nie selbst etwas
- [ ] `npm run typecheck`, `npm run lint`, `npm test` grün

## Comments
