/**
 * Die Kürzel der laufenden Nutzer-Erweiterungen im Fenster (erweiterungen/28): was das Fenster abfängt und auslöst,
 * was die Übersicht der Kürzel zeigt und was die Liste der Erweiterungen als vergeben nennt. Es entscheidet dieselbe
 * Funktion wie im Hauptprozess (`userKeys`): der Kern zuerst, dann die frühere der Folge (Q16). Ohne Vue.
 */
import type { KeySpec } from '../../../shared/command-keys'
import type { ExtensionManifest } from '../../../shared/extension-api/manifest'
import type { HostInfo } from '../../../shared/host'
import type { Language } from '../../../shared/i18n'
import type { AddedKey } from '../../../shared/key-overview'
import { nameIn } from '../../../shared/plugins/define'
import { textIn, type UserPlugin } from '../../../shared/plugins/manifest-to-plugin'
import { userKeys, type TakenKey } from '../../../shared/plugins/user-keys'

/** Eine laufende Nutzer-Erweiterung mit ihrem Manifest, in der Folge des Registers. */
export interface RunningUser {
  readonly plugin: UserPlugin
  readonly manifest: ExtensionManifest
}

/** Ein geltendes Kürzel, das das Fenster abfängt: Befehl `own` der Erweiterung `plugin`. */
interface KeyTrigger {
  readonly plugin: string
  readonly own: string
  readonly keys: KeySpec
}

interface UserKeyParts {
  readonly triggers: readonly KeyTrigger[]
  readonly added: readonly AddedKey[]
  /** Je Erweiterung die Kürzel, die nicht gelten. */
  readonly taken: ReadonlyMap<string, readonly TakenKey[]>
}

export function userKeyParts(running: readonly RunningUser[], host: HostInfo['id'], language: Language): UserKeyParts {
  const { applied, taken } = userKeys(
    host,
    running.map(({ plugin }) => plugin)
  )
  const triggers: KeyTrigger[] = []
  const added: AddedKey[] = []
  for (const { plugin, manifest } of running)
    for (const [own, spec] of Object.entries(manifest.contributes.commands)) {
      const keys = applied.get(nameIn(plugin, own))
      if (keys === undefined || !spec.overview) continue
      triggers.push({ plugin: plugin.id, own, keys })
      const title = textIn(plugin.messages[language], spec.title) ?? { text: own, lang: 'en' as const }
      added.push({
        id: nameIn(plugin, own),
        area: spec.overview.area,
        ...(spec.overview.before !== undefined && { before: spec.overview.before }),
        title: title.text,
        lang: title.lang,
        keys
      })
    }
  return { triggers, added, taken }
}
