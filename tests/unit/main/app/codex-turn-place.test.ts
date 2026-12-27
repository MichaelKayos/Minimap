/** Was der Zusammenbau dem Turn von Codex mitgibt (agent-inbox/61): Startordner, Ordnerserver und die Hook-Ordner von Git. */
import { expect, it, vi } from 'vitest'
import { codexTurnPlace } from '@src/main/app/codex-turn-place'
import { absolutePath } from '@src/shared/brands'

const codexTurns = vi.hoisted(() => vi.fn((_deps: object) => ({})))
vi.mock('@src/main/adapters/codex/agent-turns', () => ({ codexTurns }))
const { codexAgent } = await import('@src/main/adapters/codex/agent')

it('nennt dem Turn die Ordner aus core.hooksPath', async () => {
  const cwd = absolutePath(process.cwd())
  const runGit = async ([command]: readonly string[]) =>
    ({ exitCode: 0, stdout: command === 'config' ? '.githooks' : cwd }) as never
  const appFiles = { info: () => ({ packaged: false }), file: (...parts: string[]) => parts.join('/') } as never
  codexAgent({} as never, 'linux', undefined, codexTurnPlace(appFiles, { id: 'linux', runGit }, 'index.js'))
  const [deps] = codexTurns.mock.calls[0] as unknown as [ReturnType<typeof codexTurnPlace>]
  expect(deps.home).toBe('codex-turn/start')
  expect(await deps.hooksFolders(cwd)).toEqual(['.githooks'])
})
