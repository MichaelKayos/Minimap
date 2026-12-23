// Eine Seite, deren Option der Rahmen wählt (agent-driven-interactions/20, `answer: 'frame'`): Sie braucht keinen
// Antwortweg im Gast, darum steht `answer` als ausgelassen im Bericht. Alle anderen Prüfungen laufen weiter und
// sperren wie sonst, auch der Prüflauf.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createBookController, createPublication } from '@src/main/interaction-mcp'
import type { PackageTrial } from '@src/main/ports/package-trial'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import type { TrialOutcome } from '@src/shared/interactions/publication-trial'
import { fakePackageDrafts } from '../../../fakes/package-drafts'
import { sessionA } from './harness'

const question = {
  id: 'stand',
  options: [
    { id: 'adopt', label: 'Übernehmen' },
    { id: 'discard', label: 'Verwerfen' }
  ]
}
const caller = { environmentId: '/projekt', principal: 'claude', sessionId: sessionA, runId: 'r' }
const quiet: TrialOutcome = {
  loaded: true,
  errors: 0,
  blocked: 0,
  answerPath: false,
  widths: [{ width: 360, overflow: false }]
}

function setup(trial?: PackageTrial) {
  let ids = 0
  const controller = createBookController({
    now: Date.now,
    newId: () => interactionIdFrom(`i${++ids}`)!,
    newEventId: () => eventIdFrom(`e${ids}`)!
  })
  const viewport = '<meta name="viewport" content="width=device-width">'
  const drafts = fakePackageDrafts({
    stand: { 'index.html': `${viewport}<h1>Studio</h1>` },
    fremd: { 'index.html': `${viewport}<img src="https://example.com/a.png">` }
  })
  const publication = createPublication({ controller, drafts, ...(trial && { trial }) })
  const create = (more: object) =>
    publication.call(
      caller,
      v.parse(interactionRequestSchema, {
        tool: 'create_interaction',
        input: { requestKey: 'k1', content: { type: 'custom', question, answer: 'frame', ...more } }
      }),
      new AbortController().signal
    )
  return { create }
}

describe('Prüfung einer Seite mit Antwort im Rahmen', () => {
  it('lässt den Antwortweg aus und prüft den Rest, auch im Prüflauf', async () => {
    const { create } = setup({ run: async () => quiet })
    const created = await create({ package: 'stand' })
    expect(created).toMatchObject({
      value: {
        check: {
          checks: [
            { check: 'paths', status: 'passed' },
            { check: 'resources', status: 'passed' },
            { check: 'answer', status: 'skipped', skipped: 'not_applicable' },
            { check: 'model', status: 'skipped', skipped: 'not_applicable' },
            { check: 'render', status: 'passed' }
          ],
          findings: []
        }
      }
    })
  })

  it('sperrt eine fremde Ressource weiter', async () => {
    const { create } = setup()
    expect(await create({ package: 'fremd' })).toMatchObject({
      reason: 'check_failed',
      check: { findings: [{ kind: 'foreign_resource' }] }
    })
  })

  it('sperrt einen Fehler im Prüflauf weiter', async () => {
    const { create } = setup({ run: async () => ({ ...quiet, errors: 1 }) })
    expect(await create({ package: 'stand' })).toMatchObject({
      reason: 'check_failed',
      check: { findings: [{ check: 'render', kind: 'runtime_error' }] }
    })
  })
})
