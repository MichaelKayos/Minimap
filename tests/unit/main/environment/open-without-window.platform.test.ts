/** Eine Umgebung ohne Fenster öffnen (agenten-zugriff/47): `openWithoutWindow` und `openEnvironments` auf echten Ordnern. */
import { pathPlatformFor } from '@src/shared/path-containment'
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEnvironmentOpener } from '@src/main/environment'
import { absolutePath } from '@src/shared/brands'
import { deferred } from '@tests/support/deferred'

const environmentPages = vi.fn((): { environment: { path: string } }[] => [])
const openedWithoutWindow = vi.fn()
const closedWithoutWindow = vi.fn()
const worksIn = vi.fn(async (_path: string): Promise<boolean> => false)
const beforeOpen = vi.fn(async (_path: string): Promise<void> => {})
const show = vi.fn()
const remember = vi.fn()
const dialog = { message: vi.fn(), chooseFolder: vi.fn() }

let root: string
let windowOpened: ReturnType<typeof createEnvironmentOpener>['windowOpened']
let openWithoutWindow: ReturnType<typeof createEnvironmentOpener>['openWithoutWindow']
let openEnvironments: ReturnType<typeof createEnvironmentOpener>['openEnvironments']
let chosenEnvironments: typeof openEnvironments

/** Ein Ordner unter `root`, schon aufgelöst. */
function folder(name: string): string {
  const path = join(root, name)
  mkdirSync(path)
  return path
}

