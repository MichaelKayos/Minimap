import * as v from 'valibot'
import { isDeepStrictEqual } from 'node:util'
import type { ProviderProfile } from '../ports/provider-profile'
import {
  executableFile,
  globalPreferences,
  sameTarget,
  targets,
  type SavePreferences,
  type executableReply,
  type preferencesReply
} from '../../shared/provider-settings'
import type { ProviderTarget } from '../../shared/sessions/provider-target'
import type { ProviderUse } from '../../shared/sessions/provider-policy'
import type { AbsolutePath } from '../../shared/brands'

type Defaults = v.InferOutput<typeof globalPreferences>
type Reply = v.InferOutput<typeof preferencesReply>
type Located = { file: string } | { reason: 'program-missing' | 'program-incompatible' }
/**
 * Das Programm von Codex aus der einen Programmsuche (`ProgramLookup` im Startdienst, cli-aufrufe/07): Der gewählte
 * Pfad steht in `cli-calls.json` (`programs.codex`), nicht mehr hier (`file` in `provider-settings.json`). Wählen und
 * Zurücksetzen gehen nur über `cliCalls.program`; hier wird nur gelesen und gesucht.
 */
export interface CodexProgram {
  chosen(): string | undefined
  locate(): Promise<Located>
}
const storage = { reason: 'storage' } as const
const invalid = { reason: 'invalid-options' } as const
function permitted(settings: Defaults, target: Pick<ProviderUse, 'instanceId' | 'kind'>) {
  if (settings.disabled.some((id) => id === target.instanceId)) return false
  return target.kind !== 'terminal' || target.instanceId !== targets.direct.instanceId || settings.direct
}
export function createProviderPreferences(
  data: ProviderProfile,
  fallback: () => ProviderTarget,
  registered: () => ProviderTarget[],
  program?: CodexProgram
) {
  const known = (target: ProviderTarget) => registered().some((item) => sameTarget(item, target))
  const current = () => data.defaults(fallback)
  function get(root: AbsolutePath): Reply {
    const value = data.load(root, fallback)
    // Das Programm von Codex steht in `cli-calls.json` (cli-aufrufe/07), nicht mehr in `provider-settings.json`.
    return value ? { value: { ...value, file: program?.chosen() ?? null } } : storage
  }
  function validTargets({ primary, folder, direct }: SavePreferences) {
    if (!known(primary) || (folder && !known(folder))) return false
    return direct || ![primary, folder].some((target) => target && sameTarget(target, targets.direct))
  }
  function save(root: AbsolutePath, input: SavePreferences): Reply {
    const previous = get(root)
    if ('reason' in previous) return previous
    // Dateiwahl und letzte Auswahl werden separat gespeichert und hier nie überschrieben.
    const { file: _file, last: _last, ...baseline } = previous.value
    const { confirm, expected } = input
    if (!isDeepStrictEqual(expected, baseline)) return { reason: 'stale' }
    if (!validTargets(input)) return invalid
    const disables =
      input.disabled.some((id) => !previous.value.disabled.includes(id)) || (!input.direct && previous.value.direct)
    if (disables && !confirm) return { reason: 'confirm-disable' }
    return data.save(root, input) ?? get(root)
  }
  function remember(root: AbsolutePath, target: ProviderTarget): Reply {
    const settings = get(root)
    if ('reason' in settings || !settings.value.remember) return settings
    if (!known(target) || !permitted(settings.value, target)) return invalid
    return data.remember(root, target) ?? get(root)
  }
  function active(instanceId: string) {
    const settings = current()
    return !!settings && !settings.disabled.some((id) => id === instanceId)
  }
  function enabled(use: ProviderUse) {
    const settings = current()
    return !!settings && permitted(settings, use)
  }
  function codexTerminal(): { enabled: boolean } {
    return { enabled: enabled(targets.direct) }
  }
  function reply(result: Located): v.InferOutput<typeof executableReply> {
    if ('file' in result) return v.is(executableFile, result.file) ? { value: result.file } : { reason: 'incompatible' }
    return { reason: result.reason === 'program-missing' ? 'not-installed' : 'incompatible' }
  }
  /** „Installation prüfen“ für Codex im Terminal: sucht das Programm. Wählen und Zurücksetzen: `cliCalls.program`. */
  async function executable(): Promise<v.InferOutput<typeof executableReply>> {
    try {
      if (!data.defaults(fallback)) return storage
      if (!program) return { reason: 'unavailable' }
      return reply(await program.locate())
    } catch {
      return { reason: 'unavailable' }
    }
  }
  return { get, save, remember, enabled, active, codexTerminal, executable, registered }
}
export type ProviderPreferencesPort = ReturnType<typeof createProviderPreferences>
