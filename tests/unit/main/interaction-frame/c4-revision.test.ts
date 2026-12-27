// Ticket 51: Ein Vorschlag zum C4-Modell wird zur neuen Fassung, nur gegen die gebundene Fassung. Eine veraltete
// baseVersion ist `conflict` und ändert weder Speicher noch Verlauf; der Agent kann mit seiner alten Fassung die neue
// nicht überschreiben. Frühere Stände bleiben im Verlauf und lassen sich wiederherstellen.
import c4 from '@fixtures/agent-driven-interactions/c4/architecture.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createStoredController } from '@src/main/interaction-mcp'
import { createVersionHistory } from '@src/main/interaction-frame/version-history'
import { applyC4Edits } from '@src/shared/interactions/c4/edit'
import type { C4Model } from '@src/shared/interactions/c4/model'
import { frameItemOf } from '@src/shared/interactions/frame'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const I1 = interactionIdFrom('i1')!
const caller = { environmentId: '/projekt', principal: 'claude', sessionId: sessionA, runId: 'run-1' }

async function started() {
  let events = 0
  const stores = memoryInteractionStore(() => T0)
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eventIdFrom(`c${++events}`)! },
    stores.store
  )
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  await tool({
    tool: 'create_interaction',
    input: { requestKey: 'a1', content: { type: 'architecture', ...c4.model } }
  })
  const model = () => frameItemOf(controller.book().interactions[I1]!)!.architecture!
  return { controller, tool, model, history: createVersionHistory(controller) }
}

/** Das Beispiel mit umbenanntem Hauptprozess und einer abgeleiteten Sicht, als eine Übernahme. */
function proposed(base: C4Model): C4Model {
  const main = base.elements.find((element) => element.id === 'main')!
  const result = applyC4Edits(base, [
    { op: 'element', element: { ...main, label: 'Kern' } },
    {
      op: 'view',
      view: {
        id: 'cli-context',
        kind: 'context',
        title: 'CLI',
        scope: 'cli',
        members: ['cli', 'mini'],
        links: ['hands']
      }
    }
  ])
  if ('refusal' in result) throw new Error(result.refusal.rule)
  return result.model
}

describe('C4-Vorschlag übernehmen', () => {
  it('macht den Vorschlag zur neuen Fassung, ganz oder gar nicht', async () => {
    const app = await started()
    const next = proposed(app.model())
    expect(app.controller.reviseModel(I1, next, 1)).toMatchObject({ value: { version: 2, state: 'published' } })
    expect(app.model().elements.find((element) => element.id === 'main')?.label).toBe('Kern')
    expect(app.model().views.at(-1)?.id).toBe('cli-context')
  })

  it('weist eine veraltete baseVersion als conflict ab und ändert nichts', async () => {
    const app = await started()
    const first = proposed(app.model())
    app.controller.reviseModel(I1, first, 1)
    const before = app.controller.book().interactions[I1]
    const versions = app.controller.versions(I1)
    expect(app.controller.reviseModel(I1, { ...first, title: 'Alt' }, 1)).toEqual({
      reason: 'conflict',
      path: '/baseVersion'
    })
    expect(app.controller.book().interactions[I1]).toBe(before)
    expect(app.controller.versions(I1)).toEqual(versions)
  })

  it('lässt den Agenten mit seiner alten Fassung die neue nicht überschreiben', async () => {
    const app = await started()
    app.controller.reviseModel(I1, proposed(app.model()), 1)
    const stale = await app.tool({
      tool: 'update_interaction',
      input: { requestKey: 'u1', interactionId: 'i1', baseVersion: 1, content: { type: 'architecture', ...c4.model } }
    })
    expect(stale).toMatchObject({ reason: 'conflict' })
    expect(app.model().elements.find((element) => element.id === 'main')?.label).toBe('Kern')
  })

  it('prüft das Modell im Hauptprozess erneut', async () => {
    const app = await started()
    const broken = { ...app.model(), views: [{ ...app.model().views[0]!, members: ['user', 'fehlt'] }] }
    expect(app.controller.reviseModel(I1, broken, 1)).toMatchObject({ reason: 'invalid_input' })
    expect(app.controller.book().interactions[I1]?.version).toBe(1)
  })

  it('bewahrt frühere Stände: Vergleich und Wiederherstellung der Fassung vor der Übernahme', async () => {
    const app = await started()
    app.controller.reviseModel(I1, proposed(app.model()), 1)
    const interaction = app.controller.book().interactions[I1]!
    expect(app.history.list(interaction).map((entry) => entry.version)).toEqual([2, 1])
    const compared = app.history.compare(interaction, 1)
    expect(
      'diff' in compared && compared.diff.hunks.some((hunk) => hunk.lines.some((line) => line.text.includes('Kern')))
    ).toBe(true)
    expect(app.history.restore(I1, 1, 2)).toEqual({ version: 3 })
    expect(app.model().elements.find((element) => element.id === 'main')?.label).toBe(
      c4.model.elements.find((element) => element.id === 'main')?.label
    )
  })

  it('nimmt nach dem Schließen nichts mehr an', async () => {
    const app = await started()
    await app.tool({
      tool: 'close_interaction',
      input: { interactionId: 'i1', requestKey: 'c1', revision: 1, reason: 'cancelled' }
    })
    expect(app.controller.reviseModel(I1, app.model(), 1)).toMatchObject({ reason: 'closed' })
  })
})
