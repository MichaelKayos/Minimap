// Ticket 31: Vergleich und Folgeauftrag gelten nur für Fragen der Umgebung des Fensters (mit Worktrees), geprüft am
// Vertrag. Eine fremde Frage ist `unauthorized`, ohne dass Vergleich oder Übernahme sie sehen.
import { describe, expect, it, vi } from 'vitest'
import type { ReportFollowUp } from '@src/main/interaction-frame'
import { routeInteractionReport } from '@src/main/ipc/routes/interaction-report'
import type { WindowConnection } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { interactionReport } from '@src/shared/contract/interaction-report'
import type { Interaction } from '@src/shared/interactions/interaction'
import { refuse } from '@src/shared/interactions/reasons'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { opened, owner } from '../../../shared/interactions/interactions.testutil'

const here = fakePage(1)
const elsewhere = fakePage(2)
// Ein Fenster derselben Umgebung, das die Frage vorher zeigte (Ticket 09/2).
const stale = fakePage(3)

function setup() {
  const mine = { ...opened(undefined, 'i1'), owner: { ...owner, environmentId: '/projekt' } }
  const foreign = { ...opened(undefined, 'i2'), owner: { ...owner, environmentId: '/anders' } }
  const interactions: Record<string, Interaction> = { i1: mine, i2: foreign }
  const paths: Record<string, string> = { [here.id]: '/projekt', [elsewhere.id]: '/anders', [stale.id]: '/projekt' }
  const followUp: ReportFollowUp = {
    compare: vi.fn(() => ({ reason: 'invalid_input' as const, path: '/version' })),
    preview: vi.fn(() => Promise.resolve({ reason: 'conflict' as const, path: '/version' })),
    confirm: vi.fn(() => Promise.resolve({ written: true, eventId: 'e1' }))
  }
  const route = routeHarness<WindowConnection>((router) =>
    routeInteractionReport(router, {
      followUp,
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
      platform: { id: 'linux' }
    })
  )
  return { route, followUp, mine }
}

const ticket = { interactionId: 'i1', version: 1, eventId: 'e1', picks: [{ id: 'a', note: 'Zuerst' }] }

describe('Routen des Berichts', () => {
  it('reicht Vergleich, Vorschau und Bestätigung für eine Frage der Umgebung weiter', async () => {
    const { route, followUp, mine } = setup()
    expect(await route.call(interactionReport.compare, { interactionId: 'i1', version: 1 }, here)).toEqual({
      reason: 'invalid_input',
      path: '/version'
    })
    expect(followUp.compare).toHaveBeenCalledWith(mine, 1)
    expect(await route.call(interactionReport.ticketPreview, ticket, here)).toEqual({
      reason: 'conflict',
      path: '/version'
    })
    const confirm = { ...ticket, fileVersion: null }
    expect(await route.call(interactionReport.ticket, confirm, here)).toEqual({ written: true, eventId: 'e1' })
    expect(followUp.confirm).toHaveBeenCalledWith(mine, {
      version: 1,
      eventId: 'e1',
      picks: ticket.picks,
      fileVersion: null
    })
  })

  it('eine Frage einer anderen Umgebung ist unauthorized, ohne den Dienst zu fragen', async () => {
    const { route, followUp } = setup()
    expect(await route.call(interactionReport.compare, { interactionId: 'i2', version: 1 }, here)).toEqual({
      reason: 'unauthorized'
    })
    expect(
      await route.call(interactionReport.ticket, { ...ticket, interactionId: 'i1', fileVersion: null }, elsewhere)
    ).toEqual({ reason: 'unauthorized' })
    expect(followUp.compare).not.toHaveBeenCalled()
    expect(followUp.confirm).not.toHaveBeenCalled()
  })

  it('bestätigt nur aus dem Fenster, das die Frage in dieser Fassung zeigt', async () => {
    const { route, followUp } = setup()
    const confirm = { ...ticket, fileVersion: null }
    expect(await route.call(interactionReport.ticket, confirm, stale)).toEqual({ reason: 'unauthorized' })
    expect(await route.call(interactionReport.ticket, { ...confirm, version: 2 }, here)).toEqual({
      reason: 'conflict'
    })
    expect(followUp.confirm).not.toHaveBeenCalled()
  })
})
