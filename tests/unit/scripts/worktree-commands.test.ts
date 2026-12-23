// Befehle von `npm run worktree:*` mit falschem Kontext: welche git-, gh- und Dateiaufrufe sie machen, was sie melden
// und wann sie ablehnen, ohne weiterzumachen.
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openPrs, runWorktree, type Run, type WorktreeContext } from '../../../scripts/lib/worktree-commands.mjs'

const main = resolve('/repo')
const wt = (name: string) => join(main, '.claude', 'worktrees', name)
const modules = (tree: string) => join(tree, 'node_modules')

type Tree = { path: string; branch?: string }
type Options = {
  trees?: Tree[]
  /** Antworten je `args.join(' ')`, genauer je `args.join(' ')@cwd`; sonst `ok` ohne Ausgabe. */
  git?: Record<string, Partial<Run>>
  gh?: Record<string, Partial<Run>>
  exists?: string[]
  links?: string[]
  folders?: string[]
  mtime?: number
  npm?: boolean
}

function porcelain(trees: Tree[]) {
  return [{ path: main, branch: 'main' }, ...trees]
    .map((t) => `worktree ${t.path}\nHEAD abc\n${t.branch ? `branch refs/heads/${t.branch}` : 'detached'}\n`)
    .join('\n')
}

/** Schlüssel einer git-Antwort, mit Ordner nur, wenn einer genannt ist. */
const at = (key: string, cwd: string | undefined) => (cwd ? `${key}@${cwd}` : key)

function fake(options: Options = {}) {
  const calls: string[] = []
  const logs: string[] = []
  const reply = (r?: Partial<Run>): Run => ({ ok: true, out: '', err: '', ...r })
  const answers: Record<string, Partial<Run>> = {
    'worktree list --porcelain': { out: porcelain(options.trees ?? []) },
    ...options.git
  }
  const ctx: WorktreeContext = {
    cwd: wt('self'),
    now: () => 100 * 3600 * 1000,
    log: (line) => logs.push(line),
    git: (args, o = {}) => {
      const key = args.join(' ')
      calls.push(`git ${at(key, o.cwd)}`)
      return reply(answers[at(key, o.cwd ?? ctx.cwd)] ?? answers[key])
    },
    gh: (args) => {
      calls.push(`gh ${args.join(' ')}`)
      return reply(options.gh?.[args.join(' ')] ?? { ok: false, err: 'kein gh' })
    },
    npmInstall: (cwd) => {
      calls.push(`npm install@${cwd}`)
      return options.npm ?? true
    },
    fs: {
      exists: (p) => [...(options.exists ?? []), ...(options.links ?? []), ...(options.folders ?? [])].includes(p),
      linkKind: (p) => (options.links?.includes(p) ? 'link' : options.folders?.includes(p) ? 'folder' : 'none'),
      unlink: (p) => void calls.push(`unlink ${p}`),
      symlink: (target, p) => void calls.push(`symlink ${target} ${p}`),
      mtimeMs: () => options.mtime
    }
  }
  return { ctx, calls, logs, run: (command: string | undefined, ...rest: string[]) => runWorktree(ctx, command, rest) }
}

const missing = (branch: string) => ({ [`rev-parse --verify --quiet refs/heads/${branch}`]: { ok: false } })
const prView = (n: number, head: string) => ({
  [`pr view ${n} --json headRefName`]: { out: JSON.stringify({ headRefName: head }) }
})
const added = (calls: string[]) => calls.filter((c) => c.startsWith('git worktree add'))

describe('runWorktree', () => {
  it('lehnt unbekannte Befehle und eine fehlgeschlagene Worktree-Liste ab', () => {
    expect(fake().run(undefined).message).toMatch(/^Aufruf: node scripts\/dev\/worktree.mjs add\|list/)
    expect(fake().run('toString')).toEqual({ ok: false, message: expect.stringContaining('Aufruf:') })
    const broken = fake({ git: { 'worktree list --porcelain': { ok: false, err: 'kaputt' } } })
    expect(broken.run('list')).toEqual({ ok: false, message: 'kaputt' })
    const empty = fake({ git: { 'worktree list --porcelain': { ok: false } } })
    expect(empty.run('remove', 'x').message).toBe('git worktree list ist fehlgeschlagen')
    expect(fake({ git: { 'worktree list --porcelain': { out: '' } } }).run('tidy').message).toBe(
      'Kein Hauptcheckout gefunden'
    )
  })
})

