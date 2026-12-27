---
stage: verify
---

# 15: Ausliefern

**Früher:** `html-vorschau/01`

**What to build:** Der Hauptprozess liefert eine HTML-Datei der Umgebung unter `minimap-preview://<ticket>/?v=<n>` aus, mit den Kopfzeilen aus [spec.md](../specs/html-vorschau.md) 4.1, und nennt der Oberfläche die Adresse im Stand der Vorschau. Noch zeigt nichts sie an. Plan: [plan.md](../specs/html-vorschau-plan.md).

**Status:** ready-for-agent

**Files:**
- Create: `src/shared/preview-frame.ts`, `src/shared/preview-frame.test.ts`
- Create: `src/main/explorer/preview-tickets.ts`, `src/main/explorer/preview-tickets.test.ts`
- Create: `src/main/explorer/preview-frame.ts`, `src/main/explorer/preview-frame.test.ts`
- Modify: `src/shared/explorer.ts`, `src/main/explorer/preview.ts`, `src/main/explorer/preview-watch.ts`, `src/main/app/compose.ts`
- Test: dazu `src/main/explorer/preview.test.ts`, `src/main/explorer/preview-watch.test.ts`

**Interfaces (Produces):**

```ts
// src/shared/preview-frame.ts
export const PREVIEW_SCHEME = 'minimap-preview'
export function isHtmlFile(name: string): boolean            // endet auf .html oder .htm, Groß/Klein egal
export function frameUrl(ticket: string, version: number): string   // `minimap-preview://${ticket}/?v=${version}`
/** Nur genau diese Form, mit oder ohne `?v=<Zahl>`; das Ticket sind 64 Hex-Zeichen, klein. */
export function ticketOf(url: string): string | undefined

// src/shared/explorer.ts
export const PREVIEW_HTML_BYTES = 20 * 1024 * 1024
// FilePreview, Art 'text', bekommt zwei wahlfreie Felder:
//   frameUrl?: string            – Adresse für die gerenderte Ansicht
//   tooLargeToRender?: boolean   – HTML-Datei über PREVIEW_HTML_BYTES

// src/main/explorer/preview-tickets.ts
export interface TicketTarget { environmentPath: string; slot: PreviewSlot; entry: string }
export interface IssuedTicket extends Disposable { readonly ticket: string }
export function issueTicket(target: TicketTarget): IssuedTicket   // randomBytes(32) als Hex
export function targetOf(ticket: string): TicketTarget | undefined

// src/main/explorer/preview-frame.ts
export const FRAME_CSP: string                                   // wörtlich aus plan.md
export function readFrameDocument(environmentPath: string, entry: unknown): Promise<Uint8Array | undefined>
export function frameResponse(url: string): Promise<Response>
export function framed(preview: FilePreview, url: string): FilePreview
export function handlePreviewScheme(protocol: Pick<Electron.Protocol, 'handle'>): void

// src/main/explorer/preview-watch.ts
/** Gibt Updates einer HTML-Datei mit Adresse weiter; alle anderen unverändert und ohne Ticket. */
export function framedUpdates(
  target: TicketTarget,
  show: (preview: FilePreview) => void
): { show(preview: FilePreview): void; dispose(): void }
```

## Schritte

- [x] **1. Tests für `preview-frame.ts` (shared), scheitern lassen.** `frameUrl('a'.repeat(64), 3)` ist `minimap-preview://aaa…a/?v=3`; `ticketOf` davon gibt das Ticket zurück, auch ohne `?v=3`. `undefined` für: `https://example.org/`, ein Ticket mit 63 Zeichen, eines mit Großbuchstaben, `…/andere.css`, `…/?v=x`, `''`. `isHtmlFile`: `a.html`, `A.HTM` ja; `a.html.md`, `html` nein.
  Run: `npx vitest run src/shared/preview-frame.test.ts` → FAIL (Modul fehlt).
- [x] **2. `src/shared/preview-frame.ts` schreiben.** Run wie oben → PASS.
- [x] **3. Tests für `preview-tickets.ts`.** Ein ausgestelltes Ticket hat 64 Hex-Zeichen und `targetOf` findet sein Ziel; zwei Tickets für dieselbe Datei in `primary` und `secondary` sind verschieden und nennen je ihre Hälfte (Review 4); nach `dispose()` gibt `targetOf` `undefined`, ein zweites `dispose()` schadet nicht; `targetOf('unbekannt')` ist `undefined`.
- [x] **4. `preview-tickets.ts` schreiben** (eine `Map` im Modul). Run: `npx vitest run src/main/explorer/preview-tickets.test.ts` → PASS.
- [x] **5. `preview.ts` anpassen, Test zuerst.** In `preview.test.ts`: Eine `.html`-Datei mit `PREVIEW_HTML_BYTES + 1` Bytes (mit `truncate` angelegt, wie der Test für große Bilder) ergibt Art `text` mit `truncated: true` und `tooLargeToRender: true`; eine kleine `.html` hat das Feld nicht; eine große `.txt` auch nicht. Dann in `previewOf` setzen. `readStart` exportieren und das Öffnen (`open` mit `O_RDONLY | O_NOFOLLOW | O_NONBLOCK`) als `openTarget(target: string): Promise<FileHandle>` herausziehen, damit Schritt 6 dasselbe nutzt.
- [x] **6. Tests für `preview-frame.ts` (main).** Aufbau mit Temp-Ordner wie in `preview.test.ts`.
  - `readFrameDocument`: liefert die Bytes einer `.html`; `undefined` für `.md`, fehlende Datei, Ordner, Datei über 20 MB, Verweis nach außen (`tryFileSymlink`), `entry` kein String.
  - `frameResponse` mit gültigem Ticket: Status 200; `content-type` ist `text/html; charset=utf-8`; `content-security-policy` ist `FRAME_CSP`; `x-content-type-options: nosniff`; `cache-control: no-store`; `x-dns-prefetch-control: off`; der Inhalt sind die Bytes der Datei.
  - Status 404 mit leerem Inhalt: unbekanntes Ticket, beendetes Ticket, Adresse mit Pfad, Datei inzwischen gelöscht, Datei über 20 MB.
  - Leere Datei: 200 mit leerem Inhalt (Review 1). Datei `Über uns #1?.html`: 200 (Review 3).
  - `FRAME_CSP` ist wörtlich der Text aus `plan.md`.
  - `framed`: Art `text` bekommt `frameUrl`; Art `text` mit `tooLargeToRender` bleibt gleich; `image`, `none`, `unavailable` bleiben gleich.
