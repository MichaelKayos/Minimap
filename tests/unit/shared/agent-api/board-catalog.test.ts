/** Der Anwendungsfall „Mit dem Board arbeiten“ im Katalog (workflow-board/67): Kennungen, Stufen, Eingaben, Gründe. */
import { expect, it } from 'vitest'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import { cliCommands, cliHelp, cliWordsOf } from '@src/shared/agent-api/cli-face'
import { reasonClass, traitsOf } from '@src/shared/agent-api/define-operation'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { boardCreateTicket, boardMoveTicket, boardShow } from '@src/shared/agent-api/operations/work-with-the-board'
import { catalogDescriptionOf, publishedSchemasOf } from '@src/shared/agent-api/mcp-face'
import { reasonWords } from '@src/shared/agent-api/reason-words'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'

const operations = [boardShow, boardCreateTicket, boardMoveTicket]
const descriptionOf = (id: string) => operations.find((one) => one.id === id)?.description ?? ''

it('hat genau diese Operationen, Stufen, Wirkungen und Eingaben', () => {
  expect(KERNEL_OPERATIONS.filter(({ useCase }) => useCase === 'work-with-the-board')).toEqual(operations)
  // Bewusst wörtlich: Schließen, Archivieren und die Marken autopilot und fastlane (E258) dürfen hier nie dazukommen.
  expect(
    operations.map((one) => [one.id, one.access, one.effect, one.idempotent, Object.keys(one.input.entries)])
  ).toEqual([
    ['board.show', 'see', 'read', undefined, ['feature']],
    ['board.create-ticket', 'control', 'write', false, ['feature', 'title', 'type', 'description', 'bug', 'images']],
    ['board.move-ticket', 'control', 'write', undefined, ['ticket', 'revision', 'column', 'status']]
  ])
  for (const one of operations) expect(traitsOf(one)).toMatchObject({ mcpTool: false, destructive: false })
})

it('jeder Grund hat seine Klasse, ein Wort in beiden Sprachen und steht in der Beschreibung', () => {
  const classes = operations.map(({ id, reasons }) => [
    id,
    Object.fromEntries(Object.keys(reasons).map((reason) => [reason, reasonClass(AGENT_OPERATIONS, reason)]))
  ])
  expect(Object.fromEntries(classes)).toEqual({
    'board.show': { 'not-found': 'absent', 'board-unavailable': 'absent' },
    'board.create-ticket': {
      'not-found': 'absent',
      'board-unavailable': 'absent',
      'feature-sunset': 'other',
      'image-invalid': 'other',
      'write-failed': 'other'
    },
    'board.move-ticket': {
      'not-found': 'absent',
      'revision-changed': 'conflict',
      'column-refused': 'other',
      'in-triage': 'other',
      'ticket-closed': 'other',
      'feature-sunset': 'other',
      'write-failed': 'other'
    }
  })
  for (const { reasons, description } of operations)
    for (const reason of Object.keys(reasons)) {
      expect(description).toContain(reason)
      for (const messages of [de, en]) expect(reasonWords(messages)[reason]).toBeTruthy()
    }
})

it('die Beschreibungen nennen, was ein Aufruf auslösen kann und wo die Grenze liegt', () => {
  for (const id of ['board.create-ticket', 'board.move-ticket'])
    expect(descriptionOf(id)).toContain('this can start an agent run')
  expect(descriptionOf('board.show')).toContain('worktree')
  // Alle drei sagen, was ohne Fenster gilt, und nennen das Feld (BOARD67-10).
  for (const { id, description } of operations) expect(description, id).toContain('"worktreesKnown"')
})

it('board.show rät bei reply-too-large auch dann weiter, wenn schon ein Feature allein zu groß ist (M2-8)', () => {
  const said = descriptionOf('board.show')
  expect(said).toContain('ask for one feature. If one feature alone is too large, read its files under "issues"')
})

it('CLI und MCP nennen die Folge mit demselben Text (E275)', async () => {
  for (const id of ['board.create-ticket', 'board.move-ticket']) {
    const command = cliCommands(AGENT_OPERATIONS).find(({ operation }) => operation.id === id)!
    expect(cliHelp(AGENT_OPERATIONS, cliWordsOf('en'), command)).toContain(descriptionOf(id))
    // Ohne `mcpTool` liest ein Client die ganze Beschreibung mit `catalog.describe`.
    const operation = AGENT_OPERATIONS.find((one) => one.id === id)!
    expect(catalogDescriptionOf(AGENT_OPERATIONS, operation)).toBe(descriptionOf(id))
  }
})

it('board.move-ticket nennt wontfix nur beim Status als ticket-closed: Eine Spalte nimmt es an (BOARD67-8)', () => {
  const said = descriptionOf('board.move-ticket')
  expect(said).toContain(
    'ticket-closed: closed or archived; for a new status also wontfix, which can still change its column.'
  )
  expect(said).not.toContain('closed, archived or wontfix')
})

it('das Schema von move-ticket verlangt genau eins von column und status, ohne wontfix', () => {
  const { input } = publishedSchemasOf(operations.find(({ id }) => id === 'board.move-ticket')!)
  expect(input).toMatchObject({
    required: ['ticket', 'revision'],
    properties: { status: { enum: ['needs-triage', 'needs-info', 'ready-for-agent', 'ready-for-human'] } },
    oneOf: [{ required: ['column'] }, { required: ['status'] }]
  })
})
