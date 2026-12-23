// Ticket 21 (Q29): Die Übergabe gilt nur für Fragen der Umgebung des Fensters (mit Worktrees), geprüft am Vertrag.
// Eine fremde Frage ist `unauthorized`, ohne dass die Übergabe sie sieht; die Bestätigung verlangt `confirmed: true`.
import { describe, expect, it, vi } from 'vitest'
import type { InteractionHandover } from '@src/main/interaction-frame'
import { routeInteractionHandover } from '@src/main/ipc/routes/interaction-handover'
import type { WindowConnection } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { interactionHandover } from '@src/shared/contract/interaction-handover'
import type { Interaction } from '@src/shared/interactions/interaction'
import { refuse } from '@src/shared/interactions/reasons'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { sid } from '@tests/fakes/session-id'
import { opened, owner } from '../../../shared/interactions/interactions.testutil'

const here = fakePage(1)
const elsewhere = fakePage(2)
// Ein Fenster derselben Umgebung, das die Frage vorher zeigte (Ticket 09/2).
const stale = fakePage(3)
const reviewer = { agent: 'agent:pruefer', name: 'Prüfer', principal: 'claude', sessionId: sid('s2') }

function setup() {
  const inWorktree = { ...opened(undefined, 'i1'), owner: { ...owner, environmentId: '/wt/projekt-a' } }
  const foreign = { ...opened(undefined, 'i2'), owner: { ...owner, environmentId: '/anders' } }
  const interactions: Record<string, Interaction> = { i1: inWorktree, i2: foreign }
  const paths: Record<string, string> = { [here.id]: '/projekt', [elsewhere.id]: '/anders', [stale.id]: '/projekt' }
  const handover: InteractionHandover = {
    recipients: vi.fn(() => Promise.resolve([reviewer])),
    preview: vi.fn(() => Promise.resolve({ reason: 'unavailable' as const })),
    confirm: vi.fn(() => Promise.resolve({ recipient: reviewer, notice: 'sent' as const }))
  }
  const route = routeHarness<WindowConnection>((router) =>
    routeInteractionHandover(router, {
      handover,
      frame: {
        claimBlock: () => undefined,
        shownTo: (shower: Pick<WindowConnection, 'id'>, id: string, version: number) =>
          shower.id !== here.id ? refuse('unauthorized') : version !== 1 ? refuse('conflict') : interactions[id]!
      },
      registry: {
        environmentOf: (sender: Pick<WindowConnection, 'id'>) => {
          const path = paths[sender.id]
          return path ? { path: absolutePath(path), id: String(sender.id) } : undefined
        }
      } as never,
      interactionOf: (id) => interactions[id],
      worktrees: { rootsOf: (path) => (path === '/projekt' ? ['/wt/projekt-a'] : []) },
      platform: { id: 'linux' }
    })
  )
  return { route, handover, inWorktree }
}

describe('Routen der Übergabe', () => {
  it('reicht Empfänger, Vorschau und Bestätigung für eine Frage der Umgebung weiter', async () => {
    const { route, handover, inWorktree } = setup()
    expect(await route.call(interactionHandover.recipients, { interactionId: 'i1' }, here)).toEqual([reviewer])
    expect(
      await route.call(interactionHandover.preview, { interactionId: 'i1', agent: 'agent:pruefer' }, here)
    ).toEqual({ reason: 'unavailable' })
    const confirm = {
      interactionId: 'i1',
      version: 1,
      agent: 'agent:pruefer',
      carry: true,
      expected: 3,
      confirmed: true as const
    }
    expect(await route.call(interactionHandover.confirm, confirm, here)).toEqual({
      recipient: reviewer,
      notice: 'sent'
    })
    expect(handover.confirm).toHaveBeenCalledWith(inWorktree, { agent: 'agent:pruefer', carry: true, expected: 3 })
  })

  it('kennt eine Frage einer anderen Umgebung nicht', async () => {
    const { route, handover } = setup()
    expect(await route.call(interactionHandover.recipients, { interactionId: 'i2' }, here)).toEqual({
      reason: 'unauthorized'
    })
    const confirm = {
      interactionId: 'i2',
      version: 1,
      agent: 'agent:pruefer',
      carry: false,
      expected: 1,
      confirmed: true as const
    }
    expect(await route.call(interactionHandover.confirm, confirm, here)).toEqual({ reason: 'unauthorized' })
    expect(handover.confirm).not.toHaveBeenCalled()
  })

  it('übergibt nur aus dem Fenster, das die Frage in dieser Fassung zeigt', async () => {
    const { route, handover } = setup()
    const confirm = {
      interactionId: 'i1',
      version: 1,
      agent: 'agent:pruefer',
      carry: false,
      expected: 3,
      confirmed: true as const
    }
    expect(await route.call(interactionHandover.confirm, confirm, stale)).toEqual({ reason: 'unauthorized' })
    expect(await route.call(interactionHandover.confirm, { ...confirm, version: 2 }, here)).toEqual({
      reason: 'conflict'
    })
    expect(handover.confirm).not.toHaveBeenCalled()
  })
})
