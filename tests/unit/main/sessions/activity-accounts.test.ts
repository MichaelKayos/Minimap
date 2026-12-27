/** Der Status, wenn die CLI nur für einen Teil der Konten antwortet (mehrere-konten/03, `account-gaps.ts`). */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { watchActivity } from '@src/main/sessions/activity'
import type { ClaudeCli } from '@src/main/ports/claude-cli'
import type { ListedAgent } from '@src/shared/sessions/provider-io'
import type { SessionId } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

const own = sid('eigene')
const work = sid('arbeit')
const WORK = 'claude:x'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function setup() {
  const state = { unread: false, agents: [own, work] }
  const listAgents: ClaudeCli['listAgents'] = async ({ onUnreadAccount } = {}) => {
    if (state.unread) onUnreadAccount?.(WORK)
    return state.agents
      .filter((id) => !state.unread || id === own)
      .map((sessionId) => ({ sessionId, status: 'busy', kind: 'background' }) as ListedAgent)
  }
  const accountOf = (id: SessionId) => (id === work ? WORK : 'claude')
  const cliChanged = vi.fn()
  const watch = watchActivity(
    {
      cli: { listAgents, accountOf },
      data: { readHostApp: async () => undefined },
      log: { error: vi.fn(), info: vi.fn() },
      events: { cliChanged }
    },
    () => true,
    vi.fn(),
    () => false,
    () => false
  )
  return { state, watch, cliChanged }
}

it('behält kurz den letzten Stand eines Kontos ohne Antwort, danach ist er unbekannt, nie beendet', async () => {
  const { state, watch, cliChanged } = setup()
  await vi.advanceTimersByTimeAsync(0)
  expect(watch.activityOf(work)).toMatchObject({ status: 'running', location: 'background' })
  state.unread = true
  await vi.advanceTimersByTimeAsync(2_000)
  expect(watch.activityOf(work)).toMatchObject({ status: 'running' })
  await vi.advanceTimersByTimeAsync(20_000)
  expect(watch.activityOf(work)).toMatchObject({ status: undefined, location: undefined })
  expect(watch.activityOf(own)).toMatchObject({ status: 'running' })
  expect(cliChanged).not.toHaveBeenCalled()
  // Antwortet es wieder ohne die Session, ist sie wirklich beendet.
  Object.assign(state, { unread: false, agents: [own] })
  await vi.advanceTimersByTimeAsync(2_000)
  expect(watch.activityOf(work)).toMatchObject({ status: 'ended', location: 'nowhere' })
  watch.dispose()
})

it('gibt über eine Session eines Kontos ohne Antwort keine frische Auskunft: So setzt niemand sie zweimal fort', async () => {
  const { state, watch } = setup()
  await vi.advanceTimersByTimeAsync(0)
  state.unread = true
  await expect(watch.whereabouts(work)).rejects.toThrow()
  await expect(watch.listedAfresh(work)).rejects.toThrow()
  expect(await watch.whereabouts(own)).toMatchObject({ running: true })
  watch.dispose()
})
