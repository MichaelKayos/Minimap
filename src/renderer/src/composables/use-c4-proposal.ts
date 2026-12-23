/**
 * Der Vorschlag zum C4-Modell im Baustein `architecture` (agent-driven-interactions/51). Beim Öffnen des Editors bindet
 * er sich an die gezeigte Fassung; jede Änderung prüft die ganze Kandidatenfassung (`c4/proposal.ts`), eine abgewiesene
 * lässt den Vorschlag, wie er war, und nennt Regel und Stelle. Kommt eine neuere Fassung, ist der Vorschlag veraltet;
 * abgeglichen wird er nur auf Wunsch. Ohne Änderung bindet er sich still neu, denn dann geht nichts verloren.
 * Übernehmen schickt das Modell gegen die gebundene Fassung; `conflict` lässt den Vorschlag stehen.
 */
import { computed, ref, shallowRef, watch } from 'vue'
import type { C4Edit, C4EditRefusal } from '../../../shared/interactions/c4/edit'
import {
  adoptReasonOf,
  proposalOf,
  proposalState,
  rebaseProposal,
  withEdit,
  type C4AdoptReason,
  type C4Proposal
} from '../../../shared/interactions/c4/proposal'
import type { FrameItem } from '../../../shared/interactions/frame'
import { reportError } from '../errors/report-error'
import { useInteractionsStore } from '../stores/interactions'

/** Ausgang der letzten Übernahme: die neue Fassung oder ein Grund aus der geschlossenen Menge. */
type C4Outcome = { adopted: number } | { reason: C4AdoptReason }

export function useC4Proposal(item: () => FrameItem) {
  const store = useInteractionsStore()
  const proposal = shallowRef<C4Proposal>()
  const refusal = shallowRef<Pick<C4EditRefusal, 'rule' | 'path'>>()
  const outcome = shallowRef<C4Outcome>()
  const busy = ref(false)
  /** Der Editor ist offen; nach einer Übernahme bindet er sich an die neue Fassung, sobald sie da ist. */
  const editing = ref(false)

  const state = computed(() => proposal.value && proposalState(proposal.value, item().version))

  function bind(): void {
    const model = item().architecture
    proposal.value = model && proposalOf(item().version, model)
  }

  function begin(): void {
    editing.value = true
    bind()
    refusal.value = undefined
    outcome.value = undefined
  }

  function close(): void {
    editing.value = false
    proposal.value = undefined
    refusal.value = undefined
  }

  // Eine neue Fassung bei leerem oder übernommenem Vorschlag: neu binden, denn es gibt nichts abzugleichen.
  watch(
    () => item().version,
    () => {
      if (editing.value && !proposal.value?.edits.length) bind()
    }
  )

  function apply(edit: C4Edit): boolean {
    if (!proposal.value) return false
    const next = withEdit(proposal.value, edit)
    if ('refusal' in next) {
      refusal.value = next.refusal
      return false
    }
    proposal.value = next
    refusal.value = undefined
    outcome.value = undefined
    return true
  }

  /** Ein Grund von außerhalb der Änderungen, etwa ein abgewiesener JSON-Import. */
  function refuse(found: Pick<C4EditRefusal, 'rule' | 'path'>): void {
    refusal.value = found
  }

  function rebase(): void {
    const model = item().architecture
    if (!proposal.value || !model) return
    const rebased = rebaseProposal(proposal.value, item().version, model)
    if ('refusal' in rebased) refusal.value = rebased.refusal
    else {
      proposal.value = rebased.proposal
      refusal.value = undefined
    }
  }

  async function adopt(): Promise<void> {
    const current = proposal.value
    if (!current || busy.value) return
    busy.value = true
    try {
      const result = await store.reviseModel(item(), current.model, current.baseVersion)
      if ('reason' in result) outcome.value = { reason: adoptReasonOf(result.reason) }
      else {
        outcome.value = { adopted: result.version }
        proposal.value = undefined
        // Die neue Fassung kann schon vor der Antwort da sein (`interactions.changed`): dann gleich an sie binden,
        // sonst tut es der Beobachter, sobald sie kommt.
        if (item().version >= result.version) bind()
      }
    } catch (error) {
      reportError('C4-Editor: Übernahme', error)
      outcome.value = { reason: 'other' }
    } finally {
      busy.value = false
    }
  }

  return { proposal, state, refusal, outcome, busy, editing, begin, close, apply, refuse, rebase, adopt }
}

export type C4ProposalEditing = ReturnType<typeof useC4Proposal>
