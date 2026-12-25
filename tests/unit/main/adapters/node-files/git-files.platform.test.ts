import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { tryFileSymlink } from '@tests/file-symlink'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'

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

  it('Verknüpfungen: weder gelistet noch kopiert', async ({ skip }) => {
    skip(process.platform === 'win32', 'nicht unter Windows: Verweise auf Dateien brauchen dort besondere Rechte')
    await writeFile(join(root, 'ziel.txt'), 'z')
    await symlink(join(root, 'ziel.txt'), join(root, 'link.txt'))
    expect(await nodeGitFiles.readTextInside!(root, 'link.txt', 32)).toBeUndefined()
    expect(await nodeGitFiles.readReviewFile!(root, 'link.txt', 32)).toEqual({ reason: 'unreadable' })
    expect(await nodeGitFiles.listFiles(root)).toEqual(['ziel.txt'])
    expect(await nodeGitFiles.copyPlainFile(join(root, 'link.txt'), join(root, 'kopie.txt'))).toBe('skipped')
  })

  it('readTextInside liest Dateien im Ordner und verweigert Verknüpfungs-Ordner nach außen', async () => {
    const repo = join(root, 'repo')
    const elsewhere = join(root, 'draussen')
    await mkdir(join(repo, 'sub'), { recursive: true })
    await mkdir(elsewhere)
    await writeFile(join(repo, 'sub', 'ok.txt'), 'inhalt')
    await writeFile(join(elsewhere, 'geheim.txt'), 'secret')
    await symlink(elsewhere, join(repo, 'ausbruch'), 'junction')
    const read = (relative: string, max = 1024) => nodeGitFiles.readReviewFile!(repo, relative, max)
    await writeFile(join(repo, '-p'), 'Inhalt')
    expect(await nodeGitFiles.readTextInside!(repo, '-p', 32)).toBe('Inhalt')
    expect(await read('-p')).toEqual({ reason: 'unreadable' })
    expect(await read('sub/ok.txt', 6)).toEqual({ text: 'inhalt' })
    expect(await read('sub/ok.txt', 5)).toEqual({ reason: 'too-large' })
    expect(await read('ausbruch/geheim.txt')).toEqual({ reason: 'unreadable' })
    expect(await read('../draussen/geheim.txt')).toEqual({ reason: 'unreadable' })
    await writeFile(join(repo, 'bild'), 'x\0x')
    expect(await read('bild')).toEqual({ reason: 'binary' })
    expect(await nodeGitFiles.readTextInside!(repo, 'sub/ok.txt', 1024)).toBe('inhalt')
    expect(await nodeGitFiles.readTextInside!(repo, 'ausbruch/geheim.txt', 1024)).toBeUndefined()
    expect(await nodeGitFiles.readTextInside!(repo, '../draussen/geheim.txt', 1024)).toBeUndefined()
  })
})

describe('nodeGitFiles.readStartInside: der Anfang einer nicht verfolgten Datei (worktree-management/30)', () => {
  let root: string
  let worktree: string
  let elsewhere: string
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'minimap-start-inside-'))
    worktree = join(root, 'wt')
    elsewhere = join(root, 'draussen')
    await mkdir(join(worktree, 'sub'), { recursive: true })
    await mkdir(elsewhere)
    await writeFile(join(elsewhere, 'geheim.txt'), 'secret')
  })
  afterEach(() => rm(root, { recursive: true, force: true }))
  const read = (relative: string, max = 1024) => nodeGitFiles.readStartInside(worktree, relative, max)

  it('liest eine Datei ganz oder nur ihren Anfang, ohne halbes Zeichen', async () => {
    await writeFile(join(worktree, 'sub', 'ok.txt'), 'abö')
    expect(await read('sub/ok.txt')).toEqual({ text: 'abö', truncated: false })
    expect(await read('sub/ok.txt', 3)).toEqual({ text: 'ab', truncated: true })
  })

  it('nennt eine Binärdatei binär', async () => {
    await writeFile(join(worktree, 'bild.bin'), Buffer.from([1, 0, 2]))
    expect(await read('bild.bin')).toBe('binary')
  })

  it('liest nichts, was fehlt, ein Ordner ist oder aus dem Worktree führt', async () => {
    await symlink(elsewhere, join(worktree, 'ausbruch'), 'junction')
    for (const relative of [
      'fehlt.txt',
      'sub',
      'sub/',
      '',
      'ausbruch/geheim.txt',
      '../draussen/geheim.txt',
      join(elsewhere, 'geheim.txt')
    ])
      expect(await read(relative), relative).toBeUndefined()
  })

  it('folgt keinem Verweis auf einen Ordner am Ende', async () => {
    await symlink(elsewhere, join(worktree, 'ordner'), 'junction')
    expect(await read('ordner')).toBeUndefined()
  })

  it('folgt keinem Verweis auf eine Datei am Ende', async (context) => {
    if (!(await tryFileSymlink(join(elsewhere, 'geheim.txt'), join(worktree, 'link.txt'))))
      return context.skip('Windows erlaubt hier keine Verweise auf Dateien')
    expect(await read('link.txt')).toBeUndefined()
  })
})
