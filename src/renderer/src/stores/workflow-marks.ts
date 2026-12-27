/**
 * Ein Schalter für eine Markierung der Features: „Autopilot“ an Feature und Epic (workflow-board/62, Q116),
 * „Fastlane“ am Feature (workflows/87). Setzt oder entfernt ihre Zeile in der `spec.md`. Der
 * Schalter zeigt sofort den gewollten Wert und behält ihn, bis das Board ihn
 * zeigt; scheitert das Schreiben, gilt wieder der gespeicherte. Schreiben gehen
 * nacheinander hinaus: Ein Klick, während eines läuft, wartet und gilt danach.
 * Die Regeln stehen in `workflow/mark-switch.ts`.
 */
import { shallowReactive, watch } from 'vue'
import type { Feature, FeatureMark, FeatureMarkWrite } from '../../../shared/workflow/model'
import { epicAutopilot, epicFeatureIds } from '../../../shared/workflow/feature-marks'
import { api } from '../app/api'
import {
  markRefusal,
  keepsAfterWrite,
  keepsPending,
  shownMark,
  type MarkOutcome,
  type MarkRefusal,
  type PendingMark
} from '../workflow/mark-switch'

/** `ok`: geschrieben (oder nichts zu tun); sonst der Grund aus einer geschlossenen Menge, die Ansicht nennt ihn. */
type MarkSwitched = { ok: true } | ({ ok: false } & MarkRefusal)

type Outcomes = { feature: string; outcome: MarkOutcome }[]

interface Deps {
  features: () => readonly Feature[]
}

export function markActions(mark: FeatureMark, { features }: Deps) {
  /** Der gewollte Wert je Feature, bis das Board ihn zeigt. */
  const pending = shallowReactive(new Map<string, PendingMark>())
  /** Je Feature, wie viele Schreiben noch ausstehen, auch wartende. */
  const outstanding = new Map<string, number>()
  let queue: Promise<unknown> = Promise.resolve()

  const storedOf = (id: string): boolean | undefined => features().find((one) => one.id === id)?.[mark]
  const writing = (id: string): boolean => (outstanding.get(id) ?? 0) > 0

  watch(features, () => {
    for (const [id, entry] of pending) if (!keepsPending(entry, storedOf(id), writing(id))) pending.delete(id)
  })

  const isOn = (feature: Pick<Feature, 'id' | FeatureMark>): boolean =>
    shownMark(pending.get(feature.id), feature[mark])

  /** Wie viele Features des Epics an sind, von wie vielen (ohne eingestellte). */
  const epicCount = (epic: string): { on: number; of: number } => epicAutopilot(features(), epic, isOn)

  const send = (ids: string[], on: boolean): Promise<FeatureMarkWrite[]> =>
    mark === 'autopilot'
      ? api.workflow.setFeatureAutopilot({ autopilot: on, features: ids })
      : api.workflow.setFeatureFastlane({ fastlane: on, features: ids })

  async function write(ids: readonly string[], on: boolean): Promise<Outcomes> {
    let results: FeatureMarkWrite[] | undefined
    try {
      results = await send([...ids], on)
    } catch {
      results = undefined
    }
    return ids.map((id) => ({
      feature: id,
      outcome: results?.find(({ feature }) => feature === id)?.result ?? { kind: 'unreachable' }
    }))
  }

  function settle(outcomes: Outcomes): void {
    for (const { feature: id, outcome } of outcomes) {
      const left = (outstanding.get(id) ?? 1) - 1
      if (left > 0) outstanding.set(id, left)
      else outstanding.delete(id)
      const entry = pending.get(id)
      if (entry && !keepsAfterWrite(entry, outcome, storedOf(id), writing(id))) pending.delete(id)
    }
  }

  /** Schaltet diese Features, nach allen Schreiben davor; das Ergebnis gilt für jedes von ihnen. */
  async function switchFeatures(ids: readonly string[], on: boolean): Promise<MarkSwitched> {
    if (!ids.length) return { ok: true }
    for (const id of ids) {
      pending.set(id, { on })
      outstanding.set(id, (outstanding.get(id) ?? 0) + 1)
    }
    const done = queue
      .then(() => write(ids, on))
      .then((outcomes) => {
        settle(outcomes)
        return outcomes
      })
    queue = done
    const refusal = markRefusal(await done)
    return refusal ? { ok: false, ...refusal } : { ok: true }
  }

  /** Alle Features des Epics an oder aus, ohne eingestellte. */
  const switchEpic = (epic: string, on: boolean): Promise<MarkSwitched> =>
    switchFeatures(epicFeatureIds(features(), epic), on)

  return { isOn, epicCount, switchFeatures, switchEpic }
}
