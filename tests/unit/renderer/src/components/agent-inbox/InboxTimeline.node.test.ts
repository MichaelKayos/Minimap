import { describe, it, expect } from 'vitest'
import { message, snapshot, uid } from '@tests/fakes/inbox-snapshot'
import { activeRecipients, initialRecipients } from '@src/renderer/src/agent-inbox/composer'
import { timelineGroups } from '@src/renderer/src/agent-inbox/timeline'
describe('Asynchroner Nachrichtenverlauf', () => {
  it('adressiert nie implizit die ganze Runde und berücksichtigt Postfächer', () => {
    const data = snapshot([message(1)])
    const thread = data.threads[0]!
    data.profiles[0]!.provider = 'mailbox'
    data.profiles[0]!.activation = 'disabled'
    const all = activeRecipients(thread, data.profiles)
    expect(all).toContain('agent:architekt')
    expect(initialRecipients(thread, all)).toEqual([])
    thread.messages.push(message(2, { from: 'agent:tester', to: ['human:owner'] }))
    expect(initialRecipients(thread, all)).toEqual(['agent:tester'])
  })
  it('klappt reine Agentenfolgen ein und lässt Ziele, Fehler und Suchtreffer sichtbar', () => {
    const messages = [1, 2, 3].map((id) =>
      message(id, { kind: 'status', from: 'agent:tester', to: ['agent:architekt'] })
    )
    expect(timelineGroups(messages, new Set()).map((g) => g.folded)).toEqual([true])
    expect(timelineGroups(messages, new Set([uid(2)])).some((g) => g.folded)).toBe(false)
    expect(timelineGroups([...messages.slice(0, 2), message(4)], new Set()).some((g) => g.folded)).toBe(false)
  })
})
