import { describe, expect, it } from 'vitest'
import { chosen } from '@src/renderer/src/phone/start/start-choice'
import type { RemoteOffer, RemoteProvider } from '@src/shared/remote'

const ready = (part: Partial<RemoteProvider> = {}): RemoteProvider => ({
  id: 'claude',
  state: 'ready',
  models: [{ id: 'm', efforts: ['low', 'high'], defaultEffort: 'low' }],
  profiles: ['read-only', 'approval'],
  ...part
})
const offer = (...providers: RemoteProvider[]): RemoteOffer => ({ worktree: false, providers })

describe('Auswahl für eine neue Session', () => {
  it('beginnt beim ersten bereiten Anbieter mit seiner Vorgabe', () => {
    const out = ready({ id: 'codex', state: 'signed-out', models: [], profiles: [] })
    expect(chosen(offer(out, ready()))).toEqual({
      provider: 'claude',
      model: 'm',
      effort: 'low',
      profile: 'approval',
      folder: 'main'
    })
    expect(chosen(offer(out))).toBeUndefined()
  })

  it('beginnt mit „Erst fragen“, wo der Rechner es anbietet, und behält „Nur lesen“', () => {
    const asking = offer(ready({ profiles: ['read-only', 'ask-first'] }))
    expect(chosen(asking)).toMatchObject({ profile: 'ask-first' })
    expect(chosen(asking, { profile: 'read-only' })).toMatchObject({ profile: 'read-only' })
  })

  it('wählt „Alles erlauben“ nie von selbst', () => {
    const all = offer(ready({ profiles: ['read-only', 'ask-first', 'allow-all'] }))
    expect(chosen(all)).toMatchObject({ profile: 'ask-first' })
    expect(chosen(all, { profile: 'allow-all' })).toMatchObject({ profile: 'allow-all' })
  })

  it('weicht bei einer Fortsetzung auf keinen anderen Anbieter aus', () => {
    const out = ready({ id: 'codex', state: 'signed-out', models: [], profiles: [] })
    expect(chosen(offer(ready(), out), { provider: 'codex' }, true)).toBeUndefined()
    expect(chosen(offer(ready()), { provider: 'gemini' }, true)).toBeUndefined()
    expect(chosen(offer(ready(), out), { provider: 'claude' }, true)).toMatchObject({ provider: 'claude' })
  })

  it('behält, was noch angeboten ist, und ersetzt den Rest', () => {
    const wanted = { provider: 'claude', model: 'm', effort: 'high', folder: 'worktree' } as const
    expect(chosen(offer(ready()), wanted)).toMatchObject({ effort: 'high', folder: 'main' })
    expect(chosen(offer(ready()), { ...wanted, effort: null })).toMatchObject({ effort: null })
    expect(chosen(offer(ready()), { ...wanted, effort: 'max' })).toMatchObject({ effort: 'low' })
    expect(chosen(offer(ready()), { ...wanted, model: 'weg' })).toMatchObject({ model: 'm', effort: 'low' })
    expect(chosen(offer(ready({ profiles: ['read-only'] })), wanted)).toMatchObject({ profile: 'read-only' })
  })
})
