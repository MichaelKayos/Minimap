import { blockedRuntime, type RuntimeReport } from '../../../shared/sessions/native-runtime'
import type { Probes } from './access'
import { untilAborted } from '../../../shared/util/until-aborted'
import type { ProgramVersion } from '../../ports/agent-cli'
import { requiredFlags } from '../../../shared/cli-calls/compose'

/** Die erste Version, mit der Freigaben geprüft wurden; neuere 2.x mit denselben Optionen gelten mit (kompatibilitaet.md). */
const minimumPatch = 346

/** Profile ohne Einzelfreigabe, die die installierte CLI laut `--help` anbietet. */
export type ClaudeModes = { workspace: boolean; bypass: boolean }
export type ClaudeRuntime = RuntimeReport & { modes: ClaudeModes }
const noModes: ClaudeModes = { workspace: false, bypass: false }

/** Liest die Auswahl hinter `--permission-mode` (`choices: "a", "b"`). Ohne Liste gilt kein Modus als belegt. */
export function unattendedModes(help: string): ClaudeModes {
  const choices = /--permission-mode\b[^(]*\(choices:([^)]*)\)/.exec(help)?.[1] ?? ''
  const modes = new Set(Array.from(choices.matchAll(/"([A-Za-z]+)"/g), (match) => match[1]))
  return {
    workspace: modes.has('acceptEdits'),
    bypass: modes.has('bypassPermissions') && /--allow-dangerously-skip-permissions\b/.test(help)
  }
}

/**
 * Die Pflichtliste entsteht aus der wirksamen Zusammensetzung des Wegs mit seinen gespeicherten Abweichungen
 * (cli-aufrufe/02, 08): ein entferntes Flag wird nicht verlangt, `--safe-mode` nur, wenn der Weg ihn mit `safe-mode`
 * setzt (Q29); die werkzeuglose Prüfung dazu `--no-session-persistence`.
 */
function qualifiedFlags(help: string, sealed: boolean, print: Probes) {
  const flags = new Set(help.match(/--[A-Za-z][A-Za-z-]*/g))
  const path = sealed ? 'claude.sealed-review' : 'claude.chat'
  const needed = requiredFlags(path, print.overrides?.(path) ?? {})
  return !!needed && needed.every((name) => flags.has(name)) && help.includes('stream-json')
}

/** Der Grund der Programmsuche als Grund der Laufzeit; eine Probe, die nicht durchlief, fragt das nächste Mal neu. */
const VERSION_REASONS = {
  'program-missing': 'not-installed',
  'program-incompatible': 'incompatible',
  unsupported: 'unsupported',
  unanswered: 'unavailable'
} as const

export async function inspectClaude(
  print: Probes | undefined,
  available: () => Promise<boolean>,
  signal: AbortSignal,
  sealed = false
): Promise<RuntimeReport> {
  const { version, protocol, reason } = await probeClaude(print, available, signal, sealed)
  return { version, protocol, reason }
}

// Der lokale Test liest die Optionen; die tatsächliche Werkzeugliste und der Modus werden bei jedem init geprüft.
export async function probeClaude(
  print: Probes | undefined,
  available: () => Promise<boolean>,
  signal: AbortSignal,
  sealed = false
): Promise<ClaudeRuntime> {
  const blocked = (...args: Parameters<typeof blockedRuntime>) => ({
    ...blockedRuntime(...args),
    modes: noModes
  })
  if (!print) return blocked('not-installed')
  try {
    if (signal.aborted || !(await available())) return blocked('permission-required')
    // Beides aus der Programmsuche (cli-aufrufe/49): Bei unverändertem Programm startet dafür kein Prozess.
    // Die Probe gehört allen Wartenden; ein Abbruch beendet nur das eigene Warten (cli-aufrufe/52).
    const asked = print.programs.version('claude').catch(() => ({ reason: 'unanswered' }) as const)
    const found = await untilAborted<ProgramVersion | undefined>(asked, signal, undefined)
    if (!found) return blocked('canceled')
    if ('reason' in found) return blocked(VERSION_REASONS[found.reason], found.version)
    const { version } = found
    const [major, minor, patch] = version.split('.').map(Number)
    if (major !== 2 || !minor || (minor === 1 && Number(patch) < minimumPatch)) return blocked('incompatible', version)
    const path = sealed ? 'claude.sealed-review' : 'claude.chat'
    const help = await untilAborted(print.programs.help(path), signal, undefined)
    if (signal.aborted) return blocked('canceled')
    if (help === undefined) return blocked('unavailable', version)
    if (!qualifiedFlags(help, sealed, print)) return blocked('incompatible', version)
    return { version, protocol: 'approval', reason: null, modes: unattendedModes(help) }
  } catch {
    return blocked('unavailable')
  }
}
