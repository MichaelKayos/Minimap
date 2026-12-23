import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import {
  buildGeminiResumeCommand,
  buildGeminiStartCommand,
  createGeminiDirectTerminal,
  listGeminiAgents
} from '@src/main/adapters/gemini-provider/interactive'

describe('Gemini interaktive Befehle (interactive.ts)', () => {
  const dirs: string[] = []

  afterEach(async () => {
    for (const dir of dirs.splice(0)) {
      await rm(dir, { recursive: true, force: true })
    }
  })

  async function makeDataDir(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), 'minimap-gemini-interactive-'))
    dirs.push(dir)
    return dir
  }

  it('baut den Startbefehl mit Modell, Modus, Effort, Prompt und Worktree-Umgebung', () => {
    const cmd = buildGeminiStartCommand(
      '/opt/homebrew/bin/agy',
      {
        folder: '',
        providerId: 'gemini',
        model: 'gemini-4-neon-high',
        profile: 'workspace',
        effort: 'high',
        prompt: 'Erkläre das Modul'
      },
      {
        MINIMAP_WORKTREE: 'feat-x',
        MINIMAP_WORKTREE_BRANCH: 'feature/x',
        MINIMAP_WORKTREE_BASE: 'main',
        MINIMAP_PORT_BASE: '4100'
      },
      { PATH: '/opt/homebrew/bin' }
    )

    expect(cmd).toEqual({
      file: '/opt/homebrew/bin/agy',
      args: ['--model', 'gemini-4-neon-high', '--mode', 'accept-edits', '--effort', 'high', '-i', 'Erkläre das Modul'],
      env: {
        PATH: '/opt/homebrew/bin',
        MINIMAP_WORKTREE: 'feat-x',
        MINIMAP_WORKTREE_BRANCH: 'feature/x',
        MINIMAP_WORKTREE_BASE: 'main',
        MINIMAP_PORT_BASE: '4100'
      },
      startMarker: null
    })
  })

  it('lässt leere Optionen und leeren Prompt beim Startbefehl weg', () => {
    const cmd = buildGeminiStartCommand(
      '/opt/homebrew/bin/agy',
      { folder: '', providerId: 'gemini', prompt: '   ' },
      undefined,
      { PATH: '/usr/bin' }
    )
    expect(cmd.args).toEqual([])
    expect(cmd.startMarker).toBeNull()
    expect(cmd.env).toEqual({ PATH: '/usr/bin' })
  })

  it('baut den Resume-Befehl mit --resume und Worktree-Umgebung', () => {
    const id = sid('4b8bd2e2-ffdc-450c-b141-053dd203c54b')
    const cmd = buildGeminiResumeCommand(
      '/opt/homebrew/bin/agy',
      id,
      { MINIMAP_WORKTREE: 'wt-1', MINIMAP_PORT_BASE: '4200' },
      { PATH: '/opt/homebrew/bin' }
    )
    expect(cmd).toEqual({
      file: '/opt/homebrew/bin/agy',
      args: ['--resume', id],
      env: {
        PATH: '/opt/homebrew/bin',
        MINIMAP_WORKTREE: 'wt-1',
        MINIMAP_PORT_BASE: '4200'
      },
      startMarker: null
    })
  })

  it('meldet not-started wenn agy-Binary nicht gefunden wird', async () => {
    const direct = createGeminiDirectTerminal(
      async () => undefined,
      () => '/tmp/unused',
      'darwin'
    )
    const started = await direct.startCommand({ folder: '' }, absolutePath('/repo'))
    expect(started.ok).toBe(false)
    if (!started.ok) expect(started.failure.kind).toBe('not-started')

    const resumed = await direct.resumeCommand(sid('4b8bd2e2-ffdc-450c-b141-053dd203c54b'), '/repo')
    expect(resumed.ok).toBe(false)
    if (!resumed.ok) expect(resumed.failure.kind).toBe('not-started')
  })

  it('startet ein agy.cmd über sein Ziel, der Startprompt unverändert (cli-aufrufe/07, Q30)', async ({ skip }) => {
    skip(process.platform !== 'win32', 'nur unter Windows: liest einen echten Shim')
    const dir = await makeDataDir()
    await writeFile(join(dir, 'agy.js'), '')
    await writeFile(join(dir, 'agy.cmd'), '@"%_prog%"  "%dp0%\\agy.js" %*\r\n')
    const direct = createGeminiDirectTerminal(
      async () => join(dir, 'agy.cmd'),
      () => dir,
      'win32'
    )
    const prompt = 'Zeile eins\nZeile zwei & "%PATH%"'
    const started = await direct.startCommand({ folder: '', prompt }, absolutePath('C:\\repo'))
    expect(started.ok && started.value.file).toMatch(/node\.exe$/i)
    expect(started.ok && started.value.args[0]).toBe(join(dir, 'agy.js'))
    expect(started.ok && started.value.args.some((arg) => arg.includes(prompt))).toBe(true)
    await writeFile(join(dir, 'agy.cmd'), '@echo kein Ziel\r\n')
    const broken = await direct.startCommand({ folder: '' }, absolutePath('C:\\repo'))
    expect(!broken.ok && broken.failure.kind).toBe('not-started')
  })

  it('füllt gespeicherte Zusatzargumente mit dem Kontext des Starts (cli-aufrufe/35)', async () => {
    const stored = { overrides: () => ({ extra: ['--add-dir', '{{umgebung}}', '{{ticket-titel}}'] }) }
    const direct = createGeminiDirectTerminal(
      async () => '/agy',
      () => '/tmp/unused',
      'darwin',
      stored
    )
    const template = { environment: { name: 'minimap', path: '/projekte/minimap' } }
    const started = await direct.startCommand({ folder: '', template }, absolutePath('/repo'))
    expect(started.ok && started.value.args).toEqual(['--add-dir', '/projekte/minimap', '{{ticket-titel}}'])
  })

  it('startet nicht mit einem Startprompt über der Grenze (Schutzsatz, cli-aufrufe/20)', async () => {
    const direct = createGeminiDirectTerminal(
      async () => '/agy',
      () => '/tmp/unused',
      'darwin'
    )
    const started = await direct.startCommand({ folder: '', prompt: 'a '.repeat(50_000) + 'b' }, absolutePath('/repo'))
    expect(started.ok).toBe(false)
    if (!started.ok) expect(started.failure.kind).toBe('not-started')
    const fine = await direct.startCommand({ folder: '', prompt: '-x bitte' }, absolutePath('/repo'))
    expect(fine.ok && fine.value.args).toEqual(['-i', ' -x bitte'])
  })

  it('ermittelt Status aktiver Gemini-Unterhaltungen (running, needs-you, free) und ignoriert idle', async () => {
    const dataDir = await makeDataDir()
    const idRunning = sid('11111111-1111-1111-1111-111111111111')
    const idNeedsYou = sid('22222222-2222-2222-2222-222222222222')
    const idFree = sid('33333333-3333-3333-3333-333333333333')
    const idIdle = sid('44444444-4444-4444-4444-444444444444')

    await writeFile(
      join(dataDir, 'history.jsonl'),
      [
        JSON.stringify({ conversationId: idRunning, workspace: '/repo', timestamp: 1000, display: 'Läuft' }),
        JSON.stringify({ conversationId: idNeedsYou, workspace: '/repo', timestamp: 2000, display: 'Fragt' }),
        JSON.stringify({ conversationId: idFree, workspace: '/repo', timestamp: 3000, display: 'Frei' }),
        JSON.stringify({ conversationId: idIdle, workspace: '/repo', timestamp: 4000, display: 'Beendet' })
      ].join('\n'),
      'utf8'
    )

    const writeTranscript = async (id: string, lines: object[]) => {
      const logDir = join(dataDir, 'brain', id, '.system_generated', 'logs')
      await mkdir(logDir, { recursive: true })
      await writeFile(join(logDir, 'transcript.jsonl'), lines.map((line) => JSON.stringify(line)).join('\n'), 'utf8')
    }

    await writeTranscript(idRunning, [{ type: 'USER_INPUT', content: '<USER_REQUEST>Arbeite</USER_REQUEST>' }])
    await writeTranscript(idNeedsYou, [
      { type: 'PLANNER_RESPONSE', status: 'DONE', content: 'Welche Option?', tool_calls: [{ name: 'ask_question' }] }
    ])
    await writeTranscript(idFree, [{ type: 'PLANNER_RESPONSE', status: 'DONE', content: 'Alles erledigt.' }])

    const cliRaw = [
      'Saved conversations: 4 (total 1.0 MB)',
      '',
      'ID                                    SIZE    MODIFIED          STATUS  TITLE',
      `${idRunning}  1.0 MB  2026-12-14 14:27  active  Aktive Arbeit`,
      `${idNeedsYou}  1.0 MB  2026-12-14 14:28  active  Rückfrage`,
      `${idFree}  1.0 MB  2026-12-14 14:29  active  Bereit`,
      `${idIdle}  1.0 MB  2026-12-14 14:30  idle    Fertig`
    ].join('\n')

    const agents = await listGeminiAgents(dataDir, async () => cliRaw)
    expect(agents).toHaveLength(3)

    const byId = new Map(agents.map((a) => [a.sessionId, a]))
    expect(byId.get(idRunning)).toMatchObject({ kind: 'interactive', status: 'busy', cwd: '/repo' })
    expect(byId.get(idRunning)?.attachId).toBeUndefined()

    expect(byId.get(idNeedsYou)).toMatchObject({ kind: 'interactive', status: 'waiting', cwd: '/repo' })
    expect(byId.get(idFree)).toMatchObject({ kind: 'interactive', state: 'done', cwd: '/repo' })
    expect(byId.get(idFree)?.status).toBeUndefined()
    expect(byId.has(idIdle)).toBe(false)
  })

  it('bindet nur einen eindeutigen neuen Verlauf mit passendem Auftrag', async () => {
    const dir = await makeDataDir()
    const direct = createGeminiDirectTerminal(
      async () => '/agy',
      () => dir,
      'darwin'
    )
    const row = (conversationId: string) => JSON.stringify({ conversationId, display: 'Anfrage', workspace: '/app' })
    const first = sid('4b8bd2e2-ffdc-450c-b141-053dd203c54b')
    const file = join(dir, 'history.jsonl')
    await writeFile(file, row(first))
    const discover = (prompt: string) => direct.discoverStartedSession!('/app', new Set(), prompt)
    expect(await direct.discoverStartedSession!('/app', new Set())).toBeUndefined()
    expect(await direct.discoverStartedSession!('/app', new Set(), undefined, '> Anfrage')).toBe(first)
    expect(await discover('Andere Anfrage')).toBeUndefined()
    expect(await discover('Anfrage')).toBe(first)
    // Verglichen wird der Text, den `-i` bekam: ohne Steuerzeichen und Rand (cli-aufrufe/20).
    expect(await discover('\u001bAnfrage\0')).toBe(first)
    await writeFile(file, row(first) + '\n' + row('6b909245-4935-409f-9ebe-05c5d72b0cc3'))
    expect(await discover('Anfrage')).toBeUndefined()
  })
})
