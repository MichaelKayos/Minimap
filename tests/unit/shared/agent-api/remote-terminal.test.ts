import * as v from 'valibot'
import { expect, it } from 'vitest'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import { isMcpTool, traitsOf } from '@src/shared/agent-api/define-operation'
import { remoteDecideGrant, remoteGrants } from '@src/shared/agent-api/operations/ask-for-a-grant'
import { remoteProjectsOperation as remoteProjects } from '@src/shared/agent-api/operations/remote-projects'
import { remoteArrangePull } from '@src/shared/agent-api/operations/remote-arrange-pull'
import { remoteChangePullCheck } from '@src/shared/agent-api/operations/remote-change-pull-check'
import { remoteLinkPullTickets } from '@src/shared/agent-api/operations/remote-link-pull-tickets'
import { remoteRankBacklog } from '@src/shared/agent-api/operations/remote-rank-backlog'
import { remoteRoutines } from '@src/shared/agent-api/operations/remote-routines'
import { remoteAssignAgent } from '@src/shared/agent-api/operations/remote-assign-agent'
import { remoteAnswerQuestion } from '@src/shared/agent-api/operations/remote-answer-question'
import { REMOTE_CHECK_OPERATIONS } from '@src/shared/agent-api/operations/remote-checks'
import { remoteMarkRead } from '@src/shared/agent-api/operations/remote-mark-read'
import { remoteReportView } from '@src/shared/agent-api/operations/remote-report-view'
import { remoteInput, remoteScreen } from '@src/shared/agent-api/operations/remote-terminal'
import { remoteRefused, remoteView } from '@src/shared/remote'

const target = { session: 's', sequence: 10 }
const send = (input: unknown) => v.safeParse(remoteInput.input, input)

it('beschränkt Terminal, offene Projekte, Freigaben, die Ordnung der Pull Requests und die gezeigte Session auf Geräte und bietet sie nicht als MCP-Werkzeuge an', () => {
  expect(AGENT_OPERATIONS.filter((operation) => operation.callers === 'device')).toEqual([
    remoteGrants,
    remoteDecideGrant,
    remoteScreen,
    remoteInput,
    remoteProjects,
    remoteArrangePull,
    remoteChangePullCheck,
    remoteLinkPullTickets,
    remoteRankBacklog,
    remoteReportView,
    remoteMarkRead,
    remoteAnswerQuestion,
    remoteAssignAgent,
    remoteRoutines,
    ...REMOTE_CHECK_OPERATIONS
  ])
  for (const operation of [
    remoteScreen,
    remoteInput,
    remoteProjects,
    remoteGrants,
    remoteDecideGrant,
    remoteArrangePull,
    remoteRankBacklog,
    remoteReportView,
    remoteAnswerQuestion,
    remoteAssignAgent
  ]) {
    expect(isMcpTool(operation)).toBe(false)
    expect(traitsOf(operation).stability).toBe('experimental')
    if (operation === remoteScreen || operation === remoteInput)
      expect(Object.keys(operation.reasons)).toEqual(
        // Was es nur an Chats der App gibt, fehlt am Terminal.
        remoteRefused.entries.reason.options.filter(
          (reason) => !['register', 'handed', 'no-file', 'no-name', 'no-item', 'forbidden'].includes(reason)
        )
      )
  }
})

it('liefert für die genannte Session denselben Vertrag für Stand und Änderungen', () => {
  expect(remoteScreen.kind).toBe('stream')
  expect(remoteScreen.snapshot).toBe(remoteView)
  expect(remoteScreen.change).toBe(remoteView)
  expect(v.is(remoteScreen.input, { session: 's' })).toBe(true)
  expect(v.is(remoteScreen.input, { session: 's', environment: '/a' })).toBe(false)
})

it('trimmt Aufträge, erhält getippten Text und nimmt Strg+C nur als Taste', () => {
  const prompt = 'p'.repeat(4000)
  expect(send({ ...target, kind: 'prompt', prompt: ' ' + prompt + ' ' }).output).toEqual({
    ...target,
    kind: 'prompt',
    prompt
  })
  const raw = { ...target, kind: 'text', text: ' hallo ' }
  expect(send(raw).output).toEqual(raw)
  expect(send({ ...target, kind: 'key', key: 'interrupt' }).success).toBe(true)
  expect(v.is(remoteInput.output, {})).toBe(true)
})

it.each([
  { kind: 'prompt', prompt: '  ' },
  { kind: 'prompt', prompt: 'p'.repeat(4001) },
  { kind: 'prompt', prompt: 'ja', key: 'enter' },
  { kind: 'text', text: 'x'.repeat(1001) },
  { kind: 'text', text: '\u0003' },
  { kind: 'key', key: 'unbekannt' },
  { kind: 'key', key: 'enter', sequence: -1 },
  { kind: 'key', key: 'enter', sequence: 1.5 },
  { kind: 'key', key: 'enter', sequence: undefined },
  { kind: 'key', key: 'enter', session: '' }
])('verwirft ungültige Eingaben (Fall %#)', (input) => {
  expect(send({ ...target, ...input }).success).toBe(false)
})
