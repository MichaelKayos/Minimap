// Ticket 16: Ein Test-Agent (SDK-Client am echten MCP-Prozess über die echte Pipe) stellt zwei Fragerunden. Die
// Folgefragen der zweiten laufen lokal im Rahmen; der Agent bekommt je Runde genau eine Übermittlung, nur mit aktiven
// Antworten. Danach geht die Runde nach Vorschau in eine temporäre spec.md, Wiederholung ohne Dopplung.
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { absolutePath } from '@src/shared/brands'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createDocumentAdoption } from '@src/main/interaction-frame/document-adoption'
import { createStoredController } from '@src/main/interaction-mcp'
import { de } from '@src/shared/i18n/de'
import {
  eventIdFrom,
  interactionIdFrom,
  type InteractionEventId,
  type InteractionId
} from '@src/shared/interactions/ids'
import type { GrillingOp } from '@src/shared/interactions/quick/grilling-round'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { startHarness, type Harness } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
const SPEC = '.scratch/release/spec.md'
const window = fakePage(1)
const iid = (text: string): InteractionId => interactionIdFrom(text)!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const options = (...labels: [string, string][]) => labels.map(([id, label]) => ({ id, label }))

/** Runde 1: Zielgruppe und Rückmeldungen. */
const firstRound = {
  requestKey: 'release-runde-1',
  content: {
    type: 'grilling',
    title: 'Release: Zielgruppe',
    document: { path: SPEC },
    steps: [
      {
        id: 'audience',
        label: 'Zielgruppe',
        question: 'Wer erhält die erste Version?',
        options: options(['pilot', 'Pilotteam'], ['all', 'Alle Nutzer']),
        recommendedId: 'pilot'
      },
      {
        id: 'feedback',
        label: 'Rückmeldungen',
        question: 'Wie sammeln wir Probleme?',
        options: options(['inbox', 'Agent Inbox'], ['review', 'Wöchentliches Review']),
        recommendedId: 'inbox'
      }
    ]
  }
}

/** Runde 2 nach der Antwort aus Runde 1: Start mit lokalen Folgefragen je Zweig. */
const secondRound = {
  requestKey: 'release-runde-2',
  content: {
    type: 'grilling',
    title: 'Release: Start',
    document: { path: SPEC },
    steps: [
      {
        id: 'rollout',
        label: 'Ausrollen',
        question: 'Wie rollen wir nach dem Pilot aus?',
        options: options(['stages', 'In Stufen'], ['once', 'Auf einmal']),
        recommendedId: 'stages'
      },
      {
        id: 'duration',
        label: 'Stufendauer',
        question: 'Wie lange dauert eine Stufe?',
        when: { step: 'rollout', equals: 'stages' },
        options: options(['week', 'Eine Woche'], ['two', 'Zwei Wochen']),
        recommendedId: 'week'
      },
      {
        id: 'day',
        label: 'Starttag',
        question: 'An welchem Tag?',
        when: { step: 'rollout', equals: 'once' },
        options: options(['monday', 'Montag'], ['friday', 'Freitag']),
        recommendedId: 'monday'
      }
    ]
  }
}

function setup() {
  let ids = 0
  let events = 0
  const memory = memoryInteractionStore(() => T0)
  const controller = createStoredController(
    { now: () => T0, newId: () => iid(`i${++ids}`), newEventId: () => eid(`c${++events}`) },
    memory.store
  )
  const frame = createInteractionFrame({
    controller,
    host: fakeBrowserHost(),
    packages: fakeInteractionPackages(),
    newInstance: () => `g${++events}`
  })
  // Der Temp-Ordner kommt unter Windows in Kurzform (`LUISME~1`); die App kennt Umgebungen in langer Schreibung.
  const canonical = (root: string) => absolutePath(realpathSync.native(root))
  const files = {
    readText: ((root, entry, options) =>
      environmentFiles.readText(canonical(root), entry, options)) satisfies typeof environmentFiles.readText,
    update: ((root, entry, change, options) =>
      environmentFiles.update(canonical(root), entry, change, options as never)) as typeof environmentFiles.update
  }
  const adoption = createDocumentAdoption({ files, words: () => de.interactions.adoption.record })
  return { controller, frame, adoption }
}

let harness: Harness | undefined
afterEach(async () => {
  await harness?.dispose()
  harness = undefined
})

