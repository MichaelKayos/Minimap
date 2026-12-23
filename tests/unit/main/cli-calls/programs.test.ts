import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createProgramLookup } from '@src/main/cli-calls'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import type { AgentPrograms } from '@src/main/ports/agent-cli'
import type { ProgramProvider } from '@src/shared/cli-calls/overrides'
import { failingAppData } from '@tests/fakes/app-data'

const FIXTURES = join(import.meta.dirname, '../../../../fixtures/cli-aufrufe/cli-calls-json')
const legacy = 'C:\\Users\\alice\\AppData\\Roaming\\npm\\codex.exe'

let folder: string
let data: AppData
const log = { info: vi.fn(), warn: vi.fn() }

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-cli-calls-'))
  data = createAppData((file) => join(folder, file))
  log.info.mockClear()
  log.warn.mockClear()
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const fixture = (name: string, file: string = APP_FILES.cliCalls) =>
  copyFileSync(join(FIXTURES, name), join(folder, file))
const stored = (file: string = APP_FILES.cliCalls) => JSON.parse(readFileSync(join(folder, file), 'utf8')) as unknown

/** Programme mit ihrer Ausgabe von `--version`; `auto` ist, was die automatische Suche je Anbieter findet. */
function programs(
  installed: Record<string, string> = {},
  auto: Partial<Record<ProgramProvider, string>> = {}
): AgentPrograms & { find: ReturnType<typeof vi.fn>; version: ReturnType<typeof vi.fn> } {
  return {
    find: vi.fn(async (provider: ProgramProvider, chosen?: string) => {
      const file = chosen ?? auto[provider]
      return file ? { file } : undefined
    }),
    version: vi.fn(async (_provider: ProgramProvider, file: string) => installed[file]),
    identity: async (file: string) => (file in installed ? file + '#1' : undefined)
  }
}

const lookup = (search: AgentPrograms = programs(), appData: AppData = data) =>
  createProgramLookup({ files: jsonCallFiles(appData), programs: search, log })

describe('Programmsuche je Anbieter (cli-aufrufe/07)', () => {
  it('fehlende Datei: automatische Suche je Anbieter, ohne Prüfung der Version', async () => {
    const search = programs({}, { claude: '/usr/bin/claude', antigravity: '/opt/agy' })
    const found = lookup(search)
    expect(await found.locate('claude')).toEqual({ file: '/usr/bin/claude' })
    expect(await found.locate('antigravity')).toEqual({ file: '/opt/agy' })
    expect(await found.locate('codex')).toEqual({ reason: 'program-missing' })
    expect(search.version).not.toHaveBeenCalled()
    expect(log.info).not.toHaveBeenCalled()
  })

  it('kaputte Datei: automatisch und cli-calls.invalid; Wählen sichert sie und schreibt neu', async () => {
    fixture('kaputt.json')
    const found = lookup(programs({ '/opt/codex': 'codex-cli 0.175.0' }, { codex: '/auto/codex' }))
    expect(await found.locate('codex')).toEqual({ file: '/auto/codex' })
    expect(log.info).toHaveBeenCalledWith('cli-calls.invalid', { reason: 'corrupt' })
    expect(await found.choose('codex', '/opt/codex')).toEqual({ file: '/opt/codex' })
    expect(readdirSync(folder).some((name) => name.startsWith('cli-calls.json.corrupt-'))).toBe(true)
    expect(await found.locate('codex')).toEqual({ file: '/opt/codex' })
  })

  it('Datei einer neueren Fassung: automatisch, cli-calls.invalid, und nichts wird geschrieben', async () => {
    fixture('neuer.json')
    const found = lookup(programs({ '/opt/codex': 'codex-cli 0.175.0' }, { codex: '/auto/codex' }))
    expect(await found.locate('codex')).toEqual({ file: '/auto/codex' })
    expect(log.info).toHaveBeenCalledWith('cli-calls.invalid', { reason: 'unsupported-version' })
    expect(await found.choose('codex', '/opt/codex')).toEqual({ reason: 'unsaved' })
    expect(stored()).toMatchObject({ version: 99, programs: { codex: '/aus/neuerer/fassung/codex' } })
  })

  it('ein ungültiger Pfad fällt auf die Suche, ohne Pfad im Protokoll; der Rest wirkt', async () => {
    fixture('gemischt.json')
    const found = lookup(programs({ '/opt/agy/bin/agy': '1.4.2' }, { claude: '/usr/bin/claude' }))
    expect(await found.locate('claude')).toEqual({ file: '/usr/bin/claude' })
    expect(await found.locate('antigravity')).toEqual({ file: '/opt/agy/bin/agy' })
    expect(log.info.mock.calls).toEqual([
      ['cli-calls.invalid', { provider: 'claude', reason: 'shape' }],
      ['cli-calls.invalid', { reason: 'unknown-program' }]
    ])
  })

  it('nicht lesbare Datei: automatisch ohne cli-calls.invalid, Wählen meldet unsaved', async () => {
    const search = programs({ '/opt/codex': 'codex-cli 0.175.0' }, { codex: '/auto/codex' })
    const found = lookup(search, failingAppData({ read: new Error('EIO'), write: new Error('EIO') }))
    expect(await found.locate('codex')).toEqual({ file: '/auto/codex' })
    expect(log.warn).toHaveBeenCalledWith('cli-calls.read', { reason: 'io' })
    expect(await found.choose('codex', '/opt/codex')).toEqual({ reason: 'unsaved' })
  })
})

