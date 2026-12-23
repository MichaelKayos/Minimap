// Ticket 17: Teilupdates und Versionshistorie im Rahmen. Ein Teilupdate ersetzt nur den adressierten Abschnitt;
// die übrigen Eingaben bleiben, die geänderten sind zur erneuten Prüfung markiert und sperren „Senden“, bis der
// Nutzer sie prüft. Ein gescheiterter Entwurf lässt die gezeigte Fassung bedienbar. Eine frühere Fassung lässt sich
// als neuer Stand wiederherstellen; eine veraltete Sicht ist ein Konflikt.
import compose from '@fixtures/agent-driven-interactions/quick/compose.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { createVersionHistory } from '@src/main/interaction-frame/version-history'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const win = fakePage(1)

/** Der Schieber „Anteil der Nutzer“ mit neuer Obergrenze, als Teilersetzung. */
const share = (max: number) => ({
  sectionId: 'share',
  content: { kind: 'slider', label: 'Anteil der Nutzer', min: 0, max, step: 10, unit: '%' }
})

async function started(stores = memoryInteractionStore(() => T0)) {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    stores.store
  )
  const frame = createInteractionFrame({
    controller,
    host: fakeBrowserHost(),
    packages: fakeInteractionPackages(),
    newInstance: () => `g${++events}`
  })
  const tool = (raw: unknown) =>
    controller.call(caller, v.parse(interactionRequestSchema, raw), new AbortController().signal)
  return { stores, controller, frame, tool, item: () => frame.items(ENV)[0] }
}

/** Eine Compose-Frage mit drei gesetzten Werten in Fassung 1. */
async function filled() {
  const app = await started()
  await app.tool({ tool: 'create_interaction', input: { ...compose.example } })
  app.frame.select(win, I1, { version: 1, leafId: 'track', value: 'stable' })
  app.frame.select(win, I1, { version: 1, leafId: 'platforms', value: ['win', 'mac', 'linux'] })
  app.frame.select(win, I1, { version: 1, leafId: 'share', value: 40 })
  return app
}

const update = (input: Record<string, unknown>) => ({
  tool: 'update_interaction',
  input: { requestKey: 'u1', interactionId: 'i1', baseVersion: 1, ...input }
})

describe('Teilupdate über Abschnitts-IDs', () => {
  it('ersetzt nur das adressierte Blatt; die anderen Werte bleiben ohne Markierung', async () => {
    const app = await filled()
    const result = await app.tool(update({ sections: [share(80)] }))
    expect(result).toMatchObject({ value: { version: 2 } })
    expect(app.item()).toMatchObject({
      version: 2,
      values: { track: 'stable', platforms: ['win', 'mac', 'linux'], share: 40 },
      recheck: ['share']
    })
    const content = app.controller.book().interactions[I1]?.content as typeof compose.example.content
    expect(content.children[0]).toEqual(compose.example.content.children[0])
  })

  it('sperrt Senden, bis der Nutzer die markierten Werte prüft', async () => {
    const app = await filled()
    await app.tool(update({ sections: [share(80)] }))
    await app.frame.open(win, I1)
    const values = app.item()?.values ?? {}
    const send = { action: 'send' as const, version: 2, eventId: eid('s1'), values }
    expect(app.frame.send(win, I1, send)).toMatchObject({ reason: 'conflict', path: '/recheck' })
    expect(app.frame.select(win, I1, { version: 2, reviewed: true })).not.toHaveProperty('recheck')
    expect(app.frame.send(win, I1, send)).toMatchObject({ state: 'answered' })
  })

  it('ein neuer Wert im markierten Blatt gilt als geprüft, die übrigen Markierungen bleiben', async () => {
    const app = await filled()
    app.frame.select(win, I1, { version: 1, leafId: 'days', value: 7 })
    await app.tool(
      update({
        sections: [
          share(80),
          { sectionId: 'days', content: { kind: 'slider', label: 'Tage', min: 1, max: 10, optional: true } }
        ]
      })
    )
    expect(app.item()?.recheck).toEqual(['share', 'days'])
    app.frame.select(win, I1, { version: 2, leafId: 'share', value: 60 })
    expect(app.item()).toMatchObject({ values: { share: 60, days: 7 }, recheck: ['days'] })
  })

  it('trägt Entwurf und Markierung über einen Neustart', async () => {
    const app = await filled()
    await app.tool(update({ sections: [share(80)] }))
    // Wie beim Beenden der App: Der Rahmen schreibt die gedrosselte Auswahl.
    app.frame.dispose()
    const again = await started(app.stores)
    expect(again.item()).toMatchObject({ version: 2, values: { share: 40 }, recheck: ['share'] })
  })
})