- [x] **7. `preview-frame.ts` schreiben.** `handlePreviewScheme` ruft `protocol.handle(PREVIEW_SCHEME, (request) => frameResponse(request.url))`. Run: `npx vitest run src/main/explorer/preview-frame.test.ts` → PASS.
- [x] **8. `preview-watch.ts`: Ticket je Hälfte, Test zuerst.** `showPreview` stellt für eine Datei mit `isHtmlFile(entry)` ein Ticket aus und gibt jedes Update als `framed(preview, frameUrl(ticket, ++version))` weiter. Das Schließen der Hälfte beendet auch das Ticket. Damit es sich ohne `WebContents` prüfen lässt, steckt der Teil in `framedUpdates` (siehe Interfaces). Test: Drei Updates (Text, `unavailable`, wieder Text) tragen dasselbe Ticket und die Versionen 1 und 3 an den Texten, `unavailable` keine Adresse (Review 2); nach `dispose()` findet `targetOf` das Ticket nicht mehr; eine `.md` bekommt nie eine Adresse und kein Ticket.
- [x] **9. `compose.ts`:** in `app.whenReady()` vor `showStartWindow()` `handlePreviewScheme(protocol)` aufrufen. Kein `registerSchemesAsPrivileged`: Ob das Schema Rechte braucht, zeigt Ticket 03.
- [x] **10. Prüfen und committen.** `npm run typecheck && npm run lint && npm test` → grün. Commit: `HTML-Vorschau 01: Datei über eigenes Schema ausliefern`.

## Acceptance criteria

- [x] `frameResponse` liefert nur für ein gültiges Ticket, mit genau den Kopfzeilen oben
- [x] Datei außerhalb der Umgebung, über 20 MB oder ohne `.html`/`.htm`: 404
- [x] Das Update der Vorschau trägt für HTML eine Adresse, deren Version mit jeder Änderung steigt
- [x] Ein Ticket endet mit dem Wechsel der Datei und mit dem Fenster-Bereich
- [x] `npm run typecheck`, `npm run lint`, `npm test` grün

## Comments

Umgesetzt auf `html-vorschau-15`. `npm run check` und `npm run quality:change -- --base 68f84120` grün (keine neue Meldung).

Abweichungen vom Plan, weil der Code inzwischen anders aufgebaut ist:

- **Tickets ohne Zustand auf Modulebene.** Eine `Map` im Modul bricht `tests/lint/zustand-auf-modulebene.test.ts` (architecture/65, Grenze 24). Statt freier Funktionen gibt es `createPreviewTickets(): PreviewTickets` mit `issueTicket` und `targetOf`; der Zusammenbau baut die Tabelle einmal und reicht sie an das Schema und über `RouteDependencies.previewTickets` an `routePreview` → `showPreview` → `framedUpdates(tickets, target, show)`. `IssuedTicket` ist nicht exportiert (fallow: ungenutzter Typ).
- **Lesen über den Port.** `readPreview` liest über `EnvironmentFiles.readBytes` (Auflösen, Ziel in der Umgebung, kein Verweis nach außen im Adapter); `readStart`/`openTarget` gibt es nicht mehr. Darum nehmen `readFrameDocument(files, environmentPath, entry)` und `frameResponse(files, tickets, url)` den Port mit; Schritt 5 (Öffnen herausziehen) entfällt.
- **Schema über die Hülle.** `compose.ts` kennt Electron nicht, nur den Port `AppShell`. Der bekommt `handleScheme(scheme, respond): Disposable` (Adapter: `protocol.handle`/`protocol.unhandle`, ohne `registerSchemesAsPrivileged`). `handlePreviewScheme(shell, files, tickets)` meldet darüber an, in `whenReady` direkt nach den Rechten, vor dem ersten Fenster; der Abbau meldet es ab (`compose.test.ts`).
- **Vertrag.** `filePreview` in `src/shared/contract/preview.ts` nimmt `frameUrl` und `tooLargeToRender` (sonst entfernte valibot die Felder); Test in `tests/unit/shared/contract/preview.test.ts`.
- Tests liegen wie im Repo üblich unter `tests/unit/...`, nicht neben den Quellen.
- Commit-Text nach Vorgabe `dateien/15: …` statt `HTML-Vorschau 01: …`.

Nicht geprüft: das Schema im echten Electron (kein E2E in diesem Ticket; der Rahmen zeigt die Adresse erst ab Ticket 17). Ob `protocol.handle` ohne Sonderrechte im `iframe` lädt, zeigt 17.
