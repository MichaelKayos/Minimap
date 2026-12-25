/** Alle Sandboxes dieses Profils (ADR 0048), auch solche, die in „Zuletzt geöffnet“ fehlen. Reste sind keine. */
import type { AbsolutePath } from '../../shared/brands'
import type { SandboxMarker } from '../../shared/sandbox/marker'
import type { SandboxFolders } from '../ports/sandbox-folders'
import { folderIn } from './folder-in'
import type { SandboxGuard } from './guard'
import type { SandboxPlace } from './place'

export interface ListedSandbox {
  /** Ohne Verweise, wie in „Zuletzt geöffnet“. */
  path: AbsolutePath
  marker: SandboxMarker
}

interface ListingParts {
  folders: Pick<SandboxFolders, 'names'>
  place: SandboxPlace
  guard: Pick<SandboxGuard, 'check'>
}

/** Lässt sich der Ordner nicht lesen, ist die Liste leer: Dann geschieht auch mit keiner Sandbox etwas. */
export const createSandboxListing =
  ({ folders, place, guard }: ListingParts) =>
  async (): Promise<ListedSandbox[]> => {
    const names = await folders.names(place.root)
    if ('reason' in names) return []
    const found = await Promise.all(
      names.map(async (name) => {
        const path = folderIn(place.root, name)
        // `.anlegen-…` und `.loeschen-…` tragen ihre Markierung schon oder noch, sind aber keine Sandboxes.
        if (name.startsWith('.')) return undefined
        const checked = await guard.check(path)
        return 'reason' in checked ? undefined : { path: checked.path, marker: checked.marker }
      })
    )
    return found.filter((one) => one !== undefined)
  }
