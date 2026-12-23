/**
 * Die Aufrufe der Wege, die je Aufruf andere Wörter setzen (cli-aufrufe/10, Q19): Proben und Befehle der Sessions. Die
 * Vorschau zeigt je Aufruf eine eigene, echte Zeile statt der Vereinigung aller Wörter; dieselben Werte nehmen die
 * Adapter beim Start (`CLAUDE_AUTH_STATUS`, `codexProbeValues`, `agyProbeValues`). Was erst der Aufruf kennt (Session,
 * Zielordner), steht als Platzhalter.
 */
import { AGY_PROBES, agyProbeValues } from './antigravity'
import { CLAUDE_AUTH_STATUS } from './claude-runs'
import { codexProbeValues } from './codex'
import type { CallValues } from './types'

interface PathCall {
  /** Stabil je Weg; zugleich das Wort, mit dem die Oberfläche den Aufruf nennt. */
  readonly call: string
  readonly values: CallValues
}

const present = 'present'
/** Wie `placeholder` der Vorschau, ohne sie zu importieren (die Vorschau liest diese Liste). */
const placeholderOf = (id: string) => '<' + id + '>'
const session = (id: string): CallValues => ({ [id]: { value: [placeholderOf(id)] } })

export const PATH_CALLS: Readonly<Record<string, readonly PathCall[]>> = {
  'claude.probe': [
    { call: 'version', values: { version: present } },
    { call: 'help', values: { help: present } },
    { call: 'auth', values: CLAUDE_AUTH_STATUS }
  ],
  'claude.sessions': [
    { call: 'version', values: { version: present } },
    { call: 'auth', values: CLAUDE_AUTH_STATUS },
    { call: 'agents', values: { agents: present, json: present } },
    { call: 'agents-all', values: { agents: present, json: present, all: present } },
    { call: 'attach-help', values: { attach: present, help: present } },
    { call: 'attach', values: session('attach') },
    { call: 'stop', values: session('stop') },
    { call: 'remove', values: session('remove') }
  ],
  'codex.probe': [
    { call: 'version', values: codexProbeValues('version') },
    { call: 'schema', values: codexProbeValues('schema', placeholderOf('out')) },
    { call: 'chat-help', values: codexProbeValues('chat-help') },
    { call: 'terminal-help', values: codexProbeValues('terminal-help') }
  ],
  'antigravity.probe': (Object.keys(AGY_PROBES) as (keyof typeof AGY_PROBES)[]).map((call) => ({
    call,
    values: agyProbeValues(call)
  }))
}
