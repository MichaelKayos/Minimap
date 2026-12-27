import { expect, it } from 'vitest'
import { requestClient } from '@src/renderer/src/pull-requests/client'
import { fakeApi } from '../../../api-module'

it('ohne eingebauten PR-Bereich bleiben Lesen und Ändern ohne Wirkung', async () => {
  const api = fakeApi()
  const client = requestClient({ app: api.app })
  await expect(client.list()).resolves.toEqual({ reason: 'unavailable' })
  await expect(client.inspect({ id: 'a' })).resolves.toEqual({ reason: 'unavailable' })
  await expect(client.personal()).resolves.toEqual({ reason: 'unavailable' })
  await expect(client.sync()).resolves.toEqual({ reason: 'unavailable' })
  await expect(client.cancel({ read: 'sync' })).resolves.toBeUndefined()
  await expect(client.change({ revision: 1, action: { kind: 'favorite', id: 'a' } })).resolves.toEqual({
    reason: 'unavailable'
  })
  expect(requestClient(api).list).not.toHaveBeenCalled()
  expect(requestClient(api).change).not.toHaveBeenCalled()
})
