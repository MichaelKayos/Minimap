import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { codexTerminal } from '@src/main/adapters/codex/terminal'
import type { LocateProgram } from '@src/main/ports/agent-cli'
import { CODEX as file, codexCalls } from '@tests/fakes/codex-calls'
import { noPrograms } from '@tests/fakes/programs'
import { CLI_CALL_STOPS } from '@src/shared/cli-calls/types'
import { directConformance } from '@tests/agent-providers/conformance'

const cwd = absolutePath('C:/Ein Projekt')
type Located = Awaited<ReturnType<LocateProgram>>
const settings = () => ({ enabled: true })

directConformance('Interaktives Codex-Terminal', (available) => ({
  instanceId: 'codex',
  terminal: codexTerminal(() => ({ enabled: available }), codexCalls(), 'win32')
}))

describe('Direktstart ohne Shell', () => {
  it.each([
    ['', undefined],
    ['  ', undefined],
    [' Bitte ändere die Größe 🛠️ ', ' Bitte ändere die Größe 🛠️ '],
    ['--help', '--help '],
    ['update', 'update '],
    ['-c x=y', '-c x=y'],
    ['& | %PATH% ^ " $HOME\nfoo', '& | %PATH% ^ " $HOME\nfoo'],
    ['\u001b[1mfett\r\nweiter\0', '[1mfett\nweiter']
  ])('übergibt %j als Daten', async (prompt, argument) => {
    const terminal = codexTerminal(settings, codexCalls({ environment: () => ({ CODEX_HOME: 'Profil' }) }), 'win32')
    const reply = await terminal.launch(cwd, {}, prompt)
    expect(reply).toEqual({
      value: {
        file,
        args: argument === undefined ? [] : ['--', argument],
        env: { CODEX_HOME: 'Profil' },
        startMarker: null
      }
    })
  })

  it('lehnt einen Prompt über der Grenze ab, statt zu kürzen', async () => {
    const terminal = codexTerminal(settings, codexCalls(), 'win32')
    expect(await terminal.launch(cwd, {}, 'a '.repeat(50_000) + 'b')).toEqual({ reason: 'too-large' })
  })

  it.each(CLI_CALL_STOPS)('nennt den Grund %s des Startdiensts (cli-aufrufe/53)', async (reason) => {
    const prepare = async () => ({ reason })
    const terminal = codexTerminal(settings, { ...codexCalls(), prepare }, 'win32')
    expect(await terminal.launch(cwd, {})).toEqual({ reason })
  })

  it('legt Worktree und Zusatzvariablen des Nutzers über die Umgebung des Terminals (cli-aufrufe/52)', async () => {
    const stored = () => ({ env: [{ name: 'B', value: 'nutzer' }] })
    const environment = () => ({ PATH: 'bin', A: 'plattform', B: 'plattform' })
    const terminal = codexTerminal(settings, codexCalls({ stored, environment }), 'win32')
    expect(await terminal.launch(cwd, {}, '', { A: 'worktree', B: 'worktree' })).toMatchObject({
      value: { env: { PATH: 'bin', A: 'worktree', B: 'nutzer' } }
    })
  })

  /** Die Programmsuche mit genau dieser Antwort. */
  const located = (locate: () => Promise<Located>) => codexCalls({ programs: { ...noPrograms, locate } })

  it('sperrt einen inzwischen deaktivierten Start und meldet das fehlende Programm', async () => {
    let enabled = true
    const locate = vi.fn(async () => {
      enabled = false
      return { file }
    })
    const terminal = codexTerminal(() => ({ enabled }), located(locate), 'win32')
    expect(await terminal.launch(cwd, {})).toEqual({ reason: 'unavailable' })
    expect(await terminal.availability()).toEqual({ reason: 'unavailable' })
    expect(locate).toHaveBeenCalledOnce()
    expect(await codexTerminal(settings, codexCalls({ file: null }), 'win32').launch(cwd, {})).toEqual({
      reason: 'not-installed'
    })
  })

  it('nimmt das Programm aus der Programmsuche, nur als codex.exe (cli-aufrufe/07)', async () => {
    const available = (found: Located) =>
      codexTerminal(
        settings,
        located(async () => found),
        'win32'
      ).availability()
    expect(await available({ file })).toEqual({ value: { models: [] } })
    for (const other of ['codex.exe', 'C:/test/codex.cmd']) {
      expect(await available({ file: other })).toEqual({ reason: 'program-incompatible' })
      const launched = await codexTerminal(settings, codexCalls({ file: other }), 'win32').launch(cwd, {})
      expect(launched).toEqual({ reason: 'program-incompatible' })
    }
    expect(await available({ reason: 'program-missing' })).toEqual({ reason: 'not-installed' })
    expect(await available({ reason: 'program-incompatible' })).toEqual({ reason: 'program-incompatible' })
  })
})

