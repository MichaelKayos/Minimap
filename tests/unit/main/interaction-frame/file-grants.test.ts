// Ticket 10: Freigaben für Dateikopien respektieren Ablehnung, Einmalrecht und Widerruf; Zielwechsel, fremde
// Pfade, eine neue Fassung, eine andere Session und ein Neustart verlangen eine neue Entscheidung.
import { describe, expect, it, vi } from 'vitest'
import { createFileGrants } from '@src/main/interaction-frame/file-grants'
import { createGuestCopies } from '@src/main/interaction-frame/guest-copies'
import type { InteractionFileCopies } from '@src/main/ports/interaction-packages'
import type { Interaction } from '@src/shared/interactions/interaction'
import { opened, otherSession } from '../../shared/interactions/interactions.testutil'

const page = {
  requestKey: 'seite',
  content: {
    type: 'custom',
    package: 'fragen',
    question: {
      id: 'wahl',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ]
    },
    files: [
      { id: 'plan', path: 'docs/plan.json', purpose: 'Plan zeigen' },
      { id: 'fremd', path: 'link/geheim.png', purpose: 'Notizen' }
    ]
  }
}

/** Kopien im Speicher: `targets` ist, was `locate` je Pfad sagt; jede Kopie wird gezählt. */
function fakeCopies() {
  const targets = new Map<string, string | { reason: 'outside' | 'missing' | 'too-large' }>([
    ['docs/plan.json', 'env-1/docs/plan.json#1:1'],
    ['link/geheim.png', { reason: 'outside' }]
  ])
  const copied: { instance: string; fileId: string; target: string }[] = []
  const copies: Pick<InteractionFileCopies, 'locate' | 'copy'> = {
    locate: async (_workdir, path) => targets.get(path) ?? { reason: 'missing' },
    copy: async ({ instance, fileId, target }) => {
      copied.push({ instance, fileId, target })
      return { root: `/kopien/${instance}` }
    }
  }
  return { copies, targets, copied }
}

const decisionOf = async (grants: ReturnType<typeof createFileGrants>, interaction: Interaction, id = 'plan') =>
  (await grants.items(interaction)).find((item) => item.id === id)?.decision