describe('Fragerunde vom Test-Agenten bis zur Übernahme', () => {
  it('zwei Runden, lokale Folgefragen mit einer Übermittlung, Übernahme in spec.md ohne Dopplung', async () => {
    const { controller, frame, adoption } = setup()
    harness = await startHarness(controller)
    const agent = await harness.agent()
    const specFile = join(harness.root, ...SPEC.split('/'))
    mkdirSync(join(harness.root, '.scratch', 'release'), { recursive: true })
    writeFileSync(specFile, '# Release\n\nZiel: neue Version verteilen.\n')
    const play = (id: InteractionId, ops: GrillingOp[]) => {
      for (const op of ops) frame.select(window, id, { version: 1, grilling: op })
    }

    // Runde 1: Der Agent fragt, der Nutzer antwortet mit Empfehlung und Abweichung, der Agent liest das Ergebnis.
    const first = await agent.call('create_interaction', firstRound)
    expect(first.isError).toBe(false)
    const one = iid(String(first.structured['interactionId']))
    play(one, [
      { op: 'choose', stepId: 'audience', optionId: 'pilot' },
      { op: 'next', stepId: 'audience' },
      { op: 'choose', stepId: 'feedback', optionId: 'review' },
      { op: 'next', stepId: 'feedback' }
    ])
    const firstAnswers = [
      { stepId: 'audience', optionId: 'pilot' },
      { stepId: 'feedback', optionId: 'review' }
    ]
    frame.send(window, one, { action: 'send', version: 1, eventId: eid('runde-1'), answers: firstAnswers })
    const firstEvent = await agent.call('wait_for_response', { interactionId: one, afterSequence: 0, waitMs: 1_000 })
    expect(firstEvent.structured['event']).toMatchObject({ kind: 'answer', payload: { answers: firstAnswers } })
    await agent.call('get_response', { interactionId: one, afterSequence: 1, ackThrough: 1 })

    // Runde 2: Folgefragen erscheinen lokal; ein Zweigwechsel ruft weder Modell noch Agent.
    const second = await agent.call('create_interaction', secondRound)
    const two = iid(String(second.structured['interactionId']))
    play(two, [
      { op: 'choose', stepId: 'rollout', optionId: 'stages' },
      { op: 'next', stepId: 'rollout' },
      { op: 'choose', stepId: 'duration', optionId: 'two' },
      { op: 'comment', stepId: 'duration', text: 'Feiertage beachten' },
      { op: 'next', stepId: 'duration' },
      { op: 'choose', stepId: 'rollout', optionId: 'once' },
      { op: 'next', stepId: 'rollout' },
      { op: 'choose', stepId: 'day', optionId: 'monday' },
      { op: 'next', stepId: 'day' }
    ])
    const quiet = await agent.call('wait_for_response', { interactionId: two, afterSequence: 0 })
    expect(quiet.structured).toMatchObject({ state: 'pending', cursor: 0 })
    expect(controller.book().interactions[two]?.events).toEqual([])
    const secondAnswers = [
      { stepId: 'rollout', optionId: 'once' },
      { stepId: 'day', optionId: 'monday' }
    ]
    const sendTwo = { action: 'send' as const, version: 1, eventId: eid('runde-2'), answers: secondAnswers }
    expect(frame.send(window, two, sendTwo)).toMatchObject({ state: 'answered' })
    // Erneuter Versand (Doppelklick, Wiederholung) ergibt kein zweites Ereignis.
    frame.send(window, two, sendTwo)
    const secondEvent = await agent.call('wait_for_response', { interactionId: two, afterSequence: 0, waitMs: 1_000 })
    expect(secondEvent.structured['event']).toMatchObject({ kind: 'answer', payload: { answers: secondAnswers } })
    expect(JSON.stringify(secondEvent.structured)).not.toContain('Feiertage')
    const after = await agent.call('wait_for_response', { interactionId: two, afterSequence: 1 })
    expect(after.structured['event']).toBeUndefined()
    expect(controller.book().interactions[two]?.events).toHaveLength(1)

    // Übernahme: Vorschau liest nur, Bestätigen schreibt je Runde einen Abschnitt, Wiederholung keinen zweiten.
    for (const id of [one, two]) {
      const shown = readFileSync(specFile, 'utf8')
      const preview = await adoption.preview(controller.book().interactions[id]!, 1)
      if ('reason' in preview) throw new Error(preview.reason)
      expect(readFileSync(specFile, 'utf8')).toBe(shown)
      const done = await adoption.adopt(controller.book().interactions[id]!, {
        version: 1,
        fileVersion: preview.fileVersion
      })
      expect(done).toEqual({ written: true })
    }
    const written = readFileSync(specFile, 'utf8')
    expect(written.startsWith('# Release\n\nZiel: neue Version verteilen.\n')).toBe(true)
    expect(written).toContain('## Release: Zielgruppe')
    expect(written).toContain('- Rückmeldungen: Wöchentliches Review · Empfehlung: Agent Inbox')
    expect(written).toContain('- Starttag: Montag')
    expect(written).not.toContain('Stufendauer')
    expect(written).not.toContain('Feiertage')
    const again = await adoption.preview(controller.book().interactions[two]!, 1)
    if ('reason' in again) throw new Error(again.reason)
    expect(again.adopted).toBe(true)
    expect(await adoption.adopt(controller.book().interactions[two]!, { version: 1, fileVersion: null })).toEqual({
      written: false
    })
    expect(readFileSync(specFile, 'utf8')).toBe(written)
    expect(written.match(/<!-- minimap:interaction:/g)).toHaveLength(2)
  })
})