describe('add', () => {
  it('legt einen neuen Branch vom HEAD an und verlinkt node_modules', () => {
    const { calls, logs, run } = fake({ git: missing('feature/x'), exists: [modules(main)] })
    const result = run('add', 'feature/x')
    expect(added(calls)).toEqual([`git worktree add -b feature/x ${wt('feature-x')} HEAD`])
    expect(calls).toContain(`symlink ${modules(main)} ${modules(wt('feature-x'))}`)
    expect(logs).toEqual([
      `Worktree ${wt('feature-x')} (Branch feature/x)`,
      `node_modules verlinkt auf ${modules(main)}`
    ])
    expect(result).toEqual({ ok: true, message: expect.stringContaining('EnterWorktree') })
  })

  it('checkt einen vorhandenen Branch aus; --from gilt dann nicht', () => {
    const plain = fake({ exists: [modules(main)] })
    plain.run('add', 'feature/x')
    expect(added(plain.calls)).toEqual([`git worktree add ${wt('feature-x')} feature/x`])
    const from = fake()
    expect(from.run('add', 'feature/x', '--from', 'main').message).toBe(
      'Branch feature/x gibt es schon; --from gilt nur für einen neuen Branch'
    )
    expect(added(from.calls)).toEqual([])
    const fresh = fake({ git: missing('feature/x'), exists: [modules(main)] })
    fresh.run('add', 'feature/x', '--from', 'main')
    expect(added(fresh.calls)).toEqual([`git worktree add -b feature/x ${wt('feature-x')} main`])
  })

  it('lehnt fehlenden Namen, vorhandenen Ordner und gescheitertes git ab', () => {
    expect(fake().run('add').message).toBe('Aufruf: npm run worktree:add -- <branch> [--from <ref>] [--install]')
    expect(fake().run('add', '///').ok).toBe(false)
    expect(fake({ exists: [wt('x')] }).run('add', 'x').message).toBe(`${wt('x')} gibt es schon`)
    const failing = fake({ git: { [`worktree add ${wt('x')} x`]: { ok: false, err: 'gesperrt' } } })
    expect(failing.run('add', 'x')).toEqual({ ok: false, message: 'gesperrt' })
  })

  it('installiert mit --install oder ohne node_modules im Hauptcheckout; npm-Fehler lehnt ab', () => {
    const install = fake({ exists: [modules(main)] })
    install.run('add', 'x', '--install')
    expect(install.calls).toContain(`npm install@${wt('x')}`)
    expect(install.logs).toContain('node_modules installiert')
    const none = fake()
    none.run('add', 'x')
    expect(none.calls.filter((c) => c.startsWith('symlink'))).toEqual([])
    const broken = fake({ npm: false })
    expect(broken.run('add', 'x')).toEqual({ ok: false, message: 'npm install ist fehlgeschlagen' })
    expect(broken.logs).toEqual([`Worktree ${wt('x')} (Branch x)`])
  })

  it('--pr mit Namen legt pr-<nummer>/<name> vom geholten Kopf-Branch an', () => {
    const { calls, run } = fake({
      gh: prView(276, 'claude/k'),
      git: { ...missing('claude/k'), ...missing('pr-276/probe') },
      exists: [modules(main)]
    })
    expect(run('add', '--pr', '276', 'probe').ok).toBe(true)
    expect(calls).toContain('git fetch origin pull/276/head:claude/k')
    expect(added(calls)).toEqual([`git worktree add -b pr-276/probe ${wt('pr-276-probe')} claude/k`])
    expect(fake({ gh: prView(276, 'claude/k') }).run('add', '--pr', '276', '//').message).toBe(
      'Aufruf: npm run worktree:add -- --pr <nummer> [<name>]'
    )
  })

  it('--pr ohne Namen nimmt den Kopf-Branch selbst oder meldet seinen Worktree', () => {
    const fresh = fake({ gh: prView(276, 'claude/k'), exists: [modules(main)] })
    fresh.run('add', '--pr', '276')
    expect(added(fresh.calls)).toEqual([`git worktree add ${wt('claude-k')} claude/k`])
    const there = fake({ gh: prView(276, 'claude/k'), trees: [{ path: wt('kopf'), branch: 'claude/k' }] })
    expect(there.run('add', '--pr', '276')).toEqual({
      ok: true,
      message: `Kopf-Branch claude/k von #276 liegt schon in ${wt('kopf')}`
    })
    expect(added(there.calls)).toEqual([])
  })

  it('--pr bricht ab, wenn gh den PR nicht kennt oder das Holen scheitert', () => {
    const unknown = fake()
    expect(unknown.run('add', '--pr', '9', 'x').message).toBe('PR #9 nicht gefunden: kein gh')
    expect(added(unknown.calls)).toEqual([])
    const garbled = fake({ gh: { 'pr view 9 --json headRefName': { out: '{"x":1}' } } })
    expect(garbled.run('add', '--pr', '9').ok).toBe(false)
    const fetch = fake({
      gh: prView(9, 'h'),
      git: { ...missing('h'), 'fetch origin pull/9/head:h': { ok: false, err: 'offline' } }
    })
    expect(fetch.run('add', '--pr', '9', 'x')).toEqual({ ok: false, message: 'offline' })
  })
})

