import { pathPlatformFor } from '@src/shared/path-containment'
import { jsonRecents } from '@src/main/adapters/app-data/recents'
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLanguage } from '@src/shared/i18n/current'
import type { Environment } from '@src/shared/environment'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { ClosePermission } from '@src/main/ports/window-registry'
import { asContents, createFakeWindow, type FakeWindow } from '../../fake-window'
import { fakeSystemHost } from '../../fake-system-host'

/** Die Fenster, deren Seite der Test weitergegeben hat. */
const known: { webContents: { id: number }; destroyed: boolean; close(): void }[] = []
const windows = {
  known,
  showEnvironmentWindow: vi.fn(),
  /** Was die Startseite als neue Liste bekommt. */
  recentShown: vi.fn(),
  /** Das Fenster-Register (architecture/61): Schließen nach der `id` der Seite. */
  closePage: vi.fn((pageId: number, _permission?: ClosePermission) =>
    known.find((window) => window.webContents.id === pageId && !window.destroyed)?.close()
  ),
  /** Welche Umgebung eine Seite zeigt; ohne Angabe keine. */
  environmentOf: vi.fn((_page: Pick<Page, 'id'>): { path: string; name: string } | null => null)
}
/** Die Rückfrage zu den Shells vor einem Wechsel (terminal/44); ohne Angabe darf das Fenster schließen. */
const mayCloseShells = vi.fn(async (_page: Page): Promise<ClosePermission | false> => true)

/** Was vor jedem Öffnen läuft (sandbox-projekt/06). */
const beforeOpen = vi.fn(async (_path: string): Promise<void> => {})

const showNotice = vi.hoisted(() => vi.fn())
vi.mock('@src/main/page/window-notice', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@src/main/page/window-notice')>()),
  showNotice
}))

import { createAppData } from '@src/main/adapters/app-data'
import { createEnvironmentOpener } from '@src/main/environment/open-environment'

const SANDBOX_CREATED = new Date(2026, 11, 22, 14, 5).getTime()

let root: string
const userData = () => join(root, 'userData')
let target: FakeWindow
const host = fakeSystemHost()
const {
  chooseEnvironment,
  chooseEnvironmentBeside,
  forgetRecentEnvironment,
  openEnvironment,
  openRecentEnvironment,
  openRecentEnvironmentBeside,
  recentEnvironments,
  refreshMissing,
  restoreRecentEnvironment
} = createEnvironmentOpener({
  lifecycle: { pathPlatform: pathPlatformFor(process.platform) },
  recents: jsonRecents(createAppData((name) => `${userData()}/${name}`)).environments,
  dialog: host.dialog,
  registry: { ...windows, environmentPages: () => [] } as never,
  windows: { show: windows.showEnvironmentWindow, showRecent: windows.recentShown },
  mayCloseShells,
  beforeOpen,
  sandboxOf: async (path) => (path.endsWith('sandbox-abc234') ? { createdAt: SANDBOX_CREATED } : undefined)
})

/** Die Seite des Fensters, wie sie aus einer Anfrage kommt. */
function pageOf(window: FakeWindow): Page {
  windows.known.push(window)
  return asContents(window.webContents)
}
const recentFile = () => join(userData(), 'environments.json')
const stored = (): { path: string }[] => JSON.parse(readFileSync(recentFile(), 'utf8')).entries

/** Ein Ordner unter `root`, schon aufgelöst (macOS liefert sonst /var statt /private/var). */
function folder(name: string): string {
  const path = join(root, name)
  mkdirSync(path, { recursive: true })
  return realpathSync.native(path)
}

const remember = (...paths: string[]) =>
  writeFileSync(recentFile(), JSON.stringify(paths.map((path, index) => ({ path, openedAt: 1000 - index }))))

