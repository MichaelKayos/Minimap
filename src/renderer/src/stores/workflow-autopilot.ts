/**
 * Der Schalter „Autopilot“ an Feature und Epic (workflow-board/62, Q116):
 * setzt oder entfernt `autopilot: true` in der `spec.md` der Features. Der
 * Schalter zeigt sofort den gewollten Wert und behält ihn, bis das Board ihn
 * zeigt; scheitert das Schreiben, gilt wieder der gespeicherte. Schreiben gehen
 * nacheinander hinaus: Ein Klick, während eines läuft, wartet und gilt danach.
 * Die Regeln stehen in `workflow/autopilot-switch.ts`.
 */
import { shallowReactive, watch } from 'vue'
import type { Feature, FeatureAutopilotWrite } from '../../../shared/workflow/model'
import { epicAutopilot, epicFeatureIds } from '../../../shared/workflow/feature-autopilot'
import { api } from '../app/api'
import {
  autopilotRefusal,
  keepsAfterWrite,
  keepsPending,
  shownAutopilot,
  type AutopilotOutcome,
  type AutopilotRefusal,
  type PendingAutopilot
} from '../workflow/autopilot-switch'

/** `ok`: geschrieben (oder nichts zu tun); sonst der Grund aus einer geschlossenen Menge, die Ansicht nennt ihn. */
type AutopilotSwitched = { ok: true } | ({ ok: false } & AutopilotRefusal)

type Outcomes = { feature: string; outcome: AutopilotOutcome }[]

interface Deps {
  features: () => readonly Feature[]
}

export function autopilotActions({ features }: Deps) {
  /** Der gewollte Wert je Feature, bis das Board ihn zeigt. */
  const pending = shallowReactive(new Map<string, PendingAutopilot>())
  /** Je Feature, wie viele Schreiben noch ausstehen, auch wartende. */
  const outstanding = new Map<string, number>()
  let queue: Promise<unknown> = Promise.resolve()

  const featureOf = (id: string): Feature | undefined => features().find((one) => one.id === id)
  const writing = (id: string): boolean => (outstanding.get(id) ?? 0) > 0

  watch(features, (now) => {
    for (const [id, entry] of pending) {
      if (
        !keepsPending(
          entry,
          now.find((one) => one.id === id),
          writing(id)
        )
      )
        pending.delete(id)
    }
  })

  const isOn = (feature: Pick<Feature, 'id' | 'autopilot'>): boolean =>
    shownAutopilot(pending.get(feature.id), feature.autopilot)

  /** Wie viele Features des Epics an sind, von wie vielen (ohne eingestellte). */
  const epicCount = (epic: string): { on: number; of: number } => epicAutopilot(features(), epic, isOn)

  async function write(ids: readonly string[], on: boolean): Promise<Outcomes> {
    let results: FeatureAutopilotWrite[] | undefined
    try {
      results = await api.workflow.setFeatureAutopilot({ autopilot: on, features: [...ids] })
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
      if (entry && !keepsAfterWrite(entry, outcome, featureOf(id), writing(id))) pending.delete(id)
    }
  }

  /** Schaltet diese Features, nach allen Schreiben davor; das Ergebnis gilt für jedes von ihnen. */
  async function switchFeatures(ids: readonly string[], on: boolean): Promise<AutopilotSwitched> {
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
    const refusal = autopilotRefusal(await done)
    return refusal ? { ok: false, ...refusal } : { ok: true }
  }

  /** Alle Features des Epics an oder aus, ohne eingestellte. */
  const switchEpic = (epic: string, on: boolean): Promise<AutopilotSwitched> =>
    switchFeatures(epicFeatureIds(features(), epic), on)

  return { isOn, epicCount, switchFeatures, switchEpic }
}
