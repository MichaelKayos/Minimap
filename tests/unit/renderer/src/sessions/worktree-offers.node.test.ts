import { describe, expect, it } from 'vitest'
import { menuEntries } from '@src/shared/commands'
import { worktreeMenuCommands } from '@src/shared/worktree-menu-commands'
import { messagesFor } from '@src/shared/i18n'
import {
  heldLabels,
  heldOf,
  heldWord,
  mainFolderTools,
  splitStep,
  worktreeActions,
  worktreeMenuState
} from '@src/renderer/src/sessions/worktree-offers'
import type { TicketProgress } from '@src/shared/git/worktree-preselect'
import { worktreeOffers, worktreeStep } from '@src/shared/git/worktree-step'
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
    const offers = worktreeOffers(merged(), [], 0)
    expect(offers.cleanUp).toBe('offered')
    expect(heldOf('worktree-clean-up', offers)).toBe('')
  })

  it('eine freie Session sperrt nicht; die Rückfrage beendet sie', () => {
    const offers = worktreeOffers(merged(), [free], 0)
    expect(offers.cleanUp).toBe('offered')
    expect(offers.holds.ending).toEqual(sids('frei'))
  })

  it('arbeitende oder fragende Sessions und offene Terminals sperren, mit Wort', () => {
    const held = (running: (typeof free)[], shells: number) => {
      const offers = worktreeOffers(merged(), running, shells)
      return [offers.cleanUp, heldOf('worktree-clean-up', offers)]
    }
    expect(held([working], 0)).toEqual(['blocked', '1 Session läuft'])
    expect(held([working, needsYou, free], 2)).toEqual(['blocked', '2 Sessions laufen · 2 Terminals offen'])
    expect(held([], 1)).toEqual(['blocked', '1 Terminal offen'])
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
  it('leer, wenn nichts sperrt', () => {
    expect(heldWord({ sessions: 0, terminals: 0 })).toBe('')
  })
})

describe('Menü ⋯: gesperrte Einträge sagen, warum (Q38)', () => {
  const offers = { offers: { shell: true, merge: true, cleanUp: true, removeEntry: true } }
  const state = {
    host: 'win32' as const,
    missing: false,
    merged: true,
    cleanable: false,
    cleanUpHeld: true,
    removable: false,
    ...offers
  }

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
    const elsewhere = { ...state, cleanUpHeld: false, removeHeld: true }
    const entries = menuEntries(worktreeMenuCommands, messagesFor('de'), elsewhere, 'win32')
    const labels = heldLabels(entries, worktreeOffers(merged('feature-x'), [], 1)).map(({ label }) => label)
    expect(labels).toContain('Worktree entfernen … · 1 Terminal offen')
    expect(labels).not.toContain('Aufräumen')
  })
})

