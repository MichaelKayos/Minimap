import { describe, expect, it, vi } from 'vitest'
import { guardPreviewFrames, type FramedPage } from '@src/main/explorer/preview-frame-guard'
import { createPreviewTickets } from '@src/main/explorer/preview-tickets'
import { LINK_GUARD_SCRIPT } from '@src/main/explorer/preview-frame-links'
import type { FrameNavigationEvent } from '@src/main/ports/app-shell'
import { absolutePath, entryPath } from '@src/shared/brands'
import { preview } from '@src/shared/contract/preview'
import { frameUrl, type PreviewTicket } from '@src/shared/preview-frame'
import { fakePage } from '@tests/fakes/connection'

const tickets = createPreviewTickets()
const issued = tickets.issueTicket({
  environmentPath: absolutePath('/projekt'),
  slot: 'p2',
  entry: entryPath('docs/Seite.html')
})
const { ticket } = issued
/** Die Adresse, die der Rahmen gerade zeigt: Version 1. Version 2 ist die aktuelle. */
const shown = issued.nextUrl()
const current = issued.nextUrl()
const unknown = 'b'.repeat(64) as PreviewTicket

/** Ein Rahmen der Seite, wie `webFrameMain.fromId` ihn liefert. */
function frameAt(url: string, executeJavaScript = vi.fn(async () => undefined)) {
  return { url, executeJavaScript }
}

/** Eine Seite mit den Ereignissen, die der Wächter braucht, ihren Rahmen und einer Uhr. */
function guarded(frames: Record<string, ReturnType<typeof frameAt>> = {}, guest = false) {
  let listener: ((event: FrameNavigationEvent) => void) | undefined
  let loaded: ((event: unknown, isMainFrame: boolean, processId: number, routingId: number) => void) | undefined
  const page = {
    ...fakePage(4),
    isClosed: () => false,
    send: vi.fn(),
    on: (name: string, handler: never) => {
      if (name === 'will-frame-navigate') listener = handler
      else loaded = handler
    }
  }
  const clock = { now: 0 }
  const log = { error: vi.fn() }
  let created: ((event: unknown, page: FramedPage) => void) | undefined
  const app = {
    on: (_event: 'web-contents-created', handler: (event: unknown, page: FramedPage) => void) => {
      created = handler
      return { dispose: () => void (created = undefined) }
    },
    frameOf: (processId: number, routingId: number) => frames[`${processId}/${routingId}`] ?? null
  }
  guardPreviewFrames(app, { tickets, log, now: () => clock.now, isGuest: (found) => guest && found.pageId === 4 })
  created?.({}, page)
  /** Der Rahmen `processId/routingId` hat fertig geladen. */
  const finishLoad = (processId: number, routingId: number, isMainFrame = false) =>
    loaded?.({}, isMainFrame, processId, routingId)
  /** Ein Rahmen, der jetzt `frame` zeigt, will nach `url`. Gibt zurück, ob verhindert. */
  const navigate = (url: string, frame: string | null = shown, isMainFrame = false): boolean => {
    const preventDefault = vi.fn()
    listener?.({ url, isMainFrame, frame: frame === null ? null : { url: frame }, preventDefault })
    return preventDefault.mock.calls.length > 0
  }
  return { page, clock, log, navigate, finishLoad }
}

