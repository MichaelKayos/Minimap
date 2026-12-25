import { it, expect } from 'vitest'
import { turnPrompt } from '@src/main/agent-inbox/delivery-policy'
import { message, snapshot } from './delivery-fixture'

it('bindet den verwalteten Kontext an sichtbare Nachrichten und erhält Elternnachricht und Artefakte vor der Historie', () => {
  const original = message(1, { body: 'Elternfrage' })
  const other = message(2, { to: ['agent:tester'], body: 'Fremde Nachricht' })
  const long = message(3, { body: 'Ü'.repeat(50000) })
  const recent = message(4, { body: 'Jüngste Entscheidung' })
  const assignment = message(5, {
    schemaVersion: 2,
    replyTo: original.id,
    body: 'Prüfen. ' + 'X'.repeat(59000),
    context: { artifacts: ['src/app.ts'] },
    priority: 'urgent'
  })
  const scan = snapshot([original, other, long, recent, assignment])
  const thread = scan.threads[0]!
  const prompt = turnPrompt(
    scan.profiles[0]!,
    thread,
    assignment,
    thread.messages.slice(0, -1).map(({ id, fingerprint }) => ({ id, fingerprint }))
  )
  expect(Buffer.byteLength(prompt)).toBeLessThan(62 * 1024)
  expect(prompt).not.toContain('Fremde Nachricht')
  expect(prompt).toContain(original.body)
  expect(prompt).toContain(recent.body)
  expect(prompt).toContain('src/app.ts')
  expect(prompt).toContain('"priority":"urgent"')
  expect(prompt).toContain(assignment.id)
  expect(prompt).toContain(assignment.threadId)
})
