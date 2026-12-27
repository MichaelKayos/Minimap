/**
 * Die Aufrufwege von Antigravity (`agy`, Anbieter Gemini) im Katalog (cli-aufrufe/05, ADR 0045): der Agenten-Turn ohne
 * Terminal (`antigravity.turn`), die Proben (`antigravity.probe`, dazu `--help`, Q9), das Terminal
 * (`antigravity.terminal`) und das Kontingent (`antigravity.quota`), Argument für Argument aufgezeichnet
 * (`fixtures/cli-aufrufe/antigravity-*`). `agy` erbt die ganze Umgebung des Prozesses; was zum Terminal dazukommt
 * (Worktree, Endpunkt, Token je Session), legt der PTY-Port darüber.
 */
import type { TurnInput } from '../agent-provider'
import { MCP_PORT_VARIABLE, MCP_TOKEN_VARIABLE } from '../mcp/endpoint'
import type { Refused } from '../file-problem'
import type { ComposedInput } from '../prompts/compose'
import { antigravityInteractive } from '../prompts/encode/antigravity'
import type { PromptReason } from '../prompts/reasons'
import type { StartInput } from '../sessions/provider-io'
import { ANTIGRAVITY_MODES, ANTIGRAVITY_PROFILES } from './profiles'
import type { CallEntry, CallPath, CallValues, PerCall } from './types'

type Label = CallEntry['label']

const entry = (
  id: Label,
  kind: CallEntry['kind'],
  name: string,
  rest: Omit<CallEntry, 'id' | 'kind' | 'name' | 'label'>
) => ({ id, kind, name, label: id, ...rest }) as const satisfies CallEntry

/** Ein Wert, den Minimap je Aufruf setzt (Modell, Modus, Effort, Session). */
const perCallFlag = (id: Label, name: string) => entry(id, 'flag', name, { role: 'call', default: 'absent' })

/** Die ganze Umgebung des Prozesses; keine Allowlist. */
const inherited = entry('environment', 'env', '*', { role: 'protocol', default: 'present' })

const turnEntries: readonly CallEntry[] = [
  entry('output-format', 'flag', '--output-format', { role: 'protocol', default: { value: 'stream-json' } }),
  entry('disable-slash-commands', 'flag', '--disable-slash-commands', {
    role: 'policy',
    loosens: false,
    default: 'present'
  }),
  entry('json-schema', 'flag', '--json-schema', { role: 'protocol', default: 'absent', joined: true, takes: 'schema' }),
  perCallFlag('mode', '--mode'),
  entry('print-timeout', 'flag', '--print-timeout', { role: 'protocol', default: 'absent', perCall: true }),
  perCallFlag('model', '--model'),
  perCallFlag('effort', '--effort'),
  perCallFlag('resume', '--resume'),
  // Der Prompt als Wert des Flags, nie `--print --output-format`.
  entry('print', 'flag', '--print', { role: 'protocol', default: 'absent', joined: true, takes: 'input' }),
  inherited,
  // Der MCP-Endpunkt für Turns ohne Terminal (mcp-server/03, Q9).
  entry('mcp-token', 'env', MCP_TOKEN_VARIABLE, { role: 'protocol', default: 'absent', secret: true }),
  entry('mcp-port', 'env', MCP_PORT_VARIABLE, { role: 'protocol', default: 'absent' })
]

const terminalEntries: readonly CallEntry[] = [
  perCallFlag('model', '--model'),
  perCallFlag('mode', '--mode'),
  perCallFlag('effort', '--effort'),
  perCallFlag('resume', '--resume'),
  entry('prompt', 'flag', '-i', { role: 'protocol', default: 'absent', takes: 'input' }),
  inherited
]

/** Unterbefehle ohne Flag in `--help`; die Wörter je Probe stehen in `AGY_PROBES`. */
const command = (role: CallEntry['role'], words?: readonly string[]) =>
  entry('command', 'argument', 'command', { role, default: words ? { value: words } : 'absent', help: false })