beforeEach(() => {
  root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-umgebung-')))
  mkdirSync(userData())
  vi.clearAllMocks()
  mayCloseShells.mockResolvedValue(true)
  beforeOpen.mockResolvedValue(undefined)
  windows.environmentOf.mockReturnValue(null)
  useLanguage('de')
  windows.known.length = 0
  target = createFakeWindow()
  windows.known.push(target)
  windows.showEnvironmentWindow.mockImplementation((environment: Environment) => ({
    page: asContents(target.webContents),
    opened: true,
    environment
  }))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('Umgebung öffnen', () => {
  it('öffnet das Fenster, merkt den Ordner, meldet die Liste und schließt das alte Fenster', async () => {
    const path = folder('projekt')
    const origin = createFakeWindow()
    await openEnvironment(path, pageOf(origin))
    expect(windows.showEnvironmentWindow).toHaveBeenCalledWith({ path, name: 'projekt' })
    expect(stored().map((entry) => entry.path)).toEqual([path])
    expect(windows.recentShown).toHaveBeenCalledWith([expect.objectContaining({ path })])
    expect(origin.close).toHaveBeenCalledOnce()
    expect(showNotice).not.toHaveBeenCalled()
  })

  it('öffnet ohne altes Fenster, ohne etwas zu schließen', async () => {
    await openEnvironment(folder('projekt'), null)
    expect(windows.showEnvironmentWindow).toHaveBeenCalledOnce()
    expect(showNotice).not.toHaveBeenCalled()
  })

  it('löst Verweise auf: Der Ordner hat nur einen Pfad', async () => {
    const path = folder('echt')
    const link = join(root, 'verweis')
    symlinkSync(path, link, 'junction')
    await openEnvironment(link, null)
    expect(windows.showEnvironmentWindow).toHaveBeenCalledWith({ path, name: 'echt' })
  })

  it('zeigt bei fehlendem Ordner einen Hinweis am alten Fenster und lässt es offen', async () => {
    const origin = createFakeWindow()
    await openEnvironment(join(root, 'gibt-es-nicht'), pageOf(origin))
    expect(windows.showEnvironmentWindow).not.toHaveBeenCalled()
    expect(origin.close).not.toHaveBeenCalled()
    expect(showNotice).toHaveBeenCalledWith(
      host.dialog,
      asContents(origin.webContents),
      expect.objectContaining({ message: expect.any(String), detail: expect.any(String) })
    )
  })

  it('weist eine Datei als Ordner ab und nennt den Pfad', async () => {
    const file = join(root, 'datei.txt')
    writeFileSync(file, 'x')
    await openEnvironment(file, null)
    expect(windows.showEnvironmentWindow).not.toHaveBeenCalled()
    expect(showNotice.mock.calls[0]![2].detail).toContain(file)
  })

  it('weist einen Ordner ohne Leserechte ab', async ({ skip }) => {
    skip(process.platform === 'win32', 'nicht unter Windows: `chmod` entzieht dort keine Leserechte')
    const path = folder('gesperrt')
    chmodSync(path, 0o000)
    try {
      await openEnvironment(path, null)
    } finally {
      chmodSync(path, 0o755)
    }
    expect(windows.showEnvironmentWindow).not.toHaveBeenCalled()
    expect(showNotice).toHaveBeenCalledOnce()
  })

  it('bleibt im eigenen Fenster, wenn es schon die gewählte Umgebung zeigt', async () => {
    const path = folder('projekt')
    windows.showEnvironmentWindow.mockReturnValue({ page: asContents(target.webContents), opened: false })
    await openEnvironment(path, pageOf(target))
    expect(target.close).not.toHaveBeenCalled()
    expect(windows.recentShown).not.toHaveBeenCalled()
  })

  it('ist die Umgebung schon offen, kommt sie nach vorn: nichts wird neu gemerkt, das alte Fenster schließt', async () => {
    const origin = createFakeWindow()
    windows.showEnvironmentWindow.mockReturnValue({ page: asContents(target.webContents), opened: false })
    await openEnvironment(folder('projekt'), pageOf(origin))
    expect(() => readFileSync(recentFile())).toThrow()
    expect(origin.close).toHaveBeenCalledOnce()
  })

  it('schließt ein schon zerstörtes altes Fenster nicht noch einmal', async () => {
    const origin = createFakeWindow()
    origin.destroy()
    await openEnvironment(folder('projekt'), pageOf(origin))
    expect(origin.close).not.toHaveBeenCalled()
  })

  it('schnelle Doppelklicks ergeben ein Fenster: Das zweite Öffnen findet es schon offen', async () => {
    const path = folder('projekt')
    let open = false
    windows.showEnvironmentWindow.mockImplementation(() => {
      const opened = !open
      open = true
      return { page: asContents(target.webContents), opened }
    })
    await Promise.all([openEnvironment(path, null), openEnvironment(path, null)])
    expect(windows.showEnvironmentWindow).toHaveBeenCalledTimes(2)
    expect(stored()).toHaveLength(1)
    expect(windows.recentShown).toHaveBeenCalledOnce()
  })

  it('meldet, wenn sich der Ordner nicht merken lässt, am neuen Fenster und schließt trotzdem das alte', async () => {
    // Unter userData liegt eine Datei statt eines Ordners: Schreiben schlägt fehl.
    rmSync(userData(), { recursive: true })
    writeFileSync(userData(), 'x')
    const origin = createFakeWindow()
    await openEnvironment(folder('projekt'), pageOf(origin))
    expect(origin.close).toHaveBeenCalledOnce()
    expect(showNotice).toHaveBeenCalledOnce()
    expect(showNotice.mock.calls[0]![1]).toBe(asContents(target.webContents))
  })
})

describe('Rückfrage zu den Shells vor dem Wechsel (terminal/44, Entscheidung 18, entschieden 2026-12-10)', () => {
  it('fragt vor dem Öffnen; „Abbrechen“ lässt alles, wie es war: kein Fenster, nichts gemerkt, nichts geschlossen', async () => {
    mayCloseShells.mockResolvedValue(false)
    const origin = createFakeWindow()
    const page = pageOf(origin)
    await openEnvironment(folder('projekt'), page)
    expect(mayCloseShells).toHaveBeenCalledExactlyOnceWith(page)
    expect(windows.showEnvironmentWindow).not.toHaveBeenCalled()
    expect(() => readFileSync(recentFile())).toThrow()
    expect(windows.recentShown).not.toHaveBeenCalled()
    expect(origin.close).not.toHaveBeenCalled()
  })

  it('erst die Antwort, dann das Fenster; das alte schließt ohne zweite Frage nach den Shells', async () => {
    let answer: (allowed: ClosePermission) => void = () => {}
    mayCloseShells.mockReturnValue(new Promise<ClosePermission>((resolve) => (answer = resolve)))
    const stop = vi.fn(async () => {})
    const origin = createFakeWindow()
    const opening = openEnvironment(folder('projekt'), pageOf(origin))
    await vi.waitFor(() => expect(mayCloseShells).toHaveBeenCalledOnce())
    expect(windows.showEnvironmentWindow).not.toHaveBeenCalled()
    answer({ stop })
    await opening
    expect(windows.showEnvironmentWindow).toHaveBeenCalledOnce()
    expect(windows.closePage).toHaveBeenCalledExactlyOnceWith(origin.webContents.id, { stop })
    expect(stop).not.toHaveBeenCalled()
    expect(origin.close).toHaveBeenCalledOnce()
  })

  it('ein zweiter Klick, solange die Frage aussteht, fragt nicht noch einmal und öffnet nichts', async () => {
    let answer: (allowed: boolean) => void = () => {}
    mayCloseShells.mockReturnValue(new Promise<boolean>((resolve) => (answer = resolve)))
    const page = pageOf(createFakeWindow())
    const path = folder('projekt')
    const first = openEnvironment(path, page)
    await vi.waitFor(() => expect(mayCloseShells).toHaveBeenCalledOnce())
    await openEnvironment(path, page)
    answer(true)
    await first
    expect(mayCloseShells).toHaveBeenCalledOnce()
    expect(windows.showEnvironmentWindow).toHaveBeenCalledOnce()
  })

  it('fragt nicht ohne altes Fenster und nicht, wenn das eigene Fenster die Umgebung schon zeigt', async () => {
    const path = folder('projekt')
    await openEnvironment(path, null)
    windows.environmentOf.mockReturnValue({ path, name: 'projekt' })
    windows.showEnvironmentWindow.mockReturnValue({ page: asContents(target.webContents), opened: false })
    await openEnvironment(path, pageOf(target))
    expect(mayCloseShells).not.toHaveBeenCalled()
    expect(target.close).not.toHaveBeenCalled()
  })

  it('der Umschalter der Titelzeile fragt nie, auch nicht über „Ordner öffnen …“', async () => {
    mayCloseShells.mockResolvedValue(false)
    const path = folder('anderer')
    remember(path)
    await openRecentEnvironmentBeside(path, pageOf(createFakeWindow()))
    host.dialog.chooseFolder.mockResolvedValue(path)
    await chooseEnvironmentBeside(pageOf(createFakeWindow()))
    expect(mayCloseShells).not.toHaveBeenCalled()
    expect(windows.showEnvironmentWindow).toHaveBeenCalledTimes(2)
  })
})

describe('Ordnerauswahl', () => {
  it('Abbrechen lässt alles, wie es ist', async () => {
    host.dialog.chooseFolder.mockResolvedValue(null)
    const origin = createFakeWindow()
    await chooseEnvironment(pageOf(origin))
    expect(windows.showEnvironmentWindow).not.toHaveBeenCalled()
    expect(origin.close).not.toHaveBeenCalled()
    expect(showNotice).not.toHaveBeenCalled()
  })

  it('öffnet den gewählten Ordner, am Fenster gehängt', async () => {
    const path = folder('gewaehlt')
    host.dialog.chooseFolder.mockResolvedValue(path)
    const origin = createFakeWindow()
    const page = pageOf(origin)
    await chooseEnvironment(page)
    expect(host.dialog.chooseFolder).toHaveBeenCalledWith(page)
    expect(windows.showEnvironmentWindow).toHaveBeenCalledWith({ path, name: 'gewaehlt' })
    expect(origin.close).toHaveBeenCalledOnce()
  })

  it('fragt ohne Fenster ohne Elternfenster', async () => {
    host.dialog.chooseFolder.mockResolvedValue(null)
    await chooseEnvironment(null)
    expect(host.dialog.chooseFolder).toHaveBeenCalledWith(null)
  })

  it('zeigt bei einem Fehler im gewählten Ordner den Hinweis und lässt das Fenster offen', async () => {
    host.dialog.chooseFolder.mockResolvedValue(join(root, 'weg'))
    const origin = createFakeWindow()
    await chooseEnvironment(pageOf(origin))
    expect(showNotice).toHaveBeenCalledOnce()
    expect(origin.close).not.toHaveBeenCalled()
  })

  it('je Fenster läuft nur eine Auswahl, auch nach einem Doppelklick; danach wieder', async () => {
    let finish!: (value: string | null) => void
    host.dialog.chooseFolder.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const origin = pageOf(createFakeWindow())
    const first = chooseEnvironment(origin)
    await chooseEnvironment(origin)
    expect(host.dialog.chooseFolder).toHaveBeenCalledOnce()
    finish(null)
    await first
    host.dialog.chooseFolder.mockResolvedValue(null)
    await chooseEnvironment(origin)
    expect(host.dialog.chooseFolder).toHaveBeenCalledTimes(2)
  })

  it('ein Fehler im Dialog gibt die Sperre wieder frei', async () => {
    host.dialog.chooseFolder.mockRejectedValueOnce(new Error('kaputt'))
    const origin = pageOf(createFakeWindow())
    await expect(chooseEnvironment(origin)).rejects.toThrow('kaputt')
    host.dialog.chooseFolder.mockResolvedValue(null)
    await chooseEnvironment(origin)
    expect(host.dialog.chooseFolder).toHaveBeenCalledTimes(2)
  })
})

describe('Zuletzt geöffnete Umgebungen', () => {
  it('öffnet nur Einträge der Liste', async () => {
    const path = folder('fremd')
    remember(folder('bekannt'))
    await openRecentEnvironment(path, null)
    expect(windows.showEnvironmentWindow).not.toHaveBeenCalled()
    expect(windows.recentShown).not.toHaveBeenCalled()
  })

  it('gelöschter Ordner: kein Dialog, die Startseite bekommt die Liste mit Hinweis', async () => {
    const path = join(root, 'geloescht')
    remember(path)
    await openRecentEnvironment(path, null)
    expect(windows.showEnvironmentWindow).not.toHaveBeenCalled()
    expect(showNotice).not.toHaveBeenCalled()
    expect(windows.recentShown).toHaveBeenCalledWith([expect.objectContaining({ path, missing: true })])
  })

  it('„fehlt“ kommt nach (reliability/10): Die Liste entsteht ohne Prüfen, dann meldet refreshMissing den Hinweis', async () => {
    const da = folder('da')
    const weg = join(root, 'weg')
    remember(da, weg)
    expect(recentEnvironments().map((entry) => entry.missing)).toEqual([undefined, undefined])
    expect(windows.recentShown).not.toHaveBeenCalled()

    await refreshMissing()

    expect(windows.recentShown).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({ path: da }),
      expect.objectContaining({ path: weg, missing: true })
    ])
    expect(recentEnvironments().map((entry) => entry.missing)).toEqual([undefined, true])
    // Ohne Änderung meldet es nichts mehr.
    await refreshMissing()
    expect(windows.recentShown).toHaveBeenCalledOnce()
  })

  it('öffnet einen vorhandenen Eintrag', async () => {
    const path = folder('bekannt')
    remember(path)
    await openRecentEnvironment(path, null)
    expect(windows.showEnvironmentWindow).toHaveBeenCalledWith({ path, name: 'bekannt' })
  })

  it('Entfernen und Wiederherstellen: nur Eben-Entferntes kommt zurück, mit seiner Zeit', () => {
    const path = folder('bekannt')
    remember(path)
    restoreRecentEnvironment({ path: join(root, 'nie-da-gewesen') })
    expect(windows.recentShown).not.toHaveBeenCalled()

    forgetRecentEnvironment(path)
    expect(recentEnvironments()).toEqual([])
    expect(windows.recentShown).toHaveBeenLastCalledWith([])

    restoreRecentEnvironment({ path })
    expect(recentEnvironments()).toEqual([expect.objectContaining({ path, openedAt: 1000 })])
    expect(windows.recentShown).toHaveBeenLastCalledWith([expect.objectContaining({ path })])

    // Ein zweites Zurückholen findet nichts mehr.
    forgetRecentEnvironment(path)
    restoreRecentEnvironment({ path })
    windows.recentShown.mockClear()
    restoreRecentEnvironment({ path })
    expect(windows.recentShown).not.toHaveBeenCalled()
  })

  it('Entfernen eines unbekannten Pfads merkt nichts zum Zurückholen', () => {
    forgetRecentEnvironment('/gibt/es/nicht')
    restoreRecentEnvironment({ path: '/gibt/es/nicht' })
    expect(recentEnvironments()).toEqual([])
  })
})

