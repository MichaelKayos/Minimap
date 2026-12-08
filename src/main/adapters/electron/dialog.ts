/** Port `DialogHost` mit den Dialogen von Electron (technik/84). */
import { BrowserWindow, dialog, webContents, type OpenDialogOptions } from 'electron'
import type { DialogHost } from '../../ports/host-dialog'
import type { Page } from '../../ports/page'

/** Das Fenster der Seite als Eltern des Dialogs. `null`: Seite oder Fenster sind weg. */
function windowOf(page: Page | null): BrowserWindow | null {
  if (!page || page.isDestroyed()) return null
  const contents = webContents.fromId(page.id)
  return (contents && BrowserWindow.fromWebContents(contents)) ?? null
}

export const electronDialog: DialogHost = {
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
