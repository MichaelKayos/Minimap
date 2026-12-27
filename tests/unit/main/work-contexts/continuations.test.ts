import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createWorkContexts, type WorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import type { WorkContextStore } from '@src/main/ports/work-context-store'
import type { NativeDraft } from '@src/shared/contract/native'
import { CONTINUATION_ATTACHMENT } from '@src/shared/work-contexts/continuations'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

/** Ordner ohne Repository; ihre Identität ist ihr Pfad. */
const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const root = '/projekt/a'
/** Der neue Chat; der Quellchat heißt „alt“. */
const identity = { sessionId: 'neu', providerId: 'claude', accountId: 'konto' }
const sending = { entry: { environment: root }, snapshot: identity }
const draftOf = (commandId: string, attachments?: NativeDraft['attachments']) =>
  ({
    sessionId: 'neu',
    commandId,
    prompt: 'Weiter',
    references: [],
    ...(attachments && { attachments })
  }) as unknown as NativeDraft
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}
const read = (section: string) => ({ section, role: 'read' as const, confirm: false, export: true })

describe('Fortsetzung in einem neuen Chat beim Versand (Ticket 70)', () => {
  let store: WorkContextStore
  let contexts: WorkContexts
  let id: string
  beforeEach(async () => {
    store = memoryWorkContextStore()
    contexts = createWorkContexts(store, files)
    const user = contexts.as({ kind: 'user' })
    const entries = [
      { id: crypto.randomUUID(), section: 'goal', text: 'Export sicher machen' },
      { id: crypto.randomUUID(), section: 'decisions', text: 'Nur geprüfte Fassungen' },
      { id: crypto.randomUUID(), section: 'requirements', text: 'Lesbar, kein Grundkontext' },
      { id: crypto.randomUUID(), section: 'notes', text: 'Kundendaten' }
    ]
    const draft = {
      operationId: crypto.randomUUID(),
      title: 'Export',
      entries,
      provenance: { origin: 'user' } as const
    }
    id = valueOf(await user.create(root, { ...draft, template: 'feature' })).id
    for (const section of ['goal', 'decisions', 'requirements'])
      valueOf(await contexts.setSectionRight(root, id, read(section)))
  })
  afterEach(async () => {
    await store.close()
  })
  async function bound(text?: string) {
    const material = valueOf(await contexts.continuationMaterial(root, id))
    const input = { session: identity, source: 'alt', text: text ?? material.text, basis: material.basis }
    valueOf(await contexts.bindContinuation(root, id, input))
    return material
  }

  it('bietet nur den Grundkontext zum Redigieren an, ohne private Abschnitte', async () => {
    const material = valueOf(await contexts.continuationMaterial(root, id))
    expect(material.basis.sections).toEqual(['goal', 'decisions'])
    expect(material.text).toContain('Export sicher machen')
    expect(material.text).not.toContain('Kundendaten')
    expect(material.text).not.toContain('Lesbar, kein Grundkontext')
  })

  it('lässt einen Auftrag ohne Bindung unverändert', async () => {
    const draft = draftOf('c1')
    expect(await contexts.continuationGate.prepare(sending, draft)).toMatchObject({ draft })
  })

  it('legt genau den redigierten Text einmalig bei und belegt ihn erst nach Annahme', async () => {
    await bound('Weiter mit dem Export, ohne Altlasten')
    expect(valueOf(await contexts.continuations(root))[0]).not.toHaveProperty('outcome')
    const prepared = await contexts.continuationGate.prepare(sending, draftOf('c1'))
    if ('reason' in prepared) throw new Error(prepared.reason)
    expect(prepared.draft.attachments).toEqual([
      { name: CONTINUATION_ATTACHMENT, text: 'Weiter mit dem Export, ohne Altlasten' }
    ])
    expect(prepared.draft.references).toEqual([{ kind: 'attachment', name: CONTINUATION_ATTACHMENT }])
    expect(await prepared.allowed()).toBe(true)
    await prepared.settle({ value: true })
    expect(valueOf(await contexts.continuations(root))[0]?.outcome).toBe('sent')
    const next = await contexts.continuationGate.prepare(sending, draftOf('c2'))
    if ('reason' in next) throw new Error(next.reason)
    expect(next.draft.attachments).toBeUndefined()
  })

  it('rechnet einen Speicherfehler vor dem Anbieter als abgelehnt ab: Der nächste Auftrag trägt den Text', async () => {
    await bound('Kurz')
    const prepared = await contexts.continuationGate.prepare(sending, draftOf('c1'))
    if ('reason' in prepared) throw new Error(prepared.reason)
    await prepared.settle({ reason: 'storage' }, false)
    expect(valueOf(await contexts.continuations(root))[0]).not.toHaveProperty('outcome')
    const retry = await contexts.continuationGate.prepare(sending, draftOf('c2'))
    if ('reason' in retry) throw new Error(retry.reason)
    expect(retry.draft.attachments).toEqual([{ name: CONTINUATION_ATTACHMENT, text: 'Kurz' }])
    await retry.settle({ value: true })
    expect(valueOf(await contexts.continuations(root))[0]?.outcome).toBe('sent')
  })

  it('rechnet einen Speicherfehler nach dem Anbieter als ungewiss ab', async () => {
    await bound('Kurz')
    const prepared = await contexts.continuationGate.prepare(sending, draftOf('c1'))
    if ('reason' in prepared) throw new Error(prepared.reason)
    await prepared.settle({ reason: 'storage' }, true)
    expect(valueOf(await contexts.continuations(root))[0]?.outcome).toBe('unclear')
  })

  it('lehnt nach zwischenzeitlichem Widerruf ab und verlangt eine neue Prüfung', async () => {
    await bound()
    valueOf(await contexts.setSectionRight(root, id, { ...read('decisions'), role: 'private' }))
    // Neu zu prüfen, nicht eine Frage des Berechtigungsprofils des Chats.
    expect(await contexts.continuationGate.prepare(sending, draftOf('c1'))).toEqual({ reason: 'wrong-request' })
    expect(valueOf(await contexts.continuations(root))[0]?.blocked).toBe('private')
    // Neu prüfen: das heutige Material ohne den entzogenen Abschnitt.
    const again = await bound()
    expect(again.basis.sections).toEqual(['goal'])
    const prepared = await contexts.continuationGate.prepare(sending, draftOf('c2'))
    if ('reason' in prepared) throw new Error(prepared.reason)
    expect(prepared.draft.attachments?.[0]?.text).not.toContain('Nur geprüfte Fassungen')
  })

  it('wirkt ein Widerruf zwischen Prüfung und Übergabe sofort, ungewiss wird nicht wiederholt und hält an', async () => {
    await bound()
    const prepared = await contexts.continuationGate.prepare(sending, draftOf('c1'))
    if ('reason' in prepared) throw new Error(prepared.reason)
    const grant = valueOf(await contexts.access(root, id)).grants[0]!
    valueOf(await contexts.revoke(root, id, grant.id))
    expect(await prepared.allowed()).toBe(false)
    await prepared.settle({ reason: 'unclear' })
    expect(valueOf(await contexts.continuations(root))[0]?.outcome).toBe('unclear')
    // Nicht still ohne Übergabe weiter: Der nächste Auftrag wartet auf neue Prüfung oder Entfernen.
    expect(await contexts.continuationGate.prepare(sending, draftOf('c2'))).toEqual({ reason: 'wrong-request' })
    valueOf(await contexts.dropContinuation(root, identity.sessionId))
    const next = await contexts.continuationGate.prepare(sending, draftOf('c3'))
    if ('reason' in next) throw new Error(next.reason)
    expect(next.draft.attachments).toBeUndefined()
  })

  it('überschreitet nie die Zahl der Anhänge und gibt die Vormerkung frei', async () => {
    await bound()
    const full = Array.from({ length: 8 }, (_, index) => ({ name: `a${index}.md`, text: 'x' }))
    expect(await contexts.continuationGate.prepare(sending, draftOf('c1', full))).toEqual({ reason: 'invalid' })
    const list = valueOf(await contexts.continuations(root))
    expect(list[0]).not.toHaveProperty('outcome')
    expect(valueOf(await contexts.access(root, id)).grants).toEqual([])
  })

  it('läuft beim Versand hinter dem Grundkontext im gemeinsamen Anschluss', async () => {
    await bound('Kurz')
    const prepared = await contexts.gate.prepare(sending, draftOf('c1'))
    if ('reason' in prepared) throw new Error(prepared.reason)
    expect(prepared.draft.attachments).toEqual([{ name: CONTINUATION_ATTACHMENT, text: 'Kurz' }])
  })

  it('sichert die Übergabe als Ableitung des Nutzers mit Herkunft', async () => {
    await bound('Kurz')
    const [doc] = valueOf(await contexts.derivations(root, id))
    expect(doc).toMatchObject({ kind: 'summary', text: 'Kurz', origin: { creator: { kind: 'user' } } })
    expect(doc?.origin?.sources[0]?.sections).toEqual(['goal', 'decisions'])
  })
})
