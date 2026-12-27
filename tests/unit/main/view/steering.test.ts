/** Eine Aktion des Steuerns an ein Fenster und seine Antwort (agenten-zugriff/10). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createSteering } from '@src/main/view'
import { view } from '@src/shared/contract/view'
import { agentId } from '@tests/support/agent-api-example'
import { fakePage } from '@tests/fakes/connection'

const request = {
  action: { kind: 'back' as const },
  caller: { holder: { kind: 'agent' as const, agentId }, name: 'R' }
}

function setup() {
  const scopes = createConnectionScopes(vi.fn())
  const page = fakePage(1)
  const other = fakePage(2)
  const steering = createSteering({
    registry: {
      pages: () => [page, other],
      windowPresence: () => ({ visible: true, minimized: false, focused: true })
    },
    scopeOf: scopes.scopeOf
  })
  return { steering, page, other, scopes }
}

describe('createSteering', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('fragt nur das gemeinte Fenster, mit seinem Fokus; nur dessen Antwort zählt', async () => {
    const { steering, page, other } = setup()
    const answer = steering.steer(page.id, request)
    expect(other.send).not.toHaveBeenCalled()
    expect(page.send).toHaveBeenCalledTimes(1)
    const [channel, value] = page.send.mock.calls[0]! as unknown as [string, { requestId: number }]
    expect(channel).toBe(view.steer.channel)
    expect(value).toMatchObject({ focused: true, ...request })
    steering.steered(other, { requestId: value.requestId, answer: 'not-found' })
    steering.steered(page, { requestId: value.requestId, answer: 'suggested' })
    await expect(answer).resolves.toBe('suggested')
  })

  it('nennt dem Fenster eine Frist, die vor der eigenen Wartezeit endet', () => {
    const { steering, page } = setup()
    void steering.steer(page.id, request)
    const [, value] = page.send.mock.calls[0]! as unknown as [string, { until: number }]
    expect(value.until - Date.now()).toBeGreaterThan(5_000)
    expect(value.until - Date.now()).toBeLessThan(10_000)
  })

  it('ein unbekanntes Fenster ist no-window, ein stummes unanswered', async () => {
    const { steering, page } = setup()
    await expect(steering.steer('window-9', request)).resolves.toBe('no-window')
    const answer = steering.steer(page.id, request)
    await vi.advanceTimersByTimeAsync(10_000)
    await expect(answer).resolves.toBe('unanswered')
  })

  it('schließt das Fenster, bevor es antwortet, gibt es keines', async () => {
    const { steering, page, scopes } = setup()
    const answer = steering.steer(page.id, request)
    page.close()
    scopes.endScopeOf(page)
    await expect(answer).resolves.toBe('no-window')
  })
})
