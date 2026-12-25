// `answer: 'frame'` setzt nur die App (agent-driven-interactions/20): Vom Agenten ist es in
// create_interaction und update_interaction `unsupported`, und nichts ändert sich.
import { describe, expect, it } from 'vitest'
import { canonicalJson } from '@src/shared/interactions/canonical-json'
import { ENV, SESSION, exchangeSetup, prototypeFile } from './studio-exchange.testutil'

const question = {
  id: 'stand',
  options: [
    { id: 'adopt', label: 'Übernehmen' },
    { id: 'discard', label: 'Verwerfen' }
  ]
}
const content = { type: 'custom', package: 'fragen', question, answer: 'frame' }

describe('Felder nur für die App', () => {
  it('weist answer vom Agenten bei Anlage und neuer Fassung ab', async () => {
    const { core, call, sourceId } = await exchangeSetup()
    const before = canonicalJson(core.controller.book().interactions)
    const created = await call('create_interaction', { requestKey: 'k2', content })
    expect(created).toEqual({ reason: 'unsupported', path: '/content/answer' })
    const revised = await call('update_interaction', {
      requestKey: 'k3',
      interactionId: sourceId,
      baseVersion: 1,
      content
    })
    expect(revised).toEqual({ reason: 'unsupported', path: '/content/answer' })
    expect(canonicalJson(core.controller.book().interactions)).toBe(before)
  })

  it('gibt einer Seite mit Antwort im Rahmen keine neue Fassung vom Agenten, auch ohne answer', async () => {
    const { core, call, exchange, project, assigned } = await exchangeSetup()
    const id = 'pr-01m9fh5nt0garhjtdh'
    prototypeFile(project, id)
    assigned.set(id, SESSION)
    const offered = await exchange.offer(ENV, id, 'studio-k9')
    if ('reason' in offered) throw new Error(offered.reason)
    const before = canonicalJson(core.controller.book().interactions[offered.interactionId])
    const page = { type: 'custom', package: 'fragen', question }
    const revised = await call('update_interaction', {
      requestKey: 'k4',
      interactionId: offered.interactionId,
      baseVersion: 1,
      content: page
    })
    expect(revised).toEqual({ reason: 'unsupported', path: '/interactionId' })
    expect(canonicalJson(core.controller.book().interactions[offered.interactionId])).toBe(before)
  })
})
