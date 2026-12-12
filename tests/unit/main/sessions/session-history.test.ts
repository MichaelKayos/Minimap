import { absolutePath } from '@src/shared/brands'
import { describe, expect, it, vi } from 'vitest'
import { historyInEnvironment } from '@src/main/sessions/session-history'
import { sid } from '@tests/fakes/session-id'

describe('Verlauf nur aus der eigenen Umgebung (A17)', () => {
  const history = [{ kind: 'message' as const, role: 'user' as const, text: 'Hallo' }]

  it('liefert den Verlauf einer Session dieser Umgebung', async () => {
    const deps = {
      cwdInEnvironment: vi.fn(async () => absolutePath('/projekt/src')),
      historyOf: vi.fn(async () => history)
    }
    await expect(historyInEnvironment(deps, absolutePath('/projekt'), sid('eins'))).resolves.toEqual(history)
    expect(deps.cwdInEnvironment).toHaveBeenCalledWith('/projekt', 'eins')
  })

  it('lehnt eine Session aus einer anderen Umgebung ab, ohne ihr Transkript zu lesen', async () => {
    const deps = { cwdInEnvironment: vi.fn(async () => undefined), historyOf: vi.fn(async () => history) }
    await expect(historyInEnvironment(deps, absolutePath('/projekt'), sid('fremd'))).rejects.toMatchObject({
      failure: { kind: 'gone', message: 'Zu dieser Session gibt es in diesem Ordner keinen Verlauf.' }
    })
    expect(deps.historyOf).not.toHaveBeenCalled()
  })
})
