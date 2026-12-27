/** Port `DialogHost` mit den Dialogen von Electron (architecture/47). */
import { writeFile } from 'node:fs/promises'
import { dialog, type BaseWindow, type OpenDialogOptions, type SaveDialogOptions } from 'electron'
import { absolutePath } from '../../../shared/brands'
import type { DialogHost, SaveFileReason } from '../../ports/host-dialog'
import type { WindowConnection } from '../../ports/connection'

/**
 * Die Dialoge über dem Fenster der Seite. Das Fenster sucht `windowOf`, dieselbe
 * Suche wie im Fenster-Register (`windows.ts`, architecture/61). `null`: Seite oder
 * Fenster sind weg, der Dialog steht für sich.
 */
export function electronDialog(windowOfPage: (page: WindowConnection) => BaseWindow | null): DialogHost {
  const windowOf = (page: WindowConnection | null): BaseWindow | null => (page ? windowOfPage(page) : null)
  return {
    async message(page, { kind, ...rest }) {
      // `noLink`: Unter Windows bleiben Knöpfe Knöpfe, auch wenn einer „Abbrechen“ heißt.
      const options = { type: kind, ...rest, noLink: true }
      const parent = windowOf(page)
      const shown = parent ? dialog.showMessageBox(parent, options) : dialog.showMessageBox(options)
      return (await shown).response
    },

    async chooseImport(page, folders) {
      const parent = windowOf(page)
      if (!parent) return []
      const result = await dialog.showOpenDialog(parent, {
        properties: [folders ? 'openDirectory' : 'openFile', 'multiSelections']
      })
      return result.canceled ? [] : result.filePaths
    },
    chooseExecutable: (page) => choose(windowOf(page), { properties: ['openFile'] }),
    chooseFile: async (page, filter) => {
      const path = await choose(windowOf(page), { properties: ['openFile'], filters: [filter] })
      return path === null ? null : absolutePath(path)
    },
    chooseFolder: (page, { hidden } = { hidden: false }) =>
      choose(windowOf(page), {
        properties: ['openDirectory', 'createDirectory', ...(hidden ? (['showHiddenFiles'] as const) : [])]
      }),

    async chooseSaveFile(page, { suggestedName, extension }) {
      const options: SaveDialogOptions = {
        defaultPath: suggestedName,
        filters: [{ name: extension.toUpperCase(), extensions: [extension] }],
        properties: ['createDirectory', 'showOverwriteConfirmation']
      }
      const parent = windowOf(page)
      const { canceled, filePath } = await (parent
        ? dialog.showSaveDialog(parent, options)
        : dialog.showSaveDialog(options))
      return canceled || !filePath ? null : filePath
    },

    async writeChosenFile(path, text) {
      try {
        await writeFile(path, text, 'utf8')
        return { ok: true }
      } catch (error) {
        return { ok: false, reason: saveReason(error) }
      }
    },

    fatal(title, detail) {
      dialog.showErrorBox(title, detail)
    }
  }
}
async function choose(parent: BaseWindow | null, options: OpenDialogOptions) {
  const { canceled, filePaths } = await (parent
    ? dialog.showOpenDialog(parent, options)
    : dialog.showOpenDialog(options))
  return canceled ? null : (filePaths[0] ?? null)
}

const DENIED = new Set(['EACCES', 'EPERM', 'EROFS'])

function saveReason(error: unknown): SaveFileReason {
  const code = error instanceof Error && 'code' in error ? error.code : undefined
  return typeof code === 'string' && DENIED.has(code) ? 'denied' : 'io'
}
