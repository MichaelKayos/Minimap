/**
 * Das Backlog aus Azure DevOps (azure-devops/03, 04): der Stand des Ordners, der laufende Abruf, auch der eines
 * anderen Fensters, dessen Rückfrage und wie der letzte eigene ausging. Den Stand bestimmt der Hauptprozess.
 */
import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import type { BacklogState, FetchReason, FetchReport, OverwriteAnswer } from '../../../shared/azure-devops/backlog'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { reportError } from '../errors/report-error'

type Outcome = { value: FetchReport } | { reason: FetchReason }

export const useAzureBacklogStore = defineStore('azure-backlog', () => {
  const state = shallowRef<BacklogState>()
  /** Warum der letzte eigene Abruf endete; einen Abruf, der schon läuft, zeigt `running`. */
  const reason = ref<Exclude<FetchReason, 'fetching'>>()
  const result = shallowRef<FetchReport>()
  const running = computed(() => state.value?.running)
  /** Der eigene Abruf wartet auf eine Antwort zu von Hand geänderten Dateien. */
  const question = computed(() => state.value?.question)
  /** Zählt Lesen und Meldungen: Eine ältere Antwort überschreibt keinen neueren Stand. */
  let turn = 0

  async function refresh(): Promise<void> {
    const mine = ++turn
    try {
      const next = await api.azureDevOps.backlog()
      if (mine === turn) state.value = next
    } catch (error) {
      reportError('Backlog aus Azure DevOps lesen', error)
    }
  }

  const follow = followOnce(() => [
    api.azureDevOps.onBacklogChanged((next) => {
      turn++
      state.value = next
    })
  ])

  /** Vergisst den letzten Abruf: Er gehört zu einer anderen Verbindung. */
  function reset(): void {
    reason.value = undefined
    result.value = undefined
  }

  async function fetch(): Promise<void> {
    if (running.value) return
    reset()
    turn++
    state.value = { items: 0, edited: 0, ...state.value, running: { done: 0 } }
    const outcome = await api.azureDevOps.fetch().catch((): Outcome => ({ reason: 'unavailable' }))
    if ('value' in outcome) result.value = outcome.value
    else if (outcome.reason !== 'fetching') reason.value = outcome.reason
    await refresh()
  }

  async function cancel(): Promise<void> {
    await api.azureDevOps.cancelFetch().catch((error: unknown) => reportError('Abruf abbrechen', error))
  }

  /** Gilt nur für die gezeigte Frage; `id` ist ihre Kennung. */
  async function answer(id: string, value: OverwriteAnswer): Promise<void> {
    try {
      await api.azureDevOps.answerOverwrite({ question: id, answer: value })
    } catch (error) {
      reportError('Rückfrage zum Abruf beantworten', error)
      // Die Rückfrage nimmt keine zweite Antwort an: Ohne Abbruch wartete der Abruf für immer.
      await cancel()
    }
    await refresh()
  }

  return { state, running, question, reason, result, refresh, follow, reset, fetch, cancel, answer }
})
