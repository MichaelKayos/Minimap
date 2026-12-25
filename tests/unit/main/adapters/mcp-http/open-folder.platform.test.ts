/**
 * Die Kopfzeile `X-Minimap-Folder` vor dem Dateisystem (mcp-server/04, 05, Spec Q18): fehlt sie oder ist sie leer,
 * `folder-missing`; steht darin eine Variable, die der Client nicht erweitert hat (`${PWD}` unter Windows ohne PWD),
 * `folder-unexpanded`. Alles andere ist ein Ordner, den `openFolderOf` prüft.
 */
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { folderHeaderRefusal, openFolderOf } from '@src/main/adapters/mcp-http/open-folder'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { pathPlatformFor, samePath } from '@src/shared/path-containment'

const platform = pathPlatformFor(process.platform)

describe('Kopfzeile des Ordners', () => {
  it('fehlt oder leer: folder-missing', () => {
    expect(folderHeaderRefusal(undefined)).toBe('folder-missing')
    expect(folderHeaderRefusal('')).toBe('folder-missing')
  })

  it.each(['${PWD}', '${MINIMAP_FOLDER}', '${PWD:-}', '${PWD:-C:\\code}', '${_X1}'])(
    '%s wörtlich: folder-unexpanded',
    (header) => expect(folderHeaderRefusal(header)).toBe('folder-unexpanded')
  )

  it.each(['/home/lea/projekt', 'C:\\code\\projekt', '$PWD', '${pwd}', '${PWD}/sub', 'x${PWD}', '${1X}'])(
    '%s ist ein Ordner, den das Dateisystem prüft',
    (header) => expect(folderHeaderRefusal(header)).toBeUndefined()
  )
})

/**
 * Welcher Ordner zählt (Entscheidung 2026-12-18 „Umgebung, Unterordner, Worktrees“): der Ordner einer offenen
 * Umgebung, jeder Ordner darin und jeder Ordner in einem Worktree desselben Repositorys (gleicher gemeinsamer
 * Git-Ordner) wie eine offene Umgebung. Zurück kommen die offene Umgebung und der Checkout, in dem der Ordner liegt.
 */
