import { win32 } from 'node:path'
import type { LocateProgram } from '../../ports/agent-cli'
import type { ProviderInstance } from '../../ports/provider-instance'
import { launchEnvironment } from '../../../shared/cli-calls/environment'
import { terminalArgument } from '../../../shared/prompts/encode/terminal'
import type { StoredOverrides } from '../../../shared/cli-calls/types'
import type { ReadBranches } from '../../../shared/cli-calls/template'
import { codexCall } from './call'
import type { PlatformId } from '../../ports/host-platform'

type Settings = () => { enabled: boolean }
type Resolve = () => Promise<{ value: string } | { reason: 'incompatible' | 'not-installed' }>
type Direct = Extract<NonNullable<ProviderInstance['terminal']>, { strategy: 'direct' }>

/**
 * Das Programm der Codex-Terminals aus der einen Programmsuche (cli-aufrufe/07), gewählt oder gefunden. Nur eine
 * `codex.exe`: keine Batchdatei und keine Auflösung relativ zum Projekt.
 */
export function terminalProgram(locate: LocateProgram): Resolve {
  return async () => {
    const found = await locate('codex')
    if ('reason' in found) return { reason: found.reason === 'program-missing' ? 'not-installed' : 'incompatible' }
    const exe = win32.isAbsolute(found.file) && win32.basename(found.file).toLowerCase() === 'codex.exe'
    return exe ? { value: found.file } : { reason: 'incompatible' }
  }
}

/** Interaktive CLI mit der Umgebung des Systemterminals. Keine Einstellungen des nativen Servers übernehmen. */
export function codexTerminal(
  settings: Settings,
  resolve: Resolve,
  environment: () => NodeJS.ProcessEnv,
  /** Die gespeicherten Abweichungen je Weg (cli-aufrufe/08), je Start gefragt. */
  stored: StoredOverrides = () => ({}),
  /** Branch und Basis des Startordners für Vorlagenvariablen in den Zusätzen (cli-aufrufe/35, Q26). */
  branches?: ReadBranches,
  /** Das System des Starts; den direkten Start gibt es nur unter Windows (`directTerminalOn`). */
  system: PlatformId = 'win32'
): Direct {
  const disabled = { reason: 'unavailable' } as const
  async function executable() {
    if (!settings().enabled) return disabled
    const result = await resolve()
    return settings().enabled ? result : disabled
  }
  return {
    strategy: 'direct',
    async availability() {
      const result = await executable()
      return 'reason' in result ? result : { value: { models: [] } }
    },
    async launch(cwd, options, prompt = '') {
      // Der Schutzsatz aller Argument-Wege (Kodierer `terminal`, cli-aufrufe/20): Steuerzeichen entfernt,
      // Einzelwortschutz; Überlänge ist eine ungültige Eingabe.
      const argument = terminalArgument(prompt)
      if (options.model || options.effort || 'reason' in argument) return { reason: 'invalid' }
      const result = await executable()
      if ('reason' in result) return result
      // Der Prompt steht nach `--` (Katalog `codex.terminal`); ein Grund der Zusammensetzung ist eine ungültige Eingabe.
      const input = { kind: 'argument', value: argument.value } as const
      const request = { values: {}, input, overrides: stored('codex.terminal') }
      const place = { cwd, branches, probe: stored('codex.probe') }
      const plan = await codexCall('codex.terminal', result.value, request, system, place)
      if ('reason' in plan) return { reason: 'invalid' }
      const env = launchEnvironment(plan, environment())
      return { value: { file: result.value, args: [...plan.args], env, startMarker: null } }
    }
  }
}
