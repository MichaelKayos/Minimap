import { describe, expect, it } from 'vitest'
import { menuEntries, mergeable, worktreeMenuCommands } from '@src/shared/commands'
import { messagesFor } from '@src/shared/i18n'
import {
  headerActions,
  heldLabels,
  heldOf,
  heldWord,
  mergeNext,
  withHeld,
  worktreeMenuState,
  worktreeOffers
} from '@src/renderer/src/sessions/worktree-offers'
import type { WorktreeState } from '@src/shared/git/worktrees'
import { sids } from '@tests/fakes/session-id'
import { session } from '../../../builders'

/** Aufräumen und Entfernen, wie Reiter, Menü und Kopf sie zeigen (worktree-management/18, Q38, Q39). */
/** Ein Worktree; `main`: der Branch des Hauptordners, wie der Hauptprozess ihn mit `offBase` meldet. */
function view(state: WorktreeState, main: string | null = 'main', base: string | null = 'main') {
  const branch = 'minimap/board/12-a'
  return main === base && base !== null
    ? { state, base, branch }
    : { state, base, branch, offBase: { mainBranch: main } }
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

  it('ohne Branch (detached HEAD): kein „Worktree entfernen …“, seine Commits hielte kein Branch', () => {
    expect(worktreeOffers({ ...view({ kind: 'clean' }), branch: null }, [], 0).remove).toBe('none')
    expect(worktreeOffers({ ...merged('feature-x'), branch: null }, [], 0).remove).toBe('none')
  })
})

describe('Was sperrt, als Wort', () => {
  it('leer, wenn nichts sperrt; sonst hinter dem Eintrag', () => {
    expect(heldWord({ sessions: 0, terminals: 0 })).toBe('')
    expect(withHeld('Aufräumen', '')).toBe('Aufräumen')
    expect(withHeld('Aufräumen', heldWord({ sessions: 1, terminals: 0 }))).toBe('Aufräumen · 1 Session läuft')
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
    const elsewhere = { ...state, mergedElsewhere: true, removeHeld: true }
    const entries = menuEntries(worktreeMenuCommands, messagesFor('de'), elsewhere, 'win32')
    const labels = heldLabels(entries, worktreeOffers(merged('feature-x'), [], 1)).map(({ label }) => label)
    expect(labels).toContain('Worktree entfernen … · 1 Terminal offen')
    expect(labels).not.toContain('Aufräumen')
  })
})

describe('„Vorbereiten“ anbieten (worktree-management/20)', () => {
  const unprepared = (state: WorktreeState = { kind: 'clean' }) => ({ ...view(state), unprepared: true as const })

  it('nur bei „nicht vorbereitet“ mit Ordner, und nur, wenn nichts ihn hält', () => {
    expect(worktreeOffers(unprepared(), [], 0)).toMatchObject({ prepare: 'offered', prepareHeld: '' })
    expect(worktreeOffers(view({ kind: 'clean' }), [], 0).prepare).toBe('none')
    expect(worktreeOffers(unprepared({ kind: 'missing' }), [], 0).prepare).toBe('none')
  })

  it('jede Session, auch eine freie, und jedes Terminal sperren, mit Wort', () => {
    expect(worktreeOffers(unprepared(), [free], 0)).toMatchObject({
      prepare: 'blocked',
      prepareHeld: '1 Session läuft'
    })
    expect(worktreeOffers(unprepared(), [working, free], 1)).toMatchObject({
      prepare: 'blocked',
      prepareHeld: '2 Sessions laufen · 1 Terminal offen'
    })
  })

  it('gesperrt nennt der Eintrag im Menü ⋯, warum', () => {
    const de = messagesFor('de')
    const offers = worktreeOffers(unprepared(), [free], 0)
    const state = {
      host: 'win32' as const,
      missing: false,
      merged: false,
      cleanable: false,
      removable: false,
      unprepared: true,
      preparable: false,
      offers: { shell: true, merge: true, cleanUp: true, removeEntry: true }
    }
    const entries = heldLabels(menuEntries(worktreeMenuCommands, de, state, 'win32'), offers)
    expect(entries.find(({ id }) => id === 'worktree-prepare')).toMatchObject({
      label: 'Vorbereiten · 1 Session läuft',
      enabled: false
    })
  })
})

