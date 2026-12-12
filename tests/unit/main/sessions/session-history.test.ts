import { absolutePath } from '@src/shared/brands'
import { describe, expect, it, vi } from 'vitest'
import { historyInEnvironment } from '@src/main/sessions/session-history'
import { sid } from '@tests/fakes/session-id'

describe('Verlauf nur aus der eigenen Umgebung (A17)', () => {
  const history = [{ kind: 'message' as const, role: 'user' as const, text: 'Hallo' }]

  function checked(read: () => Promise<typeof history>) {
    return async (_id: string, authorize: () => Promise<void>) => {
      await authorize()
      return read()
    }
  }

  it('liefert den Verlauf einer Session dieser Umgebung', async () => {
    const deps = {
      cwdInEnvironment: vi.fn(async () => absolutePath('/projekt/src')),
      historyOf: checked(async () => history)
    }
    await expect(historyInEnvironment(deps, absolutePath('/projekt'), sid('eins'))).resolves.toEqual(history)
    expect(deps.cwdInEnvironment).toHaveBeenCalledWith('/projekt', 'eins')
  })

  it('lehnt eine Session aus einer anderen Umgebung ab, ohne ihr Transkript zu lesen', async () => {
    const read = vi.fn(async () => history)
    const deps = { cwdInEnvironment: vi.fn(async () => undefined), historyOf: checked(read) }
    await expect(historyInEnvironment(deps, absolutePath('/projekt'), sid('fremd'))).rejects.toMatchObject({
      failure: { kind: 'gone', message: 'Zu dieser Session gibt es in diesem Ordner keinen Verlauf.' }
    })
    expect(read).not.toHaveBeenCalled()
  })
})