describe('Umschalter der Titelzeile (app-rahmen/29): das fragende Fenster bleibt', () => {
  it('öffnet den Eintrag in seinem Fenster, merkt ihn und lässt das fragende Fenster offen, ohne zu fragen', async () => {
    const path = folder('anderer')
    remember(path)
    const origin = createFakeWindow()
    await openRecentEnvironmentBeside(path, pageOf(origin))
    expect(windows.showEnvironmentWindow).toHaveBeenCalledWith({ path, name: 'anderer' })
    expect(origin.close).not.toHaveBeenCalled()
    expect(showNotice).not.toHaveBeenCalled()
  })

  it('holt ein schon offenes Fenster nach vorn, ohne das fragende zu schließen', async () => {
    const path = folder('offen')
    remember(path)
    const origin = createFakeWindow()
    windows.showEnvironmentWindow.mockReturnValue({ page: asContents(target.webContents), opened: false })
    await openRecentEnvironmentBeside(path, pageOf(origin))
    expect(windows.showEnvironmentWindow).toHaveBeenCalledOnce()
    expect(origin.close).not.toHaveBeenCalled()
  })

  it('öffnet nur Einträge der Liste', async () => {
    remember(folder('bekannt'))
    await openRecentEnvironmentBeside(folder('fremd'), pageOf(createFakeWindow()))
    expect(windows.showEnvironmentWindow).not.toHaveBeenCalled()
  })

  it('gelöschter Ordner: Hinweis im fragenden Fenster, das offen bleibt', async () => {
    const path = join(root, 'geloescht')
    remember(path)
    const origin = createFakeWindow()
    await openRecentEnvironmentBeside(path, pageOf(origin))
    expect(windows.showEnvironmentWindow).not.toHaveBeenCalled()
    expect(showNotice).toHaveBeenCalledWith(
      host.dialog,
      asContents(origin.webContents),
      expect.objectContaining({ message: expect.any(String) })
    )
    expect(origin.close).not.toHaveBeenCalled()
  })

  it('„Ordner öffnen …“ aus dem Umschalter lässt das fragende Fenster ebenfalls offen', async () => {
    const path = folder('gewaehlt')
    host.dialog.chooseFolder.mockResolvedValue(path)
    const origin = createFakeWindow()
    await chooseEnvironmentBeside(pageOf(origin))
    expect(windows.showEnvironmentWindow).toHaveBeenCalledWith({ path, name: 'gewaehlt' })
    expect(origin.close).not.toHaveBeenCalled()
  })
})

