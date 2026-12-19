import { beforeEach, describe, expect, it } from 'vitest'
import { createWorkContexts, type WorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

/** Ordner ohne Repository; ihre Identität ist ihr Pfad. */
const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const here = '/projekt/a'
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'claude', agent: 'claude', account: 'konto' }
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

describe('Abgeleitete Dokumente im Dienst (Ticket 64)', () => {
  let contexts: WorkContexts
  let id: string
  beforeEach(async () => {
    contexts = createWorkContexts(memoryWorkContextStore(), files)
    const entries = [
      { id: crypto.randomUUID(), section: 'requirements', text: 'Export sicher machen' },
      { id: crypto.randomUUID(), section: 'notes', text: 'Kundendaten' }
    ]
    const draft = {
      operationId: crypto.randomUUID(),
      title: 'Export',
      entries,
      provenance: { origin: 'user' } as const
    }
    id = valueOf(await contexts.as({ kind: 'user' }).create(here, draft)).id
    const right = { section: 'requirements', role: 'read' as const, confirm: false, export: true }
    valueOf(await contexts.setSectionRight(here, id, right))
    valueOf(await contexts.grant(here, id, { scope: 'session', use: 'target', recipient: agent }))
  })

  it('erzeugt den lokalen Überblick ohne Anbieter und mit Minimap als Ersteller', async () => {
    const overview = valueOf(await contexts.overview(here, id, 'read'))
    expect(overview.kind).toBe('overview')
    expect(overview.text).toContain('# Export · V1')
    expect(overview.text).toContain('- Export sicher machen')
    // Private Abschnitte gehen in keine Ableitung ein.
    expect(overview.text).not.toContain('Kundendaten')
    expect(overview.origin).toMatchObject({
      creator: { kind: 'minimap' },
      recipient: { kind: 'user' },
      purpose: 'read'
    })
  })

  it('übergibt dem Agenten nur zulässige Quellen und nimmt den Ersteller aus seiner Identität', async () => {
    const view = contexts.as(agent)
    const material = valueOf(await view.summaryMaterial(here, id, 'read'))
    expect(material.text).toContain('Export sicher machen')
    expect(material.text).not.toContain('Kundendaten')
    const summary = valueOf(await view.summarize(here, id, { text: 'Kurz', basis: material.basis, purpose: 'read' }))
    expect(summary.origin?.creator).toEqual({ kind: 'agent', session: 's1', agent: 'claude', account: 'konto' })
    const unclear = contexts.as({ kind: 'unclear', cause: 'external-terminal' })
    expect(await unclear.summaryMaterial(here, id, 'read')).toEqual({ reason: 'denied', cause: 'unclear-identity' })
  })

  it('sperrt nach Widerruf vor der Weitergabe und erstellt für den Nutzer sicher neu', async () => {
    const view = contexts.as(agent)
    const old = valueOf(await view.overview(here, id, 'read'))
    const { grants } = valueOf(await contexts.access(here, id))
    valueOf(await contexts.revoke(here, id, grants[0]?.id ?? ''))
    expect(valueOf(await view.useDerivation(here, id, old.id, 'read'))).toMatchObject({ kind: 'locked' })
    expect(await view.derivations(here, id)).toMatchObject({ reason: 'denied', cause: 'revoked' })
    expect(valueOf(await contexts.derivations(here, id))[0]?.status).toMatchObject({
      state: 'locked',
      cause: 'revoked'
    })
    const fresh = valueOf(await contexts.overview(here, id, 'read', old.id))
    expect(valueOf(await contexts.derivations(here, id)).map((item) => item.id)).toEqual([fresh.id])
  })

  it('gibt einen redigierten Text nur auf ausdrückliche Freigabe des Nutzers frei', async () => {
    const overview = valueOf(await contexts.overview(here, id, 'read'))
    const redacted = valueOf(await contexts.redact(here, id, overview.id, 'Geprüfte Fassung'))
    expect(redacted.status.state).toBe('current')
    const released = valueOf(await contexts.releaseDerivation(here, id, redacted.id, redacted.digest))
    expect(released.status.state).toBe('released')
    valueOf(await contexts.discardDerivation(here, id, overview.id))
    expect(valueOf(await contexts.derivations(here, id)).map((item) => item.kind)).toEqual(['redacted'])
  })
})
