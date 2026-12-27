// Gemeinsamer Aufbau der Übernahme-Tests (Ticket 16, 38): eine Fragerunde aus der Fixture mit Dokument, über den
// echten Controller und Rahmen beantwortet, und die Übernahme über einen Datei-Port, standardmäßig im Speicher.
import grilling from '@fixtures/agent-driven-interactions/quick/grilling.json'
import * as v from 'valibot'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createDocumentAdoption } from '@src/main/interaction-frame/document-adoption'
import { createStoredController } from '@src/main/interaction-mcp'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { de } from '@src/shared/i18n/de'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import type { GrillingOp } from '@src/shared/interactions/quick/grilling-round'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
export const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!

/** Beantwortet die Runde mit `document` im Arbeitsordner `workdir` und gibt Übernahme und gespeicherte Frage. */
export async function answeredRound(
  workdir: string,
  document: Record<string, unknown>,
  files: Pick<EnvironmentFiles, 'readText' | 'update'>,
  ops: GrillingOp[],
  answers: unknown[]
) {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    memoryInteractionStore(() => T0).store
  )
  const frame = createInteractionFrame({
    controller,
    host: fakeBrowserHost(),
    packages: fakeInteractionPackages(),
    newInstance: () => `g${++events}`
  })
  const content = { ...grilling.example.content, document }
  const request = v.parse(interactionRequestSchema, {
    tool: 'create_interaction',
    input: { ...grilling.example, content }
  })
  const caller = { environmentId: workdir, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
  const created = await controller.call(caller, request, new AbortController().signal)
  for (const op of ops) frame.select(fakePage(1), I1, { version: 1, grilling: op })
  frame.send(fakePage(1), I1, { action: 'send', version: 1, eventId: eid('s1'), answers: answers as never })
  const adoption = createDocumentAdoption({ files, words: () => de.interactions.adoption.record })
  const interaction = () => controller.book().interactions[I1]!
  return { adoption, interaction, created }
}

/** Pilotteam mit Agent Inbox und zwei Wochen samt Kommentar: drei aktive Antworten. */
export const pilot: GrillingOp[] = [
  { op: 'choose', stepId: 'audience', optionId: 'pilot' },
  { op: 'next', stepId: 'audience' },
  { op: 'choose', stepId: 'feedback', optionId: 'inbox' },
  { op: 'next', stepId: 'feedback' },
  { op: 'choose', stepId: 'duration', optionId: 'two' },
  { op: 'comment', stepId: 'duration', text: 'Ferien beachten' },
  { op: 'next', stepId: 'duration' }
]
export const pilotAnswers = [
  { stepId: 'audience', optionId: 'pilot' },
  { stepId: 'feedback', optionId: 'inbox' },
  { stepId: 'duration', optionId: 'two', comment: 'Ferien beachten' }
]
