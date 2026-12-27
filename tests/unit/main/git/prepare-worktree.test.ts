import { describe, expect, it, vi } from 'vitest'
import { createWorktreePreparation, prepareWorktree, type PrepareSources } from '@src/main/git/prepare-worktree'
import type { PlainCopy } from '@src/main/ports/git-files'
import { sameCommands } from '@src/shared/git/worktree-setup'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { fakeSetupShell } from '../../../fakes/setup-shell'

/**
 * Zustimmungen im Speicher (Q34): `allowAll` hat alles zugelassen, `approvalsOf`
 * nur die genannten Listen je Ordner und merkt neue.
 */
function approvalsOf(stored: Record<string, readonly string[]> = {}): PrepareSources['approvals'] & {
  stored: Record<string, readonly string[]>
} {
  return {
    stored,
    approved: (folder, commands) => sameCommands(stored[folder], commands),
    approve(folder, commands) {
      stored[folder] = [...commands]
    }
  }
}
const allowAll = (): PrepareSources['approvals'] => ({ approved: () => true, approve: () => {} })

const MAIN = '/repo'
const WT = '/repo.worktrees/wt'

/** Dateien als Pfad → Inhalt; Ordner ergeben sich aus den Pfaden. */
function files(tree: Record<string, string>, failing: string[] = []) {
  const copies: [string, string][] = []
  const normal = (path: string) => path.replaceAll('\\', '/')
  const source: PrepareSources['files'] = {
    async kind(path) {
      const p = normal(path)
      if (p in tree) return 'file'
      return Object.keys(tree).some((file) => file.startsWith(`${p}/`)) ? 'directory' : undefined
    },
    readConfig: async (path) => tree[normal(path)],
    async listFiles(folder) {
      const prefix = `${normal(folder)}/`
      return Object.keys(tree)
        .filter((file) => file.startsWith(prefix))
        .map((file) => file.slice(prefix.length))
    },
    async copyPlainFile(from, to, root): Promise<PlainCopy> {
      if (failing.includes(normal(from))) return 'failed'
      // Ohne den Worktree als Grenze folgte ein Ziel einer Verknüpfung aus ihm hinaus.
      if (root === undefined || !normal(to).startsWith(`${normal(root)}/`)) return 'skipped'
      copies.push([normal(from), normal(to)])
      return 'copied'
    }
  }
  return { source, copies }
}

function report() {
  const phases: string[] = []
  let output = ''
  let nothing = 0
  return {
    phases,
    output: () => output,
    /** Wie oft „Nichts zu kopieren“ kam (worktree-management/25). */
    nothing: () => nothing,
    value: {
      phase: (step: 'copying' | 'setup') => void phases.push(step),
      output: (text: string) => void (output += text),
      nothing: () => void nothing++,
      env: { MINIMAP_WORKTREE: 'wt' }
    }
  }
}