describe('Eine Regel für Menü ⋯, Reiter und Kopf der Ansicht (worktree-management/18, 20)', () => {
  const de = messagesFor('de')
  const features = { shell: true, merge: true, cleanUp: true, removeEntry: true }
  /** Die Einträge, wie Menü ⋯ und Kopf sie aus Worktree und Angeboten bauen. */
  const entriesOf = (
    worktree: ReturnType<typeof view> & { unprepared?: true },
    running = [] as (typeof free)[],
    shells = 0
  ) => {
    const offers = worktreeOffers(worktree, running, shells)
    const state = worktreeMenuState(worktree, offers, features, 'win32')
    return { offers, entries: heldLabels(menuEntries(worktreeMenuCommands, de, state, 'win32'), offers) }
  }
  const labels = (entries: { label: string }[]) => entries.map(({ label }) => label)

  it('heldOf: das Wort, warum ein Eintrag gesperrt ist, sonst leer', () => {
    const offers = worktreeOffers(merged(), [working], 0)
    expect(heldOf('worktree-clean-up', offers)).toBe('1 Session läuft')
    expect(heldOf('worktree-remove', offers)).toBe('')
    expect(heldOf('worktree-copy-path', offers)).toBe('')
  })

  it('„Worktree entfernen …“ steht im Menü nie stumm gesperrt: bei offenen Änderungen gar nicht', () => {
    const { entries } = entriesOf(view({ kind: 'dirty' }))
    expect(entries.map(({ id }) => id)).not.toContain('worktree-remove')
    const clean = entriesOf(view({ kind: 'clean' }))
    expect(clean.entries.find(({ id }) => id === 'worktree-remove')).toMatchObject({ enabled: true })
    const held = entriesOf(view({ kind: 'clean' }), [working])
    expect(held.entries.find(({ id }) => id === 'worktree-remove')).toMatchObject({
      label: 'Worktree entfernen … · 1 Session läuft',
      enabled: false
    })
  })

  it('der Kopf zeigt dieselben Einträge, ruhiger: nichts stumm Gesperrtes, gesperrtes Entfernen nur statt „Aufräumen“', () => {
    const heads = (worktree: Parameters<typeof entriesOf>[0], running = [] as (typeof free)[], shells = 0) => {
      const { entries, offers } = entriesOf(worktree, running, shells)
      return labels(headerActions(entries, offers))
    }
    expect(heads(view({ kind: 'clean' }))).toEqual(['Worktree entfernen …'])
    expect(heads(view({ kind: 'clean' }), [working])).toEqual([])
    expect(heads(merged(), [working])).toEqual(['Aufräumen · 1 Session läuft'])
    expect(heads(merged('feature-x'), [], 1)).toEqual(['Worktree entfernen … · 1 Terminal offen'])
    // Eine freie Session hält nur „Vorbereiten“ (`heldAtAll`), nicht das Entfernen.
    expect(heads({ ...view({ kind: 'clean' }), unprepared: true }, [free])).toEqual([
      'Vorbereiten · 1 Session läuft',
      'Worktree entfernen …'
    ])
    expect(heads(view({ kind: 'missing' }))).toEqual(['Eintrag entfernen …'])
  })
})

describe('„Zusammenführen …“ im Kopf (worktree-management/24, Q17)', () => {
  const ticket = { kind: 'ticket', feature: 'board', number: '12' } as const
  const tickets = [{ feature: 'board', number: '12', status: 'resolved' }]

  it('ist der nächste Schritt nur mit erledigtem Ticket und Commits voraus', () => {
    expect(mergeNext({ state: { kind: 'ahead', commits: 2 }, owner: ticket }, tickets)).toBe(true)
    expect(mergeNext({ state: { kind: 'clean' }, owner: ticket }, tickets)).toBe(false)
    expect(mergeNext({ state: { kind: 'ahead', commits: 2 }, owner: ticket }, [])).toBe(false)
  })

  it('steht da, solange es etwas zusammenzuführen gibt; dieselbe Regel wie im Menü ⋯', () => {
    expect(mergeable({ missing: false, merged: false })).toBe(true)
    expect(mergeable({ missing: true, merged: false })).toBe(false)
    expect(mergeable({ missing: false, merged: true })).toBe(false)
  })
})