describe('Sandbox-Projekt öffnen (ADR 0048)', () => {
  it('trägt in Fenster und Liste denselben Namen aus Datum und Uhrzeit', async () => {
    const path = folder('sandbox-abc234')
    await openEnvironment(path, null)
    const name = 'Sandbox · 22.12.2026 14:05'
    expect(windows.showEnvironmentWindow).toHaveBeenCalledExactlyOnceWith({ path, name, sandbox: true })
    expect(recentEnvironments()).toMatchObject([{ path, name, sandbox: true }])
  })
})

describe('Öffnen, während das Aufräumen läuft (sandbox-projekt/06)', () => {
  it.each([
    ['der Startseite', openRecentEnvironment],
    ['dem Umschalter', openRecentEnvironmentBeside]
  ])('aus %s: Ist die Sandbox eben verschwunden, zeigt sie nur die neue Liste', async (_name, open) => {
    const gone = folder('sandbox-abc234')
    const other = folder('projekt')
    remember(gone, other)
    beforeOpen.mockImplementation(async (path) => {
      rmSync(path, { recursive: true })
      remember(other)
    })
    await open(gone, null)
    expect(beforeOpen).toHaveBeenCalledExactlyOnceWith(gone)
    expect(windows.showEnvironmentWindow).not.toHaveBeenCalled()
    expect(showNotice).not.toHaveBeenCalled()
    expect(windows.recentShown).toHaveBeenLastCalledWith([expect.objectContaining({ path: other })])
  })

  it('wartet vor dem Fenster, auch beim Ordnerdialog, mit dem Pfad ohne Verweise', async () => {
    const path = folder('sandbox-abc234')
    let release!: () => void
    beforeOpen.mockReturnValue(new Promise((resolve) => (release = resolve)))
    const opening = openEnvironment(join(path, '.'), null)
    await vi.waitFor(() => expect(beforeOpen).toHaveBeenCalledWith(path))
    expect(windows.showEnvironmentWindow).not.toHaveBeenCalled()
    release()
    await opening
    expect(windows.showEnvironmentWindow).toHaveBeenCalledOnce()
  })
})
