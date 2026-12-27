<script setup lang="ts">
/**
 * Betroffene Sichten und Aktionen des Vorschlags zum C4-Modell (agent-driven-interactions/51): Verwerfen, Neu
 * abgleichen, wenn eine neuere Fassung gezeigt ist, und Übernehmen gegen die gebundene Fassung. Der Ausgang der
 * Übernahme steht als Wort da: die neue Fassung oder der Grund, etwa „Veraltet“ bei `conflict`.
 */
import { computed } from 'vue'
import type { C4ProposalEditing } from '../../composables/use-c4-proposal'
import { useC4Words } from '../../composables/use-c4-form'

const props = defineProps<{ editing: C4ProposalEditing }>()

const { t, words } = useC4Words()
const state = computed(() => props.editing.state.value)
const proposal = computed(() => props.editing.proposal.value)

function viewTitle(id: string): string {
  const view =
    state.value?.model.views.find((item) => item.id === id) ?? proposal.value?.base.views.find((item) => item.id === id)
  return view ? words.value.viewOption(words.value.viewKind[view.kind], view.title) : id
}

const outcome = computed(() => {
  const found = props.editing.outcome.value
  if (!found) return undefined
  return 'adopted' in found ? t.value.adopted(found.adopted) : t.value.reasons[found.reason]
})
const unchanged = computed(() => !proposal.value?.edits.length)
</script>

<template>
  <div v-if="state?.affected.length" class="c4-affected" data-test="c4-affected">
    <span>{{ t.affected }}</span>
    <ul>
      <li v-for="id in state.affected" :key="id">{{ viewTitle(id) }}</li>
    </ul>
  </div>
  <footer class="control-row">
    <p v-if="outcome" class="c4-outcome" role="status" data-test="c4-outcome">{{ outcome }}</p>
    <span class="spacer" />
    <button
      type="button"
      class="button quiet small"
      :disabled="unchanged"
      data-test="c4-discard"
      @click="editing.begin()"
    >
      {{ t.discard }}
    </button>
    <button
      v-if="state?.stale"
      type="button"
      class="button quiet small"
      data-test="c4-rebase"
      @click="editing.rebase()"
    >
      {{ t.rebase }}
    </button>
    <button
      type="button"
      class="button small"
      :disabled="unchanged || state?.stale || editing.busy.value"
      data-test="c4-adopt"
      @click="editing.adopt()"
    >
      {{ t.adopt }}
    </button>
  </footer>
</template>
