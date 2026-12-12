/** Port `DialogHost` mit den Dialogen von Electron (technik/84). */
import { dialog, type BaseWindow, type OpenDialogOptions } from 'electron'
import type { DialogHost } from '../../ports/host-dialog'
import type { Page } from '../../ports/page'

/**
 * Die Dialoge über dem Fenster der Seite. Das Fenster sucht `windowOf`, dieselbe
 * Suche wie im Fenster-Register (`windows.ts`, technik/118). `null`: Seite oder
 * Fenster sind weg, der Dialog steht für sich.
 */
export function electronDialog(windowOfPage: (page: Page) => BaseWindow | null): DialogHost {
  const windowOf = (page: Page | null): BaseWindow | null => (page ? windowOfPage(page) : null)
  return {
    async message(page, { kind, ...rest }) {
      // `noLink`: Unter Windows bleiben Knöpfe Knöpfe, auch wenn einer „Abbrechen“ heißt.
      const options = { type: kind, ...rest, noLink: true }
      const parent = windowOf(page)
      const shown = parent ? dialog.showMessageBox(parent, options) : dialog.showMessageBox(options)
      return (await shown).response
    },

    async chooseFolder(page) {
      const options: OpenDialogOptions = { properties: ['openDirectory', 'createDirectory'] }
      const parent = windowOf(page)
      const { canceled, filePaths } = await (parent
        ? dialog.showOpenDialog(parent, options)
        : dialog.showOpenDialog(options))
      const [path] = filePaths
      return !canceled && path ? path : null
    },

    fatal(title, detail) {
      dialog.showErrorBox(title, detail)
    }
  }
}
