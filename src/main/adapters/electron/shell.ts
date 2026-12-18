/** Port `ShellHost` mit der Shell von Electron (architecture/47). */
import { mkdir } from 'node:fs/promises'
import { shell } from 'electron'
import type { ShellHost } from '../../ports/host-shell'

export const electronShell: ShellHost = {
  openUrl: (url) => shell.openExternal(url),
  // Electron meldet Erfolg mit einem leeren Text.
  openPath: async (path) => (await shell.openPath(path)) || null,
  async openFolder(path) {
    await mkdir(path, { recursive: true })
    return (await shell.openPath(path)) || null
  },
  reveal: (path) => shell.showItemInFolder(path),
  trash: (path) => shell.trashItem(path)
}