describe('„Vorbereiten“ anbieten (worktree-management/20)', () => {
  const unprepared = (state: WorktreeState = { kind: 'clean' }) => ({ ...view(state), unprepared: true as const })

  it('nur bei „nicht vorbereitet“ mit Ordner, und nur, wenn nichts ihn hält', () => {
    const offers = worktreeOffers(unprepared(), [], 0)
    expect([offers.prepare, heldOf('worktree-prepare', offers)]).toEqual(['offered', ''])
    expect(worktreeOffers(view({ kind: 'clean' }), [], 0).prepare).toBe('none')
    expect(worktreeOffers(unprepared({ kind: 'missing' }), [], 0).prepare).toBe('none')
  })

  it('jede Session, auch eine freie, und jedes Terminal sperren, mit Wort', () => {
    const held = (running: (typeof free)[], shells: number) => {
      const offers = worktreeOffers(unprepared(), running, shells)
      return [offers.prepare, heldOf('worktree-prepare', offers)]
    }
    expect(held([free], 0)).toEqual(['blocked', '1 Session läuft'])
    expect(held([working, free], 1)).toEqual(['blocked', '2 Sessions laufen · 1 Terminal offen'])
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
    worktree: ReturnType<typeof view> & { unprepared?: true; lockedByOther?: true },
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

  it('fehlt der Ordner eines fremd gesperrten Eintrags: kein „Eintrag entfernen …“, den die Rückfrage nicht entfernt', () => {
    const missing = view({ kind: 'missing' })
    expect(labels(entriesOf(missing).entries)).toContain('Eintrag entfernen …')
    const held = labels(entriesOf({ ...missing, lockedByOther: true }).entries)
    expect(held).toContain('Pfad kopieren')
    expect(held).not.toContain('Eintrag entfernen …')
  })

  describe('Schritt und Werkzeuge im Kopf (worktree-management/28)', () => {
    /** Der Kopf: der Schritt, dahinter die Werkzeuge. */
    const head = (
      worktree: Parameters<typeof entriesOf>[0],
      ticket?: TicketProgress,
      running = [] as (typeof free)[],
      shells = 0
    ) => {
      const { entries, offers } = entriesOf(worktree, running, shells)
      const { step, tools } = splitStep(entries, worktreeStep(worktree, offers, ticket))
      return [step?.label, ...labels(tools)]
    }
    const open = ['Im Explorer öffnen', 'Im Terminal öffnen']

    it('dieselben Einträge wie im Menü ⋯, der Schritt nur einmal', () => {
      const ahead = view({ kind: 'ahead', commits: 2 })
      expect(head(ahead, 'done')).toEqual(['Zusammenführen …', ...open, 'Pfad kopieren', 'Worktree entfernen …'])
      expect(head(ahead, 'open')).toEqual([
        undefined,
        ...open,
        'Pfad kopieren',
        'Zusammenführen …',
        'Worktree entfernen …'
      ])
      expect(head({ ...view({ kind: 'clean' }), unprepared: true }, undefined, [free])).toEqual([
        'Vorbereiten · 1 Session läuft',
        ...open,
        'Pfad kopieren',
        'Zusammenführen …',
        // Eine freie Session hält nur „Vorbereiten“ (`heldAtAll`), nicht das Entfernen.
        'Worktree entfernen …'
      ])
    })

    /** Das Menü ⋯: „—“ steht für einen Strich. */
    const menu = (worktree: Parameters<typeof entriesOf>[0], ticket?: TicketProgress) => {
      const { entries, offers } = entriesOf(worktree)
      return splitStep(entries, worktreeStep(worktree, offers, ticket)).entries.flatMap(({ label, separated }) =>
        separated ? ['—', label] : [label]
      )
    }

    it('im Menü ⋯ steht der Schritt zuerst, jeder Abschnitt behält seinen Strich (worktree-management/32)', () => {
      // „Zusammenführen …“ eröffnete seinen Abschnitt: Der Strich geht auf „Worktree entfernen …“ über.
      expect(menu(view({ kind: 'ahead', commits: 2 }), 'done')).toEqual([
        'Zusammenführen …',
        '—',
        ...open,
        '—',
        'Pfad kopieren',
        '—',
        'Worktree entfernen …'
      ])
      expect(menu(merged())).toEqual(['Aufräumen', '—', ...open, '—', 'Pfad kopieren'])
      expect(menu({ ...view({ kind: 'clean' }), unprepared: true })[0]).toBe('Vorbereiten')
    })

    it('ohne Schritt bleibt das Menü ⋯, wie das Register es nennt', () => {
      expect(menu(view({ kind: 'ahead', commits: 2 }), 'open')).toEqual([
        ...open,
        '—',
        'Pfad kopieren',
        '—',
        'Zusammenführen …',
        'Worktree entfernen …'
      ])
    })

    it('in keinem Zustand steht ein Eintrag gesperrt ohne Wort (worktree-management/33)', () => {
      const states: WorktreeState[] = [
        { kind: 'clean' },
        { kind: 'dirty' },
        { kind: 'ahead', commits: 2 },
        { kind: 'merged' },
        { kind: 'missing' }
      ]
      const views = states.flatMap((state) => [view(state), view(state, 'feature-x')])
      const all = views.flatMap((one) => [
        one,
        { ...one, unprepared: true as const },
        { ...one, lockedByOther: true as const }
      ])
      const silent = all.flatMap((one) =>
        [[], [free], [working]].flatMap((running) => {
          const { entries, offers } = entriesOf(one, running, 0)
          return entries.filter(({ id, enabled }) => !enabled && heldOf(id, offers) === '')
        })
      )
      expect(silent).toEqual([])
    })

    it('gesperrt steht nur da, was ein Wort dazu hat', () => {
      expect(head(merged(), undefined, [working])).toEqual(['Aufräumen · 1 Session läuft', ...open, 'Pfad kopieren'])
      expect(head(merged('feature-x'), undefined, [], 1)).toEqual([
        'Worktree entfernen … · 1 Terminal offen',
        ...open,
        'Pfad kopieren'
      ])
      expect(head(view({ kind: 'clean' }), undefined, [working]).at(-1)).toBe('Worktree entfernen … · 1 Session läuft')
      expect(head(view({ kind: 'missing' }))).toEqual(['Eintrag entfernen …', 'Pfad kopieren'])
    })

    it('eine fremde Sperre sperrt Aufräumen und Entfernen mit ihrem Wort, im Kopf wie im Menü ⋯', () => {
      const locked = { lockedByOther: true as const }
      expect(head({ ...merged(), ...locked })).toEqual(['Aufräumen · fremd gesperrt', ...open, 'Pfad kopieren'])
      expect(menu({ ...merged(), ...locked })[0]).toBe('Aufräumen · fremd gesperrt')
      expect(head({ ...merged(), ...locked }, undefined, [working])[0]).toBe(
        'Aufräumen · 1 Session läuft · fremd gesperrt'
      )
      expect(head({ ...merged('feature-x'), ...locked })[0]).toBe('Worktree entfernen … · fremd gesperrt')
      expect(head({ ...view({ kind: 'clean' }), ...locked }).at(-1)).toBe('Worktree entfernen … · fremd gesperrt')
      const unprepared = { ...view({ kind: 'clean' }), ...locked, unprepared: true as const }
      expect(head(unprepared, undefined, [free])[0]).toBe('Vorbereiten · 1 Session läuft')
    })
  })
})

describe('worktreeActions: der Kopf aus Worktree, Raster, Terminals und Board (worktree-management/18, 28, 31)', () => {
  const sources = {
    messages: messagesFor('de'),
    host: 'win32' as const,
    features: { shell: true, merge: true, cleanUp: true, removeEntry: true }
  }
  const PATH = '/repo.worktrees/board-12'
  const at = (state: WorktreeState) => ({ ...view(state), path: PATH, owner: { kind: 'none' as const }, since: 1 })
  const none = { inRaster: [], openShells: 0, progress: undefined }

  it('zählt nur die Sessions im Raster, die in diesem Worktree arbeiten', () => {
    const here = { ...working, worktree: PATH }
    const elsewhere = { ...working, worktree: '/repo.worktrees/anderes' }
    expect(worktreeActions(at({ kind: 'merged' }), { ...none, inRaster: [elsewhere] }, sources).step?.label).toBe(
      'Aufräumen'
    )
    expect(worktreeActions(at({ kind: 'merged' }), { ...none, inRaster: [here] }, sources).step?.label).toBe(
      'Aufräumen · 1 Session läuft'
    )
  })

  it('offene Terminals sperren, und das Ticket im Board entscheidet über den Schritt', () => {
    const merged = worktreeActions(at({ kind: 'merged' }), { ...none, openShells: 1 }, sources)
    expect(merged.step).toMatchObject({ id: 'worktree-clean-up', enabled: false })
    const ahead = at({ kind: 'ahead', commits: 2 })
    expect(worktreeActions(ahead, { ...none, progress: 'done' }, sources).step?.id).toBe('worktree-merge')
    expect(worktreeActions(ahead, { ...none, progress: 'open' }, sources).step).toBeUndefined()
  })

  it('beim Hauptordner nur die Werkzeuge', () => {
    expect(mainFolderTools(sources).map(({ id }) => id)).toEqual([
      'worktree-open-folder',
      'worktree-open-terminal',
      'worktree-copy-path'
    ])
  })
})
