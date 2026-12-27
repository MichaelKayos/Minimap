import { it, expect } from 'vitest'
import { ticket } from '@tests/unit/builders'
import { message, uid } from '@tests/fakes/review-threads'
import { correctionRows, newAnswers, retainedProofs } from '@src/shared/workflow/recheck'
import type { ReturnSnapshot } from '@src/shared/workflow/return-history'
import { reviewDecision } from '@src/shared/workflow/review-decision'

const head = 'a'.repeat(40)
const item = ticket({
  criteria: [
    {
      checked: true,
      label: 'Öffnen',
      plan: { kind: 'standard', expectation: 'OK', reference: { kind: 'workflow', id: 'test', version: '1' } }
    }
  ]
})
const note = {
  id: uid(1),
  kind: 'objection',
  text: 'Fokus fehlt',
  version: 1,
  revision: 'old',
  status: 'open',
  anchor: { kind: 'criterion', key: '#1 · Öffnen' }
} as const
const original = {
  format: 1 as const,
  startedAt: 1,
  hash: 'first',
  path: item.path,
  title: 'Auftrag',
  description: 'Original',
  criteria: ['Öffnen'],
  sections: [],
  sources: [],
  commit: head
}
const checks = [
  {
    input: { id: 'test', version: '1', head, path: item.path, index: 0, hash: item.hash },
    runId: 'test',
    outcome: 'passed' as const
  }
]
const last: ReturnSnapshot = {
  id: uid(3),
  at: 100,
  ticket: item,
  returnedHash: 'back',
  original,
  action: { kind: 'return', task: 'Neu', selected: [note.id] },
  notes: [note],
  journal: [],
  code: { worktree: '/tree', head, open: [], files: [], complete: true, accepted: [] },
  chat: { reference: { environment: uid(5), ticket: item.path, threadId: uid(2) }, messages: [message(1)], events: [] },
  checks,
  independent: null,
  missing: []
}

it('wertet nur die neue Meldung der übergebenen Notizfassung als Korrektur', () => {
  const previous = { ...last, notes: [{ ...note, text: 'Erste Fassung' }], id: uid(7) }
  const current = { ...note, version: 2, status: 'handedOff' as const }
  const line = '- Korrektur: ' + note.id + '@1 · Fokus bleibt'
  const result = correctionRows([previous, last], [current], line)
  expect(result[0]).toMatchObject({ original: note, detail: 'Fokus bleibt', report: true })
  expect(correctionRows([previous, last], [current], line.replace('@1', '@2'))[0]?.report).toBe(false)
  expect(correctionRows([last], [current], '~~~\n' + line + '\n~~~')[0]?.report).toBe(false)
  expect(correctionRows([last], [{ ...current, status: 'done' }], line)[0]?.report).toBe(false)
})
it('trennt eine verspätete Antwort von den Nachrichten der Rückgabe', () => {
  const late = message(9, { from: 'agent:tester', kind: 'response', replyTo: uid(1) })
  expect(newAnswers(last, [message(1), late, message(3)])).toEqual([late])
  expect(last.chat?.messages).toHaveLength(1)
})
it('zählt nur weiterhin nachgewiesene unveränderte Anforderungen mit bekanntem Vergleichsstand', () => {
  const decision = reviewDecision(
    item.criteria,
    { head, uncommitted: [] },
    { checks: new Map([[item.criteria[0]!, [{ source: 'automation', text: 'OK', commit: head, outcome: 'passed' }]]]) }
  )
  expect(retainedProofs(last, decision)).toEqual(['Öffnen'])
  expect(retainedProofs({ ...last, code: null }, decision)).toEqual([])
  expect(retainedProofs({ ...last, ticket: ticket() }, decision)).toEqual([])
})
