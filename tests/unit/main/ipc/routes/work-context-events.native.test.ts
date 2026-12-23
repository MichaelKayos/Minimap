import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { native } from '@src/shared/contract/native'
import { routeNative } from '@src/main/ipc/routes/native'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createNativeSessions } from '@src/main/sessions'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { routeHarness } from '@tests/support/route-harness'
import { page } from './native-harness'
import { seeded } from '../../work-contexts/event-seed'

describe('Mithören an einer nativen Session (Ticket 62)', () => {
  it('erfasst das Ende eines Laufs, ohne einen weiteren Modellauftrag zu starten', async () => {
    const provider = fakeNativeProvider('complete')
    const sessions = createNativeSessions(jsonNativeHistory(nativeAppData()), provider, fakeNativeFolders())
    const registry = { environmentOf: () => ({ name: 'A', path: absolutePath('/root') }) }
    const scopes = createConnectionScopes(vi.fn())
    const { call } = routeHarness<Page>((router) => routeNative(router, sessions, registry, scopes.scopeOf))
    const a = page(1)
    const opened = await call(native.open, 'fake', a)
    if ('reason' in opened) throw Error(opened.reason)
    const { sessionId } = opened.value.snapshot
    const { store, projectId, a: target, events } = await seeded(sessionId)
    sessions.observe((entry, happening) => events.observe(entry, happening))
    const start = vi.spyOn(provider, 'start')
    const draft = {
      sessionId,
      commandId: 'one',
      options: { model: 'm', effort: null, profile: 'read-only' as const },
      references: [],
      prompt: 'Los'
    }
    expect(await call(native.start, draft, a)).toMatchObject({ value: {} })
    await events.settled()
    expect(start).toHaveBeenCalledOnce()
    const facts = await store.facts(projectId, target)
    expect(facts).toMatchObject({ value: { facts: [{ kind: 'run', outcome: 'completed', session: sessionId }] } })
  })
})
