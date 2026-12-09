import { describe, expect, it, vi } from 'vitest'
import { guardPreviewFrames, linkRequestOf, type FrameNavigationEvent } from '../../../../src/main/explorer/preview-frame-guard'
import { createPreviewTickets } from '../../../../src/main/explorer/preview-tickets'
import { LINK_GUARD_SCRIPT } from '../../../../src/main/explorer/preview-frame-links'
import { preview } from '../../../../src/shared/contract/preview'
import { frameUrl } from '../../../../src/shared/preview-frame'

const tickets = createPreviewTickets()
const { ticket } = tickets.issueTicket({ environmentPath: '/projekt', slot: 'secondary', entry: 'docs/Seite.html' })
const unknown = 'b'.repeat(64)

describe('linkRequestOf', () => {
  it('meldet die Hälfte und die Datei des Rahmens mit der Adresse (Review 4)', () => {
    expect(linkRequestOf(tickets, frameUrl(ticket, 2), 'https://example.com/')).toEqual({
      slot: 'secondary',
      path: 'docs/Seite.html',
      address: 'https://example.com/'
    })
  })

  it('erkennt den Rahmen auch nach einem Sprung in der Seite (`#abschnitt`)', () => {
    expect(linkRequestOf(tickets, `${frameUrl(ticket, 2)}#unten`, 'https://example.com/')).toEqual({
      slot: 'secondary',
      path: 'docs/Seite.html',
      address: 'https://example.com/'
    })
  })

  it('meldet nichts, wenn der Rahmen kein gültiges Ticket trägt', () => {
    expect(linkRequestOf(tickets, frameUrl(unknown, 2), 'https://example.com/')).toBeUndefined()
    expect(linkRequestOf(tickets, 'about:blank', 'https://example.com/')).toBeUndefined()
  })
})

/** Ein Rahmen der Seite, wie `webFrameMain.fromId` ihn liefert. */
function frameAt(url: string, executeJavaScript = vi.fn(async () => undefined)) {
  return { url, executeJavaScript }
}

/** Eine Seite mit den Ereignissen, die der Wächter braucht, ihren Rahmen und einer Uhr. */
function guarded(frames: Record<string, ReturnType<typeof frameAt>> = {}) {
  let listener: ((event: FrameNavigationEvent) => void) | undefined
  let loaded: ((event: unknown, isMainFrame: boolean, processId: number, routingId: number) => void) | undefined
  const page = {
    send: vi.fn(),
    on: (name: string, handler: never) => {
      if (name === 'will-frame-navigate') listener = handler
      else loaded = handler
    }
  }
  const clock = { now: 0 }
  const log = { error: vi.fn() }
  guardPreviewFrames(page, tickets, {
    frameOf: (processId, routingId) => frames[`${processId}/${routingId}`],
    log,
    now: () => clock.now
  })
  /** Der Rahmen `processId/routingId` hat fertig geladen. */
  const finishLoad = (processId: number, routingId: number, isMainFrame = false) => loaded?.({}, isMainFrame, processId, routingId)
  /** Ein Rahmen, der jetzt `frame` zeigt, will nach `url`. Gibt zurück, ob verhindert. */
  const navigate = (url: string, frame: string | null = frameUrl(ticket, 1), isMainFrame = false): boolean => {
    const preventDefault = vi.fn()
    listener?.({ url, isMainFrame, frame: frame === null ? null : { url: frame }, preventDefault })
    return preventDefault.mock.calls.length > 0
  }
  return { page, clock, log, navigate, finishLoad }
}

describe('guardPreviewFrames (html-vorschau 4.3)', () => {
  it('lässt einen Rahmen zur Adresse eines gültigen Tickets', () => {
    const { page, navigate } = guarded()
    expect(navigate(frameUrl(ticket, 2))).toBe(false)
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
      slot: 'secondary',
      path: 'docs/Seite.html',
      address: 'https://example.com/hilfe'
    })
  })

  it('verhindert alles andere still', () => {
    const { page, navigate } = guarded()
    for (const url of [frameUrl(unknown, 1), 'file:///C:/x.html', 'javascript:alert(1)', 'https://user:geheim@example.com/']) {
      expect(navigate(url), url).toBe(true)
    }
    // Ein Rahmen ohne gültiges Ticket meldet auch einen Link nicht.
    expect(navigate('https://example.com/', frameUrl(unknown, 1))).toBe(true)
    expect(navigate('https://example.com/', null)).toBe(true)
    expect(page.send).not.toHaveBeenCalled()
  })

  it('meldet höchstens fünf Anfragen je Fenster und zehn Sekunden; der Rest verfällt (Review 5)', () => {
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
    const frame = frameAt(frameUrl(ticket, 1), vi.fn(async () => Promise.reject(failure)))
    const { finishLoad, log } = guarded({ '7/3': frame })
    finishLoad(7, 3)
    await vi.waitFor(() => expect(log.error).toHaveBeenCalledWith(expect.any(String), failure))
  })
})
