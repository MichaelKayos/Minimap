import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'

const electron = vi.hoisted(() => {
  const window = { id: 7 }
  const contents = { id: 3 }
  return {
    window,
    contents,
    showMessageBox: vi.fn(async (..._args: unknown[]) => ({ response: 1 })),
    showOpenDialog: vi.fn(async (..._args: unknown[]) => ({ canceled: false, filePaths: ['/gewaehlt'] })),
    showErrorBox: vi.fn()
  }
})
vi.mock('electron', () => ({
  dialog: {
    showMessageBox: electron.showMessageBox,
    showOpenDialog: electron.showOpenDialog,
    showErrorBox: electron.showErrorBox
  }
}))

const { electronDialog: dialogOver } = await import('@src/main/adapters/electron/dialog')
type ParentWindow = ReturnType<Parameters<typeof dialogOver>[0]>

/** Die Suche des Fenster-Registers (`windows.ts`): nur Seite 3 hat ein Fenster, solange sie lebt. */
const electronDialog = dialogOver((found) =>
  found.pageId === electron.contents.id && !found.isClosed() ? (electron.window as unknown as ParentWindow) : null
)

const page = (id: number, destroyed = false): Page => ({
  ...fakePage(id),
  isClosed: () => destroyed,
  isCrashed: () => false,
  isLoading: () => false,
  send: () => {}
})

beforeEach(() => vi.clearAllMocks())

describe('Dialoge über Electron (architecture/47)', () => {
  it('zeigt die Meldung über dem Fenster der Seite und gibt den Knopf zurück', async () => {
    const answer = await electronDialog.message(page(3), {
      kind: 'warning',
      message: 'Frage',
      buttons: ['A', 'B'],
      defaultId: 0,
      cancelId: 1
    })
    expect(answer).toBe(1)
    expect(electron.showMessageBox).toHaveBeenCalledWith(electron.window, {
      type: 'warning',
      message: 'Frage',
      buttons: ['A', 'B'],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    })
  })

  it('zeigt die Meldung für sich, ohne Seite oder wenn sie weg ist', async () => {
    await electronDialog.message(null, { kind: 'error', message: 'Fehler' })
    await electronDialog.message(page(3, true), { kind: 'error', message: 'Fehler' })
    await electronDialog.message(page(99), { kind: 'error', message: 'Fehler' })
    for (const call of electron.showMessageBox.mock.calls) {
      expect(call).toEqual([{ type: 'error', message: 'Fehler', noLink: true }])
    }
  })

  it('wählt einen Ordner; abgebrochen ist null', async () => {
    expect(await electronDialog.chooseFolder(page(3))).toBe('/gewaehlt')
    expect(electron.showOpenDialog).toHaveBeenCalledWith(electron.window, {
      properties: ['openDirectory', 'createDirectory']
    })
    electron.showOpenDialog.mockResolvedValueOnce({ canceled: true, filePaths: [] })
    expect(await electronDialog.chooseFolder(null)).toBeNull()
    expect(electron.showOpenDialog).toHaveBeenLastCalledWith({ properties: ['openDirectory', 'createDirectory'] })
  })

  it('zeigt den Fehler beim Start', () => {
    electronDialog.fatal('Titel', 'Mehr')
    expect(electron.showErrorBox).toHaveBeenCalledWith('Titel', 'Mehr')
  })
})
