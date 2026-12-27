import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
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
    showSaveDialog: vi.fn(async (..._args: unknown[]): Promise<{ canceled: boolean; filePath?: string }> => ({
      canceled: false,
      filePath: '/gewaehlt/kosten.csv'
    })),
    showErrorBox: vi.fn()
  }
})
vi.mock('electron', () => ({
  dialog: {
    showMessageBox: electron.showMessageBox,
    showOpenDialog: electron.showOpenDialog,
    showSaveDialog: electron.showSaveDialog,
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

const folder = mkdtempSync(join(tmpdir(), 'minimap-dialog-'))
afterAll(() => rmSync(folder, { recursive: true, force: true }))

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
    await electronDialog.chooseFolder(null, { hidden: true })
    expect(electron.showOpenDialog).toHaveBeenLastCalledWith({
      properties: ['openDirectory', 'createDirectory', 'showHiddenFiles']
    })
  })

  it('fragt mit dem Speichern-Dialog nach einem Ort, mit Vorschlag und Filter; abgebrochen ist null', async () => {
    const options = {
      defaultPath: 'kosten.csv',
      filters: [{ name: 'CSV', extensions: ['csv'] }],
      properties: ['createDirectory', 'showOverwriteConfirmation']
    }
    expect(await electronDialog.chooseSaveFile(page(3), { suggestedName: 'kosten.csv', extension: 'csv' })).toBe(
      '/gewaehlt/kosten.csv'
    )
    expect(electron.showSaveDialog).toHaveBeenCalledWith(electron.window, options)
    electron.showSaveDialog.mockResolvedValueOnce({ canceled: true })
    expect(await electronDialog.chooseSaveFile(null, { suggestedName: 'kosten.csv', extension: 'csv' })).toBeNull()
    expect(electron.showSaveDialog).toHaveBeenLastCalledWith(options)
  })

  it('schreibt den Text an den gewählten Ort und ersetzt eine Datei dort', async () => {
    const path = join(folder, 'kosten.csv')
    expect(await electronDialog.writeChosenFile(path, 'alt')).toEqual({ ok: true })
    expect(await electronDialog.writeChosenFile(path, 'Session;Betrag\nä;1\n')).toEqual({ ok: true })
    expect(readFileSync(path, 'utf8')).toBe('Session;Betrag\nä;1\n')
  })

  it('meldet einen Fehler beim Schreiben als Grund, nie als Wurf', async () => {
    expect(await electronDialog.writeChosenFile(join(folder, 'fehlt', 'kosten.csv'), 'x')).toEqual({
      ok: false,
      reason: 'io'
    })
  })

  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
    'ohne Rechte am Ort heißt der Grund „denied“',
    async () => {
      const locked = join(folder, 'gesperrt')
      mkdirSync(locked)
      chmodSync(locked, 0o500)
      try {
        expect(await electronDialog.writeChosenFile(join(locked, 'kosten.csv'), 'x')).toEqual({
          ok: false,
          reason: 'denied'
        })
      } finally {
        chmodSync(locked, 0o700)
      }
    }
  )

  it('wählt eine Datei mit Filter; abgebrochen ist null (design-systems/06)', async () => {
    const filter = { name: 'Markdown', extensions: ['md'] }
    expect(await electronDialog.chooseFile(page(3), filter)).toBe('/gewaehlt')
    expect(electron.showOpenDialog).toHaveBeenCalledWith(electron.window, {
      properties: ['openFile'],
      filters: [filter]
    })
    electron.showOpenDialog.mockResolvedValueOnce({ canceled: true, filePaths: [] })
    expect(await electronDialog.chooseFile(null, filter)).toBeNull()
  })

  it('zeigt den Fehler beim Start', () => {
    electronDialog.fatal('Titel', 'Mehr')
    expect(electron.showErrorBox).toHaveBeenCalledWith('Titel', 'Mehr')
  })
})
