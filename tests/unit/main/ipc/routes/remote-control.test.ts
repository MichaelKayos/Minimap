/** Die Freigabe über die Route `native.remote`, und was die Fenster von Sessions erfahren, die sie nicht selbst begannen. */
import { describe, expect, it, vi } from 'vitest'
import type { RemoteControl } from '@src/main/ports/remote-control'
import { startNative } from '@src/main/sessions'
import { absolutePath } from '@src/shared/brands'
import { native } from '@src/shared/contract/native'
import { fakeRemoteShare } from '@tests/fakes/remote-share'
import { setup } from './native-harness'

const root = absolutePath('/root')

it('gehört keinem Fenster: Eines beginnt die Freigabe, ein anderes beendet sie', async () => {
  const share = fakeRemoteShare()
  const host = vi.fn<RemoteControl>(async () => share)
  const { a, other, call } = setup(
    'complete',
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    host
  )
  expect(await call(native.remote, { enabled: true }, a)).toHaveProperty('code', 'test')
  expect(await call(native.remote, { enabled: true }, other)).toHaveProperty('code', 'test')
  expect(host).toHaveBeenCalledOnce()
  expect(await call(native.remote, { enabled: false }, other)).toEqual({ reason: 'off' })
  expect(share.dispose).toHaveBeenCalledOnce()
})

describe('Beleg: ohne Fenster, das fragt', () => {
  it('legt der Hauptprozess einen Chat an und startet ihn, und das offene Fenster erfährt davon ohne Neuladen', async () => {
    const { sessions, call, a } = setup('complete')
    expect(await call(native.overview, undefined, a)).toMatchObject({ sessions: [] })
    a.send.mockClear()

    const opened = await sessions.open(root)
    if ('reason' in opened) throw Error(opened.reason)
    const { sessionId } = opened.value.snapshot
    const found = sessions.find(root, sessionId)
    if ('reason' in found) throw Error(found.reason)
    const options = { model: 'm', effort: null, profile: 'read-only' as const }
    const draft = { sessionId, commandId: 'eins', options, prompt: 'Vom Handy', references: [] }
    expect(await startNative(found.value, draft, { current: () => true })).toHaveProperty('value')

    await expect
      .poll(() => a.send.mock.calls.at(-1))
      .toMatchObject([
        native.overviewChanged.channel,
        { sessions: [{ id: sessionId, title: 'Vom Handy', kind: 'native' }] }
      ])
  })
})