describe('Ordner einer offenen Umgebung', () => {
  let base: string
  let main: AbsolutePath
  let sibling: AbsolutePath
  let inside: AbsolutePath

  /** Ein Worktree wie `git worktree add`: `.git` als Datei, Verwaltung unter `<main>/.git/worktrees/<name>`. */
  async function worktree(folder: string, name: string): Promise<void> {
    const admin = join(main, '.git', 'worktrees', name)
    await mkdir(admin, { recursive: true })
    await mkdir(join(folder, 'src'), { recursive: true })
    await writeFile(join(folder, '.git'), `gitdir: ${admin}\n`)
    await writeFile(join(admin, 'commondir'), '../..\n')
    await writeFile(join(admin, 'gitdir'), join(folder, '.git') + '\n')
  }

  beforeEach(async () => {
    base = await realpath(await mkdtemp(join(tmpdir(), 'open-folder-')))
    main = absolutePath(join(base, 'main'))
    sibling = absolutePath(join(base, 'zweig'))
    inside = absolutePath(join(main, '.claude', 'worktrees', 'x'))
    await mkdir(join(main, '.git'), { recursive: true })
    await mkdir(join(main, 'src', 'tief'), { recursive: true })
    await writeFile(join(main, '.git', 'HEAD'), 'ref: refs/heads/main\n')
    await worktree(sibling, 'zweig')
    await worktree(inside, 'x')
  })
  afterEach(() => rm(base, { recursive: true, force: true }))

  it('der Ordner der Umgebung selbst', async () => {
    expect(await openFolderOf(main, [main], platform)).toEqual({ environment: main, checkout: main })
  })

  it('ein Ordner darin, auch über .. erreicht', async () => {
    expect(await openFolderOf(join(main, 'src', 'tief'), [main], platform)).toEqual({
      environment: main,
      checkout: main
    })
    expect(await openFolderOf(join(main, 'src', 'tief', '..'), [main], platform)).toEqual({
      environment: main,
      checkout: main
    })
  })

  it('ein Geschwister-Worktree desselben Repositorys und ein Ordner darin, mit dem Worktree als Checkout', async () => {
    expect(await openFolderOf(sibling, [main], platform)).toEqual({ environment: main, checkout: sibling })
    expect(await openFolderOf(join(sibling, 'src'), [main], platform)).toEqual({ environment: main, checkout: sibling })
  })

  it('ein Worktree unter der Umgebung (.claude/worktrees/x) hat sich selbst als Checkout', async () => {
    expect(await openFolderOf(join(inside, 'src'), [main], platform)).toEqual({ environment: main, checkout: inside })
  })

  it('ist ein Worktree offen, zählt auch der Haupt-Checkout', async () => {
    expect(await openFolderOf(join(main, 'src'), [sibling], platform)).toEqual({ environment: sibling, checkout: main })
  })

  it('ein fremdes Repository, ein Ordner ohne Git, ein relativer Pfad und einer, den es nicht gibt, zählen nicht', async () => {
    const other = join(base, 'fremd')
    await mkdir(join(other, '.git'), { recursive: true })
    await mkdir(join(base, 'lose'))
    expect(await openFolderOf(other, [main], platform)).toBeUndefined()
    expect(await openFolderOf(join(base, 'lose'), [main], platform)).toBeUndefined()
    expect(await openFolderOf('main', [main], platform)).toBeUndefined()
    expect(await openFolderOf(join(base, 'fehlt'), [main], platform)).toBeUndefined()
  })

  it('ein fremdes Repository unter der Umgebung zählt zur Umgebung, nicht als eigener Checkout', async () => {
    const vendored = join(main, 'vendor', 'lib')
    await mkdir(join(vendored, '.git'), { recursive: true })
    expect(await openFolderOf(vendored, [main], platform)).toEqual({ environment: main, checkout: main })
  })

  it('von zwei offenen Umgebungen ineinander gilt die innere', async () => {
    const sub = absolutePath(join(main, 'src'))
    expect(await openFolderOf(join(sub, 'tief'), [main, sub], platform)).toEqual({ environment: sub, checkout: sub })
  })

  // Wie ein Kurzname unter Windows (`C:\\Users\\RUNNER~1`): eine andere Form desselben Ordners auf einer der Seiten.
  it('eine Umgebung, offen über einen Verweis, und ein Ordner über den echten Pfad, und umgekehrt', async () => {
    const link = absolutePath(join(base, 'verweis'))
    await symlink(main, link, 'junction')
    expect(await openFolderOf(join(main, 'src'), [link], platform)).toEqual({ environment: link, checkout: link })
    expect(await openFolderOf(join(link, 'src'), [main], platform)).toEqual({ environment: main, checkout: main })
    expect(await openFolderOf(join(sibling, 'src'), [link], platform)).toEqual({ environment: link, checkout: sibling })
  })

  it('eine offene Umgebung, die es nicht mehr gibt, zählt nicht', async () => {
    const gone = absolutePath(join(base, 'weg'))
    expect(await openFolderOf(join(main, 'src'), [gone, main], platform)).toEqual({ environment: main, checkout: main })
    expect(await openFolderOf(gone, [gone], platform)).toBeUndefined()
  })

  // Claude Code schickt `${PWD}` so, wie die Shell ihn schreibt; Git schreibt `gitdir:` unter Windows mit `/`.
  it('unter Windows zählen / statt \\ und eine andere Schreibung, auch im Worktree', async ({ skip }) => {
    skip(process.platform !== 'win32', 'nur unter Windows: dort sind / und \\ und groß und klein derselbe Pfad')
    const spelled = (path: string) => path.replaceAll('\\', '/').toLowerCase()
    await writeFile(join(sibling, '.git'), `gitdir: ${spelled(join(main, '.git', 'worktrees', 'zweig'))}\n`)
    expect(await openFolderOf(spelled(join(main, 'src')), [main], platform)).toEqual({
      environment: main,
      checkout: main
    })
    const opened = await openFolderOf(spelled(join(sibling, 'src')), [main], platform)
    expect(opened?.environment).toBe(main)
    expect(samePath(opened?.checkout ?? '', sibling, platform)).toBe(true)
  })
})
