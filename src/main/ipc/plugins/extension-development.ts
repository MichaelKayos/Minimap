/**
 * Der Entwicklermodus der Nutzer-Erweiterungen (erweiterungen/13, Q25, Q36): ein Schalter und ein Entwicklungsordner,
 * gespeichert in `userData/extension-development.json`.
 *
 * Der Ordner ist eng gefasst, weil er zwei Dinge freischaltet: Die Erweiterung darin lädt ohne Vertrauensfrage (der
 * Hash ändert sich nach jedem Bau, `user-extensions.ts`), und die Werkzeuge „extensions“ dürfen für sie `reload` und
 * `status` (erweiterungen/17). Darum (Nutzerentscheidung „Nur Erweiterungsordner“):
 *
 * - Er ist genau der Ordner **einer** Erweiterung: `<ordner>/.minimap/extensions/<id>` oder
 *   `userData/extensions/<id>`, mit `extension.json` darin. Ein Ordner mit mehreren Repos (etwa `~/code`) oder
 *   mehreren Erweiterungen hebt nichts auf; die Wahl ist dann `not-extension-folder`. `covers` vergleicht auf
 *   Gleichheit, nie „liegt darin“.
 * - Er gilt nur, solange der Modus an ist (`folder`, `covers`).
 * - Er kommt nur aus der Wahl des Nutzers im Ordnerdialog (Route `extension-development.choose-folder`, nur für
 *   Fenster); kein Pfad kommt über den Vertrag, und Werkzeuge oder der Erweiterungs-Host erreichen ihn nicht.
 *
 * Was nicht lesbar ist, gilt als aus; ein gespeicherter Ordner anderer Form (etwa von früher `~/code`) gilt nicht.
 * Scheitern beim Speichern ist ein Grund, kein Wurf.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../../shared/brands'
import { environment as folderSchema } from '../../../shared/contract/events/define'
import type { Refused } from '../../../shared/file-problem'
import { MANIFEST_BYTES, MANIFEST_FILE } from '../../../shared/extension-api/manifest'
import { containsPath, samePath, type PathPlatform } from '../../../shared/path-containment'
import { CLI_NAME } from '../../../shared/plugins/define'
import { pathRulesFor } from '../../git'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { SaveResult } from './extension-trust'

/** Der Stand: Modus an oder aus, der gewählte Ordner auch, wenn der Modus aus ist. */
interface DevelopmentState {
  readonly on: boolean
  readonly folder?: AbsolutePath
}

/** Der gewählte Ordner, oder warum nicht: kein Ordner einer Erweiterung oder nicht gespeichert. */
type ChooseFolderResult = { folder: AbsolutePath } | Refused<'not-extension-folder' | 'failed'>

export interface ExtensionDevelopment {
  state(): DevelopmentState
  /** Der Entwicklungsordner, nur solange der Modus an ist. */
  folder(): AbsolutePath | undefined
  /**
   * Ob der Ordner einer Erweiterung der Entwicklungsordner ist, solange der Modus an ist: gleich, nicht darin. Die
   * Teile setzt es mit den Regeln von `platform` zusammen, nicht mit denen des Rechners.
   */
  covers(folder: string, ...parts: string[]): boolean
  setOn(on: boolean): SaveResult
  /** Nimmt die Wahl aus dem Ordnerdialog als Entwicklungsordner, wenn sie der Ordner einer Erweiterung ist. */
  choose(path: string): Promise<ChooseFolderResult>
}

interface Options {
  data: Pick<AppData, 'read' | 'setKey'>
  /** Liest `extension.json` im gewählten Ordner (wie der Lader, mit dem Ordner als Umgebung). */
  files: Pick<EnvironmentFiles, 'readText'>
  /** `userData/extensions`: Ordner der Erweiterungen der Nutzerdaten. */
  userFolder: AbsolutePath
  platform: PathPlatform
}

const stored = v.object({ on: v.optional(v.boolean(), false), folder: v.optional(folderSchema) })

export function createExtensionDevelopment({ data, files, userFolder, platform }: Options): ExtensionDevelopment {
  const rules = pathRulesFor(platform)
  /**
   * Hat der Pfad die Form des Ordners einer Erweiterung? Absolut, sein Name eine Kennung, sein Ordner
   * `.minimap/extensions` eines Ordners oder `userData/extensions`. Ohne Dateisystem.
   */
  function extensionShaped(path: string): boolean {
    if (!containsPath(path, path, platform) || !CLI_NAME.test(rules.basename(path))) return false
    const parent = rules.dirname(path)
    if (samePath(parent, userFolder, platform)) return true
    const named = (at: string, name: string) => rules.basename(at).toLowerCase() === name
    return named(parent, 'extensions') && named(rules.dirname(parent), '.minimap')
  }

  function state(): DevelopmentState {
    let read: unknown
    try {
      read = data.read(APP_FILES.extensionDevelopment)
    } catch {
      // Nicht lesbar heißt aus.
      return { on: false }
    }
    const parsed = v.safeParse(stored, read)
    if (!parsed.success) return { on: false }
    const { on, folder } = parsed.output
    return folder !== undefined && extensionShaped(folder) ? { on, folder } : { on }
  }

  function save(next: DevelopmentState): SaveResult {
    try {
      data.setKey(APP_FILES.extensionDevelopment, 'on', next.on)
      data.setKey(APP_FILES.extensionDevelopment, 'folder', next.folder)
      return { saved: true }
    } catch {
      return { reason: 'failed' }
    }
  }

  const folder = (): AbsolutePath | undefined => {
    const now = state()
    return now.on ? now.folder : undefined
  }

  return {
    state,
    folder,
    covers(path, ...parts) {
      const root = folder()
      return root !== undefined && samePath(root, rules.join(path, ...parts), platform)
    },
    setOn: (on) => save({ ...state(), on }),
    async choose(path) {
      const read = v.safeParse(folderSchema, path)
      if (!read.success || !extensionShaped(read.output)) return { reason: 'not-extension-folder' }
      const chosen = read.output
      const manifest = await files.readText(chosen, childEntry(ROOT_ENTRY, MANIFEST_FILE), {
        maxBytes: MANIFEST_BYTES
      })
      if ('reason' in manifest) return { reason: 'not-extension-folder' }
      const saved = save({ ...state(), folder: chosen })
      return 'saved' in saved ? { folder: chosen } : saved
    }
  }
}