describe('list', () => {
  const trees = [
    { path: wt('kopf'), branch: 'claude/k' },
    { path: wt('pr-276-a'), branch: 'pr-276/a' },
    { path: wt('frei'), branch: 'feature/frei' },
    { path: wt('los') }
  ]
  const gh = {
    'pr list --state open --limit 500 --json number,headRefName': { out: '[{"number":276,"headRefName":"claude/k"}]' }
  }

  it('zeigt mit --pr nur die Worktrees des PRs, Teil gegen den Kopf gezählt', () => {
    const { calls, logs, run } = fake({
      trees,
      gh,
      exists: [wt('pr-276-a')],
      git: {
        [`rev-list --left-right --count claude/k...HEAD@${wt('pr-276-a')}`]: { out: '1\t2' },
        [`status --porcelain@${wt('pr-276-a')}`]: { out: ' M x' }
      }
    })
    expect(run('list', '--pr', '276')).toEqual({ ok: true })
    expect(logs.map((l) => l.split(/\s+/).slice(0, 3))).toEqual([
      ['#276', 'Kopf', 'claude/k'],
      ['#276', 'Teil', 'pr-276/a']
    ])
    expect(logs[1]).toContain('geändert  +2 −1')
    expect(calls).toContain(`git rev-list --left-right --count claude/k@{upstream}...HEAD@${wt('kopf')}`)
  })

  it('zeigt ohne Filter alle; Worktrees ohne Branch oder Upstream ohne Zähler', () => {
    const { logs, run } = fake({
      trees,
      gh,
      git: { 'rev-list --left-right --count feature/frei@{upstream}...HEAD': {} }
    })
    run('list')
    expect(logs).toHaveLength(5)
    expect(logs.every((l) => !l.includes('+'))).toBe(true)
    expect(logs.some((l) => l.includes('(ohne Branch)'))).toBe(true)
  })

  it('liest fremde gh-Ausgabe als leere PR-Liste', () => {
    const list = 'pr list --state open --limit 500 --json number,headRefName'
    expect(openPrs(fake({ gh: { [list]: { out: 'kein json' } } }).ctx)).toEqual([])
    const ctx = { gh: () => ({ ok: true, out: '[{"number":"x"}]', err: '' }) } as unknown as WorktreeContext
    expect(openPrs(ctx)).toEqual([])
    expect(openPrs({ gh: () => ({ ok: false, out: '', err: '' }) } as unknown as WorktreeContext)).toEqual([])
  })
})

