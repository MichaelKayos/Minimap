/**
 * Die Autopiloten der Umgebung (workflows/76): eine Sicht auf Bibliothek, Aktivierungen und Läufe, kein eigener Bestand.
 * Dazu der Stand, in dem Minimap GitHub liest, solange einer von ihnen auf Pull Requests hört (workflows/71).
 */
import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { followValue } from '../../../shared/contract/follow-value'
import type { DiscardReason } from '../../../shared/contract/autopilot-proposals'
import type { AutopilotProposal } from '../../../shared/workflows/autopilots/proposal'
import type { PrWatchState } from '../../../shared/pull-request-watch'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { requestClient } from '../pull-requests/client'
import type { AutopilotForm } from '../../../shared/workflows/autopilots/form'
import { isOn, listAutopilots, listensToPulls, type Autopilot } from '../../../shared/workflows/autopilots/list'
import type { ShownRight } from '../workflows/autopilots/rights'
import {
  changeAutopilot,
  createAutopilot,
  disableAutopilot,
  removeAutopilot,
  type SetupOutcome
} from '../workflows/autopilots/setup'
import { useWorkflowRunsStore } from './workflow-runs'
import { useWorkflowsStore } from './workflows'

const UNREAD: PrWatchState = { on: false, at: null }

export const useWorkflowAutopilotsStore = defineStore('workflow-autopilots', () => {
  const library = useWorkflowsStore()
  const runs = useWorkflowRunsStore()
  const busy = ref(false)
  const watched = shallowRef<PrWatchState>(UNREAD)
  /** Offene Vorschläge der Agenten (workflows/78); jede Änderung kommt als ganze Liste. */
  const proposals = shallowRef<readonly AutopilotProposal[]>([])
  const rows = computed(() => listAutopilots(library.listing.items, runs.automation?.entries ?? [], runs.items))
  /** Der Stand des Lesens; `undefined`, solange kein eingeschalteter Autopilot auf Pull Requests hört. */
  const github = computed(() => {
    const listening = rows.value.some((row) => isOn(row) && listensToPulls(row.trigger))
    return listening && watched.value.on ? watched.value : undefined
  })

  /** Führt einen Schritt nach dem anderen aus und liest danach neu, was er geändert hat, auch nach einem Fehler. */
  async function run(change: () => Promise<SetupOutcome>, id?: string): Promise<SetupOutcome> {
    if (busy.value) return { ok: false, problem: { kind: 'run', reason: 'conflict' }, id }
    busy.value = true
    try {
      return await change().catch((): SetupOutcome => ({
        ok: false,
        problem: { kind: 'run', reason: 'unavailable' },
        id
      }))
    } finally {
      await Promise.allSettled([library.refresh(), runs.loadTriggers()])
      busy.value = false
    }
  }

  const readWatch = async () => {
    const reply = await requestClient(api).watchState()
    return 'value' in reply ? reply.value : UNREAD
  }
  const follow = followOnce(() => [
    followValue(requestClient(api).onWatchChanged, readWatch, (state) => (watched.value = state), {
      onError: () => (watched.value = UNREAD)
    }),
    followValue(api.autopilotProposals.onChanged, api.autopilotProposals.list, (list) => (proposals.value = list))
  ])

  /** Entfernt den Vorschlag in der gezeigten Fassung; sonst der Grund. */
  async function discard({ id, revision }: AutopilotProposal): Promise<DiscardReason | undefined> {
    const done = await api.autopilotProposals
      .discard({ id, revision })
      .catch(() => ({ reason: 'unavailable' as const }))
    return 'reason' in done ? done.reason : undefined
  }

  async function readNow() {
    const reply = await requestClient(api)
      .readNow()
      .catch(() => undefined)
    if (reply && 'value' in reply) watched.value = reply.value
  }

  return {
    rows,
    proposals,
    discard,
    busy,
    github,
    follow,
    readNow,
    create: (form: AutopilotForm, shown: readonly ShownRight[]) => run(() => createAutopilot(api, form, shown)),
    change: (autopilot: Autopilot, form: AutopilotForm, shown: readonly ShownRight[]) =>
      run(() => changeAutopilot(api, autopilot, library.listing.items, form, shown), autopilot.id),
    disable: (autopilot: Autopilot) => run(() => disableAutopilot(api, autopilot), autopilot.id),
    remove: (autopilot: Autopilot) => run(() => removeAutopilot(api, autopilot), autopilot.id)
  }
})
