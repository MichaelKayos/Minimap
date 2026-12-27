/** Einrichten, Ändern und Entfernen gegen die echte Bibliothek (workflows/76): jeder Teilfehler endet ausgeschaltet. */
import { describe, expect, it } from 'vitest'
import { listAutopilots } from '@src/shared/workflows/autopilots/list'
import { plannedRights, type ShownRight } from '@src/renderer/src/workflows/autopilots/rights'
import {
  changeAutopilot,
  createAutopilot,
  disableAutopilot,
  removeAutopilot
} from '@src/renderer/src/workflows/autopilots/setup'
import type { AutopilotForm } from '@src/shared/workflows/autopilots/form'
import type { Trigger } from '@src/shared/workflows/triggers'
import { autopilotWorld, done, workflow, type ActivateInput } from '@tests/support/autopilot-world'

const moved: Trigger = { kind: 'event', event: 'ticket.moved', where: { to: 'done' } }
const source = workflow('Vorlage')
const form: AutopilotForm = { name: 'Prüfen', trigger: moved, source }
const shown = plannedRights(source)

function setup() {
  const world = autopilotWorld()
  const list = async () => listAutopilots(await world.items(), world.state.entries, [])
  async function only() {
    const [row, ...rest] = await list()
    if (!row || rest.length) throw new Error('genau ein Autopilot erwartet')
    return row
  }
  const change = async (next: Partial<AutopilotForm>, rights: readonly ShownRight[] = shown) => {
    const row = await only()
    const { definition } = done(await world.library.open({ file: row.entry.file }))
    const current = { name: row.entry.name, trigger: row.trigger, source: definition }
    return changeAutopilot(world.ports, row, await world.items(), { ...current, ...next }, rights)
  }
  return { ...world, list, only, change }
}

describe('Einrichten', () => {
  it('legt einen eigenen Workflow mit dem Auslöser an, veröffentlicht ihn und schaltet ihn ein', async () => {
    const { ports, only, items } = setup()
    expect(await createAutopilot(ports, form, shown)).toMatchObject({ ok: true })
    const row = await only()
    expect(row).toMatchObject({ state: 'waiting', trigger: moved, entry: { name: 'Prüfen', version: 'v1' } })
    expect(row.id).not.toBe(source.id)
    expect((await items()).map(({ file }) => file)).toContain('Prüfen.bpmn')
  })

  it('ändert nichts, wenn der Name vergeben oder nicht möglich ist', async () => {
    const { ports, publish, items, state } = setup()
    await publish(workflow('Prüfen'))
    const before = await items()
    expect(await createAutopilot(ports, form, shown)).toMatchObject({
      problem: { kind: 'library', problem: { reason: 'exists' } }
    })
    expect(await createAutopilot(ports, { ...form, name: 'a/b' }, shown)).toMatchObject({ problem: { kind: 'name' } })
    expect(await items()).toEqual(before)
    expect(state.entries).toEqual([])
  })

  it('lässt keinen Entwurf zurück, wenn das Veröffentlichen scheitert', async () => {
    const { ports, state, items } = setup()
    state.refuse.publish = true
    expect(await createAutopilot(ports, form, shown)).toMatchObject({ ok: false, id: undefined })
    expect(await items()).toEqual([])
  })

  it('bleibt aus und nennt seine Kennung, wenn das Einschalten abgelehnt wird; der nächste Klick legt keinen zweiten an', async () => {
    const { ports, state, only, change } = setup()
    state.refuse.activate = 'loop'
    const refused = await createAutopilot(ports, form, shown)
    expect(refused).toMatchObject({ ok: false, problem: { kind: 'loop' }, id: (await only()).id })
    expect((await only()).state).toBe('off')
    state.refuse = {}
    expect(await change({})).toMatchObject({ ok: true })
    expect(await only()).toMatchObject({ state: 'waiting', entry: { version: 'v1' } })
  })

  it('schaltet nicht ein, wenn der Plan mehr braucht als gezeigt, und gibt ihn zum Ansehen zurück', async () => {
    const { ports, only, change } = setup()
    const wider = workflow(
      'Vorlage',
      {},
      { kind: 'prompt', settings: { completion: 'confirmation', prompt: 'x', rights: 'workspace' } }
    )
    const outcome = await createAutopilot(ports, { ...form, source: wider }, shown)
    if (outcome.ok || outcome.problem.kind !== 'rights') throw new Error('Rechte erwartet')
    const { rights } = outcome.problem
    expect(rights).toMatchObject([{ right: 'prompt', level: 'workspace' }])
    expect((await only()).state).toBe('off')
    expect(await change({}, rights)).toMatchObject({ ok: true })
  })
})

