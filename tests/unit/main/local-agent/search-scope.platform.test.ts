// `search` mit `path` gegen echte Ordner, den Node-Adapter des Datei-Ports und echtes ripgrep (ollama-integration/05):
// über einen Verweis im Arbeitsordner, in node_modules, nie nach draußen (G4).
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { ripgrepTextSearch } from '@src/main/adapters/ripgrep/text-search'
import { createToolRegistry, ownTools, type ToolStep } from '@src/main/local-agent'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'

let root: string
let folder: AbsolutePath
const registry = createToolRegistry(ownTools({ files: environmentFiles, search: ripgrepTextSearch }))
const search = async (path?: string): Promise<unknown> => {
  const step: ToolStep = await registry.call(
    'search',
    { pattern: 'nadel', ...(path !== undefined && { path }) },
    { folder }
  )
  return step.kind === 'result' ? step.result : step.kind
}
// Unter Windows ohne Rechte für Verweise: eine Junction, wie in `boundary.platform.test.ts`.
const kind = process.platform === 'win32' ? 'junction' : 'dir'

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-search-scope-')))
  folder = absolutePath(join(root, 'arbeit'))
  await mkdir(join(folder, 'src', 'tief'), { recursive: true })
  await mkdir(join(folder, 'node_modules', 'paket'), { recursive: true })
  await mkdir(join(root, 'draussen'))
  await writeFile(join(folder, '.gitignore'), 'node_modules/\n')
  await writeFile(join(folder, 'src', 'tief', 'a.ts'), 'eine nadel\n')
  await writeFile(join(folder, 'node_modules', 'paket', 'index.js'), 'nadel im paket\n')
  await writeFile(join(root, 'draussen', 'geheim.txt'), 'nadel draußen\n')
  await symlink(join(folder, 'src'), join(folder, 'quelle'), kind)
  await symlink(join(root, 'draussen'), join(folder, 'raus'), kind)
  await symlink(folder, join(folder, 'selbst'), kind)
})

afterAll(() => rm(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 }))

describe('search mit path (ollama-integration/05, G4, G14)', () => {
  it('sucht über einen Verweis im Arbeitsordner und nennt die Treffer unter dem genannten Pfad', async () => {
    expect(await search('quelle')).toEqual({ text: 'quelle/tief/a.ts:1: eine nadel' })
    expect(await search('quelle/tief')).toEqual({ text: 'quelle/tief/a.ts:1: eine nadel' })
  })

  it('nennt die Treffer über einen Verweis auf den Arbeitsordner selbst mit `/` unter dem genannten Pfad', async () => {
    expect(await search('selbst')).toEqual({ text: 'selbst/src/tief/a.ts:1: eine nadel' })
  })

  // Unter Windows braucht ein Datei-Verweis Rechte, die ein Test nicht hat (wie in `boundary.platform.test.ts`).
  it.skipIf(process.platform === 'win32')(
    'nennt die Treffer über einen Datei-Verweis unter dem genannten Pfad',
    async () => {
      await symlink(join(folder, 'src', 'tief', 'a.ts'), join(folder, 'kurz.ts'), 'file')
      expect(await search('kurz.ts')).toEqual({ text: 'kurz.ts:1: eine nadel' })
    }
  )

  it('weist einen Verweis nach draußen ab, ohne dort zu suchen', async () => {
    expect(await search('raus')).toEqual({ reason: 'outside' })
  })

  it('sucht in node_modules, wenn path es nennt; der ganze Ordner lässt es aus', async () => {
    expect(await search('node_modules')).toEqual({ text: 'node_modules/paket/index.js:1: nadel im paket' })
    expect(await search()).toEqual({ text: 'src/tief/a.ts:1: eine nadel' })
  })
})
