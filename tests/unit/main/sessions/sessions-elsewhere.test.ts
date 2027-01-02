/** Laufende Sessions ohne offenes Fenster (remote-control/08): was dazugehört und zu welchem Projekt. */
import { join, resolve } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import type { ListedAgent } from '@src/main/ports/claude-cli'
import type { LocatedSession } from '@src/main/ports/claude-data'
import { absolutePath } from '@src/shared/brands'
import { sessionsWithFakes, type EnvironmentPage } from '@tests/fakes/sessions'
import { sid } from '@tests/fakes/session-id'

afterEach(() => void vi.useRealTimers())

const at = (path: string) => absolutePath(resolve(path))
const recorded = (id: string, cwd: string): LocatedSession => ({
  sessionId: sid(id),
  cwd: at(cwd),
  summary: id,
  lastModified: 1
})
const running = (id: string, cwd: string): ListedAgent => ({
  sessionId: sid(id),
  cwd: resolve(cwd),
  kind: 'interactive',
  status: 'busy'
})
const window = (path: string) =>
  ({ environment: { path: at(path), name: path }, page: { isClosed: () => true } }) as EnvironmentPage

/** Liest einmal nach der ersten Abfrage; `open` ist das einzige offene Fenster. */
async function elsewhere(
  sessions: [id: string, cwd: string][],
  options: Parameters<typeof sessionsWithFakes>[2] = {},
  windows = [window('/offen')]
) {
  vi.useFakeTimers()
  const fakes = sessionsWithFakes(
    () => windows,
    async () => sessions.map(([id, cwd]) => recorded(id, cwd)),
    { agents: sessions.map(([id, cwd]) => running(id, cwd)), ...options }
  )
  fakes.sessions.watchStatus()
  await vi.advanceTimersByTimeAsync(0)
  const found = await fakes.sessions.runningElsewhere()
  const rows = found.map(({ project, session }) => [session.id, project])
  return { ...fakes, found, rows }
}

it('nennt laufende Sessions geschlossener Projekte, nicht die offener und nicht beendete', async () => {
  const { sessions, rows, found } = await elsewhere(
    [
      ['a', '/offen/src'],
      ['b', '/shop/api'],
      ['c', '/shop']
    ],
    { recent: [resolve('/shop'), resolve('/offen')], agents: [running('a', '/offen/src'), running('b', '/shop/api')] }
  )
  expect(rows).toEqual([[sid('b'), at('/shop')]])
  expect(found[0]?.session).toMatchObject({ status: 'running', location: 'terminal', title: 'b' })
  sessions.dispose()
})

it('ordnet einen Worktree seinem Projekt zu, auch ohne Fenster, das ihn beobachtet', async () => {
  const main = resolve('/shop')
  const worktree = resolve('/shop.worktrees/suche')
  const git = {
    [join(main, '.git')]: null,
    [join(worktree, '.git')]: 'gitdir: ' + join(main, '.git', 'worktrees', 'suche') + '\n'
  }
  const known = await elsewhere([['a', '/shop.worktrees/suche/src']], { git, recent: [main, resolve('/')] })
  expect(known.rows).toEqual([[sid('a'), at('/shop')]])
  expect(known.found[0]?.session.worktree).toBe(worktree)
  known.sessions.dispose()
  const unknown = await elsewhere([['a', '/shop.worktrees/suche/src']], { git })
  expect(unknown.rows).toEqual([[sid('a'), at('/shop')]])
  unknown.sessions.dispose()
})

it('gibt einem Ordner ohne bekanntes Projekt seine eigene Gruppe', async () => {
  const { sessions, rows } = await elsewhere([['a', '/notizen']], { recent: [resolve('/shop')] })
  expect(rows).toEqual([[sid('a'), at('/notizen')]])
  sessions.dispose()
})

it('lässt Sessions der Erweiterungen und die Kennungen nativer Sessions weg und nennt jede nur einmal', async () => {
  const { sessions, rows } = await elsewhere(
    [
      ['inbox', '/shop'],
      ['nativ', '/shop'],
      ['a', '/shop'],
      ['a', '/shop/api']
    ],
    { pluginSessions: async () => new Set([sid('inbox')]), nativeClaudeIds: () => [sid('nativ')] }
  )
  expect(rows).toEqual([[sid('a'), at('/shop')]])
  sessions.dispose()
})

it('nimmt keine Session eines offenen Projekts auf, deren Transkript in einem Ordner darüber fehlt', async () => {
  const agents: ListedAgent[] = [running('a', '/'), { ...running('b', '/offen'), kind: 'background', startedAt: 1 }]
  const { sessions, rows } = await elsewhere([['a', '/']], { agents })
  expect(rows).toEqual([[sid('a'), at('/')]])
  sessions.dispose()
})

it('liest aus dem letzten Stand: keine eigene Abfrage, und ohne Fenster gar nichts', async () => {
  const { sessions, listAgents } = await elsewhere([['a', '/shop']])
  const before = listAgents.mock.calls.length
  for (let round = 0; round < 5; round++) await sessions.runningElsewhere()
  expect(listAgents).toHaveBeenCalledTimes(before)
  sessions.dispose()

  const closed = await elsewhere([['a', '/shop']], {}, [])
  expect(closed.rows).toEqual([])
  expect(closed.listAgents).not.toHaveBeenCalled()
  closed.sessions.dispose()
})

it('eine Freigabe zählt ohne Fenster als Zuhörer, und nur solange sie läuft', async () => {
  const closed = await elsewhere([['a', '/shop']], {}, [])
  const { sessions, listAgents } = closed
  const shares = [sessions.keepWatching(), sessions.keepWatching()]
  await vi.advanceTimersByTimeAsync(2_000)
  expect((await sessions.runningElsewhere()).map(({ session }) => session.id)).toEqual([sid('a')])
  // Zweimal beenden zählt einmal: Die andere Freigabe läuft weiter.
  shares[0]!.dispose()
  shares[0]!.dispose()
  expect(await sessions.runningElsewhere()).toHaveLength(1)
  shares[1]!.dispose()
  expect(await sessions.runningElsewhere()).toEqual([])
  const asked = listAgents.mock.calls.length
  await vi.advanceTimersByTimeAsync(120_000)
  expect(listAgents).toHaveBeenCalledTimes(asked)
  sessions.dispose()
})

it('nennt auch Sessions eines Ordners, den nur ein Client-Token öffnete: Am Handy gilt er nicht als offen (398)', async () => {
  const { sessions, rows } = await elsewhere(
    [
      ['a', '/offen'],
      ['b', '/shop']
    ],
    {
      recent: [resolve('/shop'), resolve('/offen')],
      openEnvironments: () => [at('/offen'), at('/shop')],
      chosenEnvironments: () => [at('/offen')]
    }
  )
  expect(rows).toEqual([[sid('b'), at('/shop')]])
  sessions.dispose()
})