describe('guardPreviewFrames (html-vorschau 4.3)', () => {
  it('lässt einen Rahmen zur aktuellen Adresse eines gültigen Tickets', () => {
    const { page, navigate } = guarded()
    expect(navigate(current)).toBe(false)
    expect(page.send).not.toHaveBeenCalled()
  })

  it('verhindert eine alte oder selbst gebaute Version desselben Tickets (html-vorschau 4.4)', () => {
    const { page, navigate } = guarded()
    expect(navigate(shown)).toBe(true)
    expect(navigate(frameUrl(ticket, 99))).toBe(true)
    expect(page.send).not.toHaveBeenCalled()
  })

  it('erkennt den Rahmen auch nach einem Sprung in der Seite (`#abschnitt`)', () => {
    const { page, navigate } = guarded()
    expect(navigate('https://example.com/', `${shown}#unten`)).toBe(true)
    expect(page.send).toHaveBeenCalledExactlyOnceWith(preview.linkRequested.channel, {
      slot: 'p2',
      path: 'docs/Seite.html',
      address: 'https://example.com/'
    })
  })

  it('übergeht die Rahmen eines Gastes des Studios; die regelt seine Quellpolicy (S9)', () => {
    const run = vi.fn(async () => undefined)
    const { page, navigate, finishLoad } = guarded({ '1/2': frameAt(current, run) }, true)
    expect(navigate('https://example.com/')).toBe(false)
    finishLoad(1, 2)
    expect(run).not.toHaveBeenCalled()
    expect(page.send).not.toHaveBeenCalled()
  })

  it('übergeht den Hauptrahmen; den schützt will-navigate', () => {
    const { page, navigate } = guarded()
    expect(navigate('https://example.com/', 'file:///app/index.html', true)).toBe(false)
    expect(page.send).not.toHaveBeenCalled()
  })

  it('verhindert einen Link nach außen und meldet ihn der Oberfläche, ohne etwas zu öffnen', () => {
    const { page, navigate } = guarded()
    expect(navigate('https://example.com/hilfe')).toBe(true)
    expect(page.send).toHaveBeenCalledExactlyOnceWith(preview.linkRequested.channel, {
      slot: 'p2',
      path: 'docs/Seite.html',
      address: 'https://example.com/hilfe'
    })
  })

  it('verhindert alles andere still', () => {
    const { page, navigate } = guarded()
    for (const url of [
      frameUrl(unknown, 1),
      'file:///C:/x.html',
      'javascript:alert(1)',
      'https://user:geheim@example.com/'
    ]) {
      expect(navigate(url), url).toBe(true)
    }
    // Ein Rahmen ohne gültiges Ticket meldet auch einen Link nicht.
    expect(navigate('https://example.com/', frameUrl(unknown, 1))).toBe(true)
    expect(navigate('https://example.com/', null)).toBe(true)
    expect(page.send).not.toHaveBeenCalled()
  })

  it('meldet höchstens fünf Anfragen je Fenster und zehn Sekunden; der Rest verfällt (Plan, Punkt 5)', () => {
    const { page, clock, navigate } = guarded()
    for (let index = 0; index < 6; index++) {
      clock.now = index * 1_000
      expect(navigate('https://example.com/')).toBe(true)
    }
    expect(page.send).toHaveBeenCalledTimes(5)
    clock.now = 10_000
    navigate('https://example.com/')
    expect(page.send).toHaveBeenCalledTimes(6)
  })

  it('zählt jedes Fenster für sich', () => {
    const first = guarded()
    const second = guarded()
    for (let index = 0; index < 5; index++) first.navigate('https://example.com/')
    second.navigate('https://example.com/')
    expect(second.page.send).toHaveBeenCalledTimes(1)
  })
})

describe('guardPreviewFrames: Links in neuem Fenster (html-vorschau 4.3)', () => {
  it('setzt den Klick-Wächter in einen geladenen Rahmen mit gültigem Ticket', () => {
    const frame = frameAt(frameUrl(ticket, 1))
    const { finishLoad } = guarded({ '7/3': frame })
    finishLoad(7, 3)
    expect(frame.executeJavaScript).toHaveBeenCalledExactlyOnceWith(LINK_GUARD_SCRIPT)
  })

  it('übergeht den Hauptrahmen, Rahmen ohne gültiges Ticket und verschwundene Rahmen', () => {
    const main = frameAt(frameUrl(ticket, 1))
    const foreign = frameAt(frameUrl(unknown, 1))
    const { finishLoad } = guarded({ '1/1': main, '2/2': foreign })
    finishLoad(1, 1, true)
    finishLoad(2, 2)
    finishLoad(9, 9)
    expect(main.executeJavaScript).not.toHaveBeenCalled()
    expect(foreign.executeJavaScript).not.toHaveBeenCalled()
  })

  it('schreibt ins Protokoll, wenn das Skript im Rahmen nicht läuft', async () => {
    const failure = new Error('Rahmen weg')
    const frame = frameAt(
      frameUrl(ticket, 1),
      vi.fn(async () => Promise.reject(failure))
    )
    const { finishLoad, log } = guarded({ '7/3': frame })
    finishLoad(7, 3)
    await vi.waitFor(() => expect(log.error).toHaveBeenCalledWith(expect.any(String), failure))
  })
})