describe('merge', () => {
  const trees = [
    { path: wt('kopf'), branch: 'claude/k' },
    { path: wt('pr-276-a'), branch: 'pr-276/a' }
  ]
  const base = { trees, gh: prView(276, 'claude/k'), exists: [wt('pr-276-a')] }

  it('führt pr-<nummer>/… in den Kopf-Worktree zusammen und entfernt den Teil', () => {
    const { calls, logs, run } = fake(base)
    expect(run('merge', 'pr-276/a')).toEqual({
      ok: true,
      message: `${wt('pr-276-a')} entfernt, Branch pr-276/a gelöscht`
    })
    expect(calls).toContain(`git merge --no-ff --no-edit pr-276/a@${wt('kopf')}`)
    expect(calls).toContain('git merge-base --is-ancestor pr-276/a claude/k')
    expect(logs[0]).toBe(`pr-276/a in claude/k zusammengeführt (${wt('kopf')})`)
  })

  it('behält mit --keep Worktree und Branch', () => {
    const { calls, run } = fake(base)
    expect(run('merge', 'pr-276/a', '--keep')).toEqual({ ok: true })
    expect(calls.some((c) => c.startsWith('git worktree remove') || c.startsWith('git branch -D'))).toBe(false)
  })

  it('löscht ohne Worktree des Teils nur den Branch', () => {
    const { calls, run } = fake({ trees: [trees[0]!], git: { 'branch -D feature/x': { ok: false } } })
    expect(run('merge', 'feature/x', '--into', 'claude/k')).toEqual({ ok: false, message: 'Branch feature/x gelöscht' })
    expect(calls).toContain('git branch -D feature/x')
  })

  it('lehnt fehlendes Ziel, fehlenden Worktree und offene Änderungen ab, ohne zusammenzuführen', () => {
    expect(fake().run('merge').message).toBe('Aufruf: npm run worktree:merge -- <branch> [--into <branch>] [--keep]')
    expect(fake().run('merge', 'feature/x').message).toBe(
      'Wohin? feature/x ist kein pr-<nummer>/…-Branch; --into <branch> angeben'
    )
    expect(fake().run('merge', 'pr-276/a').message).toBe('PR #276 nicht gefunden: kein gh')
    expect(fake({ trees: [] }).run('merge', 'x', '--into', 'y').message).toBe(
      'Kein Worktree hat y ausgecheckt (npm run worktree:add -- y)'
    )
    for (const dirty of [wt('kopf'), wt('pr-276-a')]) {
      const { calls, run } = fake({ ...base, git: { [`status --porcelain@${dirty}`]: { out: ' M x' } } })
      expect(run('merge', 'pr-276/a').message).toBe(`${dirty} hat offene Änderungen`)
      expect(calls.some((c) => c.startsWith('git merge '))).toBe(false)
    }
  })

  it('stoppt bei Konflikten mit der Ausgabe von git', () => {
    const conflict = { [`merge --no-ff --no-edit pr-276/a@${wt('kopf')}`]: { ok: false, out: 'CONFLICT a', err: 'e' } }
    const { calls, run } = fake({ ...base, git: conflict })
    expect(run('merge', 'pr-276/a').message).toBe(
      `Zusammenführen in ${wt('kopf')} gestoppt; Konflikte dort lösen:\nCONFLICT a\ne`
    )
    expect(calls.some((c) => c.startsWith('git worktree remove'))).toBe(false)
  })
})

describe('remove', () => {
  const trees = [{ path: wt('x'), branch: 'feature/x' }]

  it('löst die Verknüpfung vor git worktree remove, einen echten Ordner nie', () => {
    const link = fake({ trees, links: [wt('x'), modules(wt('x'))] })
    expect(link.run('remove', 'feature/x')).toEqual({ ok: true, message: `${wt('x')} entfernt` })
    const unlinkAt = link.calls.indexOf(`unlink ${modules(wt('x'))}`)
    expect(unlinkAt).toBeGreaterThanOrEqual(0)
    expect(unlinkAt).toBeLessThan(link.calls.indexOf(`git worktree remove ${wt('x')}`))
    expect(link.logs).toEqual([`${wt('x')}: node_modules-Verknüpfung gelöst`])
    const folder = fake({ trees, exists: [wt('x')], folders: [modules(wt('x'))] })
    folder.run('remove', wt('x'))
    expect(folder.calls.some((c) => c.startsWith('unlink'))).toBe(false)
    expect(folder.logs).toEqual([])
  })

  it('löscht den Branch nur, wenn er ganz in der Basis liegt', () => {
    const merged = fake({ trees, exists: [wt('x')] })
    expect(merged.run('remove', 'feature/x', '--delete-branch').message).toBe(
      `${wt('x')} entfernt, Branch feature/x gelöscht`
    )
    expect(merged.calls).toContain('git merge-base --is-ancestor feature/x HEAD')
    const open = fake({ trees, git: { 'merge-base --is-ancestor feature/x main': { ok: false } } })
    expect(open.run('remove', 'feature/x', '--delete-branch', '--base', 'main')).toEqual({
      ok: false,
      message: 'Branch feature/x liegt nicht ganz in main; bleibt'
    })
    expect(open.calls.some((c) => c.startsWith('git branch -D'))).toBe(false)
    const drop = fake({ trees, git: { 'branch -D feature/x': { ok: false, err: 'nein' } } })
    expect(drop.run('remove', 'feature/x', '--delete-branch').message).toBe('Branch feature/x: nein')
  })

  it('lehnt fehlendes Ziel, fremde Worktrees, den Hauptcheckout und gescheitertes git ab', () => {
    expect(fake().run('remove').message).toBe(
      'Aufruf: npm run worktree:remove -- <pfad|branch> [--delete-branch [--base <ref>]]'
    )
    expect(fake({ trees }).run('remove', 'y').message).toBe('Kein Worktree für y')
    expect(fake({ trees }).run('remove', 'main').message).toBe('Den Hauptcheckout entfernt dieses Skript nicht')
    const failing = fake({
      trees,
      exists: [wt('x')],
      git: { [`worktree remove ${wt('x')}`]: { ok: false, err: 'offen' } }
    })
    expect(failing.run('remove', 'feature/x').message).toBe(`${wt('x')}: offen`)
  })
})