describe('Worktree vorbereiten: Dateien nach .worktreeinclude (worktree-management/06)', () => {
  it('kopiert ignorierte Dateien, die ein Muster trifft, auch aus einem ganzen Ordner', async () => {
    const { source, copies } = files({
      [`${MAIN}/.worktreeinclude`]: '.env\ncerts/\n',
      [`${MAIN}/.env`]: 'A=1',
      [`${MAIN}/certs/dev.pem`]: 'x',
      [`${MAIN}/node_modules/a/.env`]: 'nein'
    })
    const cli = fakeGitCli({ listIgnored: gitOutput('.env\0certs/\0node_modules/\0') })
    const r = report()
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli, files: source, setup: fakeSetupShell(), platform: 'posix', approvals: allowAll() },
      r.value
    )
    expect(result).toEqual({ ok: true })
    expect(copies).toEqual([
      [`${MAIN}/.env`, `${WT}/.env`],
      [`${MAIN}/certs/dev.pem`, `${WT}/certs/dev.pem`]
    ])
    expect(r.phases).toEqual(['copying'])
  })

  it('ohne .worktreeinclude fragt sie Git nicht', async () => {
    const cli = fakeGitCli()
    const { source, copies } = files({})
    expect(
      await prepareWorktree(
        MAIN,
        WT,
        { cli, files: source, setup: fakeSetupShell(), platform: 'posix', approvals: allowAll() },
        report().value
      )
    ).toEqual({ ok: true })
    expect(cli.calls).toEqual([])
    expect(copies).toEqual([])
  })

  it('nennt Git die ignorierten Dateien nicht, scheitert das Kopieren', async () => {
    const { source } = files({ [`${MAIN}/.worktreeinclude`]: '.env' })
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli: fakeGitCli(), files: source, setup: fakeSetupShell(), platform: 'posix', approvals: allowAll() },
      report().value
    )
    expect(result).toEqual({ ok: false, step: 'copy', ignored: true })
  })

  it('eine Datei, die sich nicht kopieren lässt, wird genannt; die Befehle laufen dann nicht', async () => {
    const { source } = files(
      {
        [`${MAIN}/.worktreeinclude`]: '.env*',
        [`${MAIN}/.env`]: 'A',
        [`${MAIN}/.env.local`]: 'B',
        [`${WT}/package-lock.json`]: '{}'
      },
      [`${MAIN}/.env.local`]
    )
    const setup = fakeSetupShell()
    const cli = fakeGitCli({ listIgnored: gitOutput('.env\0.env.local\0') })
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli, files: source, setup, platform: 'posix', approvals: allowAll() },
      report().value
    )
    expect(result).toEqual({ ok: false, step: 'copy', files: ['.env.local'] })
    expect(setup.calls).toEqual([])
  })
  it('meldet „Nichts zu kopieren“ nur ohne Treffer, nicht bei Treffern oder einem Fehler (worktree-management/25)', async () => {
    const run = async (tree: Record<string, string>, listIgnored = gitOutput('.env\0')) => {
      const r = report()
      const sources = { files: files(tree).source, setup: fakeSetupShell(), platform: 'posix' as const }
      await prepareWorktree(MAIN, WT, { ...sources, cli: fakeGitCli({ listIgnored }), approvals: allowAll() }, r.value)
      return r
    }
    const none = await run({})
    expect([none.phases, none.nothing()]).toEqual([['copying'], 1])
    expect((await run({ [`${MAIN}/.worktreeinclude`]: '*.log' })).nothing()).toBe(1)
    expect((await run({ [`${MAIN}/.worktreeinclude`]: '.env', [`${MAIN}/.env`]: 'A' })).nothing()).toBe(0)
    expect((await run({ [`${MAIN}/.worktreeinclude`]: '.env' }, gitOutput('', 1))).nothing()).toBe(0)
  })
})

describe('Worktree vorbereiten: Befehle (worktree-management/06)', () => {
  it('ohne Datei und Lockdatei kein Schritt „Worktree wird vorbereitet“', async () => {
    const setup = fakeSetupShell()
    const r = report()
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli: fakeGitCli(), files: files({}).source, setup, platform: 'win32', approvals: allowAll() },
      r.value
    )
    expect(result).toEqual({ ok: true })
    expect(r.phases).toEqual(['copying'])
    expect(setup.calls).toEqual([])
  })

  it('die Lockdatei im Worktree entscheidet, nicht die im Hauptordner', async () => {
    const setup = fakeSetupShell({ 'npm ci': { output: '\u001b[32madded 3 packages\u001b[0m\n' } })
    const r = report()
    const { source } = files({ [`${WT}/package-lock.json`]: '{}', [`${MAIN}/yarn.lock`]: '' })
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli: fakeGitCli(), files: source, setup, platform: 'win32', approvals: allowAll() },
      r.value
    )
    expect(result).toEqual({ ok: true })
    expect(r.phases).toEqual(['copying', 'setup'])
    expect(setup.calls.map(({ command }) => command)).toEqual(['npm ci'])
    expect(setup.calls[0]!.options).toMatchObject({ cwd: WT, env: { MINIMAP_WORKTREE: 'wt' } })
    expect(r.output()).toBe('> npm ci\nadded 3 packages\n')
  })

  it('Befehle aus .minimap/worktree.json je System, nacheinander; der erste, der scheitert, beendet', async () => {
    const config = JSON.stringify({ setup: { windows: ['a', 'b', 'c'], posix: ['x'] } })
    const setup = fakeSetupShell({ b: { output: 'kaputt\n', run: { exitCode: 2 } } })
    const r = report()
    const { source } = files({ [`${WT}/.minimap/worktree.json`]: config, [`${WT}/package-lock.json`]: '{}' })
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli: fakeGitCli(), files: source, setup, platform: 'win32', approvals: allowAll() },
      r.value
    )
    expect(result).toEqual({ ok: false, step: 'setup', command: 'b', exitCode: 2 })
    expect(setup.calls.map(({ command }) => command)).toEqual(['a', 'b'])
    expect(r.output()).toBe('> a\n> b\nkaputt\n')
  })

  it('ein Befehl ohne Ergebnis nennt seinen Grund', async () => {
    const setup = fakeSetupShell({ x: { run: { reason: 'timeout' } } })
    const { source } = files({ [`${WT}/.minimap/worktree.json`]: '{"setup":{"posix":"x"}}' })
    expect(
      await prepareWorktree(
        MAIN,
        WT,
        { cli: fakeGitCli(), files: source, setup, platform: 'darwin', approvals: allowAll() },
        report().value
      )
    ).toEqual({ ok: false, step: 'setup', command: 'x', reason: 'timeout' })
  })
})

