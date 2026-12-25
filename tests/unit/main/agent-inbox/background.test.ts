import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { describe, expect, it, vi } from 'vitest'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fakeAppData } from '@tests/fakes/app-data'
import { absolutePath } from '@src/shared/brands'
import type { InboxSnapshot } from '@src/shared/agent-inbox/model'
import { createInboxBackground, type InboxTraySlot } from '@src/main/agent-inbox/background'
import { createInboxDelivery } from '@src/main/agent-inbox/delivery-service'
import { fixtureRuntime, message, noReply, snapshot } from './delivery-fixture'

const root = absolutePath(join(tmpdir(), 'hintergrund'))
const id = 'inbox-a'
function setup() {
  const values: Record<string, unknown> = {}
  const data = fakeAppData()
  data.read = () => ({ ok: true, value: values })
  data.setKey = (_file, key, value) => {
    values[key] = value
    return { ok: true }
  }
  const startTurn = vi.fn(async function* () {
    yield noReply
  })
  const unwatch = vi.fn()
  let receive = (_snapshot: InboxSnapshot) => {}
  const lines: string[] = []
  const create = () =>
    createInboxDelivery({
      ...fixtureRuntime({ startTurn }),
      openJournal: async () => ({
        lines: [...lines],
        append: async (line) => {
          lines.push(line)
          return { ok: true }
        },
        close: async () => {}
      }),
      watchInbox: (_, listen) => {
        receive = listen
        return { dispose: unwatch, read: async () => snapshot([]) }
      },
      log: { error: vi.fn() }
    })
  const delivery = create()
  // Der Platz der Inbox im Tray der App (app-rahmen/78): Einträge zuliefern statt eines eigenen Symbols.
  const tray = { available: vi.fn(() => true), inbox: vi.fn<InboxTraySlot['inbox']>() }
  const shown = () => tray.inbox.mock.calls.at(-1)?.[0]
  const parts = { delivery, data: jsonInbox(data), tray }
  const background = createInboxBackground(parts)
  return {
    background,
    values,
    parts,
    shown,
    startTurn,
    unwatch,
    create,
    send: () => receive({ ...snapshot([message(1)]), revision: 2 })
  }
}

describe('Ausführung ohne Umgebungsfenster', () => {
  it('ignoriert fehlende und ungültige Einwilligung und bereits gelieferte Ereignisse nach Fensterschluss', async () => {
    const { background, parts, send, startTurn, unwatch, values } = setup()
    expect(background.apply(root, id)).toBe('off')
    values[id] = 'true'
    expect(background.apply(root, id)).toBe('off')
    const window = parts.delivery.subscribe(root, vi.fn())
    window.dispose()
    send()
    await parts.delivery.shutdown()
    expect(startTurn).not.toHaveBeenCalled()
    expect(parts.tray.inbox).not.toHaveBeenCalledWith(expect.objectContaining({ roots: 1 }))
    expect(unwatch).toHaveBeenCalledOnce()
  })

  it('behält eine Beobachtung je bestätigtem Stamm, stoppt global und bleibt beim Wiederöffnen pausiert', async () => {
    const { background, parts, create, send, startTurn, unwatch, shown } = setup()
    const window = parts.delivery.subscribe(root, vi.fn())
    expect(background.apply(root, id, true)).toBe('on')
    expect(background.apply(root, id)).toBe('on')
    window.dispose()
    expect(unwatch).not.toHaveBeenCalled()
    expect(shown()).toMatchObject({ roots: 1, running: 0 })
    await parts.delivery.read(root)
    send()
    await vi.waitFor(() => expect(startTurn).toHaveBeenCalledOnce())
    // „Öffnen“ und „Beenden“ gehören jetzt dem Tray der App (app-rahmen/78), der Notstopp bleibt bei der Inbox.
    expect(await shown()?.emergency()).toBe(true)
    expect((await parts.delivery.read(root)).settings.paused).toBe(true)
    expect(shown()).toMatchObject({ roots: 1, paused: 1, running: 0 })
    background.dispose()
    expect(shown()).toBeUndefined()
    await parts.delivery.shutdown()
    const delivery = create()
    const restart = createInboxBackground({ ...parts, delivery })
    expect(restart.apply(root, 'anderer-stamm')).toBe('off')
    expect(restart.apply(root, id)).toBe('on')
    expect((await delivery.read(root)).settings.paused).toBe(true)
    send()
    expect(restart.apply(root, id, false)).toBe('off')
    expect(restart.active()).toBe(false)
    expect(shown()).toBeUndefined()
    await delivery.shutdown()
    expect(startTurn).toHaveBeenCalledOnce()
  })

  it('beginnt ohne verfügbaren Systemstatus oder bei fehlgeschlagenem Speichern keine Ausführung', async () => {
    const { parts, unwatch, shown } = setup()
    const unavailable = createInboxBackground({ ...parts, tray: { ...parts.tray, available: () => false } })
    expect(unavailable.apply(root, id, true)).toBe('unavailable')
    expect(parts.tray.inbox).not.toHaveBeenCalled()
    parts.data.setBackground = () => false
    const refused = createInboxBackground(parts)
    expect(refused.apply(root, id, true)).toBe('unavailable')
    expect(refused.active()).toBe(false)
    expect(shown()).toBeUndefined()
    expect(unwatch).not.toHaveBeenCalled()
    await parts.delivery.shutdown()
  })

  it('kommt das Symbol erst nach dem Öffnen, gilt der dabei gefundene Stamm, ohne erneut zu fragen (AGENT-35)', async () => {
    const { parts, values } = setup()
    values[id] = true
    let available = false
    const background = createInboxBackground({ ...parts, tray: { ...parts.tray, available: () => available } })
    const run = vi.fn(async () => ({ reason: 'unavailable' }))
    const locked = { run } as unknown as Parameters<typeof background.change>[0]
    background.opened({ context: root, root, id }, () => true)
    // Auch die Einstellungen fragen; ihre Anfrage träfe auf die Sperre und darf die vorgemerkte nicht ersetzen.
    expect(await background.change(locked, root, () => true)).toBe('unavailable')
    available = true
    background.trayArrived()
    expect(background.active()).toBe(true)
    background.dispose()
    const closed = createInboxBackground(parts)
    closed.opened({ context: root, root, id }, () => false)
    expect(closed.active()).toBe(false)
    await parts.delivery.shutdown()
  })

  it('kommt das Symbol erst später (Linux, DBus), stellt sie die frühe Anfrage danach erneut (app-rahmen/81)', async () => {
    const { parts, values, shown } = setup()
    values[id] = true
    let available = false
    const background = createInboxBackground({ ...parts, tray: { ...parts.tray, available: () => available } })
    const coordinator = {
      run: async <T>(_: unknown, work: (found: { root: typeof root; id: string }) => Promise<T>) => work({ root, id })
    } as unknown as Parameters<typeof background.change>[0]
    let open = true
    expect(await background.change(coordinator, root, () => open)).toBe('unavailable')
    expect(background.active()).toBe(false)
    available = true
    background.trayArrived()
    await vi.waitFor(() => expect(background.active()).toBe(true))
    expect(shown()).toMatchObject({ roots: 1 })
    // Nur einmal; ein geschlossenes Fenster fragt nicht mehr.
    background.trayArrived()
    const other = createInboxBackground({ ...parts, tray: { ...parts.tray, available: () => available } })
    available = false
    expect(await other.change(coordinator, root, () => open)).toBe('unavailable')
    open = false
    available = true
    other.trayArrived()
    await Promise.resolve()
    expect(other.active()).toBe(false)
    background.dispose()
    await parts.delivery.shutdown()
  })
})