describe('Freigaben für Dateikopien', () => {
  it('ohne Entscheidung keine Kopie; die Dateien stehen mit Zweck und Zustand ihres Ziels', async () => {
    const { copies, copied } = fakeCopies()
    const grants = createFileGrants(copies)
    const interaction = opened(page)
    expect(await grants.items(interaction)).toEqual([
      { id: 'plan', path: 'docs/plan.json', purpose: 'Plan zeigen', decision: 'ask', target: 'ok' },
      { id: 'fremd', path: 'link/geheim.png', purpose: 'Notizen', decision: 'ask', target: 'outside' }
    ])
    expect(await grants.provide(interaction, 'g1')).toBeUndefined()
    expect(copied).toEqual([])
  })

  it('Ablehnung: nichts wird kopiert, die Ablehnung bleibt sichtbar', async () => {
    const { copies, copied } = fakeCopies()
    const grants = createFileGrants(copies)
    const interaction = opened(page)
    await grants.decide(interaction, 1, 'plan', 'deny')
    expect(await grants.provide(interaction, 'g1')).toBeUndefined()
    expect(copied).toEqual([])
    expect(await decisionOf(grants, interaction)).toBe('deny')
  })

  it('Einmalrecht: genau eine Kopie, auch wenn zwei Gäste gleichzeitig öffnen; danach wird wieder gefragt', async () => {
    const { copies, copied } = fakeCopies()
    const grants = createFileGrants(copies)
    const interaction = opened(page)
    await grants.decide(interaction, 1, 'plan', 'once')
    const roots = await Promise.all([grants.provide(interaction, 'g1'), grants.provide(interaction, 'g2')])
    expect(roots.filter(Boolean)).toHaveLength(1)
    expect(copied).toHaveLength(1)
    expect(await decisionOf(grants, interaction)).toBe('ask')
  })

  it('bis Widerruf: jede Öffnung bekommt die Kopie, nach dem Widerruf keine mehr', async () => {
    const { copies, copied } = fakeCopies()
    const grants = createFileGrants(copies)
    const interaction = opened(page)
    await grants.decide(interaction, 1, 'plan', 'interaction')
    expect(await grants.provide(interaction, 'g1')).toEqual({ root: '/kopien/g1', files: [page.content.files[0]] })
    expect((await grants.provide(interaction, 'g2'))?.root).toBe('/kopien/g2')
    await grants.decide(interaction, 1, 'plan', 'revoke')
    expect(await grants.provide(interaction, 'g3')).toBeUndefined()
    expect(copied.map((one) => one.instance)).toEqual(['g1', 'g2'])
    expect(await decisionOf(grants, interaction)).toBe('ask')
  })

  it('Zielwechsel: eine ersetzte Datei oder ein anderes Ziel verlangt eine neue Entscheidung', async () => {
    const { copies, copied, targets } = fakeCopies()
    const grants = createFileGrants(copies)
    const interaction = opened(page)
    await grants.decide(interaction, 1, 'plan', 'interaction')
    targets.set('docs/plan.json', 'env-1/docs/plan.json#1:2')
    expect(await grants.provide(interaction, 'g1')).toBeUndefined()
    expect(copied).toEqual([])
    targets.set('docs/plan.json', 'env-1/docs/plan.json#1:1')
    expect(await decisionOf(grants, interaction)).toBe('ask')
  })

  it('fremde Pfade: eine Datei außerhalb lässt sich nicht freigeben, eine unbekannte ID auch nicht', async () => {
    const { copies } = fakeCopies()
    const grants = createFileGrants(copies)
    const interaction = opened(page)
    expect(await grants.decide(interaction, 1, 'fremd', 'interaction')).toEqual({
      reason: 'conflict',
      path: '/fileId'
    })
    expect(await grants.decide(interaction, 1, 'erfunden', 'once')).toEqual({
      reason: 'invalid_input',
      path: '/fileId'
    })
    expect(await grants.decide(interaction, 2, 'plan', 'once')).toEqual({ reason: 'conflict', path: '/version' })
  })

  it('eine neue Fassung oder eine andere Session verlangt eine neue Entscheidung', async () => {
    const { copies } = fakeCopies()
    const grants = createFileGrants(copies)
    const interaction = opened(page)
    await grants.decide(interaction, 1, 'plan', 'interaction')
    expect(await decisionOf(grants, { ...interaction, version: 2 })).toBe('ask')
    await grants.decide(interaction, 1, 'plan', 'interaction')
    expect(await decisionOf(grants, { ...interaction, owner: otherSession })).toBe('ask')
  })

  it('Wiederherstellung: nach einem Neustart gibt es keine alte Freigabe', async () => {
    const { copies, copied } = fakeCopies()
    const interaction = opened(page)
    await createFileGrants(copies).decide(interaction, 1, 'plan', 'interaction')
    const restarted = createFileGrants(copies)
    expect(await decisionOf(restarted, interaction)).toBe('ask')
    expect(await restarted.provide(interaction, 'g1')).toBeUndefined()
    expect(copied).toEqual([])
  })
})

