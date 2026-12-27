/** Die Liste einer Umgebung nennt je Session ihr weiteres Konto und die nicht gelesenen Konten (mehrere-konten/03). */
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import type { LocatedSession } from '@src/main/ports/claude-data'
import { absolutePath } from '@src/shared/brands'
import { sessionsWithFakes } from '@tests/fakes/sessions'
import { sid } from '@tests/fakes/session-id'

const root = absolutePath(resolve('/repo'))
const WORK = 'claude:x'
const located = (id: string) => ({ sessionId: sid(id), cwd: root, lastModified: 1, summary: id }) as LocatedSession

it('nennt das weitere Konto, beim ersten keines, und die Konten, die in der Liste fehlen', async () => {
  const { sessions, data } = sessionsWithFakes(
    () => [],
    async () => [located('erste'), located('arbeit')],
    { accountOf: (id) => (id === sid('arbeit') ? WORK : 'claude') }
  )
  const list = await sessions.environmentList(root)
  expect(list.sessions.map(({ id, account }) => [id, account]).toSorted()).toEqual([
    ['arbeit', WORK],
    ['erste', undefined]
  ])
  expect(list).not.toHaveProperty('unreadAccounts')
  data.unreadAccounts = () => [WORK]
  expect(await sessions.environmentList(root)).toMatchObject({ unreadAccounts: [WORK] })
  sessions.dispose()
})
