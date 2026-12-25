/** Der Vergleich zweier Stände der Pull Requests (workflows/71): was gemeldet wird, und was nicht. */
import { describe, expect, it } from 'vitest'
import { comparePulls, readWatchedState } from '@src/main/pull-requests/watch-compare'
import type { WatchedPull } from '@src/main/ports/pull-request-watch'
import { commitOf, labels, pull, pullsRead } from '@tests/fakes/watched-pulls'

function compare(before: WatchedPull[], after: WatchedPull[]) {
  const first = comparePulls(undefined, pullsRead(before).value, 1)
  // Über die Ablage, wie in der App.
  const stored = readWatchedState(JSON.parse(JSON.stringify(first.state)))
  const second = comparePulls(stored, pullsRead(after).value, 2)
  const again = comparePulls(second.state, pullsRead(after).value, 3)
  return { first, second, again, kinds: second.changes.map(({ kind }) => kind) }
}

describe('Vergleich der Pull Requests', () => {
  it('meldet beim ersten Lesen nichts und merkt sich den Stand', () => {
    const { first } = compare([pull(3, { labels: labels('ready-for-dev'), checks: 'passed', draft: false })], [])
    expect(first.changes).toEqual([])
    expect(first.state).toMatchObject({ at: 1, highest: 3, pulls: { 3: { labels: ['ready-for-dev'] } } })
  })

  it.each<[string, Partial<WatchedPull>, Partial<WatchedPull>, object[]]>([
    ['ein neues Label', {}, { labels: labels('a') }, [{ kind: 'label-added', label: 'a' }]],
    ['ein entferntes Label nicht', { labels: labels('a') }, {}, []],
    ['das Ende des Entwurfs', {}, { draft: false }, [{ kind: 'ready-for-review' }]],
    ['zurück zum Entwurf nicht', { draft: false }, {}, []],
    [
      'bestandene Prüfungen',
      { checks: 'running' },
      { checks: 'passed' },
      [{ kind: 'checks-finished', result: 'passed' }]
    ],
    ['gescheiterte Prüfungen', {}, { checks: 'failed' }, [{ kind: 'checks-finished', result: 'failed' }]],
    ['laufende Prüfungen nicht', { checks: 'passed' }, { checks: 'running', commit: commitOf('b') }, []],
    [
      'dasselbe Ergebnis auf einem neuen Kopf',
      { checks: 'passed' },
      { checks: 'passed', commit: commitOf('b') },
      [{ kind: 'checks-finished', result: 'passed' }]
    ],
    [
      'eine Freigabe',
      { reviews: [{ id: 'r1', verdict: 'changes', commit: null }] },
      {
        reviews: [
          { id: 'r1', verdict: 'changes', commit: null },
          { id: 'r2', verdict: 'approved', commit: null }
        ]
      },
      [{ kind: 'review-submitted', verdict: 'approved' }]
    ],
    ['eine verworfene Review nicht', {}, { reviews: [{ id: 'r1', verdict: null, commit: null }] }, []],
    ['den Merge', {}, { open: false, merged: true }, [{ kind: 'merged' }]],
    ['das Schließen ohne Merge nicht', {}, { open: false }, []]
  ])('meldet %s, und beim nächsten Lesen nichts mehr', (_name, before, after, changes) => {
    const { second, again } = compare([pull(3, before)], [pull(3, after)])
    expect(second.changes).toMatchObject(changes)
    expect(second.changes).toHaveLength(changes.length)
    expect(again.changes).toEqual([])
  })

  describe('mit den Zeiten der Labels', () => {
    /** Das Label steht (oder nicht), zuletzt gesetzt um `time`. */
    const labeled = (time?: number, on = true) =>
      pull(3, { labels: on ? labels('a') : [], labeledAt: new Map(time === undefined ? [] : [['a', time]]) })
    /** Was jedes Lesen nach dem ersten meldet, der Reihe nach und über die Ablage. */
    function reads(...pulls: WatchedPull[]) {
      let state: ReturnType<typeof readWatchedState>
      return pulls.map((now, index) => {
        const result = comparePulls(state, pullsRead([now]).value, index)
        state = readWatchedState(JSON.parse(JSON.stringify(result.state)))
        return result.changes.length
      })
    }

    const renamed = (time: number) => pull(3, { labels: labels('A'), labeledAt: new Map([['A', time]]) })
    it.each<[string, WatchedPull[], number[]]>([
      ['hält eine andere Schreibweise für dasselbe Label', [labeled(1), renamed(1), renamed(2)], [0, 0, 1]],
      ['meldet ein entferntes und neu gesetztes Label einmal', [labeled(1), labeled(2), labeled(2)], [0, 1, 0]],
      ['meldet jedes weitere Setzen', [labeled(1), labeled(2), labeled(3)], [0, 1, 1]],
      [
        'bleibt still, wenn die Zeit fehlt oder zurückspringt',
        [labeled(2), labeled(), labeled(1), labeled(2)],
        [0, 0, 0, 0]
      ],
      ['bleibt still, wenn die Zeit erst später bekannt wird', [labeled(), labeled(5), labeled(5)], [0, 0, 0]],
      [
        'meldet nicht doppelt, wenn die Zeit hinter dem Label herkommt',
        [labeled(1, false), labeled(1), labeled(2)],
        [0, 1, 0]
      ],
      [
        'meldet nicht doppelt, wenn die Zeit dem Label vorausgeht',
        [labeled(1), labeled(2, false), labeled(2)],
        [0, 0, 1]
      ],
      ['bleibt still bei einer unlesbaren Zeit', [labeled(NaN), labeled(5), labeled(NaN), labeled(5)], [0, 0, 0, 0]]
    ])('%s', (_name, pulls, changes) => {
      expect(reads(...pulls)).toEqual(changes)
    })

    it('meldet beim ersten Vergleich mit einem Stand ohne Zeiten nichts', () => {
      const { state } = comparePulls(undefined, pullsRead([labeled(1)]).value, 1)
      const { labeledAt: _, ...old } = state.pulls[3] as object & { labeledAt?: unknown }
      const stored = readWatchedState({ ...state, pulls: { 3: old } })
      expect(stored?.pulls[3]).toMatchObject({ labels: ['a'] })
      expect(comparePulls(stored, pullsRead([labeled(9)]).value, 2).changes).toEqual([])
    })
  })

  it('meldet einen neuen Pull Request ohne Entwurf als offen und bereit, mit Label und Merge der Reihe nach', () => {
    expect(compare([pull(1)], [pull(1), pull(2)]).kinds).toEqual(['opened'])
    expect(compare([pull(1)], [pull(1), pull(2, { draft: false })]).kinds).toEqual(['opened', 'ready-for-review'])
    const whole = pull(2, { draft: false, open: false, merged: true, labels: labels('a'), checks: 'passed' })
    expect(compare([pull(1)], [pull(1), whole]).kinds).toEqual([
      'opened',
      'ready-for-review',
      'label-added',
      'checks-finished',
      'merged'
    ])
  })

  it('nennt nur Nummer, Branch, Ziel und Kopf', () => {
    const { second } = compare([pull(1)], [pull(1), pull(2)])
    expect(second.changes).toEqual([
      { kind: 'opened', pull: { number: '2', branch: 'feature/2', base: 'main', commit: 'a'.repeat(40) } }
    ])
  })

  it('meldet einen Pull Request aus einem Fork nie, weder neu noch geändert', () => {
    const fork = pull(2, { fork: true, draft: false, labels: labels('ready-for-dev'), checks: 'passed' })
    const { second } = compare([pull(1)], [pull(1), fork])
    expect(second.changes).toEqual([])
    expect(second.state.highest).toBe(2)
    expect(Object.keys(second.state.pulls)).toEqual(['1'])
    expect(compare([fork], [{ ...fork, open: false, merged: true }]).kinds).toEqual([])
  })

  it('hält einen wieder geöffneten älteren Pull Request nicht für neu', () => {
    const { second, again } = compare([pull(5)], [pull(3, { labels: labels('a') }), pull(5)])
    expect(second.changes).toEqual([])
    expect(again.changes).toEqual([])
  })

  it('zählt einen unlesbaren Stand als keinen, eine unlesbare Zeile nicht als neuen Pull Request', () => {
    expect(readWatchedState({ repository: 7 })).toBeUndefined()
    expect(readWatchedState(undefined)).toBeUndefined()
    const { state } = comparePulls(undefined, pullsRead([pull(1), pull(2)]).value, 1)
    const broken = readWatchedState({ ...state, pulls: { ...state.pulls, 1: { branch: 4 } } })
    const next = comparePulls(broken, pullsRead([pull(1, { labels: labels('a') }), pull(2)]).value, 2)
    expect(next.changes).toEqual([])
    expect(next.state.pulls['1']).toMatchObject({ labels: ['a'] })
  })

  it('beginnt bei einem anderen Repository neu', () => {
    const { state } = comparePulls(undefined, pullsRead([pull(1)]).value, 1)
    const other = { ...pullsRead([pull(9)]).value, repository: 'org/anders' }
    expect(comparePulls(state, other, 2)).toMatchObject({ changes: [], state: { highest: 9 } })
  })
})
