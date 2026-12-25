import { describe, it, expect } from 'vitest'
import { writeFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { realGitRepo } from './real-git'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { readHistory, readInspection, readComparison, type GitBarSources } from '@src/main/git/git-bar'
import { repositoryScope, type Inspection } from '@src/shared/git/explore'
import { revisionCurrent } from '@src/main/git/revision-edit'
import { runQuiet } from '@src/main/git/quiet-actions'
import { selectableHunks, lineIds } from '@src/shared/git/partial-index'

async function repository() {
  const { repo, cli, git } = await realGitRepo()
  await git('config', 'user.email', 'ada@example.invalid')
  await git('config', 'user.name', 'Ada')
  await git('config', 'core.autocrlf', 'false')
  await git('config', 'commit.gpgSign', 'false')
  const path = '-datei [eins].txt'
  const write = (text: string) => writeFile(join(repo, path), text)
  await write('eins\n')
  await git('add', '--', path)
  await git('commit', '-m', 'Start [1]')
  const hash = (await git('rev-parse', 'HEAD')).trim()
  const sources: GitBarSources = {
    cli,
    files: nodeGitFiles,
    platform: process.platform === 'win32' ? 'win32' : 'posix',
    readText: async () => undefined,
    readInside: (top, entry) => readFile(join(top, entry), 'utf8')
  }
  const inspect = (query: Inspection) => readInspection(repo, query, sources)
  return { repo, cli, git, path, hash, write, sources, inspect }
}
describe('Git-Kontrollzentrum mit echtem Git', () => {
  it('trennt alle drei Konfliktstufen vom Ergebnis der Arbeitskopie', { timeout: 60000 }, async () => {
    const { cli, repo, git, write, inspect, path } = await repository()
    await git('switch', '-c', 'topic')
    await write('Thema\n')
    await git('commit', '-am', 'Thema')
    const target = (await git('rev-parse', 'HEAD')).trim()
    await git('switch', 'main')
    await write('Basiszweig\n')
    await git('commit', '-am', 'Basiszweig')
    const head = (await git('rev-parse', 'HEAD')).trim()
    expect(await cli.editRevision(repo, { operation: 'merge', target, head, branch: 'main' })).toMatchObject({
      exitCode: 1
    })
    for (const stage of [1, 2, 3] as const) {
      expect(await inspect({ kind: 'index', path, stage })).toMatchObject({
        ok: true,
        text: ['eins\n', 'Basiszweig\n', 'Thema\n'][stage - 1]
      })
    }
    expect(await inspect({ kind: 'working', path })).toMatchObject({
      ok: true,
      entry: path,
      text: expect.stringContaining('<<<<<<<')
    })
    expect(await cli.abortOperation(repo, 'merge')).toMatchObject({ exitCode: 0 })
    expect(await git('status', '--porcelain')).toBe('')
  })
  it(
    'merkt einzelne Zeilen vor, hebt den Abschnitt auf und verweigert eine überholte Auswahl',
    { timeout: 60000 },
    async () => {
      const { repo, cli, git, path, write } = await repository()
      await write('eins\nzwei\ndrei\n')
      const diff = async (staged: boolean) => {
        const read = await cli.workingPatch(repo, staged, [path])
        return 'stdout' in read ? read.stdout : ''
      }
      const source = await diff(false)
      const hunk = selectableHunks(source, path)[0]!
      expect(hunk).toBeDefined()
      const selection = { source, path, staged: false, hunk: 0, lines: [lineIds(hunk)[0]!] }
      expect(await runQuiet(cli, repo, { kind: 'partial-index', selection })).toMatchObject({ exitCode: 0 })
      expect(await git('show', ':' + path)).toBe('eins\nzwei\n')
      expect(await runQuiet(cli, repo, { kind: 'partial-index', selection })).toEqual({ reason: 'refused' })
      const staged = await diff(true)
      const lines = lineIds(selectableHunks(staged, path)[0]!)
      expect(
        await runQuiet(cli, repo, {
          kind: 'partial-index',
          selection: { ...selection, source: staged, lines, staged: true }
        })
      ).toMatchObject({ exitCode: 0 })
      expect(await git('show', ':' + path)).toBe('eins\n')
      expect(await readFile(join(repo, path), 'utf8')).toBe('eins\nzwei\ndrei\n')
    }
  )
  it(
    'legt Branch und Tag ohne Checkout an, benennt den aktuellen Branch um und sichert nur ausgewählte Dateien',
    { timeout: 60000 },
    async () => {
      const { repo, cli, git, write, hash, path } = await repository()
      const start = { head: hash, branch: 'main' }
      for (const operation of ['branch', 'tag'] as const) {
        const edit = { ...start, operation, target: hash, name: 'test-' + operation }
        expect(await cli.editRevision(repo, edit)).toMatchObject({ exitCode: 0 })
        expect(await git('rev-parse', edit.name)).toBe(hash + '\n')
      }
      expect(await git('branch', '--show-current')).toBe('main\n')
      expect(await cli.editRevision(repo, { ...start, operation: 'rename', name: 'next' })).toMatchObject({
        exitCode: 0
      })
      const reset = { ...start, operation: 'mixed' as const, target: hash }
      expect(await revisionCurrent(cli, repo, reset)).toBe(false)
      await write('Stash\n')
      await writeFile(join(repo, 'keep.txt'), 'keep')
      expect(await revisionCurrent(cli, repo, { ...reset, branch: 'next' })).toBe(false)
      const stash = { head: hash, branch: 'next', operation: 'stash-files' as const, paths: [path] }
      expect(await revisionCurrent(cli, repo, stash)).toBe(true)
      expect(await cli.editRevision(repo, stash)).toMatchObject({ exitCode: 0 })
      expect(await readFile(join(repo, path), 'utf8')).toBe('eins\n')
      expect(await readFile(join(repo, 'keep.txt'), 'utf8')).toBe('keep')
    }
  )
  it('übernimmt einen Commit, kehrt ihn um und trennt Soft und Mixed Reset', { timeout: 60000 }, async () => {
    const { repo, cli, git, hash, write } = await repository()
    await git('switch', '-c', 'topic')
    await write('zwei\n')
    await git('commit', '-am', 'Zwei')
    const target = (await git('rev-parse', 'HEAD')).trim()
    await git('switch', 'main')
    const head = async () => (await git('rev-parse', 'HEAD')).trim()
    for (const operation of ['cherry-pick', 'revert'] as const) {
      expect(await cli.editRevision(repo, { head: await head(), branch: 'main', operation, target })).toMatchObject({
        exitCode: 0
      })
    }
    expect(await git('diff', hash, 'HEAD')).toBe('')
    expect(
      await cli.editRevision(repo, { head: await head(), branch: 'main', operation: 'soft', target })
    ).toMatchObject({ exitCode: 0 })
    expect(await git('diff', '--cached')).toContain('+eins')
    await git('restore', '--staged', '--worktree', '.')
    expect(
      await cli.editRevision(repo, { head: await head(), branch: 'main', operation: 'mixed', target: hash })
    ).toMatchObject({ exitCode: 0 })
    expect(await git('diff')).toContain('+zwei')
    expect(await git('diff', '--cached')).toBe('')
  })
  it(
    'zeigt getrennte Historien, sucht vor der Seitengrenze und lässt HEAD und Index unverändert',
    { timeout: 60000 },
    async () => {
      const { repo, git, path, hash, write, sources, inspect } = await repository()
      await git('tag', 'v1')
      await git('switch', '--orphan', 'other')
      await write('zwei\n')
      await git('add', '--', path)
      await git('commit', '-m', 'Andere Linie')
      const head = await git('rev-parse', 'HEAD')
      const all = repositoryScope()
      expect(await readHistory(repo, 1, sources, all)).toMatchObject({ ok: true, more: true })
      expect(await readHistory(repo, 1, sources, { ...all, skip: 1 })).toMatchObject({
        ok: true,
        more: false,
        line: [{ hash: expect.any(String) }]
      })
      const history = await readHistory(repo, 10, sources, all)
      expect(history.ok && history.line.map((row) => row.subject).sort()).toEqual(['Andere Linie', 'Start [1]'])
      expect(
        await readHistory(repo, 1, sources, {
          ...all,
          author: 'ada',
          subject: '[1]',
          since: '2000-01-01',
          until: '2099-12-31'
        })
      ).toMatchObject({ ok: true, line: [{ hash }], more: false })
      expect(await readHistory(repo, 1, sources, { ...all, ref: 'refs/tags/v1', path })).toMatchObject({
        ok: true,
        line: [{ hash }]
      })
      expect(await inspect({ kind: 'refs' })).toMatchObject({ ok: true, text: expect.stringContaining('refs/tags/v1') })
      expect(await readComparison(repo, { base: 'refs/tags/v1', tip: 'HEAD' }, sources)).toMatchObject({
        ok: true,
        base: hash,
        tip: head.trim(),
        fileCount: 1,
        files: [{ path }]
      })
      expect(await readComparison(repo, { base: hash, tip: 'HEAD', path: 'unknown.txt' }, sources)).toMatchObject({
        ok: false,
        reason: 'unknown'
      })
      expect(await readComparison(repo, { base: hash, tip: 'HEAD', path }, sources)).toMatchObject({
        ok: true,
        patch: expect.stringContaining('+zwei')
      })
      expect(await inspect({ kind: 'mergeBase', base: hash, tip: 'HEAD' })).toMatchObject({ ok: false })
      expect(await git('rev-parse', 'HEAD')).toBe(head)
      expect(await git('status', '--porcelain')).toBe('')
    }
  )
  it('trennt Baum, Herkunft, Index und Arbeitsdatei und folgt Umbenennungen', { timeout: 60000 }, async () => {
    const { repo, git, path, hash, write, sources, inspect } = await repository()
    await write('Index\n')
    await git('add', '--', path)
    await write('Arbeitskopie\n')
    expect(await inspect({ kind: 'tree', hash })).toMatchObject({ ok: true, text: path + '\0' })
    expect(await inspect({ kind: 'file', path, hash })).toMatchObject({ ok: true, text: 'eins\n' })
    expect(await inspect({ kind: 'blame', hash, path })).toMatchObject({
      ok: true,
      text: expect.stringContaining('Ada')
    })
    expect(await inspect({ kind: 'index', path })).toMatchObject({ ok: true, text: 'Index\n' })
    expect(await inspect({ kind: 'working', path })).toMatchObject({ ok: true, text: 'Arbeitskopie\n' })
    await git('restore', '--source=HEAD', '--staged', '--worktree', '--', path)
    await git('mv', '--', path, 'neu.txt')
    await git('commit', '-m', 'Umbenannt')
    expect(await readHistory(repo, 5, sources, { ...repositoryScope(), ref: 'HEAD', path: 'neu.txt' })).toMatchObject({
      ok: true,
      line: [{ subject: 'Umbenannt' }, { hash }]
    })
    await writeFile(join(repo, '.gitignore'), 'temp.txt\n')
    await writeFile(join(repo, 'temp.txt'), 'ignoriert')
    expect(await inspect({ kind: 'ignored' })).toMatchObject({ ok: true, text: 'temp.txt\0' })
  })
})