describe('Aufgerufene Workflows', () => {
  it('zeigt ihre Rechte und gibt sie beim Einschalten mit frei', async () => {
    const { ports, publish } = setup()
    const called = await publish(workflow('Helfer'))
    const own = await publish(workflow('Aufrufer'))
    const { plan } = done(await ports.workflowRuns.preview({ id: called.definition.id, version: '1' }))
    const calls = [{ plan, definition: called.definition, granted: false }]
    const activated: ActivateInput[] = []
    const workflowRuns = {
      ...ports.workflowRuns,
      preview: async (target: { id: string; version: string }) => ({
        ...done(await ports.workflowRuns.preview(target)),
        calls
      }),
      activate: async (input: ActivateInput) => {
        activated.push(input)
        return { ok: true as const }
      }
    }
    const next = { ...form, name: 'Neu', source: own.definition }
    const outcome = await createAutopilot({ ...ports, workflowRuns }, next, shown)
    if (outcome.ok || outcome.problem.kind !== 'rights') throw new Error('Rechte erwartet')
    expect(outcome.problem.rights).toMatchObject([{ right: 'human' }, { right: 'human', workflow: 'Helfer' }])
    expect(activated).toEqual([])
    const again = await createAutopilot({ ...ports, workflowRuns }, { ...next, name: 'Neuer' }, outcome.problem.rights)
    expect(again).toMatchObject({ ok: true })
    expect(activated).toMatchObject([{ calls: [{ plan, keys: plan.permissions.map(({ key }) => key) }] }])
  })
})

describe('Ändern', () => {
  it('veröffentlicht die nächste Fassung und schaltet sie statt der alten ein', async () => {
    const { ports, state, only, change } = setup()
    done(await createAutopilot(ports, form, shown))
    const trigger: Trigger = { kind: 'event', event: 'ticket.moved', where: { to: 'ready' } }
    expect(await change({ trigger, name: 'Neu' })).toMatchObject({ ok: true })
    expect(await only()).toMatchObject({ trigger, state: 'waiting', entry: { name: 'Neu', version: 'v2' } })
    expect((await only()).draft?.file).toBe('Neu.bpmn')
    expect(state.entries).toHaveLength(1)
  })

  it('gilt mit neuer Fassung als ausgesetzt, bis jemand ihr zustimmt, auch wenn das Einschalten scheitert', async () => {
    const { ports, state, only, change } = setup()
    done(await createAutopilot(ports, form, shown))
    state.refuse.activate = 'unavailable'
    const trigger: Trigger = { kind: 'event', event: 'ticket.created' }
    expect(await change({ trigger })).toMatchObject({ ok: false, problem: { kind: 'run', reason: 'unavailable' } })
    expect(await only()).toMatchObject({ state: 'paused', reason: 'version' })
  })

  it('stellt den Entwurf wieder her, wenn das Veröffentlichen scheitert, und lässt den Autopiloten an', async () => {
    const { ports, state, library, only, change } = setup()
    done(await createAutopilot(ports, form, shown))
    const before = done(await library.open({ file: 'Prüfen.bpmn' }))
    state.refuse.publish = true
    expect(await change({ name: 'Neu' })).toMatchObject({ ok: false })
    expect(done(await library.open({ file: 'Prüfen.bpmn' })).definition).toEqual(before.definition)
    expect((await only()).state).toBe('waiting')
  })

  it('veröffentlicht keine Änderungen, die ein Mensch im Entwurf begonnen hat', async () => {
    const { ports, library, change, only } = setup()
    done(await createAutopilot(ports, form, shown))
    const draft = done(await library.open({ file: 'Prüfen.bpmn' }))
    const nodes = draft.definition.nodes.map((node) => ({ ...node, name: node.name ?? 'anders' }))
    done(await library.save({ ...draft, definition: { ...draft.definition, nodes } }))
    expect(await change({ trigger: { kind: 'event', event: 'ticket.created' } })).toMatchObject({
      problem: { kind: 'draft' }
    })
    expect((await only()).entry.version).toBe('v1')
  })

  it('verlangt neue Zustimmung, wenn sich die Rechte seit dem Zeigen geändert haben', async () => {
    const { ports, state, only, change } = setup()
    done(await createAutopilot(ports, form, shown))
    await disableAutopilot(ports, await only())
    const seen = done(await ports.workflowRuns.preview({ id: (await only()).id, version: 'v1' })).plan.permissions
    state.fingerprint = 'anders'
    expect(await change({}, seen)).toMatchObject({ ok: false, problem: { kind: 'rights' } })
    expect((await only()).state).toBe('off')
  })
})

