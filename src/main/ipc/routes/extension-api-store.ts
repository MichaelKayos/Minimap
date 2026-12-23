/** Einstellungen im Projekt gehören dem Dateiport. Persönliche Werte kommen aus dem Profil. */
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../../shared/brands'
import { asObject } from '../../../shared/util/as-object'
import type { ExtensionProfile } from '../../ports/extension-profile'
import type { EnvironmentFiles } from '../../ports/environment-files'
type Value = boolean | number | string
const folderFolder = childEntry(ROOT_ENTRY, '.minimap', 'extension-settings')

/** JSON-Text als Objekt; alles andere als leeres. */
function parsed(text: string | undefined): Record<string, unknown> {
  if (text === undefined) return {}
  try {
    return asObject(JSON.parse(text))
  } catch {
    return {}
  }
}

export function extensionStore({
  extensionProfile,
  files
}: {
  extensionProfile: ExtensionProfile
  files: EnvironmentFiles
}) {
  const folderEntry = (id: string) => childEntry(folderFolder, `${id}.json`)

  async function folderSettings(environment: AbsolutePath, id: string): Promise<Record<string, unknown>> {
    const entry = folderEntry(id)
    const read = entry && (await files.readText(environment, entry))
    return read && !('reason' in read) ? parsed(read.text) : {}
  }

  /** Setzt einen Schlüssel der Datei des Ordners; fehlt `.minimap/extension-settings/`, legt es ihn an. */
  async function writeFolder(environment: AbsolutePath, id: string, key: string, value: Value) {
    const entry = folderEntry(id)
    if (!entry) return { reason: 'outside' } as const
    const change = (text: string | undefined) => `${JSON.stringify({ ...parsed(text), [key]: value }, null, 2)}\n`
    const write = () => files.update(environment, entry, change, { create: true })
    let result = await write()
    if ('reason' in result && result.reason === 'missing') {
      await files.makeFolder(environment, folderFolder, { parents: true })
      result = await write()
    }
    return 'reason' in result ? { reason: result.reason } : ({ saved: true } as const)
  }

  return {
    settings: async (id: string, environment: AbsolutePath | undefined | false) => ({
      app: extensionProfile.settings(id),
      folder: environment ? await folderSettings(environment, id) : {}
    }),
    setAppSetting: extensionProfile.setSetting,
    setFolderSetting: writeFolder,
    loadData: extensionProfile.loadData,
    saveData: extensionProfile.saveData
  }
}
