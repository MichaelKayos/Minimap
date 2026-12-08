/** Port `ShellHost` mit der Shell von Electron (technik/84). */
import { shell } from 'electron'
import type { ShellHost } from '../../ports/host-shell'

export const electronShell: ShellHost = {
  openUrl: (url) => shell.openExternal(url),
  // Electron meldet Erfolg mit einem leeren Text.
  openPath: async (path) => (await shell.openPath(path)) || null,
  reveal: (path) => shell.showItemInFolder(path),
  trash: (path) => shell.trashItem(path)
}
