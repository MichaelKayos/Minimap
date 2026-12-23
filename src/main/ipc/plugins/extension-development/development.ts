/**
 * Der Entwicklermodus der Nutzer-Erweiterungen (erweiterungen/13, Q25, Q36): ein Entwicklungsordner, gespeichert in
 * `userData/extension-development.json`. Einen eigenen Schalter gibt es seit erweiterungen/32 nicht mehr: Die
 * Kern-Erweiterung `extension-development` an heißt Entwicklermodus an; ein gespeichertes `on` gilt nicht mehr.
 *
 * Der Ordner ist eng gefasst, weil er zwei Dinge freischaltet: Die Erweiterung darin lädt ohne Vertrauensfrage (der
 * Hash ändert sich nach jedem Bau, `user-extensions.ts`), und die Werkzeuge „extensions“ dürfen für sie `reload` und
 * `status` (erweiterungen/17). Darum (Nutzerentscheidung „Nur Erweiterungsordner“):
 *
 * - Er ist genau der Ordner **einer** Erweiterung: `<ordner>/.minimap/extensions/<id>` oder
 *   `userData/extensions/<id>`, mit `extension.json` darin. Ein Ordner mit mehreren Repos (etwa `~/code`) oder
 *   mehreren Erweiterungen hebt nichts auf; die Wahl ist dann `not-extension-folder`. `covers` vergleicht auf
 *   Gleichheit, nie „liegt darin“.
 * - Er gilt nur, solange die Erweiterung läuft (Fähigkeit `trust-exemption`, `./index.ts`).
 * - Er kommt nur aus der Wahl des Nutzers im Ordnerdialog (Route `extension-development.choose-folder`, nur für
 *   Fenster); kein Pfad kommt über den Vertrag, und Werkzeuge oder der Erweiterungs-Host erreichen ihn nicht.
 *
 * Was nicht lesbar ist, gilt als ohne Ordner; ein gespeicherter Ordner anderer Form (etwa von früher `~/code`) gilt nicht.
 * Scheitern beim Speichern ist ein Grund, kein Wurf.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../../../shared/brands'
import { environment as folderSchema } from '../../../../shared/contract/events/define'
import type { Refused } from '../../../../shared/file-problem'
import { MANIFEST_BYTES, MANIFEST_FILE } from '../../../../shared/extension-api/manifest'
import { containsPath, samePath, type PathPlatform } from '../../../../shared/path-containment'
import { CLI_NAME } from '../../../../shared/plugins/define'
import { pathRulesFor } from '../../../platform'
import type { DevelopmentState, ExtensionProfile } from '../../../ports/extension-profile'
import type { EnvironmentFiles } from '../../../ports/environment-files'

/** Der gewählte Ordner, oder warum nicht: kein Ordner einer Erweiterung oder nicht gespeichert. */
type ChooseFolderResult = { folder: AbsolutePath } | Refused<'not-extension-folder' | 'failed'>

export interface ExtensionDevelopment {
  state(): DevelopmentState
  /** Der Entwicklungsordner. */
  folder(): AbsolutePath | undefined
  /**
   * Ob der Ordner einer Erweiterung der Entwicklungsordner ist: gleich, nicht darin. Die Teile setzt es mit den Regeln
   * von `platform` zusammen, nicht mit denen des Rechners.
   */
  covers(folder: string, ...parts: string[]): boolean
  /** Ob der Ordner der Erweiterung `id` der Entwicklungsordner ist: ohne `environment` in den Nutzerdaten. */
  coversExtension(id: string, environment?: AbsolutePath): boolean
  /** Nimmt die Wahl aus dem Ordnerdialog als Entwicklungsordner, wenn sie der Ordner einer Erweiterung ist. */
  choose(path: string): Promise<ChooseFolderResult>
}

interface Options {
  data: ExtensionProfile
  /** Liest `extension.json` im gewählten Ordner (wie der Lader, mit dem Ordner als Umgebung). */
  files: Pick<EnvironmentFiles, 'readText'>
  /** `userData/extensions`: Ordner der Erweiterungen der Nutzerdaten. */
  userFolder: AbsolutePath
  platform: PathPlatform
}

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
    const { folder } = data.development()
    return folder !== undefined && extensionShaped(folder) ? { folder } : {}
  }

  function save(folder: AbsolutePath): boolean {
    return !('reason' in data.saveDevelopment({ folder }))
  }

  const folder = (): AbsolutePath | undefined => state().folder

  function covers(path: string, ...parts: string[]): boolean {
    const root = folder()
    return root !== undefined && samePath(root, rules.join(path, ...parts), platform)
  }

  return {
    state,
    folder,
    covers,
    coversExtension: (id, environment) =>
      environment === undefined ? covers(userFolder, id) : covers(environment, '.minimap', 'extensions', id),
    async choose(path) {
      const read = v.safeParse(folderSchema, path)
      if (!read.success || !extensionShaped(read.output)) return { reason: 'not-extension-folder' }
      const chosen = read.output
      const manifest = await files.readText(chosen, childEntry(ROOT_ENTRY, MANIFEST_FILE), {
        maxBytes: MANIFEST_BYTES
      })
      if ('reason' in manifest) return { reason: 'not-extension-folder' }
      return save(chosen) ? { folder: chosen } : { reason: 'failed' }
    }
  }
}