describe('Kopien je Gast', () => {
  it('merkt sich Ordner und Typ der Kopien eines Gastes und vergisst sie mit ihm', async () => {
    const { copies, targets } = fakeCopies()
    const grants = createFileGrants(copies)
    const interaction = opened(page)
    const drop = vi.fn(async () => {})
    const guests = createGuestCopies({ read: async () => ({ reason: 'missing' }), drop }, grants)
    await guests.provide(interaction, 'g0')
    expect(guests.of('g0')).toBeUndefined()
    await grants.decide(interaction, 1, 'plan', 'interaction')
    await guests.provide(interaction, 'g1')
    expect(guests.of('g1')).toEqual({
      root: '/kopien/g1',
      types: new Map([['plan', 'application/json; charset=utf-8']])
    })
    targets.set('docs/bild.png', 'env-1/docs/bild.png#1:3')
    const withImage = opened({
      ...page,
      content: { ...page.content, files: [{ id: 'bild', path: 'docs/bild.png', purpose: 'Skizze' }] }
    })
    await grants.decide(withImage, 1, 'bild', 'once')
    await guests.provide(withImage, 'g2')
    expect(guests.of('g2')).toEqual({ root: '/kopien/g2', types: new Map([['bild', 'image/png']]) })
    guests.released('g1')
    expect(guests.of('g1')).toBeUndefined()
    expect(drop).toHaveBeenCalledWith('g1')
  })

  it('gibt Projektinhalte mit Art als Text aus der Kopie in die Seite, Bilder als Adresse (Ticket 19)', async () => {
    const { copies, targets } = fakeCopies()
    targets.set('.scratch/a/issues/19-a.md', 'env-1/.scratch/a/issues/19-a.md#1:4')
    targets.set('docs/bild.png', 'env-1/docs/bild.png#1:5')
    targets.set('docs/kaputt.md', 'env-1/docs/kaputt.md#1:6')
    targets.set('docs/gross.md', 'env-1/docs/gross.md#1:8')
    const grants = createFileGrants(copies)
    const interaction = opened({
      ...page,
      content: {
        ...page.content,
        files: [
          { id: 'ticket', kind: 'ticket', path: '.scratch/a/issues/19-a.md', purpose: 'Auftrag' },
          { id: 'bild', kind: 'image', path: 'docs/bild.png', purpose: 'Skizze' },
          { id: 'kaputt', kind: 'document', path: 'docs/kaputt.md', purpose: 'Kein UTF-8' },
          { id: 'gross', kind: 'document', path: 'docs/gross.md', purpose: 'Über 1 MB' },
          { id: 'plan', path: 'docs/plan.json', purpose: 'Plan' }
        ]
      }
    })
    const bytes: Record<string, Uint8Array> = {
      ticket: new TextEncoder().encode('# 19\nInhalt'),
      kaputt: new Uint8Array([0xff, 0xfe, 0x00])
    }
    const read = vi.fn(async (_root: string, fileId: string) =>
      fileId === 'gross' ? { reason: 'too-large' as const } : (bytes[fileId] ?? { reason: 'missing' as const })
    )
    const guests = createGuestCopies({ read, drop: async () => {} }, grants)
    for (const id of ['ticket', 'bild', 'kaputt', 'gross', 'plan'])
      await grants.decide(interaction, 1, id, 'interaction')
    await guests.provide(interaction, 'g1')
    // Review B34: Eine freigegebene, aber zu große oder nicht als Text lesbare Kopie nennt ihren Grund.
    expect(guests.shared('g1')).toEqual({
      ticket: { kind: 'ticket', path: '.scratch/a/issues/19-a.md', text: '# 19\nInhalt' },
      bild: { kind: 'image', path: 'docs/bild.png', url: 'minimap-interaction://files/bild' },
      kaputt: { kind: 'document', path: 'docs/kaputt.md', unavailable: 'not-text' },
      gross: { kind: 'document', path: 'docs/gross.md', unavailable: 'too-large' }
    })
    expect(read).toHaveBeenCalledWith('/kopien/g1', 'ticket', 1024 * 1024)
    expect(guests.of('g1')?.types.get('ticket')).toBe('text/markdown; charset=utf-8')
    expect(await grants.items(interaction)).toContainEqual(
      expect.objectContaining({ id: 'ticket', kind: 'ticket', decision: 'interaction' })
    )
    guests.released('g1')
    expect(guests.shared('g1')).toBeUndefined()
  })

  it('ohne Freigabe bekommt die Seite keinen Projektinhalt; abgelehnt und widerrufen ebenso (Ticket 19)', async () => {
    const { copies, targets, copied } = fakeCopies()
    targets.set('daten/umsatz.csv', 'env-1/daten/umsatz.csv#1:7')
    const grants = createFileGrants(copies)
    const interaction = opened({
      ...page,
      content: { ...page.content, files: [{ id: 'csv', kind: 'csv', path: 'daten/umsatz.csv', purpose: 'Zahlen' }] }
    })
    const read = vi.fn(async () => new TextEncoder().encode('a,b'))
    const guests = createGuestCopies({ read, drop: async () => {} }, grants)
    await guests.provide(interaction, 'g1')
    await grants.decide(interaction, 1, 'csv', 'deny')
    await guests.provide(interaction, 'g2')
    await grants.decide(interaction, 1, 'csv', 'interaction')
    await grants.decide(interaction, 1, 'csv', 'revoke')
    await guests.provide(interaction, 'g3')
    for (const instance of ['g1', 'g2', 'g3']) expect(guests.shared(instance), instance).toBeUndefined()
    expect(copied).toEqual([])
    expect(read).not.toHaveBeenCalled()
  })

  it('sucht die Datei im Arbeitsordner des Laufs, nicht in der Umgebung (Ticket 19, Worktree)', async () => {
    const locate = vi.fn(async () => 'wt/docs/plan.json#1:1')
    const grants = createFileGrants({ locate, copy: async () => ({ root: '/kopien/g1' }) })
    const interaction = opened(page)
    const inWorktree = { ...interaction, owner: { ...interaction.owner, workdir: '/projekt.worktrees/19' } }
    await grants.items(inWorktree)
    expect(locate).toHaveBeenCalledWith('/projekt.worktrees/19', 'docs/plan.json')
    expect(locate).not.toHaveBeenCalledWith(interaction.owner.environmentId, expect.anything())
  })
})