describe('Worktree vorbereiten: nur nach Zustimmung je Ordner (Q34)', () => {
  const config = JSON.stringify({ setup: { posix: ['npm ci', 'npm run gen'] } })

  it('fragt vor nicht zugelassenen Befehlen und führt keinen aus', async () => {
    const setup = fakeSetupShell()
    const r = report()
    const { source } = files({ [`${WT}/.minimap/worktree.json`]: config })
    const approvals = approvalsOf({ [MAIN]: ['npm ci'] })
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli: fakeGitCli(), files: source, setup, platform: 'posix', approvals },
      r.value
    )
    expect(result).toEqual({
      ok: false,
      step: 'setup',
      approval: ['npm ci', 'npm run gen'],
      origins: [{ file: '.minimap/worktree.json' }]
    })
    expect(r.phases).toEqual(['copying', 'setup'])
    expect(setup.calls).toEqual([])
    expect(approvals.stored).toEqual({ [MAIN]: ['npm ci'] })
  })

  it('mit „Ausführen“: merkt genau diese Liste, kopiert nicht noch einmal und führt aus', async () => {
    const setup = fakeSetupShell()
    const r = report()
    const { source, copies } = files({
      [`${WT}/.minimap/worktree.json`]: config,
      [`${MAIN}/.worktreeinclude`]: '.env',
      [`${MAIN}/.env`]: 'A'
    })
    const approvals = approvalsOf()
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli: fakeGitCli({ listIgnored: gitOutput('.env\0') }), files: source, setup, platform: 'posix', approvals },
      { ...r.value, approved: ['npm ci', 'npm run gen'] }
    )
    expect(result).toEqual({ ok: true })
    expect(r.phases).toEqual(['setup'])
    expect(copies).toEqual([])
    expect(setup.calls.map(({ command }) => command)).toEqual(['npm ci', 'npm run gen'])
    expect(approvals.stored).toEqual({ [MAIN]: ['npm ci', 'npm run gen'] })
  })

  it('nennt der Worktree inzwischen andere Befehle, gilt die Zustimmung nicht und es fragt neu', async () => {
    const setup = fakeSetupShell()
    const { source } = files({ [`${WT}/.minimap/worktree.json`]: config })
    const approvals = approvalsOf()
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli: fakeGitCli(), files: source, setup, platform: 'posix', approvals },
      { ...report().value, approved: ['npm ci'] }
    )
    expect(result).toEqual({
      ok: false,
      step: 'setup',
      approval: ['npm ci', 'npm run gen'],
      origins: [{ file: '.minimap/worktree.json' }]
    })
    expect(setup.calls).toEqual([])
    expect(approvals.stored).toEqual({})
  })

  it('die Frage nennt je Befehl seine Lockdatei (worktree-management/19)', async () => {
    const { source } = files({ [`${WT}/package-lock.json`]: '{}', [`${WT}/uv.lock`]: '' })
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli: fakeGitCli(), files: source, setup: fakeSetupShell(), platform: 'posix', approvals: approvalsOf() },
      report().value
    )
    expect(result).toEqual({
      ok: false,
      step: 'setup',
      approval: ['npm ci', 'uv sync'],
      origins: [
        { file: 'package-lock.json', command: 'npm ci' },
        { file: 'uv.lock', command: 'uv sync' }
      ]
    })
  })

  it('zugelassene Befehle laufen ohne Frage, auch die Installation nach der Lockdatei', async () => {
    const setup = fakeSetupShell()
    const { source } = files({ [`${WT}/package-lock.json`]: '{}' })
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli: fakeGitCli(), files: source, setup, platform: 'posix', approvals: approvalsOf({ [MAIN]: ['npm ci'] }) },
      report().value
    )
    expect(result).toEqual({ ok: true })
    expect(setup.calls.map(({ command }) => command)).toEqual(['npm ci'])
  })
})