describe('Entfernen', () => {
  it('schaltet aus und archiviert; der Workflow fehlt danach in der Liste', async () => {
    const { ports, state, list, only, items } = setup()
    done(await createAutopilot(ports, form, shown))
    expect(await removeAutopilot(ports, await only())).toMatchObject({ ok: true })
    expect(state.entries).toEqual([])
    expect(await list()).toEqual([])
    expect((await items()).find(({ version }) => !version)?.archived).toBe(true)
  })

  it('gibt den Namen frei: Neu einrichten geht beliebig oft und behält den angezeigten Namen', async () => {
    const { ports, state, only, items } = setup()
    for (const file of ['Prüfen.bpmn', 'Prüfen 2.bpmn', 'Prüfen 3.bpmn']) {
      expect(await createAutopilot(ports, form, shown)).toMatchObject({ ok: true })
      expect(await only()).toMatchObject({ state: 'waiting', entry: { name: 'Prüfen' }, draft: { file } })
      // Solange er da ist, bleibt sein Name vergeben, gleich wie seine Datei heißt.
      expect(await createAutopilot(ports, form, shown)).toMatchObject({ problem: { problem: { reason: 'exists' } } })
      done(await removeAutopilot(ports, await only()))
    }
    expect(state.entries).toEqual([])
    expect((await items()).filter(({ version }) => !version)).toHaveLength(3)
  })

  it('gibt den Namen auch zum Umbenennen frei', async () => {
    const { ports, only, change } = setup()
    done(await createAutopilot(ports, form, shown))
    done(await removeAutopilot(ports, await only()))
    done(await createAutopilot(ports, { ...form, name: 'Anders' }, shown))
    expect(await change({ name: 'Prüfen' })).toMatchObject({ ok: true })
    expect(await only()).toMatchObject({ entry: { name: 'Prüfen' }, draft: { file: 'Prüfen 2.bpmn' } })
  })

  it('geht auch ohne Entwurf', async () => {
    const { ports, library, list, only } = setup()
    done(await createAutopilot(ports, form, shown))
    done(await library.remove(done(await library.open({ file: 'Prüfen.bpmn' }))))
    expect(await removeAutopilot(ports, await only())).toMatchObject({ ok: true })
    expect(await list()).toEqual([])
  })

  it('archiviert nicht, solange er sich nicht ausschalten lässt', async () => {
    const { ports, state, only } = setup()
    done(await createAutopilot(ports, form, shown))
    state.refuse.deactivate = 'unavailable'
    expect(await removeAutopilot(ports, await only())).toMatchObject({ ok: false })
    expect((await only()).draft?.archived).toBe(false)
  })
})
