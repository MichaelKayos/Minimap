import { describe, expect, it } from 'vitest'
import { menuEntries, worktreeMenuCommands } from '@src/shared/commands'
import { messagesFor } from '@src/shared/i18n'
import {
  heldLabels,
  heldWord,
  mergedElsewhereWord,
  withHeld,
  worktreeOffers
} from '@src/renderer/src/sessions/worktree-offers'
import type { WorktreeState } from '@src/shared/git/worktrees'
import { sids } from '@tests/fakes/session-id'
import { session } from '../../../builders'

/** Aufräumen und Entfernen, wie Reiter, Menü und Kopf sie zeigen (worktree-management/18, Q38, Q39). */
/** Ein Worktree; `main`: der Branch des Hauptordners, wie der Hauptprozess ihn mit `offBase` meldet. */
function view(state: WorktreeState, main: string | null = 'main', base: string | null = 'main') {
  return main === base && base !== null ? { state, base } : { state, base, offBase: { mainBranch: main } }
}
const merged = (main: string | null = 'main', state: WorktreeState = { kind: 'merged' }) => view(state, main)
const free = session({ id: 'frei', status: 'free', location: 'background' })
const working = session({ id: 'arbeitet', status: 'running', location: 'app' })
const needsYou = session({ id: 'fragt', status: 'needs-you', location: 'background' })

describe('Aufräumen anbieten (Q17, Q38)', () => {
  it('zusammengeführt, Hauptordner auf der Basis, nichts läuft: Knopf', () => {
    expect(worktreeOffers(merged(), [], 0)).toMatchObject({ cleanUp: 'offered', held: '' })
  })

  it('eine freie Session sperrt nicht; die Rückfrage beendet sie', () => {
    const offers = worktreeOffers(merged(), [free], 0)
    expect(offers.cleanUp).toBe('offered')
    expect(offers.holds.ending).toEqual(sids('frei'))
  })

  it('arbeitende oder fragende Sessions und offene Terminals sperren, mit Wort', () => {
    expect(worktreeOffers(merged(), [working], 0)).toMatchObject({ cleanUp: 'blocked', held: '1 Session läuft' })
    expect(worktreeOffers(merged(), [working, needsYou, free], 2)).toMatchObject({
      cleanUp: 'blocked',
      held: '2 Sessions laufen · 2 Terminals offen'
    })
    expect(worktreeOffers(merged(), [], 1).held).toBe('1 Terminal offen')
  })

  it('Hauptordner auf anderem Branch: kein „Aufräumen“, dafür „Worktree entfernen …“ (Q39)', () => {
    expect(worktreeOffers(merged('feature-x'), [], 0)).toMatchObject({ cleanUp: 'elsewhere', remove: 'offered' })
    expect(worktreeOffers(merged(null), [working], 0)).toMatchObject({ cleanUp: 'elsewhere', remove: 'blocked' })
  })

  it('nicht zusammengeführt: kein Aufräumen; sauber oder voraus: Entfernen', () => {
    expect(worktreeOffers(view({ kind: 'clean' }), [], 0)).toMatchObject({
      cleanUp: 'none',
      remove: 'offered'
    })
    expect(worktreeOffers(view({ kind: 'dirty' }), [], 0)).toMatchObject({
      cleanUp: 'none',
      remove: 'none'
    })
  })
})

describe('Was sperrt, als Wort', () => {
  it('leer, wenn nichts sperrt; sonst hinter dem Eintrag', () => {
    expect(heldWord({ sessions: 0, terminals: 0 })).toBe('')
    expect(withHeld('Aufräumen', '')).toBe('Aufräumen')
    expect(withHeld('Aufräumen', heldWord({ sessions: 1, terminals: 0 }))).toBe('Aufräumen · 1 Session läuft')
  })
})

describe('„zusammengeführt in <basis> · Hauptordner auf <branch>“ (Q39)', () => {
  it('nur bei „zusammengeführt“ neben der Basis', () => {
    expect(mergedElsewhereWord(merged('feature-x'))).toBe('zusammengeführt in main · Hauptordner auf feature-x')
    expect(mergedElsewhereWord(merged('feature-x', { kind: 'merged', squash: true }))).toBe(
      'zusammengeführt in main · Hauptordner auf feature-x'
    )
    expect(mergedElsewhereWord(merged(null))).toBe('zusammengeführt in main · Hauptordner ohne Branch')
    expect(mergedElsewhereWord(merged())).toBeUndefined()
    expect(mergedElsewhereWord(view({ kind: 'clean' }, 'feature-x'))).toBeUndefined()
    expect(mergedElsewhereWord(view({ kind: 'merged' }, 'feature-x', null))).toBeUndefined()
    expect(mergedElsewhereWord(undefined)).toBeUndefined()
  })
})

describe('Menü ⋯: gesperrte Einträge sagen, warum (Q38)', () => {
  const offers = { offers: { shell: true, merge: true, cleanUp: true, removeEntry: true } }
  const state = { host: 'win32' as const, missing: false, merged: true, cleanable: false, removable: false, ...offers }

  it('„Aufräumen · 1 Session läuft“, gesperrt; andere Einträge unverändert', () => {
    const entries = menuEntries(worktreeMenuCommands, messagesFor('de'), state, 'win32')
    const labelled = heldLabels(entries, worktreeOffers(merged(), [working], 0))
    expect(labelled.find(({ id }) => id === 'worktree-clean-up')).toMatchObject({
      label: 'Aufräumen · 1 Session läuft',
      enabled: false
    })
    expect(labelled.find(({ id }) => id === 'worktree-copy-path')?.label).toBe('Pfad kopieren')
  })

  it('„Worktree entfernen … · 1 Terminal offen“, wenn es „Aufräumen“ neben der Basis ersetzt', () => {
    const elsewhere = { ...state, mergedElsewhere: true }
    const entries = menuEntries(worktreeMenuCommands, messagesFor('de'), elsewhere, 'win32')
    const labels = heldLabels(entries, worktreeOffers(merged('feature-x'), [], 1)).map(({ label }) => label)
    expect(labels).toContain('Worktree entfernen … · 1 Terminal offen')
    expect(labels).not.toContain('Aufräumen')
  })
})