describe('createWorktreePreparation', () => {
  it('stoppt vor dem nächsten Befehl, wenn die Ausführung zwischenzeitlich gesperrt wurde', async () => {
    const setup = fakeSetupShell()
    const { source } = files({
      [WT + '/.minimap/worktree.json']: JSON.stringify({ setup: { posix: ['eins', 'zwei'] } })
    })
    const permitted = vi.fn((folder: string) => folder === WT && !setup.calls.length)
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli: fakeGitCli(), files: source, setup, platform: 'posix', approvals: allowAll() },
      { ...report().value, permitted }
    )
    expect(result).toEqual({ ok: false, step: 'setup', denied: true })
    expect(setup.calls.map((call) => call.command)).toEqual(['eins'])
  })
  it('merkt keine Zustimmung, wenn die Richtlinie beim Lesen der Befehle wechselt', async () => {
    const setup = fakeSetupShell()
    const approvals = approvalsOf()
    const { source } = files({ [WT + '/package-lock.json']: '{}' })
    const permitted = vi.fn().mockReturnValueOnce(true).mockReturnValue(false)
    const result = await prepareWorktree(
      MAIN,
      WT,
      { cli: fakeGitCli(), files: source, setup, platform: 'posix', approvals },
      { ...report().value, permitted, approved: ['npm ci'] }
    )
    expect(result).toEqual({ ok: false, step: 'setup', denied: true })
    expect(approvals.stored).toEqual({})
    expect(setup.calls).toEqual([])
  })
  it('gibt den Befehlen die Variablen des Worktrees, samt Port-Block', async () => {
    const setup = fakeSetupShell()
    const preparation = createWorktreePreparation({
      cli: fakeGitCli(),
      files: files({ [`${WT}/uv.lock`]: '' }).source,
      setup,
      platform: 'posix',
      approvals: allowAll()
    })
    await preparation.prepare(
      MAIN,
      WT,
      { name: 'wt', branch: 'minimap/f/01-a', base: 'main', portBase: 41010 },
      { phase: () => {}, output: () => {} }
    )
    expect(setup.calls[0]!.options.env).toEqual({
      MINIMAP_WORKTREE: 'wt',
      MINIMAP_WORKTREE_BRANCH: 'minimap/f/01-a',
      MINIMAP_WORKTREE_BASE: 'main',
      MINIMAP_PORT_BASE: '41010'
    })
  })

  it('weiß nach dem Hauptordner, ob es Befehle gibt', async () => {
    const preparation = createWorktreePreparation({
      cli: fakeGitCli(),
      files: files({ [`${MAIN}/pnpm-lock.yaml`]: '' }).source,
      setup: fakeSetupShell(),
      platform: 'posix',
      approvals: allowAll()
    })
    expect(await preparation.expectsSetup(MAIN)).toBe(true)
    expect(await preparation.expectsSetup('/anders')).toBe(false)
  })

  it('weiß nach dem Hauptordner, ob die Zustimmung sicher fehlt', async () => {
    const lock = files({ [`${MAIN}/package-lock.json`]: '' }).source
    const needs = (approvals: PrepareSources['approvals'], source = lock, ignored = '') => {
      const parts = { cli: fakeGitCli({ listIgnored: gitOutput(ignored) }), files: source, approvals }
      return createWorktreePreparation({ ...parts, setup: fakeSetupShell(), platform: 'posix' }).needsApproval(MAIN)
    }
    expect(await needs(approvalsOf())).toBe(true)
    expect(await needs(approvalsOf({ [MAIN]: ['npm ci'] }))).toBe(false)
    expect(await needs(approvalsOf(), files({}).source)).toBe(false)
    // Eine ignorierte Lockdatei fehlt im neuen Worktree.
    expect(await needs(approvalsOf(), lock, 'package-lock.json\0')).toBe(false)
  })

  it('beim Beenden der App bricht ein laufender Befehl ab', async () => {
    let started!: () => void
    const running = new Promise<void>((resolve) => (started = resolve))
    const preparation = createWorktreePreparation({
      cli: fakeGitCli(),
      files: files({ [`${WT}/package-lock.json`]: '' }).source,
      setup: {
        run: (_command, { signal }) =>
          new Promise((resolve) => {
            started()
            signal?.addEventListener('abort', () => resolve({ reason: 'cancelled' }))
          })
      },
      platform: 'posix',
      approvals: allowAll()
    })
    const result = preparation.prepare(
      MAIN,
      WT,
      { name: 'wt', branch: 'b', base: 'main' },
      { phase: () => {}, output: () => {} }
    )
    await running
    preparation.dispose()
    expect(await result).toEqual({ ok: false, step: 'setup', command: 'npm ci', reason: 'cancelled' })
  })

  it('Abbrechen beendet den laufenden Befehl dieses Starts, nicht den eines anderen (worktree-management/19)', async () => {
    const started: string[] = []
    const preparation = createWorktreePreparation({
      cli: fakeGitCli(),
      files: files({ [`${WT}/package-lock.json`]: '', ['/other.wt/package-lock.json']: '' }).source,
      setup: {
        run: (_command, { cwd, signal }) =>
          new Promise((resolve) => {
            started.push(cwd)
            signal?.addEventListener('abort', () => resolve({ reason: 'cancelled' }))
            if (cwd === '/other.wt') setTimeout(() => resolve({ exitCode: 0 }), 20)
          })
      },
      platform: 'posix',
      approvals: allowAll()
    })
    const stop = new AbortController()
    const worktree = { name: 'wt', branch: 'b', base: 'main' }
    const mine = preparation.prepare(MAIN, WT, worktree, { phase: () => {}, output: () => {}, signal: stop.signal })
    const other = preparation.prepare(MAIN, '/other.wt', worktree, { phase: () => {}, output: () => {} })
    await vi.waitFor(() => expect(started).toHaveLength(2))
    stop.abort()
    expect(await mine).toEqual({ ok: false, step: 'setup', command: 'npm ci', reason: 'cancelled' })
    expect(await other).toEqual({ ok: true })
  })

  it('abgebrochen beim Kopieren: keine Datei mehr, kein Befehl (worktree-management/19)', async () => {
    const stop = new AbortController()
    const tree = files({
      [`${MAIN}/.worktreeinclude`]: '.env\n.env.local\n',
      [`${MAIN}/.env`]: 'A',
      [`${MAIN}/.env.local`]: 'B',
      [`${WT}/package-lock.json`]: ''
    })
    const copy = tree.source.copyPlainFile
    // Der Abbruch kommt während der ersten Datei.
    tree.source.copyPlainFile = async (...args) => (stop.abort(), copy(...args))
    const setup = fakeSetupShell()
    const preparation = createWorktreePreparation({
      cli: fakeGitCli({ listIgnored: gitOutput('.env\0.env.local\0') }),
      files: tree.source,
      setup,
      platform: 'posix',
      approvals: allowAll()
    })
    const result = await preparation.prepare(
      MAIN,
      WT,
      { name: 'wt', branch: 'b', base: 'main' },
      { phase: () => {}, output: () => {}, signal: stop.signal }
    )
    expect(result).toEqual({ ok: false, step: 'copy', cancelled: true })
    expect(tree.copies).toHaveLength(1)
    expect(setup.calls).toEqual([])
  })
})
