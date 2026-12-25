/**
 * Der Stapel eines Rechners als Zeilen (workflows/90): Was der Kern an Arbeit nennt (`StackView`) und was die Erweiterung
 * von GitHub weiß (`ClaimStand`), je Pull Request oder Feature zusammengefügt über `key`.
 */
import type { ClaimStand } from '../../../shared/pull-request-claim'
import type { StackSubject, StackView, StackWork } from '../../../shared/workflows/autopilots/stack-view'

type Claim = ClaimStand['claims'][number]
type Active = Exclude<StackWork['state'], 'finished' | 'stopped'>

export interface StackRow extends StackSubject {
  /** Das Repository, sobald es gelesen ist; ohne es lässt sich an einem Pull Request nichts ändern. */
  repository?: string | undefined
  state: Active
  /** Die Arbeit hinter dem Zustand, bei einer Zeile ohne laufende der letzte beendete Lauf. */
  work?: StackWork | undefined
  fastlane: boolean
  /** Der eigene Anspruch. */
  claim?: Claim | undefined
}

/** Der Anspruch eines anderen Rechners. */
export interface ForeignRow extends StackSubject {
  repository?: string | undefined
  claim: Claim
}

/** Was dich braucht, zählt vor dem, was läuft; ruht nur ein Teil, läuft der Pull Request. */
const PRIORITY: Readonly<Record<StackWork['state'], number>> = {
  'needs-you': 0,
  running: 1,
  halted: 2,
  waiting: 3,
  finished: 4,
  stopped: 4
}
const activeOf = ({ state }: StackWork): Active | undefined =>
  state === 'finished' || state === 'stopped' ? undefined : state

/** Dieselben Schlüssel zusammen, in der Folge ihres ersten Auftretens. */
function byKey<T extends { key: string }>(list: readonly T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const one of list) groups.set(one.key, [...(groups.get(one.key) ?? []), one])
  return groups
}

/** Zeigen zwei Ordner dasselbe Repository, gilt der des Fensters: Nur in ihm lässt sich etwas ändern. */
const ownFirst = <T extends { own: boolean }>(list: readonly T[]): T | undefined =>
  list.find(({ own }) => own) ?? list[0]

function claimRows(stands: readonly ClaimStand[]): Map<string, ForeignRow> {
  const all = stands.flatMap(({ claims, folder, own, repository }) =>
    claims.map((claim) => ({ key: claim.key, folder, own, repository, pull: claim.number, claim }))
  )
  return new Map([...byKey(all).values()].flatMap((group) => ownFirst(group) ?? []).map((row) => [row.key, row]))
}

export function stackOf(works: StackView['works'], stands: readonly ClaimStand[]) {
  const claimed = claimRows(stands)
  const marked = new Set(stands.flatMap(({ fastlane }) => fastlane))
  const repositoryOf = (folder: string, own: boolean) =>
    stands.find((stand) => stand.own === own && stand.folder === folder)?.repository

  function rowOf(key: string, group: readonly StackWork[]): StackRow | undefined {
    const [work] = group.toSorted((a, b) => PRIORITY[a.state] - PRIORITY[b.state])
    if (!work) return undefined
    const found = claimed.get(key)
    const mine = found?.claim.own ? found : undefined
    const state = activeOf(work)
    // Ein beendeter Lauf zählt nur, solange der Rechner den Pull Request hält; Wartendes nicht, wo ein anderer ihn hält.
    if (!mine && (!state || (state === 'waiting' && found))) return undefined
    const { folder, own, pull } = mine ?? ownFirst(group) ?? work
    return {
      key,
      folder,
      own,
      pull,
      feature: work.feature,
      repository: mine?.repository ?? repositoryOf(folder, own),
      state: state ?? 'waiting',
      work,
      // Bei einem Pull Request gilt das Label auf GitHub, bei einem Feature seine Datei.
      fastlane: pull === undefined ? work.fastlane : marked.has(key),
      claim: mine?.claim
    }
  }

  const groups = byKey(works)
  const worked = [...groups].flatMap(([key, group]) => rowOf(key, group) ?? [])
  const idle = [...claimed.values()].flatMap((row): StackRow[] =>
    row.claim.own && !groups.has(row.key) ? [{ ...row, state: 'waiting', fastlane: marked.has(row.key) }] : []
  )
  const active = worked.filter(({ work }) => work && activeOf(work))
  const rest = worked.filter((row) => !active.includes(row))
  const rows = [...active, ...rest, ...idle]
  return {
    /** Fastlane zuerst, dann Begonnenes, dann Wartendes in seiner Reihenfolge, zuletzt Beanspruchtes ohne Arbeit. */
    rows: [...rows.filter(({ fastlane }) => fastlane), ...rows.filter(({ fastlane }) => !fastlane)],
    others: [...claimed.values()].filter(({ claim }) => !claim.own)
  }
}
