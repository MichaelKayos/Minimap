import { blockedRuntime, type RuntimeReport } from '../../../shared/sessions/native-runtime'
import { isolated, type Print } from './access'

const required = [
  '--print',
  '--safe-mode',
  '--restricted',
  '--setting-sources',
  '--settings',
  '--strict-mcp-config',
  '--mcp-config',
  '--disable-slash-commands',
  '--tools',
  '--disallowedTools',
  '--no-chrome',
  '--permission-mode',
  '--permission-prompt-tool',
  '--include-partial-messages',
  '--input-format',
  '--output-format',
  '--verbose',
  '--model',
  '--effort',
  '--resume',
  '--session-id'
]
/** Die erste Version, mit der Freigaben geprüft wurden; neuere 2.x mit denselben Optionen gelten mit (kompatibilitaet.md). */
const minimumPatch = 346

/** Profile ohne Einzelfreigabe, die die installierte CLI laut `--help` anbietet. */
export type ClaudeModes = { workspace: boolean; bypass: boolean }
/**
 * `interactions`: Die CLI nennt `--allowedTools`, mit dem ein Lauf genau die acht Werkzeuge von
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

function qualifiedFlags(help: string) {
  const flags = new Set(help.match(/--[A-Za-z][A-Za-z-]*/g))
  return required.every((name) => flags.has(name)) && help.includes('stream-json')
}

async function probe(print: Print, signal: AbortSignal, flag: '--version' | '--help') {
  let data = ''
  const result = await print([...isolated, flag], { deadline: Date.now() + 10000, stdin: '', signal }, (part) => {
    if (data.length <= 131072) data += part.slice(0, 131073)
  })
  if ('reason' in result) return result
  if (result.exitCode !== 0 || data.length > 131072) return { reason: 'incompatible' } as const
  return { value: data }
}

/** Was die werkzeuglose Prüfung zusätzlich zu `required` braucht. */
const sealedFlags = ['--no-session-persistence', '--tools', '--setting-sources', '--strict-mcp-config', '--restricted']

// Die werkzeuglose Prüfung gilt für dieselben Versionen wie Sitzungen; `--help` muss ihre Optionen nennen.
function supportsSealedReview(help: string) {
  const flags = new Set(help.match(/--[A-Za-z][A-Za-z-]*/g))
  return sealedFlags.every((name) => flags.has(name))
}

export async function inspectClaude(
  print: Print | undefined,
  available: () => Promise<boolean>,
  signal: AbortSignal,
  sealed = false
): Promise<RuntimeReport> {
  const { version, protocol, reason } = await probeClaude(print, available, signal, sealed)
  return { version, protocol, reason }
}

// Der lokale Test liest die Optionen; die tatsächliche Werkzeugliste und der Modus werden bei jedem init geprüft.
export async function probeClaude(
  print: Print | undefined,
  available: () => Promise<boolean>,
  signal: AbortSignal,
  sealed = false
): Promise<ClaudeRuntime> {
  const blocked = (...args: Parameters<typeof blockedRuntime>) => ({
    ...blockedRuntime(...args),
    modes: noModes,
    interactions: false
  })
  if (!print) return blocked('not-installed')
  try {
    if (signal.aborted || !(await available())) return blocked('permission-required')
    const result = await probe(print, signal, '--version')
    if ('reason' in result) return blocked(result.reason)
    const version = /^(\d{1,5}\.\d{1,5}\.\d{1,5}) \(Claude Code\)$/.exec(result.value.trim())?.[1]
    if (!version) return blocked('incompatible')
    const [major, minor, patch] = version.split('.').map(Number)
    if (major !== 2 || !minor || (minor === 1 && Number(patch) < minimumPatch)) return blocked('incompatible', version)
    const help = await probe(print, signal, '--help')
    if ('reason' in help) return blocked(help.reason, version)
    if (sealed && !supportsSealedReview(help.value)) return blocked('incompatible', version)
    if (!qualifiedFlags(help.value)) return blocked('incompatible', version)
    const interactions = /--allowedTools\b/.test(help.value)
    return { version, protocol: 'approval', reason: null, modes: unattendedModes(help.value), interactions }
  } catch {
    return blocked('unavailable')
  }
}
