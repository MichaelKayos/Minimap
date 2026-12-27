/** Was der Dialog unter „Darf ohne Rückfrage“ nennt (workflows/76). */
import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { targets } from '@src/shared/provider-settings'
import { liveRights, rightTexts, type ShownRight } from '@src/renderer/src/workflows/autopilots/rights'
import { workflow } from '@tests/support/autopilot-world'

const right = (kind: ShownRight['right'], target: string, more: Partial<ShownRight> = {}): ShownRight => ({
  right: kind,
  target,
  level: 'full',
  ...more
})
const lines = (...rights: ShownRight[]) => rightTexts(rights, messagesFor('de'))

describe('Eine Session', () => {
  it('nennt jede Fähigkeit in einer eigenen Zeile und kein Verbot, das Minimap nicht durchsetzt', () => {
    const shown = lines(right('prompt', 'new', { level: 'workspace', provider: targets.background }))
    expect(shown).toEqual([
      'Session starten · Claude Code · Terminal',
      'Dateien ändern',
      'Befehle ausführen',
      'Commits pushen',
      'Auf GitHub mit deinem Login schreiben'
    ])
    expect(JSON.stringify(messagesFor('de')) + shown.join()).not.toContain('nicht mergen')
  })

  it('liest nur, wenn sie nur lesen darf, und nennt eine vorhandene beim Namen', () => {
    expect(lines(right('prompt', 'named:pruefer', { level: 'read-only' }))).toEqual([
      'Vorhandene Session fortsetzen · pruefer',
      'Dateien und Verlauf lesen'
    ])
  })

  it('nennt für einen Agenten der Inbox dieselben Fähigkeiten', () => {
    expect(lines(right('agent', 'agent:pruefer', { level: 'workspace' }))).toEqual([
      'Session starten · pruefer',
      ...lines(right('prompt', 'new', { level: 'workspace' })).slice(1)
    ])
  })

  it('steht bei zwei gleichen Schritten nur einmal da', () => {
    const one = right('prompt', 'new', { level: 'workspace' })
    expect(lines(one, one)).toHaveLength(5)
  })
})

it.each<[ShownRight['right'], string, string]>([
  ['message', 'human:local', 'Nachricht an dich'],
  ['message', 'agent:pruefer', 'Nachricht an pruefer'],
  ['git', 'commit:HEAD', 'Vorgemerkte Änderungen committen'],
  ['git', 'merge:main', 'Git: '],
  ['wait', 'decision:abc', 'Warten: Benannte Entscheidung'],
  ['wait', 'HEAD', 'Warten: Neuer Git-Stand'],
  ['wait', '15 min', 'Warten: 15 min'],
  ['wait', 'ticket.moved', 'Warten: Ticket'],
  ['command', 'npm test', 'npm test']
])('nennt das Ziel von %s %s lesbar', (kind, target, text) => {
  const [line] = lines(right(kind, target))
  expect(line).toContain(text)
  expect(line).not.toMatch(/HEAD|human:|agent:|decision:|ticket\.moved/)
})

it('nennt einen aufgerufenen Workflow beim Namen; das Recht behält seine Kennung für die Freigabe', () => {
  const own = {
    right: 'workflow' as const,
    key: 'k',
    target: 'bau@v1',
    nodeIds: ['ruf'],
    level: 'full' as const,
    selected: false as const
  }
  const plan = { id: 'a', version: 'v1', file: 'a', permissions: [own] }
  const called = { ...plan, id: 'bau', permissions: [{ ...own, right: 'command' as const, target: 'npm test' }] }
  const definition = { ...workflow('Bau'), id: 'bau', version: 'v1' }
  const rights = liveRights({ plan, calls: [{ plan: called, definition, granted: true }] })
  expect(rights[0]).toMatchObject({ target: 'bau@v1', key: 'k' })
  const [start, inside] = rightTexts(rights, messagesFor('de'))
  expect(start).toMatch(/Bau$/)
  expect(inside).toMatch(/^Bau · .*npm test$/)
})
