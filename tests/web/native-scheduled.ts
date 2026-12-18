import { parse } from 'valibot'
import { native } from '../../src/shared/contract/native'
import { automation, type Automation } from '../../src/shared/sessions/native-automation'
import type { FakeTransport } from '../support/fake-transport'

export function scheduled(fake: FakeTransport) {
  const jobs = new Map<string, Automation>()
  const list = () => ({ value: [...jobs.values()] })
  fake.answer(native.automations, list)
  fake.answer(native.automation, (input) => {
    const { id, action, sessionId } = input
    const revision = input.revision + 1
    const job = jobs.get(id)
    if (input.action === 'save')
      jobs.set(
        id,
        parse(automation, {
          id,
          revision,
          sessionId,
          enabled: true,
          next: Date.now() + input.config.minutes * 60000,
          config: input.config
        })
      )
    else if (job && action === 'pause') jobs.set(id, { ...job, enabled: false, revision })
    else if (job && action === 'run')
      jobs.set(id, {
        ...job,
        revision,
        last: {
          id,
          at: Date.now(),
          state: 'findings',
          items: [job.config.kind === 'ci' ? '#12 · Tests · failure' : 'issue.md · Login'],
          partial: false
        }
      })
    else if (action === 'remove') jobs.delete(id)
    return list()
  })
}
