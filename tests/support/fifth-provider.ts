/**
 * Ein erfundener fünfter Anbieter für CLI-Aufrufe (cli-aufrufe/54): genau das, was das Rezept „Einen Agentenanbieter
 * ergänzen“ verlangt, ein Eintrag der Tabelle und seine Wege; sein Adapter steht im Test. Ein Test legt beides mit
 * `vi.mock` in die Module `providers.ts` und `catalog.ts`; alles Übrige ist echt und leitet sich daraus ab.
 */
import type { CliProvider } from '@src/shared/cli-calls/providers'
import type { CallEntry, CallPath } from '@src/shared/cli-calls/types'

export const FIFTH: CliProvider = {
  session: 'beispiel',
  program: {
    name: 'bsp',
    search: {
      files: { win32: ['bsp.exe', 'bsp.cmd'], posix: ['bsp'] },
      folders: { win32: ['%BEISPIEL_FEHLT%/bin', '~/.bsp/bin'], posix: ['~/.bsp/bin'] }
    },
    probe: 'beispiel.probe',
    help: 'help',
    version: /^bsp (\d+\.\d+\.\d+)$/,
    minVersion: '2.1'
  },
  start: 'beispiel.turn',
  aliases: [['-m', '--model']],
  modes: { entry: 'mode', freedom: { fragen: 0, frei: 1 } }
}

const entry = (id: CallEntry['label'], name: string, rest: Partial<CallEntry> = {}): CallEntry => ({
  id,
  kind: 'flag',
  name,
  label: id,
  role: 'call',
  default: 'absent',
  ...rest
})
const inherited = entry('environment', '*', { kind: 'env', role: 'protocol', default: 'present' })

const paths: readonly (Omit<CallPath, 'provider'> & { provider: 'beispiel' })[] = [
  {
    id: 'beispiel.probe',
    provider: 'beispiel',
    mode: 'run',
    knows: 'app',
    calls: [
      { call: 'version', values: { version: 'present' } },
      { call: 'help', values: { help: 'present' } }
    ],
    entries: [entry('version', '--version'), entry('help', '--help'), inherited]
  },
  {
    id: 'beispiel.turn',
    provider: 'beispiel',
    mode: 'run',
    input: 'argument',
    knows: 'session',
    calls: 'single',
    entries: [
      entry('model', '--model'),
      entry('mode', '--mode'),
      entry('prompt', '--', { role: 'protocol', takes: 'input', help: false }),
      inherited
    ],
    profiles: [
      { profile: 'read-only', entry: 'mode', role: 'protocol', value: { value: 'fragen' } },
      { profile: 'workspace', entry: 'mode', role: 'policy', value: { value: 'fragen' } }
    ],
    modes: ['fragen', 'frei'],
    unattended: { entry: 'mode', never: { frei: 'fragen' }, hidden: {} }
  }
]
export const FIFTH_PATHS = paths as unknown as readonly CallPath[]
