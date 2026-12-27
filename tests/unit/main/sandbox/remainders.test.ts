// ADR 0048: Reste im Sandbox-Ordner aufräumen, nur eigene und nur, was niemand mehr braucht.
import { mkdir, readdir, readFile, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { withDeletionSettled, withMovedTo } from '@src/shared/sandbox/marker'
import { agent, deletionIn, marked, never, NOW, tempPlace } from './deletion.testutil'

let temp: string
let root: AbsolutePath
let clean: () => Promise<void>
beforeEach(async () => {
  ;({ temp, root, clean } = await tempPlace())
  await mkdir(root, { recursive: true })
})
afterEach(() => clean())

const box = (name: string) => join(root, name)

describe('Reste des Löschens', () => {
  it('bringt ein abgebrochenes Löschen zu Ende, mit Worktrees und Daten', async () => {
    await marked(box('.loeschen-abc234'), 'abc234')
    await mkdir(box('.loeschen-abc234.worktrees/ast'), { recursive: true })
    const target = deletionIn(root)
    const report = await target.finishRemainders({ signal: never() })
    expect(report).toEqual({ finished: ['.loeschen-abc234'], remaining: [], restored: [] })
    expect(await readdir(root)).toEqual([])
    expect(target.planData).toHaveBeenCalledExactlyOnceWith([box('sandbox-abc234'), box('sandbox-abc234.worktrees')])
    expect(target.forget).toHaveBeenCalledExactlyOnceWith(undefined)
  })

  it('nimmt aus der alten Kopie einer behaltenen mit, was der Nutzer schrieb, statt es zu löschen', async () => {
    const folder = await marked(box('.loeschen-abc234'), 'abc234')
    const marker = join(folder, '.minimap', 'sandbox.json')
    const kept = join(temp, 'projekte', 'sandbox-abc234')
    await writeFile(marker, withMovedTo(await readFile(marker, 'utf8'), kept) ?? '')
    const target = deletionIn(root)
    expect(await target.finishRemainders({ signal: never() })).toMatchObject({ finished: ['.loeschen-abc234'] })
    expect(target.forget).toHaveBeenCalledExactlyOnceWith([kept, `${kept}.worktrees`])
  })

  it('räumt auch die Worktrees, die beim Umbenennen stehen blieben, wenn dort niemand arbeitet', async () => {
    const marker = join(await marked(box('.loeschen-abc234'), 'abc234'), '.minimap', 'sandbox.json')
    await writeFile(marker, withDeletionSettled(await readFile(marker, 'utf8'), NOW) ?? '')
    await mkdir(box('sandbox-abc234.worktrees/ast'), { recursive: true })
    const target = deletionIn(root)
    target.work.agents = [agent(box('sandbox-abc234.worktrees/ast'))]
    expect(await target.finishRemainders({ signal: never() })).toMatchObject({ remaining: ['.loeschen-abc234'] })
    expect(await readdir(root)).toHaveLength(2)
    target.work.agents = []
    expect(await target.finishRemainders({ signal: never() })).toMatchObject({ finished: ['.loeschen-abc234'] })
    expect(await readdir(root)).toEqual([])
  })

  it('lässt die Daten und Worktrees einer neuen Sandbox mit derselben Kennung', async () => {
    await marked(box('.loeschen-abc234'), 'abc234')
    await marked(box('sandbox-abc234'), 'abc234')
    await mkdir(box('sandbox-abc234.worktrees'))
    const target = deletionIn(root)
    expect(await target.finishRemainders({ signal: never() })).toMatchObject({ finished: ['.loeschen-abc234'] })
    expect((await readdir(root)).sort()).toEqual(['sandbox-abc234', 'sandbox-abc234.worktrees'])
    expect(target.planData).not.toHaveBeenCalled()
  })

  it('entfernt die leere Hülle, wenn nur noch sie da ist', async () => {
    await mkdir(box('.loeschen-abc234/.minimap'), { recursive: true })
    await mkdir(box('.loeschen-abc235'))
    expect((await deletionIn(root).finishRemainders({ signal: never() })).finished).toHaveLength(2)
    expect(await readdir(root)).toEqual([])
  })

  it.each(['.loeschen-abc234', 'sandbox-abc234'])(
    'lässt die leere Hülle, solange %s.worktrees daneben liegt: Ein Löschen räumt sie zuerst weg',
    async (name) => {
      await mkdir(box('.loeschen-abc234/.minimap'), { recursive: true })
      await mkdir(box(`${name}.worktrees/ast`), { recursive: true })
      await writeFile(box(`${name}.worktrees/ast/w.txt`), 'w')
      const target = deletionIn(root)
      const report = await target.finishRemainders({ signal: never() })
      expect(report).toEqual({ finished: [], remaining: ['.loeschen-abc234'], restored: [] })
      expect(await readFile(box(`${name}.worktrees/ast/w.txt`), 'utf8')).toBe('w')
      expect(target.planData).not.toHaveBeenCalled()
    }
  )

  it('lässt die leere Hülle, wenn sich nicht sagen lässt, ob Worktrees daneben liegen', async () => {
    await mkdir(box('.loeschen-abc234'))
    const { kind } = sandboxFolders(undefined, async () => {})
    const target = deletionIn(root, {
      folders: { kind: async (path) => (path.endsWith('.worktrees') ? { reason: 'denied' } : kind(path)) }
    })
    expect(await target.finishRemainders({ signal: never() })).toMatchObject({ remaining: ['.loeschen-abc234'] })
    expect(await readdir(root)).toEqual(['.loeschen-abc234'])
  })

  it('entfernt die leere Hülle neben einer neuen Sandbox mit derselben Kennung, deren Worktrees bleiben', async () => {
    await mkdir(box('.loeschen-abc234'))
    await marked(box('sandbox-abc234'), 'abc234')
    await mkdir(box('sandbox-abc234.worktrees/ast'), { recursive: true })
    await writeFile(box('sandbox-abc234.worktrees/ast/w.txt'), 'w')
    const target = deletionIn(root)
    expect(await target.finishRemainders({ signal: never() })).toMatchObject({ finished: ['.loeschen-abc234'] })
    expect((await readdir(root)).sort()).toEqual(['sandbox-abc234', 'sandbox-abc234.worktrees'])
    expect(await readFile(box('sandbox-abc234.worktrees/ast/w.txt'), 'utf8')).toBe('w')
  })

  it('lässt, was nicht als eigener Rest zu erkennen ist', async () => {
    await mkdir(box('.loeschen-abc234'))
    await writeFile(box('.loeschen-abc234/wichtig.txt'), 'x')
    await marked(box('.loeschen-abc235'), 'abc235', 'fremd')
    await marked(join(temp, 'draussen'), 'abc236')
    await symlink(join(temp, 'draussen'), box('.loeschen-abc236'), 'junction')
    await marked(box('.loeschen-kopie'), 'abc237')
    const target = deletionIn(root)
    const report = await target.finishRemainders({ signal: never() })
    expect(report.finished).toEqual([])
    expect(report.remaining).toHaveLength(3)
    expect(await readdir(root)).toHaveLength(4)
    expect(await readFile(join(temp, 'draussen', 'inhalt.txt'), 'utf8')).toBe('x')
    expect(target.forget).not.toHaveBeenCalled()
  })

  it('hört mit der Frist auf', async () => {
    await marked(box('.loeschen-abc234'), 'abc234')
    const report = await deletionIn(root).finishRemainders({ signal: AbortSignal.abort() })
    expect(report).toEqual({ finished: [], remaining: ['.loeschen-abc234'], restored: [] })
    expect(await readdir(box('.loeschen-abc234'))).toContain('inhalt.txt')
  })
})

describe('Reste des Anlegens', () => {
  it('gehen nur mit der Zusage des Aufrufers', async () => {
    await mkdir(box('.anlegen-abc234/sandbox-abc234'), { recursive: true })
    await mkdir(box('.anlegen-abc235/sandbox-abc235'), { recursive: true })
    const target = deletionIn(root)
    expect((await target.finishRemainders({ signal: never() })).remaining).toHaveLength(2)
    const report = await target.finishRemainders({ signal: never(), staging: (id) => id === 'abc234' })
    expect(report).toEqual({ finished: ['.anlegen-abc234'], remaining: ['.anlegen-abc235'], restored: [] })
    expect(await readdir(root)).toEqual(['.anlegen-abc235'])
  })
})

it('hat ohne Sandbox-Ordner nichts zu tun', async () => {
  const missing = absolutePath(join(temp, 'fehlt'))
  expect(await deletionIn(missing).finishRemainders({ signal: never() })).toEqual({
    finished: [],
    remaining: [],
    restored: []
  })
})