describe('Gewählter Pfad je Anbieter', () => {
  it('überspringt die Suche, wird mit Version geprüft und gespeichert; Zurücksetzen sucht wieder', async () => {
    const search = programs({ '/opt/claude': '2.1.346 (Claude Code)' }, { claude: '/usr/bin/claude' })
    const found = lookup(search)
    expect(await found.choose('claude', '/opt/claude')).toEqual({ file: '/opt/claude' })
    expect(stored()).toEqual({ version: 1, programs: { claude: '/opt/claude' } })
    expect(found.chosen('claude')).toBe('/opt/claude')
    expect(await found.locate('claude')).toEqual({ file: '/opt/claude' })
    expect(search.find).toHaveBeenLastCalledWith('claude', '/opt/claude')
    expect(await found.reset('claude')).toEqual({ saved: true })
    expect(found.chosen('claude')).toBeUndefined()
    expect(await found.locate('claude')).toEqual({ file: '/usr/bin/claude' })
    expect(search.find).toHaveBeenLastCalledWith('claude')
  })

  it('ein unpassendes Programm ergibt program-incompatible und wird nicht gespeichert', async () => {
    const found = lookup(programs({ '/opt/node': 'v22.1.0', '/opt/codex': 'codex-cli 0.120.0' }))
    expect(await found.choose('claude', '/opt/node')).toEqual({ reason: 'program-incompatible' })
    expect(await found.choose('codex', '/opt/codex')).toEqual({ reason: 'program-incompatible' })
    expect(await found.choose('codex', 'relativ/codex')).toEqual({ reason: 'program-incompatible' })
    expect(found.chosen('codex')).toBeUndefined()
  })

  it('ein fehlendes Programm ergibt program-missing, beim Wählen wie danach', async () => {
    const installed: Record<string, string> = { '/opt/agy': '1.4.2' }
    const found = lookup(programs(installed))
    expect(await found.choose('antigravity', '/nirgends/agy')).toEqual({ reason: 'program-missing' })
    expect(await found.choose('antigravity', '/opt/agy')).toEqual({ file: '/opt/agy' })
    delete installed['/opt/agy']
    expect(await found.locate('antigravity')).toEqual({ reason: 'program-missing' })
  })

  it('fragt nach einem Lauf ohne Ausgabe neu, statt das Programm für die Sitzung zu sperren', async () => {
    const installed: Record<string, string> = { '/opt/claude': '2.1.346 (Claude Code)' }
    const search = programs(installed)
    const found = lookup(search)
    await found.choose('claude', '/opt/claude')
    search.version.mockResolvedValueOnce(undefined)
    const fresh = lookup(search)
    expect(await fresh.locate('claude')).toEqual({ reason: 'program-incompatible' })
    expect(await fresh.locate('claude')).toEqual({ file: '/opt/claude' })
  })

  it('prüft die Version je Stand der Datei nur einmal', async () => {
    const search = programs({ '/opt/claude': '2.1.346 (Claude Code)' })
    const found = lookup(search)
    await found.choose('claude', '/opt/claude')
    await found.locate('claude')
    await found.locate('claude')
    expect(search.version).toHaveBeenCalledTimes(1)
  })
})

