import { blockedRuntime, type RuntimeReport } from '../../../shared/sessions/native-runtime'
import { probePrint, type Probes } from './access'
import { CLAUDE_SAFE_MODE } from '../../../shared/cli-calls/claude'
import { requiredFlags } from '../../../shared/cli-calls/compose'

/** Die erste Version, mit der Freigaben geprüft wurden; neuere 2.x mit denselben Optionen gelten mit (kompatibilitaet.md). */
const minimumPatch = 346

/** Profile ohne Einzelfreigabe, die die installierte CLI laut `--help` anbietet. */
export type ClaudeModes = { workspace: boolean; bypass: boolean }
/**
 * `interactions`: Die CLI nennt `--allowedTools`, mit dem ein Lauf genau die Werkzeuge von
 * `minimap-interactions` erlaubt bekommt. Fehlt der Schalter, bleibt die Fähigkeit aus; der Lauf
 * startet wie ohne Server, nie mit einem weiteren Profil.
 */
export type ClaudeRuntime = RuntimeReport & { modes: ClaudeModes; interactions: boolean }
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
function qualifiedFlags(help: string, sealed: boolean, safeMode: boolean, print: Probes) {
  const flags = new Set(help.match(/--[A-Za-z][A-Za-z-]*/g))
  const path = sealed ? 'claude.sealed-review' : 'claude.chat'
  const own = print.overrides?.(path) ?? {}
  const overrides = safeMode ? { ...own, entries: { ...own.entries, ...CLAUDE_SAFE_MODE.entries } } : own
  const needed = requiredFlags(path, overrides)
  return !!needed && needed.every((name) => flags.has(name)) && help.includes('stream-json')
}

async function probe(print: Probes, signal: AbortSignal, flag: 'version' | 'help') {
  let data = ''
  const values = { [flag]: 'present' as const }
  const result = await probePrint(print, values, { deadline: Date.now() + 10000, signal }, (part) => {
    if (data.length <= 131072) data += part.slice(0, 131073)
  })
  if ('reason' in result) return result
  if (result.exitCode !== 0 || data.length > 131072) return { reason: 'incompatible' } as const
  return { value: data }
}

export async function inspectClaude(
  print: Probes | undefined,
  available: () => Promise<boolean>,
  signal: AbortSignal,
  sealed = false,
  safeMode = false
): Promise<RuntimeReport> {
  const { version, protocol, reason } = await probeClaude(print, available, signal, sealed, safeMode)
  return { version, protocol, reason }
}

// Der lokale Test liest die Optionen; die tatsächliche Werkzeugliste und der Modus werden bei jedem init geprüft.
export async function probeClaude(
  print: Probes | undefined,
  available: () => Promise<boolean>,
  signal: AbortSignal,
  sealed = false,
  safeMode = false
): Promise<ClaudeRuntime> {
  const blocked = (...args: Parameters<typeof blockedRuntime>) => ({
    ...blockedRuntime(...args),
    modes: noModes,
    interactions: false
  })
  if (!print) return blocked('not-installed')
  try {
    if (signal.aborted || !(await available())) return blocked('permission-required')
    const result = await probe(print, signal, 'version')
    if ('reason' in result) return blocked(result.reason)
    const version = /^(\d{1,5}\.\d{1,5}\.\d{1,5}) \(Claude Code\)$/.exec(result.value.trim())?.[1]
    if (!version) return blocked('incompatible')
    const [major, minor, patch] = version.split('.').map(Number)
    if (major !== 2 || !minor || (minor === 1 && Number(patch) < minimumPatch)) return blocked('incompatible', version)
    const help = await probe(print, signal, 'help')
    if ('reason' in help) return blocked(help.reason, version)
    if (!qualifiedFlags(help.value, sealed, safeMode, print)) return blocked('incompatible', version)
    const interactions = /--allowedTools\b/.test(help.value)
    return { version, protocol: 'approval', reason: null, modes: unattendedModes(help.value), interactions }
  } catch {
    return blocked('unavailable')
  }
}