describe('tidy', () => {
  const trees = [
    { path: wt('alt'), branch: 'feature/alt' },
    { path: wt('neu'), branch: 'feature/neu' },
    { path: wt('self'), branch: 'self' }
  ]
  const open = { [`merge-base --is-ancestor HEAD origin/main@${wt('neu')}`]: { ok: false } }

  it('zeigt ohne --apply nur Kandidaten, nie den eigenen Worktree', () => {
    const { calls, logs, run } = fake({ trees, git: open })
    expect(run('tidy')).toEqual({ ok: true, message: '1 Kandidaten. Entfernen mit: npm run worktree:tidy -- --apply' })
    expect(logs).toEqual([`gemergt  ${wt('alt')} (feature/alt)`])
    expect(calls.some((c) => c.startsWith('git worktree remove'))).toBe(false)
  })

  it('entfernt mit --apply die gemergten und zählt Fehler', () => {
    const ok = fake({ trees, git: open, exists: [wt('alt')] })
    expect(ok.run('tidy', '--apply')).toEqual({ ok: true })
    expect(ok.logs.at(-1)).toBe(`${wt('alt')} entfernt`)
    expect(ok.calls.at(-1)).toBe('git worktree prune')
    const failing = fake({
      trees,
      git: { ...open, [`worktree remove ${wt('alt')}`]: { ok: false, err: 'x' } },
      exists: [wt('alt')]
    })
    expect(failing.run('tidy', '--apply')).toEqual({ ok: false, message: '1 Worktrees nicht entfernt' })
    expect(failing.calls.at(-1)).toBe('git worktree prune')
  })

  it('lässt kürzlich benutzte stehen und nennt die Basis', () => {
    const recent = fake({
      trees,
      git: { [`rev-parse --git-path index@${wt('alt')}`]: { out: 'index' } },
      mtime: 99 * 3600 * 1000
    })
    expect(recent.run('tidy', '--base', 'main').message).toBe('Nichts aufzuräumen (Basis main).')
    const stale = fake({ trees, git: open, mtime: 80 * 3600 * 1000 })
    expect(stale.run('tidy').ok).toBe(true)
    expect(stale.logs).toHaveLength(1)
    const noIndex = fake({
      trees,
      git: { ...open, [`rev-parse --git-path index@${wt('alt')}`]: { ok: false } },
      mtime: 99 * 3600 * 1000
    })
    noIndex.run('tidy')
    expect(noIndex.logs).toHaveLength(1)
    const orphan = fake({
      trees: [{ path: wt('weg') }],
      git: {
        'worktree list --porcelain': { out: `${porcelain([])}\nworktree ${wt('weg')}\nHEAD a\ndetached\nprunable x\n` }
      }
    })
    orphan.run('tidy')
    expect(orphan.logs).toEqual([`verwaist ${wt('weg')}`])
  })
})
