import { describe, expect, it } from 'vitest'
import { feature, ticket } from '@tests/unit/builders'
import { workContextReviews, type ReviewLink } from '@src/renderer/src/work-contexts/reviews'
import { contract } from '@src/shared/contract'
import { pageOf } from '@src/renderer/src/frame/pages'
import { reviewTickets } from '@src/shared/workflow/review-list'

// Reiter „Reviews“ eines Arbeitsstands (M15, Ticket 76; D49): Schnittmenge der Ticketverweise mit der Prüfliste aus PR #68.

const gitBar = ticket({
  path: '.scratch/git-integration/issues/84-leiste.md',
  feature: 'git-integration',
  number: '84'
})
const gitStatus = ticket({
  path: '.scratch/git-integration/issues/85-status.md',
  feature: 'git-integration',
  number: '85'
})
const focus = ticket({ path: '.scratch/app-rahmen/issues/84-fokus.md', feature: 'app-rahmen', number: '84' })
const accepted = ticket({ path: '.scratch/app-rahmen/issues/90-fertig.md', feature: 'app-rahmen', status: 'resolved' })
const building = ticket({
  path: '.scratch/app-rahmen/issues/91-bau.md',
  feature: 'app-rahmen',
  status: 'ready-for-agent'
})
const tickets = [gitBar, gitStatus, focus, accepted, building]
const features = [
  feature({ id: 'git-integration', path: '.scratch/git-integration' }),
  feature({ id: 'app-rahmen', path: '.scratch/app-rahmen' })
]

const link = (ref: string, extra: Partial<ReviewLink> = {}): ReviewLink => ({
  kind: 'ticket',
  ref,
  status: 'current',
  here: true,
  ...extra
})

function reviews(links: ReviewLink[], extra: Partial<Parameters<typeof workContextReviews>[0]> = {}) {
  return workContextReviews({
    links,
    tickets,
    waiting: [gitStatus, gitBar, focus],
    features,
    available: true,
    receipt: () => undefined,
    ...extra
  })
}

describe('workContextReviews', () => {
  it('zeigt nur verknüpfte Tickets der Prüfliste, in deren Reihenfolge und je Pfad einmal', () => {
    const result = reviews([link(gitBar.path), link(gitStatus.path), link(gitBar.path, { here: false })])
    expect(result.state).toBe('linked')
    expect(result.open).toEqual([gitStatus, gitBar])
    expect(result.decided).toEqual([])
  })

  it('trennt zwei Tickets mit Nummer 84 aus verschiedenen Features nach vollem Pfad', () => {
    const result = reviews([link(focus.path)])
    expect(result.open).toEqual([focus])
    expect(result.open).not.toContain(gitBar)
  })

  it('ordnet nie über die Nummer allein oder Feature und Nummer zu', () => {
    const result = reviews([link('84'), link('git-integration/84')])
    expect(result.open).toEqual([])
    expect(result.missing).toEqual(['84', 'git-integration/84'])
  })

  it('führt abgenommene und zurückgegebene Tickets getrennt als entschieden', () => {
    const result = reviews([link(accepted.path), link(building.path), link(focus.path)], {
      waiting: [gitBar],
      receipt: (path) => (path === focus.path ? 'return' : undefined)
    })
    expect(result.open).toEqual([])
    expect(result.decided).toEqual([
      { ticket: accepted, outcome: 'accepted' },
      { ticket: focus, outcome: 'returned' }
    ])
    expect(result.other).toEqual([building])
  })

  it('nimmt die Quittung einer Abnahme, solange das Board das Ticket noch nicht geschlossen liest', () => {
    const result = reviews([link(gitBar.path)], { waiting: [], receipt: () => 'accept' })
    expect(result.decided).toEqual([{ ticket: gitBar, outcome: 'accepted' }])
  })

  it('lässt die Prüfliste über offen entscheiden, auch bei einer älteren Quittung', () => {
    const result = reviews([link(gitBar.path)], { receipt: () => 'accept' })
    expect(result.open).toEqual([gitBar])
  })

  it('gibt für fehlende Quellen nur den Verweis aus, keinen Inhalt', () => {
    const result = reviews([link(gitBar.path, { status: 'missing' }), link('.scratch/weg/issues/01-x.md')])
    expect(result.open).toEqual([])
    expect(result.missing).toEqual([gitBar.path, '.scratch/weg/issues/01-x.md'])
    expect(JSON.stringify(result.missing)).not.toContain(gitBar.title)
  })

  it('lässt unklare Treffer aus einer anderen Arbeitskopie unzugeordnet', () => {
    const result = reviews([link(gitBar.path, { here: false, status: 'unknown' })])
    expect(result.open).toEqual([])
    expect(result.unclear).toEqual([gitBar.path])
  })

  it('löst Verweise aus einer anderen Arbeitskopie mit bekannter Fassung auf, auch geändert', () => {
    const result = reviews([
      link(gitBar.path, { here: false, status: 'current' }),
      link(gitStatus.path, { here: false, status: 'changed' })
    ])
    expect(result.open).toEqual([gitStatus, gitBar])
  })

  it('schlägt offene Prüftickets verknüpfter Features vor, ohne sie zuzuordnen', () => {
    const result = reviews([
      link(gitBar.path),
      { kind: 'feature', ref: '.scratch/git-integration', status: 'current', here: true }
    ])
    expect(result.open).toEqual([gitBar])
    expect(result.candidates).toEqual([gitStatus])
  })

  it('ist ohne Ticketverweis unverknüpft und bietet Vorschläge', () => {
    const result = reviews([{ kind: 'feature', ref: '.scratch/app-rahmen', status: 'current', here: true }])
    expect(result.state).toBe('unlinked')
    expect(result.candidates).toEqual([focus])
  })

  it('meldet einen fehlenden Prüfstand statt einer leeren Liste', () => {
    const result = reviews([link(gitBar.path)], { available: false })
    expect(result.state).toBe('unavailable')
    expect(result.open).toEqual([])
  })

  it('zeigt dasselbe Ticket in zwei Arbeitsständen im selben Stand', () => {
    const first = reviews([link(gitBar.path)])
    const second = reviews([link(gitBar.path), link(focus.path)])
    expect(first.open[0]).toBe(second.open[0])
  })
})

describe('Vertrag des Prüfflusses aus PR #68 im Zielstand', () => {
  it('bietet Prüfseite, Prüfliste und die Anfragen für Rückgaben und Rückblick', () => {
    expect(pageOf({ kind: 'review' })).toBe('review')
    expect(reviewTickets(undefined, undefined)).toEqual([])
    expect(contract.workflow.returnHistory).toBeDefined()
    expect(contract.workflow.reviewHistory).toBeDefined()
  })
})