describe('Ein gescheiterter Entwurf lässt die gezeigte Fassung weiterlaufen', () => {
  it.each([
    ['unbekannter Abschnitt', { sections: [{ sectionId: 'nirgends', content: {} }] }, 'invalid_input'],
    ['ungültiges Ergebnis', { sections: [{ sectionId: 'share', content: { kind: 'slider' } }] }, 'invalid_input'],
    ['veraltete Basis', { baseVersion: 3, sections: [share(80)] }, 'conflict'],
    ['Inhalt und Abschnitte zugleich', { content: compose.example.content, sections: [share(80)] }, 'invalid_input']
  ])('%s', async (_name, input, reason) => {
    const app = await filled()
    const before = app.item()
    expect(await app.tool(update(input))).toMatchObject({ reason })
    expect(app.item()).toEqual(before)
    const values = before?.values ?? {}
    expect(app.frame.send(win, I1, { action: 'send', version: 1, eventId: eid('s1'), values })).toMatchObject({
      state: 'answered'
    })
  })
})

describe('Versionshistorie und Wiederherstellung', () => {
  it('stellt eine frühere Fassung als neuen Stand her und markiert, was sich dadurch ändert', async () => {
    const app = await filled()
    await app.tool(update({ sections: [share(80)] }))
    expect(app.controller.versions(I1).map(({ version }) => version)).toEqual([1, 2])
    const restored = app.controller.restoreVersion(I1, 1, 2)
    expect(restored).toMatchObject({ value: { version: 3 } })
    const interaction = app.controller.book().interactions[I1]
    expect(interaction).toMatchObject({ version: 3, restoredFrom: 1, content: compose.example.content })
    expect(app.controller.versions(I1)).toMatchObject([{ version: 1 }, { version: 2 }, { version: 3, restoredFrom: 1 }])
    expect(app.item()).toMatchObject({ version: 3, values: { share: 40 }, recheck: ['share'] })
  })

  it('verlangt nach einer neueren Fassung eine erneute Prüfung', async () => {
    const app = await filled()
    await app.tool(update({ sections: [share(80)] }))
    expect(app.controller.restoreVersion(I1, 1, 1)).toMatchObject({ reason: 'conflict' })
    expect(app.controller.book().interactions[I1]?.version).toBe(2)
    // Der Agent kennt die wiederhergestellte Fassung nicht: Sein nächstes Update auf der alten ist ein Konflikt.
    app.controller.restoreVersion(I1, 1, 2)
    const stale = await app.tool(update({ requestKey: 'u2', baseVersion: 2, sections: [share(90)] }))
    expect(stale).toMatchObject({ reason: 'conflict' })
  })

  it('lässt eine beantwortete Frage und die gezeigte Fassung unverändert', async () => {
    const app = await filled()
    await app.tool(update({ sections: [share(80)] }))
    expect(app.controller.restoreVersion(I1, 2, 2)).toMatchObject({ reason: 'invalid_input' })
    expect(app.controller.restoreVersion(I1, 7, 2)).toMatchObject({ reason: 'invalid_input' })
    app.frame.select(win, I1, { version: 2, reviewed: true })
    const sent = app.frame.send(win, I1, {
      action: 'send',
      version: 2,
      eventId: eid('s1'),
      values: app.item()?.values ?? {}
    })
    expect(sent).toMatchObject({ state: 'answered' })
    expect(app.controller.restoreVersion(I1, 1, 2)).toMatchObject({ reason: 'closed' })
  })
})

describe('Versionshistorie im Rahmen', () => {
  it('listet die Fassungen, die neueste zuerst, und vergleicht eine frühere mit der gezeigten', async () => {
    const app = await filled()
    await app.tool(update({ sections: [share(80)] }))
    const history = createVersionHistory(app.controller)
    const interaction = app.controller.book().interactions[I1]!
    expect(history.list(interaction)).toMatchObject([
      { version: 2, current: true, savedAt: T0 },
      { version: 1, current: false }
    ])
    const compared = history.compare(interaction, 1)
    if ('reason' in compared) throw new Error(compared.reason)
    const changed = compared.diff.hunks.flatMap((hunk) => hunk.lines).filter((line) => line.kind !== 'context')
    expect(changed.map(({ kind, text }) => [kind, text.trim()])).toEqual([
      ['removed', '"max": 100,'],
      ['added', '"max": 80,']
    ])
    expect(history.compare(interaction, 9)).toMatchObject({ reason: 'invalid_input' })
    expect(history.restore(I1, 1, 2)).toEqual({ version: 3 })
    expect(history.list(app.controller.book().interactions[I1]!)[0]).toMatchObject({ version: 3, restoredFrom: 1 })
  })
})