beforeEach(() => {
  root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-ohne-fenster-')))
  vi.clearAllMocks()
  const opener = createEnvironmentOpener({
    recents: { list: () => ({ value: [] }), remember },
    dialog,
    registry: { environmentPages },
    windows: { show, showRecent: vi.fn() },
    mayCloseShells: async () => true,
    beforeOpen,
    lifecycle: {
      pathPlatform: pathPlatformFor(process.platform),
      opened: openedWithoutWindow,
      closed: closedWithoutWindow,
      worksIn
    }
  } as unknown as Parameters<typeof createEnvironmentOpener>[0])
  ;({ windowOpened, openWithoutWindow, openEnvironments, chosenEnvironments } = opener)
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('ohne Fenster (agenten-zugriff/47)', () => {
  it('öffnet den Ordner unter seinem echten Pfad: kein Fenster, kein Hinweis, nicht unter den zuletzt geöffneten', async () => {
    const real = folder('ohne-fenster')
    const link = join(root, 'verweis-ohne-fenster')
    symlinkSync(real, link, 'junction')
    expect(await openWithoutWindow(link)).toEqual({ ok: true })
    expect(openEnvironments()).toContain(real)
    expect(openedWithoutWindow).toHaveBeenCalledOnce()
    // Das Aufräumen von Sandbox-Projekten lässt den Ordner danach stehen (sandbox-projekt/06).
    expect(beforeOpen).toHaveBeenCalledWith(real)
    expect(remember).not.toHaveBeenCalled()
    expect(show).not.toHaveBeenCalled()
    expect(dialog.message).not.toHaveBeenCalled()
  })

  it('nennt jede offene Umgebung einmal, auch wenn ein Fenster sie zeigt', async () => {
    const real = folder('beides')
    await openWithoutWindow(real)
    windowOpened(absolutePath(real))
    expect(openEnvironments().filter((path) => path === real)).toEqual([real])
  })

  it('was nur ein Client-Token öffnete, wählte niemand, bis es ein Mensch öffnet (remote-control/369)', async () => {
    const real = folder('token')
    const link = join(root, 'verweis-token')
    symlinkSync(real, link, 'junction')
    // Zeigt der Pfad des Tokens inzwischen woandershin, zählt der Ordner, der wirklich offen ist.
    await openWithoutWindow(link, () => true, { clientId: 'A' })
    expect([openEnvironments().includes(absolutePath(real)), chosenEnvironments()]).toEqual([true, []])
    const shown = windowOpened(absolutePath(real))
    expect(chosenEnvironments()).toEqual([real])
    shown.dispose()
    openedWithoutWindow.mockClear()
    await openWithoutWindow(real)
    expect(chosenEnvironments()).toEqual([real])
    expect(openedWithoutWindow).not.toHaveBeenCalled()
    // Fragt danach wieder das Token, bleibt er gewählt.
    await openWithoutWindow(link, () => true, { clientId: 'A' })
    await openWithoutWindow(real)
    expect(chosenEnvironments()).toEqual([real])
    expect(openedWithoutWindow).not.toHaveBeenCalled()
  })

  it('kein Ordner, eine Datei, oder nicht mehr gewollt: nichts ist offen', async () => {
    const before = openEnvironments()
    const file = join(root, 'datei')
    writeFileSync(file, '')
    const refused = { reason: 'folder-not-found' }
    expect(await openWithoutWindow(join(root, 'fehlt'))).toEqual(refused)
    expect(await openWithoutWindow(file)).toEqual(refused)
    expect(await openWithoutWindow(folder('widerrufen'), () => false)).toEqual(refused)
    expect(openEnvironments()).toEqual(before)
    expect(openedWithoutWindow).not.toHaveBeenCalled()
    expect(dialog.message).not.toHaveBeenCalled()
  })

  it('zwei Aufrufe zugleich prüfen den Ordner einmal; war er weg, geht er später noch auf', async () => {
    const late = join(root, 'spaeter')
    expect(await openWithoutWindow(late)).toHaveProperty('reason')
    folder('spaeter')
    expect(await Promise.all([openWithoutWindow(late), openWithoutWindow(late)])).toEqual([{ ok: true }, { ok: true }])
    expect(beforeOpen).toHaveBeenCalledOnce()
  })
})

describe('ein ohne Fenster offener Ordner ist fort (Freigabe P2-1)', () => {
  const refused = { reason: 'folder-not-found' }

  /** Öffnet einen Ordner und löscht ihn wieder. */
  async function openedAndGone(name: string): Promise<string> {
    const path = folder(name)
    expect(await openWithoutWindow(path)).toEqual({ ok: true })
    rmSync(path, { recursive: true })
    return path
  }

  it('gelöscht: der nächste Aufruf schließt ihn; wieder da, geht er neu auf', async () => {
    const gone = await openedAndGone('fort')
    expect(await openWithoutWindow(gone)).toEqual(refused)
    expect(openEnvironments()).toEqual([])
    expect(closedWithoutWindow).toHaveBeenCalledOnce()
    folder('fort')
    expect(await openWithoutWindow(gone)).toEqual({ ok: true })
    expect(openEnvironments()).toEqual([gone])
    expect(openedWithoutWindow).toHaveBeenCalledTimes(2)
  })

  it('jeder Name desselben Ordners schließt mit; ein anderer Ordner bleibt offen', async () => {
    const real = folder('ziel')
    const link = join(root, 'verweis')
    symlinkSync(real, link, 'junction')
    const other = folder('daneben')
    for (const path of [real, link, other]) await openWithoutWindow(path)
    rmSync(real, { recursive: true })
    expect(await openWithoutWindow(link)).toEqual(refused)
    expect(openEnvironments()).toEqual([other])
    expect(closedWithoutWindow).toHaveBeenCalledOnce()
  })

  it('an seiner Stelle liegt eine Datei: Auch dann gibt es den Ordner nicht mehr', async () => {
    const gone = await openedAndGone('ersetzt')
    writeFileSync(gone, '')
    expect(await openWithoutWindow(gone)).toEqual(refused)
    expect(openEnvironments()).toEqual([])
  })

  it('arbeitet darin noch etwas, bleibt er offen; danach schließt ihn der nächste Aufruf', async () => {
    const gone = await openedAndGone('arbeit')
    worksIn.mockResolvedValueOnce(true)
    expect(await openWithoutWindow(gone)).toEqual({ ok: true })
    expect(worksIn).toHaveBeenCalledWith(gone)
    expect(openEnvironments()).toEqual([gone])
    expect(closedWithoutWindow).not.toHaveBeenCalled()
    expect(await openWithoutWindow(gone)).toEqual(refused)
  })

  it('zeigt ihn ein Fenster, auch eins, das erst während der Prüfung aufging, bleibt er offen', async () => {
    const gone = await openedAndGone('im-fenster')
    worksIn.mockImplementationOnce(async () => {
      windowOpened(absolutePath(gone))
      return false
    })
    expect(await openWithoutWindow(gone)).toEqual({ ok: true })
    expect(openEnvironments()).toEqual([gone])
    expect(closedWithoutWindow).not.toHaveBeenCalled()
  })

  it.each(['gleichzeitig', 'verweis'])(
    'öffnete ihn ein anderer Aufruf inzwischen neu, bleibt dessen Umgebung offen (zweiter Aufruf über „%s“)',
    async (second) => {
      const real = folder('gleichzeitig')
      const path = join(root, second)
      if (path !== real) symlinkSync(real, path, 'junction')
      await openWithoutWindow(real)
      await openWithoutWindow(path)
      rmSync(real, { recursive: true })
      const looks = [deferred<boolean>(), deferred<boolean>()] as const
      for (const look of looks) worksIn.mockImplementationOnce(() => look.promise)
      const first = openWithoutWindow(real)
      await vi.waitFor(() => expect(worksIn).toHaveBeenCalledTimes(1))
      const later = openWithoutWindow(path)
      await vi.waitFor(() => expect(worksIn).toHaveBeenCalledTimes(2))
      // Beide sahen ihn fehlen. Er kommt zurück, der erste schließt und öffnet neu, erst dann ist der zweite dran.
      folder('gleichzeitig')
      looks[0].resolve(false)
      expect(await first).toEqual({ ok: true })
      looks[1].resolve(false)
      expect(await later).toEqual({ ok: true })
      expect(openEnvironments()).toEqual([real])
      expect(closedWithoutWindow).toHaveBeenCalledOnce()
    }
  )

  // Unter Windows sperrt `chmod` keinen Ordner, und root liest trotzdem.
  it.skipIf(process.platform === 'win32')('gerade nur nicht lesbar: Er bleibt offen', async () => {
    const above = folder('gesperrt')
    const inside = join(above, 'projekt')
    mkdirSync(inside)
    await openWithoutWindow(inside)
    chmodSync(above, 0o000)
    try {
      expect(await openWithoutWindow(inside)).toEqual({ ok: true })
      expect(openEnvironments()).toEqual([inside])
      expect(worksIn).not.toHaveBeenCalled()
    } finally {
      chmodSync(above, 0o700)
    }
  })

  it('endet das Token während der Prüfung, gilt der Aufruf nicht; der Ordner bleibt offen', async () => {
    const path = folder('widerruf')
    await openWithoutWindow(path)
    expect(await openWithoutWindow(path, () => false)).toEqual(refused)
    expect(openEnvironments()).toEqual([path])
  })
})
