import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createCliCallStore, createProgramLookup } from '@src/main/cli-calls'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import type { AgentPrograms } from '@src/main/ports/agent-cli'
import type { ProgramProvider } from '@src/shared/cli-calls/providers'
import type { PathOverrides } from '@src/shared/cli-calls/types'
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
    find: vi.fn(async (provider: ProgramProvider) => {
      const file = auto[provider]
      return file ? { file } : undefined
    }),
    version: vi.fn(async (_provider: ProgramProvider, file: string) => installed[file]),
    help: async () => undefined,
    identity: async (file: string) => (file in installed ? file + '#1' : undefined)
  }
}

/** Der Stand und der alte Schlüssel aus den Dateien von `appData`. */
function filesOf(appData: AppData) {
  const { cliCalls, legacyCodex } = jsonCallFiles(appData)
  return { store: createCliCallStore(cliCalls, log), legacyCodex }
}

const lookup = (search: AgentPrograms = programs(), appData: AppData = data) =>
  createProgramLookup({ ...filesOf(appData), programs: search })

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
    const found = lookup(search, failingAppData({ read: 'io', write: 'io' }))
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
    expect(search.find).not.toHaveBeenCalled()
    // „Erneut prüfen“ liest die Umgebung der Login-Shell neu und behält den gewählten Pfad (cli-aufrufe/48).
    expect(await found.locate('claude', { fresh: true })).toEqual({ file: '/opt/claude' })
    expect(search.find).toHaveBeenLastCalledWith('claude', { fresh: true })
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

  it('ein gewähltes, das nicht antwortet, bleibt das gewählte und heißt nicht unpassend', async () => {
    const search = programs({ '/opt/claude': '2.1.346 (Claude Code)' }, { claude: '/auto/claude' })
    await lookup(search).choose('claude', '/opt/claude')
    const found = lookup(search)
    search.version.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Zeitlimit'))
    expect(await found.locate('claude')).toEqual({ file: '/opt/claude' })
    expect(await found.version('claude')).toEqual({ reason: 'unanswered', file: '/opt/claude' })
    expect(await found.version('claude')).toEqual({ file: '/opt/claude', version: '2.1.346' })
    expect(search.find).not.toHaveBeenCalled()
  })

  it('ein Programm ohne Antwort lässt sich nicht wählen', async () => {
    const search = programs({ '/opt/claude': '2.1.346 (Claude Code)' })
    search.version.mockResolvedValue(undefined)
    const found = lookup(search)
    expect(await found.choose('claude', '/opt/claude')).toEqual({ reason: 'unanswered' })
    expect(found.chosen('claude')).toBeUndefined()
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

describe('Gemerkte Antworten hinter einem unveränderten Umschalter (cli-aufrufe/49)', () => {
  afterEach(() => vi.useRealTimers())

  /** Ein Umschalter: Die Datei bleibt gleich, das Programm dahinter wechselt. */
  function shim() {
    const installed: Record<string, string> = { '/shims/claude': '2.1.346 (Claude Code)' }
    const search = programs(installed, { claude: '/shims/claude' })
    return { search, found: lookup(search), update: () => (installed['/shims/claude'] = '2.1.400 (Claude Code)') }
  }
  const newer = { file: '/shims/claude', version: '2.1.400' }

  it('gelten fünf Minuten ab der Frage, auch wenn dazwischen jemand fragt', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const { search, found, update } = shim()
    await found.version('claude')
    update()
    for (let minute = 1; minute < 5; minute++) {
      vi.setSystemTime(Date.now() + 60_000)
      expect(await found.version('claude')).toMatchObject({ version: '2.1.346' })
    }
    expect(search.version).toHaveBeenCalledTimes(1)
    vi.setSystemTime(Date.now() + 60_000)
    expect(await found.version('claude')).toEqual(newer)
  })

  it.each([
    ['„Erneut prüfen“', (found: ReturnType<typeof lookup>) => found.locate('claude', { fresh: true })],
    ['Wählen', (found: ReturnType<typeof lookup>) => found.choose('claude', '/shims/claude')],
    ['Zurücksetzen', (found: ReturnType<typeof lookup>) => found.reset('claude')]
  ])('fallen weg mit %s', async (_name, act) => {
    const { found, update } = shim()
    await found.version('claude')
    update()
    await act(found)
    expect(await found.version('claude')).toEqual(newer)
  })

  it('eine alte, spät gescheiterte Frage nimmt eine neuere Antwort nicht weg', async () => {
    const { search, found } = shim()
    let fail!: (text: undefined) => void
    search.version.mockReturnValueOnce(new Promise((resolve) => (fail = resolve)))
    const old = found.version('claude')
    await vi.waitFor(() => expect(search.version).toHaveBeenCalledTimes(1))
    await found.locate('claude', { fresh: true })
    await found.version('claude')
    fail(undefined)
    expect(await old).toEqual({ reason: 'unanswered', file: '/shims/claude' })
    await found.version('claude')
    expect(search.version).toHaveBeenCalledTimes(2)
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
    expect(await found.version('claude')).toEqual({ file: '/usr/bin/claude', version: '2.1.352' })
    expect(await found.version('claude')).toEqual({ file: '/usr/bin/claude', version: '2.1.352' })
    expect(search.version).toHaveBeenCalledTimes(1)
  })

  it('ohne Programm oder lesbare Version der Grund; ein zu altes Codex nennt seine Version dazu', async () => {
    expect(await lookup(programs()).version('codex')).toEqual({ reason: 'program-missing' })
    const found = lookup(
      programs(
        { '/opt/agy': 'kaputt', '/opt/codex': 'codex-cli 0.174.9' },
        { antigravity: '/opt/agy', codex: '/opt/codex' }
      )
    )
    expect(await found.version('antigravity')).toEqual({ reason: 'program-incompatible', file: '/opt/agy' })
    expect(await found.version('codex')).toEqual({
      reason: 'program-incompatible',
      file: '/opt/codex',
      version: '0.174.9'
    })
  })

  it('ein Alias der Login-Shell hat keine Datei zum Prüfen (ADR 0007)', async () => {
    const search = programs({ claude: '2.1.352 (Claude Code)' })
    search.find.mockResolvedValue({ file: 'claude', shell: 'alias' })
    const found = lookup(search)
    expect(await found.version('claude')).toEqual({ reason: 'unsupported', file: 'claude' })
    expect(await found.help('claude.terminal')).toBeUndefined()
    expect(search.version).not.toHaveBeenCalled()
  })

  it('eine gescheiterte Probe wird nicht gemerkt, gleichzeitige Fragen starten eine (cli-aufrufe/49)', async () => {
    const search = programs({ '/bin/claude': '2.1.352 (Claude Code)' }, { claude: '/bin/claude' })
    search.version.mockResolvedValueOnce(undefined)
    const help = vi.fn(async (): Promise<string | undefined> => 'Usage: claude --model')
    help.mockResolvedValueOnce('kein Flag').mockRejectedValueOnce(new Error('verweigert'))
    const found = lookup({ ...search, help })
    expect(await found.version('claude')).toEqual({ reason: 'unanswered', file: '/bin/claude' })
    await Promise.all([found.version('claude'), found.version('claude')])
    expect(search.version).toHaveBeenCalledTimes(2)
    expect(await found.help('claude.chat')).toBeUndefined()
    expect(await found.help('claude.chat')).toBeUndefined()
    expect(await found.help('claude.chat')).toContain('--model')
    // Eine Hilfe für alle Wege von Claude.
    expect(await found.help('claude.terminal')).toContain('--model')
    expect(help).toHaveBeenCalledTimes(3)
  })

  it('ein ausgetauschtes Programm und geänderte Abweichungen der Probe fragen neu (cli-aufrufe/49)', async () => {
    const search = programs({ '/bin/claude': '2.1.352 (Claude Code)' }, { claude: '/bin/claude' })
    const help = vi.fn(async () => 'Usage: claude --model')
    let state = 'eins'
    let probe: PathOverrides = {}
    const found = createProgramLookup({
      ...filesOf(data),
      programs: { ...search, help, identity: async () => state },
      stored: (path) => (path === 'claude.probe' ? probe : {})
    })
    const ask = async () => {
      await found.version('claude')
      await found.help('claude.chat')
      return [search.version.mock.calls.length, help.mock.calls.length]
    }
    expect(await ask()).toEqual([1, 1])
    expect(await ask()).toEqual([1, 1])
    state = 'zwei'
    expect(await ask()).toEqual([2, 2])
    probe = { extra: ['--debug'] }
    expect(await ask()).toEqual([3, 3])
  })

  it('liest eine Ausgabe mit Farben und Zeilenenden von Windows', async () => {
    const search = programs({ '/opt/codex': 'codex-cli 0.178.0\r\n' }, { codex: '/opt/codex' })
    const help = async () => '\u001b[1mUsage: codex\u001b[0m\r\n  --enable <FEATURE>\r\n'
    const found = lookup({ ...search, help })
    expect(await found.version('codex')).toEqual({ file: '/opt/codex', version: '0.178.0' })
    expect(await found.help('codex.chat')).toBe('Usage: codex\n  --enable <FEATURE>')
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
