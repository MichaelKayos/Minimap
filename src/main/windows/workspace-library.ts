import type { AbsolutePath } from '../../shared/brands'
import type { WorkspaceChange, WorkspaceLibraryRead, WorkspaceWrite } from '../../shared/contract/workspace-library'
import { asObject } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { Logger } from '../ports/logger'
import { changeFolder, changePresets, isPresetChange, readFolder, readPresets } from './workspace-changes'

const folderKey = (environment: AbsolutePath): string => 'folder:' + environment

/** Eine Bibliothek im Profil. Die Umgebung eines Ordnerstands kommt aus dem Fensterregister. */
export function createWorkspaceLibrary(data: AppData, log: Pick<Logger, 'error'>) {
  function read(environment: AbsolutePath): WorkspaceLibraryRead {
    try {
      const read = data.readChecked(APP_FILES.workspaceLibrary)
      if (!read.ok) return read
      const file = asObject(read.value)
      return {
        ok: true,
        library: { presets: readPresets(file['presets']), ...readFolder(asObject(file[folderKey(environment)])) }
      }
    } catch (error) {
      log.error('workspace-library.read', error)
      return { ok: false, reason: 'io' }
    }
  }

  function change(environment: AbsolutePath, change: WorkspaceChange): WorkspaceWrite {
    let result: WorkspaceWrite = { ok: false, reason: 'unsupported-version' }
    try {
      data.update(APP_FILES.workspaceLibrary, (raw) => {
        const file = asObject(raw)
        const key = folderKey(environment)
        const folder = asObject(file[key])
        const preset = isPresetChange(change)
        const planned = preset ? changePresets(file['presets'], change) : changeFolder(folder, change)
        result = 'reason' in planned ? planned : { ok: true }
        if ('reason' in planned || !planned.patch) return undefined
        return preset ? { ...file, ...planned.patch } : { ...file, [key]: { ...folder, ...planned.patch } }
      })
      return result
    } catch (error) {
      log.error('workspace-library.write', error)
      return { ok: false, reason: 'io' }
    }
  }

  return { read, change }
}

export type WorkspaceLibraryStore = ReturnType<typeof createWorkspaceLibrary>