/** Die Proben von `agy`: nur lesende Befehle; `help` ist die Probe `agy --help` (Q9). */
export const AGY_PROBES = {
  auth: ['login', '--status'],
  models: ['models'],
  version: ['--version'],
  help: ['--help'],
  conversations: ['conversations', 'list', '--limit', '0'],
  'conversations-probe': ['conversations', 'list', '--limit', '1']
} as const satisfies Record<string, readonly string[]>

export const agyProbeValues = (probe: keyof typeof AGY_PROBES): CallValues => ({
  command: { value: AGY_PROBES[probe] }
})

export const ANTIGRAVITY_PATHS: readonly CallPath[] = [
  {
    id: 'antigravity.turn',
    provider: 'antigravity',
    mode: 'pipe',
    input: 'argument',
    knows: 'session',
    calls: 'single',
    entries: turnEntries,
    profiles: ANTIGRAVITY_PROFILES,
    modes: ANTIGRAVITY_MODES
  },
  {
    id: 'antigravity.probe',
    provider: 'antigravity',
    mode: 'run',
    knows: 'app',
    calls: (Object.keys(AGY_PROBES) as (keyof typeof AGY_PROBES)[]).map((call) => ({
      call,
      values: agyProbeValues(call)
    })),
    unchecked: true,
    entries: [command('call'), inherited]
  },
  {
    id: 'antigravity.terminal',
    provider: 'antigravity',
    mode: 'terminal',
    input: 'argument',
    knows: 'session',
    calls: 'single',
    entries: terminalEntries,
    profiles: ANTIGRAVITY_PROFILES,
    modes: ANTIGRAVITY_MODES
  },
  {
    id: 'antigravity.quota',
    provider: 'antigravity',
    mode: 'run',
    knows: 'app',
    calls: 'single',
    entries: [command('protocol', ['usage', '--json']), inherited]
  }
]

/**
 * Die Werte je Turn; `--print-timeout` ist die verbleibende Zeit bis zur Frist, aufgerundet, mindestens 1 s. Den Modus
 * setzt das Profil (`ANTIGRAVITY_PROFILES`, cli-aufrufe/28).
 */
export function antigravityTurnValues(
  turn: Pick<TurnInput, 'model' | 'effort' | 'session' | 'deadline'>,
  now: number
): CallValues {
  const seconds = Math.max(1, Math.ceil((turn.deadline - now) / 1000))
  return {
    'print-timeout': { value: `${seconds}s` },
    ...(turn.model && { model: { value: turn.model } }),
    ...(turn.effort && { effort: { value: turn.effort } }),
    ...(turn.session.kind === 'resume' && { resume: { value: turn.session.id } })
  }
}

/**
 * Werte und Profil für den Start im Terminal; ein Modell aus Leerzeichen zählt nicht. Den Modus setzt das Profil über
 * die Abbildung des Wegs mit ihren Abweichungen (cli-aufrufe/31, Q16).
 */
export function antigravityTerminalCall({
  model,
  profile,
  effort
}: Pick<StartInput, 'model' | 'profile' | 'effort'>): Pick<PerCall, 'values' | 'profile'> {
  const trimmed = model?.trim()
  const values = {
    ...(trimmed && { model: { value: trimmed } }),
    ...(effort && { effort: { value: effort } })
  } satisfies CallValues
  return { values, ...(profile && { profile: { id: profile } }) }
}

/**
 * Der Prompt des Terminals als `-i`, geformt vom Kodierer `antigravity` (cli-aufrufe/20): Steuerzeichen entfernt,
 * Einzelwortschutz, ein Strich am Anfang mit Leerzeichen davor. Nur aus Leerraum ist er leer, dann entfällt `-i`;
 * Überlänge ist `too-large`, dann startet nichts.
 */
export function antigravityTerminalInput(prompt: string | undefined): ComposedInput | Refused<PromptReason> {
  const value = antigravityInteractive(prompt ?? '')
  return 'reason' in value ? value : { kind: 'argument', value: value.value }
}
