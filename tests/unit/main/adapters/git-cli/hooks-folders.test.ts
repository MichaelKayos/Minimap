/** Die Ordner, in denen Git seine Hooks sucht (agent-inbox/61): relativ zum Arbeitsordner, leer, wenn sie draußen liegen. */
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { hooksFoldersOn } from '@src/main/adapters/git-cli/hooks-folders'
import { absolutePath } from '@src/shared/brands'

const top = absolutePath(process.cwd())
const over = (named: string | undefined, root: string | undefined = top) =>
  hooksFoldersOn({
    runGit: (async (args: readonly string[]) => {
      const stdout = args[0] === 'config' ? named : root
      return stdout === undefined ? { exitCode: 1, stdout: '', stderr: '' } : { exitCode: 0, stdout: stdout + '\n' }
    }) as never
  })

it.each<[string, string | undefined, string[]]>([
  ['ein Ordner im Projekt', '.githooks', ['.githooks']],
  ['ein absoluter Pfad im Projekt', join(top, 'werkzeug', 'hooks'), ['werkzeug/hooks']],
  ['ein Ordner draußen', join(top, '..', 'anderswo'), []],
  ['keine Einstellung', undefined, []]
])('%s', async (_name, named, expected) => {
  expect(await over(named)(top)).toEqual(expected)
})

it('zählt einen relativen Pfad ab der Wurzel des Checkouts', async () => {
  expect(await over('src/hooks')(absolutePath(join(top, 'src')))).toEqual(['hooks'])
})

it('bleibt leer, wenn Git nicht antwortet', async () => {
  const silent = hooksFoldersOn({ runGit: (async () => ({ reason: 'timeout' })) as never })
  expect(await silent(top)).toEqual([])
})
