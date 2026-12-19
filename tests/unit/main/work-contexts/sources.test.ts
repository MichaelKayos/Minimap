import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorkContexts, type WorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import type { WorkContextStore } from '@src/main/ports/work-context-store'
import type { NativeDraft } from '@src/shared/contract/native'
import { selected, sourceDigest, sourceStatus } from '@src/shared/work-contexts/sources'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

/** Ordner ohne Repository; ihre Identität ist ihr Pfad. */
const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const identity = { sessionId: 's1', providerId: 'claude', accountId: 'konto' }
const sending = { entry: { environment: '/projekt/a' }, snapshot: identity }
const draftOf = (commandId: string, attachments?: NativeDraft['attachments']) =>
  ({
    sessionId: 's1',
    commandId,
    prompt: 'Weiter',
    references: [],
    ...(attachments && { attachments })
  }) as unknown as NativeDraft
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

describe('Wissensquellen beim Versand eines Auftrags (Ticket 63)', () => {
  let store: WorkContextStore
  let contexts: WorkContexts
  let sourceId: string
  beforeEach(async () => {
    store = memoryWorkContextStore()
    contexts = createWorkContexts(store, files)
    const user = contexts.as({ kind: 'user' })
    const entries = [
      { id: crypto.randomUUID(), section: 'files', text: 'src/a.ts' },
      { id: crypto.randomUUID(), section: 'notes', text: 'privat' }
    ]
    // Die Quelle gehört einem anderen Projekt als die Session.
    const made = valueOf(
      await user.create('/projekt/c', {
        operationId: crypto.randomUUID(),
        title: 'C',
        entries,
        provenance: { origin: 'user' }
      })
    )
    sourceId = made.id
    valueOf(
      await contexts.setSectionRight('/projekt/c', sourceId, {
        section: 'files',
        role: 'read',
        confirm: true,
        export: false
      })
    )
    valueOf(await contexts.linkSource('/projekt/a', 's1', sourceId))
  })
  afterEach(async () => {
    await store.close()
  })
  async function confirm() {
    const preview = valueOf(await contexts.sourcePreview('/projekt/a', 's1', sourceId))
    const digest = sourceDigest(preview.revision, selected(preview.sections, ['files']))
    valueOf(
      await contexts.prepareSource('/projekt/a', sourceId, identity, {
        revision: preview.revision,
        sections: ['files'],
        digest
      })
    )
  }
  const status = async () => {
    const view = valueOf(await contexts.sources('/projekt/a', 's1'))
    return sourceStatus(view.sources[0]!, view.uses)
  }

  it('lässt einen Auftrag ohne bestätigte Quelle unverändert', async () => {
    const draft = draftOf('c1')
    const prepared = await contexts.sourceGate.prepare(sending, draft)
    expect(prepared).toMatchObject({ draft })
  })

  it('legt die bestätigte Auswahl einmal als Text bei und belegt sie erst nach Annahme', async () => {
    await confirm()
    const prepared = await contexts.sourceGate.prepare(sending, draftOf('c1'))
    if ('reason' in prepared) throw new Error(prepared.reason)
    expect(prepared.draft.attachments).toEqual([
      { name: `minimap-source-${sourceId.slice(0, 8)}.md`, text: expect.stringContaining('- src/a.ts') }
    ])
    expect(prepared.draft.attachments?.[0]?.text).not.toContain('privat')
    expect(prepared.draft.references).toEqual([
      { kind: 'attachment', name: `minimap-source-${sourceId.slice(0, 8)}.md` }
    ])
    expect(await prepared.allowed()).toBe(true)
    expect(await status()).toEqual({ kind: 'released', newer: false })
    const announced = vi.fn()
    contexts.onSettled(announced)
    await prepared.settle({ value: true })
    expect(await status()).toEqual({ kind: 'used', used: 1, newer: false })
    // Offene Fenster erfahren die Abrechnung (ein Popover zeigt sonst weiter „Noch nicht gesendet“).
    expect(announced).toHaveBeenCalledWith({ area: 'sources', session: 's1', contexts: [sourceId] })
    // Der nächste Auftrag nimmt nichts erneut mit.
    const next = await contexts.sourceGate.prepare(sending, draftOf('c2'))
    if ('reason' in next) throw new Error(next.reason)
    expect(next.draft.attachments).toBeUndefined()
  })

  it('rechnet einen Speicherfehler vor dem Anbieter als abgelehnt ab: Der nächste Auftrag trägt die Quelle', async () => {
    await confirm()
    const prepared = await contexts.sourceGate.prepare(sending, draftOf('c1'))
    if ('reason' in prepared) throw new Error(prepared.reason)
    await prepared.settle({ reason: 'storage' }, false)
    // Weder verwendet noch ungewiss: Die bestätigte Auswahl wartet weiter auf ihre Übermittlung.
    expect(await status()).toEqual({ kind: 'prepared', prepared: 1, newer: false })
    const retry = await contexts.sourceGate.prepare(sending, draftOf('c2'))
    if ('reason' in retry) throw new Error(retry.reason)
    expect(retry.draft.attachments).toHaveLength(1)
    await retry.settle({ value: true })
    expect(await status()).toEqual({ kind: 'used', used: 1, newer: false })
  })

  it('rechnet einen Speicherfehler nach dem Anbieter als ungewiss ab und legt nichts erneut bei', async () => {
    await confirm()
    const prepared = await contexts.sourceGate.prepare(sending, draftOf('c1'))
    if ('reason' in prepared) throw new Error(prepared.reason)
    await prepared.settle({ reason: 'storage' }, true)
    const next = await contexts.sourceGate.prepare(sending, draftOf('c2'))
    if ('reason' in next) throw new Error(next.reason)
    expect(next.draft.attachments).toBeUndefined()
  })

  it('wirkt ein Widerruf zwischen Prüfung und Übergabe sofort, ungewiss bleibt ungewiss', async () => {
    await confirm()
    const prepared = await contexts.sourceGate.prepare(sending, draftOf('c1'))
    if ('reason' in prepared) throw new Error(prepared.reason)
    valueOf(await contexts.revokeSource('/projekt/a', 's1', sourceId))
    expect(await prepared.allowed()).toBe(false)
    await prepared.settle({ reason: 'unclear' })
    // Ungewiss ist kein Nachweis: keine belegte Fassung, auch nicht als „Zuletzt verwendet“.
    expect(await status()).toEqual({ kind: 'revoked', newer: false })
  })

  it('lehnt eine veraltete Auswahl ab und überschreitet nie die Zahl der Anhänge', async () => {
    await confirm()
    valueOf(
      await contexts.setSectionRight('/projekt/c', sourceId, {
        section: 'files',
        role: 'private',
        confirm: true,
        export: false
      })
    )
    expect(await contexts.sourceGate.prepare(sending, draftOf('c1'))).toEqual({ reason: 'wrong-request' })
    valueOf(
      await contexts.setSectionRight('/projekt/c', sourceId, {
        section: 'files',
        role: 'read',
        confirm: true,
        export: false
      })
    )
    await confirm()
    const full = Array.from({ length: 8 }, (_, index) => ({ name: `a${index}.md`, text: 'x' }))
    expect(await contexts.sourceGate.prepare(sending, draftOf('c2', full))).toEqual({ reason: 'invalid' })
    expect(valueOf(await contexts.sources('/projekt/a', 's1')).uses).toEqual([])
    expect(await status()).toEqual({ kind: 'prepared', prepared: 1, newer: false })
  })

  it('liefert dem Werkzeug genau die bestätigte Fassung und belegt die Verwendung (S-33, S-80)', async () => {
    await confirm()
    const user = contexts.as({ kind: 'user' })
    const before = valueOf(await user.read('/projekt/c', sourceId))
    valueOf(
      await user.update('/projekt/c', sourceId, {
        operationId: crypto.randomUUID(),
        base: before.revision,
        changes: [{ kind: 'edit', id: before.entries[0]!.id, text: 'src/b.ts' }],
        provenance: { origin: 'user' }
      })
    )
    const agent = { kind: 'agent', session: 's1', instance: 'claude', agent: 'claude', account: 'konto' } as const
    // Dynamisch gewählt, aber bestätigt ist Fassung 1: Die heutige Fassung 2 geht nicht hinaus.
    const loaded = valueOf(await contexts.loadSource('/projekt/a', agent, sourceId))
    expect(loaded.revision).toBe(1)
    expect(loaded.entries.map((entry) => entry.text)).toEqual(['src/a.ts'])
    const uses = valueOf(await contexts.sources('/projekt/a', 's1')).uses
    expect(uses).toMatchObject([{ contextId: sourceId, revision: 1, outcome: 'sent' }])
    expect(await contexts.loadSource('/projekt/a', agent, sourceId, 2)).toEqual({ reason: 'invalid' })
    // Der nächste Auftrag legt die schon geladene Auswahl nicht noch einmal bei.
    const next = await contexts.sourceGate.prepare(sending, draftOf('c9'))
    if ('reason' in next) throw new Error(next.reason)
    expect(next.draft.attachments).toBeUndefined()
    // Ein seither privater Abschnitt geht auch über das Werkzeug nicht mehr hinaus.
    const hidden = { section: 'files', role: 'private', confirm: true, export: false } as const
    valueOf(await contexts.setSectionRight('/projekt/c', sourceId, hidden))
    expect(await contexts.loadSource('/projekt/a', agent, sourceId)).toEqual({ reason: 'stale' })
  })

  it('kennt eine entfernte Quelle nicht mehr als Quelle: Der Agent liest sie wie jeden anderen Stand', async () => {
    await confirm()
    const prepared = await contexts.sourceGate.prepare(sending, draftOf('c1'))
    if ('reason' in prepared) throw new Error(prepared.reason)
    await prepared.settle({ value: true })
    valueOf(await contexts.unlinkSource('/projekt/a', 's1', sourceId))
    const agent = { kind: 'agent', session: 's1', instance: 'claude', agent: 'claude', account: 'konto' } as const
    // `not-found` lässt das Werkzeug zum gewöhnlichen Lesen mit den heutigen Rechten übergehen (etwa als Schreibziel).
    expect(await contexts.loadSource('/projekt/a', agent, sourceId)).toEqual({ reason: 'not-found' })
  })
})
