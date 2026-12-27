/**
 * Der Standard der Designsysteme (design-systems/03, D3): `default` in der
 * eingecheckten `.minimap/studio/design-systems.json`. Gelesen nachsichtig,
 * geschrieben nur hier im Hauptprozess, immer gegen den gelesenen Stand (S2):
 * `expect: { version }`, oder `'absent'`, solange es die Datei nicht gab. Ein
 * fremder Stand wird nie überschrieben (`changed`, `exists`), eine neuere
 * Fassung nie geschrieben.
 */
import { childEntry, type AbsolutePath } from '../../shared/brands'
import type { SetDefaultResult } from '../../shared/contract/studio-design-systems'
import { readSettingsText, settingsWithDefault } from '../../shared/studio/design-system-files'
import type { DesignSystemsSnapshot } from '../../shared/studio/design-systems-model'
import type { PatchReason } from '../../shared/studio/prototype-file'
import type { EnvironmentFiles } from '../ports/environment-files'
import { DESIGN_SYSTEMS_FOLDER } from './design-systems-read'
import { STUDIO_FOLDER } from '../../shared/studio/folder'

/** Die Projekteinstellung, relativ zur Umgebung. */
export const DESIGN_SETTINGS_FILE = childEntry(STUDIO_FOLDER, 'design-systems.json')

type SettingsShown = Pick<DesignSystemsSnapshot, 'default' | 'settingsVersion' | 'settingsProblem'>

/** Der Standard und der Stand der Datei; fällt sie aus, gilt keiner als gesetzt. */
export async function readDesignSettings(
  files: Pick<EnvironmentFiles, 'readText'>,
  environment: AbsolutePath
): Promise<SettingsShown> {
  const read = await files.readText(environment, DESIGN_SETTINGS_FILE, { maxBytes: 64_000 })
  if ('reason' in read) {
    return read.reason === 'missing'
      ? { default: null, settingsVersion: null }
      : { default: null, settingsVersion: null, settingsProblem: 'invalid-format' }
  }
  const parsed = readSettingsText(read.text)
  if ('reason' in parsed) return { default: null, settingsVersion: read.version, settingsProblem: parsed.reason }
  if (parsed.kind === 'newer')
    return { default: parsed.value.default ?? null, settingsVersion: read.version, settingsProblem: 'newer-version' }
  return { default: parsed.value.default, settingsVersion: read.version }
}

/**
 * Setzt `id` als Standard, nur wenn die Datei noch den Stand `version` hat
 * (`null`: Es gab sie nicht). Das Designsystem muss als Ordner da sein, sonst `gone`.
 */
export async function setDefaultDesignSystem(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string,
  version: string | null
): Promise<SetDefaultResult> {
  const folder = childEntry(DESIGN_SYSTEMS_FOLDER, id)
  if (!folder || (await files.kind(environment, folder)) !== 'folder') return { reason: 'gone' }
  const why: { reason?: PatchReason } = {}
  const change = (text: string | undefined): string | undefined => {
    const next = settingsWithDefault(text, id)
    if ('reason' in next) {
      why.reason = next.reason
      return undefined
    }
    return next.text
  }
  const result =
    version === null
      ? await files.update(environment, DESIGN_SETTINGS_FILE, change, { expect: 'absent' })
      : await files.update(environment, DESIGN_SETTINGS_FILE, change, { expect: { version } })
  if (why.reason) return { reason: why.reason }
  if ('reason' in result) return result
  return { ok: true, version: result.version }
}
