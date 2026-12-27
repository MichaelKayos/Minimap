import { describe, expect, it, vi } from 'vitest'
import { native } from '@src/shared/contract/native'
import { setup } from './native-harness'

describe('Archiv der Agenten-Sessions am Router', () => {
  it('archiviert nur eine beendete Session, auch während ein anderes Fenster sie zeigt', async () => {
    const { a, b, other, open, call } = setup('complete')
    const draft = await open()
    const id = draft.sessionId
    await call(native.start, draft, a)
    expect(await call(native.archive, id, a)).toEqual({ reason: 'busy' })
    expect(await call(native.close, id, a)).toEqual({ value: true })
    await call(native.snapshot, id, b)
    expect(await call(native.deleteHistory, id, a)).toEqual({ reason: 'busy' })
    expect(await call(native.archive, id, other)).toEqual({ reason: 'gone' })
    expect(await call(native.archive, id, a)).toEqual({ value: true })
    expect(await call(native.overview, undefined, a)).toMatchObject({ sessions: [{ id, archived: true }] })
    expect(await call(native.unarchive, id, a)).toEqual({ value: true })
    expect(await call(native.overview, undefined, a)).toMatchObject({ sessions: [{ id, archived: false }] })
  })
  it('behält den Stand bei einem Speicherfehler und nach einem Neustart', async () => {
    const { a, data, open, call } = setup('complete')
    const draft = await open()
    const id = draft.sessionId
    await call(native.start, draft, a)
    await call(native.close, id, a)
    vi.spyOn(data, 'update').mockReturnValueOnce({ ok: false, reason: 'io' })
    expect(await call(native.archive, id, a)).toEqual({ reason: 'storage' })
    expect(await call(native.overview, undefined, a)).toMatchObject({ sessions: [{ id, archived: false }] })
    expect(await call(native.archive, id, a)).toEqual({ value: true })
    const again = setup('complete', data)
    expect(await again.call(native.overview, undefined, again.a)).toMatchObject({ sessions: [{ id, archived: true }] })
    expect(await again.call(native.resume, id, again.a)).toHaveProperty('value')
    // Erst nach erneutem Beenden zeigt sich, dass Fortsetzen das Archiv verlassen hat.
    expect(await again.call(native.close, id, again.a)).toEqual({ value: true })
    expect(await again.call(native.overview, undefined, again.a)).toMatchObject({
      sessions: [{ id, archived: false, status: 'ended' }]
    })
  })
})
