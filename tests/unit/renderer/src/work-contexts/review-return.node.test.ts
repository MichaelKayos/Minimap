import { describe, expect, it } from 'vitest'
import { afterNavigation, returnTarget, type ReviewOrigin } from '@src/renderer/src/work-contexts/review-return'

// Rückweg von der Prüfseite zum Reiter „Reviews“ (M15, Ticket 76).

const id = 'c1'
const path = '.scratch/git/issues/84-leiste.md'
const armed: ReviewOrigin = { environment: '/repo', contextId: id, focus: path, scroll: 120, entered: false }
const entered = { ...armed, entered: true }
const editor = { kind: 'workContext', id }
const review = (to: string) => ({ kind: 'review', path: to })

describe('afterNavigation', () => {
  it('betritt die Prüfseite für genau den geöffneten Pfad', () => {
    expect(afterNavigation(armed, editor, review(path)).origin).toEqual(entered)
    expect(afterNavigation(armed, editor, review('.scratch/x.md')).origin).toBeUndefined()
  })

  it('behält den Ursprung innerhalb der Prüfseite, auch für das nächste Ticket einer Serie', () => {
    expect(afterNavigation(entered, review(path), review('.scratch/x.md')).origin).toBe(entered)
  })

  it('stellt beim Rückweg zum selben Arbeitsstand Reiter, Fokus und Scrollposition her', () => {
    expect(afterNavigation(entered, review(path), editor)).toEqual({
      origin: undefined,
      restore: { contextId: id, focus: path, scroll: 120 }
    })
  })

  it('verwirft den Ursprung, wer die Prüfseite woandershin verlässt', () => {
    expect(afterNavigation(entered, review(path), { kind: 'features' })).toEqual({ origin: undefined })
    expect(afterNavigation(entered, review(path), { kind: 'workContext', id: 'c2' })).toEqual({ origin: undefined })
  })

  it('gibt dem Backlog keinen Ursprung: eine spätere Prüfung von dort kennt nur ihren Rückweg', () => {
    const left = afterNavigation(entered, review(path), { kind: 'features' }).origin
    expect(afterNavigation(left, { kind: 'features' }, review(path)).origin).toBeUndefined()
  })

  it('verwirft einen nicht eingelösten Ursprung beim nächsten Wechsel ohne Prüfseite', () => {
    expect(afterNavigation(armed, editor, { kind: 'grid' }).origin).toBeUndefined()
  })
})

describe('returnTarget', () => {
  it('führt zum Arbeitsstand, solange es ihn im Projekt dieses Fensters gibt', () => {
    expect(returnTarget(armed, '/repo', () => true)).toBe('context')
  })

  it('kehrt bei gelöschtem Stand oder anderem Projekt sicher zur Übersicht zurück', () => {
    expect(returnTarget(armed, '/repo', () => false)).toBe('overview')
    expect(returnTarget(armed, '/anderes', () => true)).toBe('overview')
  })
})
