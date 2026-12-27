/**
 * Die Seite eines Fensters als Verbindung (architecture/112): Die Hülle um
 * `WebContents` besteht die Konformitätssuite des Ports `Connection` und bleibt
 * für dieselbe Seite dasselbe Objekt, denn Abos und Terminals vergleichen ihren
 * Absender auch nach Objekt.
 */
import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { windowConnectionId } from '@src/main/ports/connection'
import { pageOf, type PageContents } from '@src/main/adapters/electron/window-connection'
import { connectionConformance } from '@tests/connection/conformance'

/** Wie `WebContents`, soweit die Hülle es braucht. */
class FakeContents extends EventEmitter implements PageContents {
  static next = 100
  readonly id = ++FakeContents.next
  readonly mainFrame = { url: 'app://minimap/index.html' }
  readonly sent: [string, unknown][] = []
  destroyed = false
  send(channel: string, ...args: unknown[]): void {
    this.sent.push([channel, args[0]])
  }
  isDestroyed(): boolean {
    return this.destroyed
  }
  isCrashed = vi.fn(() => false)
  isLoading = vi.fn(() => true)
  getURL = vi.fn(() => 'app://minimap/index.html')
  setWindowOpenHandler = vi.fn()
  reload = vi.fn()
}

connectionConformance('Seite von Electron', () => {
  const contents = new FakeContents()
  return { connection: pageOf(contents), sent: () => contents.sent, close: () => (contents.destroyed = true) }
})

describe('Seite von Electron als Verbindung', () => {
  it('ist ein Fenster mit der Kennung des Kerns und der Nummer der Seite', () => {
    const contents = new FakeContents()

    const page = pageOf(contents)

    expect(page.kind).toBe('window')
    expect(page.pageId).toBe(contents.id)
    expect(page.id).toBe(windowConnectionId(contents.id))
  })

  it('bleibt für dieselbe Seite dasselbe Objekt', () => {
    const contents = new FakeContents()

    expect(pageOf(contents)).toBe(pageOf(contents))
    expect(pageOf(new FakeContents())).not.toBe(pageOf(contents))
  })

  it('reicht Zustand, Ereignisse, Rahmen und Neuladen an die Seite durch', () => {
    const contents = new FakeContents()
    const page = pageOf(contents)
    const gone = vi.fn()
    const handler = () => ({ action: 'deny' as const })

    page.on('destroyed', gone)
    contents.emit('destroyed')
    page.setWindowOpenHandler(handler)
    page.reload()

    expect(gone).toHaveBeenCalledOnce()
    expect([page.isCrashed(), page.isLoading(), page.getURL()]).toEqual([false, true, 'app://minimap/index.html'])
    expect(page.mainFrame).toBe(contents.mainFrame)
    expect(contents.setWindowOpenHandler).toHaveBeenCalledWith(handler)
    expect(contents.reload).toHaveBeenCalledOnce()
  })
})
