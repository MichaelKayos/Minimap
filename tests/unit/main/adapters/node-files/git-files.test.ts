import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nodeGitFiles } from '../../../../../src/main/adapters/node-files/git-files'

describe('nodeGitFiles.copyFile: die Datei des Tickets in einen Worktree (worktree-management/04)', () => {
  let root: string
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'minimap-git-files-'))
  })
  afterEach(() => rm(root, { recursive: true, force: true }))

  it('legt fehlende Ordner an und ersetzt eine vorhandene Datei', async () => {
    const from = join(root, 'ticket.md')
    const worktree = join(root, 'wt')
    const to = join(worktree, '.scratch', 'f', 'issues', 'ticket.md')
    await mkdir(worktree)
    await writeFile(from, 'neu')
    expect(await nodeGitFiles.copyFile(from, to, worktree)).toBe('copied')
    await writeFile(from, 'neuer')
    expect(await nodeGitFiles.copyFile(from, to, worktree)).toBe('copied')
    expect(await readFile(to, 'utf8')).toBe('neuer')
  })

  it('ohne Quelle: `failed`, keine Ausnahme', async () => {
    expect(await nodeGitFiles.copyFile(join(root, 'fehlt.md'), join(root, 'x.md'), root)).toBe('failed')
  })

  it('führt ein Ordner im Worktree über eine Verknüpfung hinaus, kopiert es nichts: `outside`', async () => {
    const worktree = join(root, 'wt')
    const elsewhere = join(root, 'draussen')
    await mkdir(worktree)
    await mkdir(elsewhere)
    // Eine Verzeichnisverbindung: unter Windows ohne besonderes Recht.
    await symlink(elsewhere, join(worktree, '.scratch'), 'junction')
    await writeFile(join(root, 'ticket.md'), 'neu')
    const to = join(worktree, '.scratch', 'f', 'issues', 'ticket.md')
    expect(await nodeGitFiles.copyFile(join(root, 'ticket.md'), to, worktree)).toBe('outside')
    expect(await readdir(elsewhere)).toEqual([])
  })
})

describe('nodeGitFiles für die Vorbereitung eines Worktrees (worktree-management/06)', () => {
  let root: string
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'minimap-prepare-files-'))
  })
  afterEach(() => rm(root, { recursive: true, force: true }))

  it('readConfig liest eine kleine Datei und sagt nichts, wenn sie fehlt oder ein Ordner ist', async () => {
    await writeFile(join(root, 'worktree.json'), '{}')
    expect(await nodeGitFiles.readConfig(join(root, 'worktree.json'))).toBe('{}')
    expect(await nodeGitFiles.readConfig(join(root, 'fehlt.json'))).toBeUndefined()
    expect(await nodeGitFiles.readConfig(root)).toBeUndefined()
  })

  it('readConfig liest nichts über 256 KB', async () => {
    await writeFile(join(root, 'gross.json'), 'x'.repeat(256 * 1024 + 1))
    expect(await nodeGitFiles.readConfig(join(root, 'gross.json'))).toBeUndefined()
  })

  it('listFiles nennt alle Dateien darunter, relativ mit /', async () => {
    await mkdir(join(root, 'a', 'b'), { recursive: true })
    await writeFile(join(root, 'a', 'eins.txt'), '1')
    await writeFile(join(root, 'a', 'b', 'zwei.txt'), '2')
    expect((await nodeGitFiles.listFiles(root))?.sort()).toEqual(['a/b/zwei.txt', 'a/eins.txt'])
    expect(await nodeGitFiles.listFiles(join(root, 'fehlt'))).toBeUndefined()
  })

  it('copyPlainFile kopiert, legt Ordner an und ersetzt nichts', async () => {
    await writeFile(join(root, '.env'), 'A=1')
    const to = join(root, 'wt', 'x', '.env')
    expect(await nodeGitFiles.copyPlainFile(join(root, '.env'), to)).toBe('copied')
    expect(await readFile(to, 'utf8')).toBe('A=1')
    await writeFile(join(root, '.env'), 'A=2')
    expect(await nodeGitFiles.copyPlainFile(join(root, '.env'), to)).toBe('skipped')
    expect(await readFile(to, 'utf8')).toBe('A=1')
    expect(await nodeGitFiles.copyPlainFile(join(root, 'fehlt'), join(root, 'y'))).toBe('failed')
  })

  it('copyPlainFile mit Worktree: Ein Ziel hinter einer Verknüpfung wird übersprungen, nichts landet draußen', async () => {
    const worktree = join(root, 'wt')
    const elsewhere = join(root, 'draussen')
    await mkdir(worktree)
    await mkdir(elsewhere)
    await symlink(elsewhere, join(worktree, 'node_modules'), 'junction')
    await writeFile(join(root, '.env'), 'A=1')
    const to = join(worktree, 'node_modules', 'x', '.env')
    expect(await nodeGitFiles.copyPlainFile(join(root, '.env'), to, worktree)).toBe('skipped')
    expect(await readdir(elsewhere)).toEqual([])
  })

  it.skipIf(process.platform === 'win32')('Verknüpfungen: weder gelistet noch kopiert', async () => {
    await writeFile(join(root, 'ziel.txt'), 'z')
    await symlink(join(root, 'ziel.txt'), join(root, 'link.txt'))
    expect(await nodeGitFiles.listFiles(root)).toEqual(['ziel.txt'])
    expect(await nodeGitFiles.copyPlainFile(join(root, 'link.txt'), join(root, 'kopie.txt'))).toBe('skipped')
  })
})
