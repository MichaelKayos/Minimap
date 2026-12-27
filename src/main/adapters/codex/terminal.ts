import { homedir } from 'node:os'
import { join, posix, win32 } from 'node:path'
import type { CliCalls } from '../../ports/agent-cli'
import type { PlatformId } from '../../ports/host-platform'
import type { ProviderInstance } from '../../ports/provider-instance'
import { stopReasonOf } from '../../../shared/cli-calls/types'
import { terminalArgument } from '../../../shared/prompts/encode/terminal'
import { codexTerminalValues } from '../../../shared/cli-calls/codex'
import type { TerminalServerFor } from '../../../shared/agent-api/session-server'
import { namesMinimapUrl } from './config-files'

type Settings = () => { enabled: boolean }
type Direct = Extract<NonNullable<ProviderInstance['terminal']>, { strategy: 'direct' }>

/**
 * Nie eine Auflösung relativ zum Projekt. Unter Windows nur eine `codex.exe`, keine Batchdatei; unter macOS und Linux
 * startet jede ausführbare Datei direkt, auch der Umschalter einer Versionsverwaltung oder ein Programm mit anderem Namen.
 */
function isCodex(file: string | undefined, system: PlatformId): file is string {
  if (file === undefined) return false
  if (system !== 'win32') return posix.isAbsolute(file)
  return win32.isAbsolute(file) && win32.basename(file).toLowerCase() === 'codex.exe'
}

/**
 * Interaktive CLI: Den Aufruf des Wegs `codex.terminal` bereitet der Startdienst vor (cli-aufrufe/52), mit Programm und
 * der Umgebung des Terminals (unter macOS und Linux die der Login-Shell). Keine Einstellungen des nativen Servers
 * übernehmen: Die CLI nutzt wie von selbst `~/.codex`. `settings`: ob Codex als Anbieter an ist. `serverFor`: der
 * Server `minimap` für den Ordner (agenten-zugriff/27), nur dazu; ein eigener Eintrag mit `url` geht vor. Mit ihm bekommt
 * das Terminal ein Token mit Lauf (`agentRun`, agenten-zugriff/29).
 */
export function codexTerminal(
  settings: Settings,
  { prepare, programs }: Pick<CliCalls, 'prepare' | 'programs'>,
  system: PlatformId,
  serverFor?: TerminalServerFor
): Direct {
  const disabled = { reason: 'unavailable' } as const
  const incompatible = { reason: 'program-incompatible' } as const
  async function serverValues(cwd: string) {
    const found = serverFor?.(cwd)
    const home = process.env['CODEX_HOME'] || join(homedir(), '.codex')
    return found && !(await namesMinimapUrl(cwd, home)) ? codexTerminalValues(found.server, found.door, cwd) : undefined
  }
  return {
    strategy: 'direct',
    async availability() {
      if (!settings().enabled) return disabled
      const found = await programs.locate('codex')
      if (!settings().enabled) return disabled
      if ('reason' in found) return { reason: stopReasonOf(found.reason) }
      return isCodex(found.file, system) ? { value: { models: [] } } : incompatible
    },
    async launch(cwd, options, prompt = '', worktree) {
      // Der Schutzsatz aller Argument-Wege (Kodierer `terminal`, cli-aufrufe/20): Steuerzeichen entfernt,
      // Einzelwortschutz; Überlänge heißt `too-large` (P6).
      const argument = terminalArgument(prompt)
      if (options.model || options.effort) return { reason: 'invalid' }
      if ('reason' in argument) return { reason: argument.reason === 'too-large' ? 'too-large' : 'invalid' }
      if (!settings().enabled) return disabled
      // Der Prompt steht nach `--` (Katalog `codex.terminal`).
      const input = { kind: 'argument', value: argument.value } as const
      const values = await serverValues(cwd)
      const plan = await prepare('codex.terminal', { values: values ?? {}, input, ...(worktree && { worktree }) }, cwd)
      if (!settings().enabled) return disabled
      if ('reason' in plan) return { reason: stopReasonOf(plan.reason) }
      if (!isCodex(plan.program, system)) return incompatible
      const command = { file: plan.program, args: [...plan.args], env: { ...plan.environment }, startMarker: null }
      return { value: { ...command, ...(values && { agentRun: 'codex' as const }) } }
    }
  }
}