describe('Migration des Pfads der Codex-Terminals', () => {
  it('liest die Datei von heute: der Pfad bleibt als programs.codex, nach Zurücksetzen automatisch', async () => {
    fixture('provider-settings-2026-12.json', APP_FILES.providerSettings)
    const found = lookup(programs({ [legacy]: 'codex-cli 0.175.0' }, { codex: '/auto/codex' }))
    expect(found.chosen('codex')).toBe(legacy)
    expect(await found.locate('codex')).toEqual({ file: legacy })
    expect(stored()).toEqual({ version: 1, programs: { codex: legacy } })
    expect(stored(APP_FILES.providerSettings)).not.toHaveProperty('file')
    expect(stored(APP_FILES.providerSettings)).toHaveProperty('defaults.direct', true)
    expect(await found.reset('codex')).toEqual({ saved: true })
    expect(await lookup(programs({}, { codex: '/auto/codex' })).locate('codex')).toEqual({ file: '/auto/codex' })
  })

  it('bei einer neueren cli-calls.json bleibt der alte Schlüssel und wirkt weiter', async () => {
    fixture('neuer.json')
    fixture('provider-settings-2026-12.json', APP_FILES.providerSettings)
    const found = lookup(programs({ [legacy]: 'codex-cli 0.175.0' }))
    expect(await found.locate('codex')).toEqual({ file: legacy })
    expect(stored(APP_FILES.providerSettings)).toHaveProperty('file', legacy)
    expect(stored()).toMatchObject({ version: 99 })
  })
})

describe('Version und Hilfe für den Teil „Aufruf“ (cli-aufrufe/10)', () => {
  it('nennt die Version des gefundenen Programms, je Stand der Datei einmal gefragt', async () => {
    const search = programs({ '/usr/bin/claude': '2.1.352 (Claude Code)\n' }, { claude: '/usr/bin/claude' })
    const found = lookup(search)
    expect(await found.version('claude')).toBe('2.1.352')
    expect(await found.version('claude')).toBe('2.1.352')
    expect(search.version).toHaveBeenCalledTimes(1)
  })

  it('ohne Programm oder lesbare Version keine Version', async () => {
    expect(await lookup(programs()).version('codex')).toBeUndefined()
    const found = lookup(programs({ '/opt/agy': 'kaputt' }, { antigravity: '/opt/agy' }))
    expect(await found.version('antigravity')).toBeUndefined()
  })

  it('fragt die Hilfe je Weg beim Programm seines Anbieters, merkt sie und nimmt keine Ausgabe ohne Flag', async () => {
    const search = programs({ '/opt/codex': 'codex-cli 0.178.0' }, { codex: '/opt/codex' })
    const help = vi.fn(async (_provider: ProgramProvider, _file: string, path: string) =>
      path === 'codex.terminal' ? 'kein Flag' : 'Options:\n  --listen <url>\n'
    )
    const found = lookup({ ...search, help })
    expect(await found.help('codex.chat')).toContain('--listen')
    expect(await found.help('codex.chat')).toContain('--listen')
    expect(help).toHaveBeenCalledTimes(1)
    expect(help).toHaveBeenCalledWith('codex', '/opt/codex', 'codex.chat', {})
    expect(await found.help('codex.terminal')).toBeUndefined()
    expect(await found.help('minimap.inbox')).toBeUndefined()
    expect(await lookup(programs()).help('claude.chat')).toBeUndefined()
  })
})