describe.each(['darwin', 'linux'] as const)('Codex im Terminal unter %s (mehrere-konten/15)', (id) => {
  const home = absolutePath('/home/nutzer/projekt')
  const shell = { PATH: '/home/nutzer/.nvm/bin:/usr/bin', LANG: 'de_DE.UTF-8' }

  it('startet das Programm der Suche direkt, mit der Umgebung der Login-Shell und ohne eigenes CODEX_HOME', async () => {
    const program = '/home/nutzer/.nvm/bin/codex'
    const terminal = codexTerminal(settings, codexCalls({ id, file: program, environment: () => shell }), id)
    expect(await terminal.availability()).toEqual({ value: { models: [] } })
    expect(await terminal.launch(home, {}, 'Bitte $HOME; prüfen')).toEqual({
      value: { file: program, args: ['--', 'Bitte $HOME; prüfen'], env: shell, startMarker: null }
    })
  })

  it('nimmt auch ein gewähltes Programm mit anderem Namen, nie eins relativ zum Projekt', async () => {
    const named = codexTerminal(settings, codexCalls({ id, file: '/opt/codex-0.175/codex-cli' }), id)
    expect(await named.availability()).toHaveProperty('value')
    const relative = codexTerminal(settings, codexCalls({ id, file: 'bin/codex' }), id)
    expect(await relative.availability()).toEqual({ reason: 'program-incompatible' })
    expect(await relative.launch(home, {})).toEqual({ reason: 'program-incompatible' })
  })

  it('nennt ein fehlendes Programm', async () => {
    const terminal = codexTerminal(settings, codexCalls({ id, file: null }), id)
    expect(await terminal.availability()).toEqual({ reason: 'not-installed' })
    expect(await terminal.launch(home, {})).toEqual({ reason: 'not-installed' })
  })
})

describe('Server minimap im Terminal (agenten-zugriff/27)', () => {
  const base = mkdtempSync(join(tmpdir(), 'minimap-codex-terminal-'))
  const project = absolutePath(join(base, 'projekt'))
  const nested = absolutePath(join(project, 'teil'))
  const home = join(base, 'codex-home')
  const server = { command: 'C:/minimap.exe', args: ['--minimap-mcp-server=minimap'] }
  const URL_ENTRY = '[mcp_servers.minimap]\nurl = "http://127.0.0.1:47615/mcp"\n'
  const write = (folder: string, text: string) => {
    mkdirSync(folder, { recursive: true })
    writeFileSync(join(folder, 'config.toml'), text)
  }
  const launched = async (
    serverFor = () => ({ server, door: 'tuer' }) as { server: typeof server; door: string } | undefined
  ) => {
    vi.stubEnv('CODEX_HOME', home)
    mkdirSync(nested, { recursive: true })
    mkdirSync(join(project, '.git'), { recursive: true })
    const reply = await codexTerminal(settings, codexCalls(), 'win32', serverFor).launch(nested, {}, 'Los jetzt')
    if (!('value' in reply)) throw new Error(reply.reason)
    return reply.value
  }
  const args = async (...given: Parameters<typeof launched>) => (await launched(...given)).args
  afterEach(() => {
    vi.unstubAllEnvs()
    rmSync(base, { recursive: true, force: true })
  })

  it('kommt über -c dazu: Token nur als Name, sonst keine Einschränkung', async () => {
    expect(await args()).toEqual([
      ...['-c', 'mcp_servers.minimap.command="C:/minimap.exe"'],
      ...['-c', 'mcp_servers.minimap.args=["--minimap-mcp-server=minimap"]'],
      ...['-c', `mcp_servers.minimap.cwd=${JSON.stringify(nested)}`],
      ...['-c', 'mcp_servers.minimap.env_vars=["MINIMAP_AGENT_TOKEN"]'],
      ...['-c', 'mcp_servers.minimap.env.MINIMAP_AGENT_DOOR="tuer"'],
      ...['-c', 'mcp_servers.minimap.enabled=true'],
      ...['--', 'Los jetzt']
    ])
  })

  it('nur mit dem Server ist das Terminal ein Lauf, der ein Token bekommt (agenten-zugriff/29)', async () => {
    expect((await launched()).agentRun).toBe('codex')
    expect(await launched(() => undefined)).not.toHaveProperty('agentRun')
    write(home, URL_ENTRY)
    expect(await launched()).not.toHaveProperty('agentRun')
  })

  it('ohne Agenten-API für den Ordner bleibt der Start, wie er war', async () => {
    expect(await args(() => undefined)).toEqual(['--', 'Los jetzt'])
  })

  it.each([
    ['des Projekts', () => write(join(project, '.codex'), URL_ENTRY)],
    ['im Ordner von Codex', () => write(home, URL_ENTRY)]
  ])('ein eigener Eintrag mit url %s geht vor', async (_name, prepare) => {
    prepare()
    expect(await args()).toEqual(['--', 'Los jetzt'])
  })

  it('ein eigener Eintrag mit command, eine unlesbare Datei und eine über dem Repository ändern nichts', async () => {
    write(join(project, '.codex'), '[mcp_servers.minimap]\ncommand = "anders"\n')
    write(home, 'kein = = toml')
    write(join(base, '.codex'), URL_ENTRY)
    expect(await args()).toContain('mcp_servers.minimap.enabled=true')
  })
})
