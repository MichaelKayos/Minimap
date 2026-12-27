<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import type { ExtraChange } from '../../../../shared/workflow/extra-changes'
import type { useReviewOverview } from '../../composables/use-review-overview'
import { useMessages } from '../../composables/use-i18n'
import BugLinks from './BugLinks.vue'
import ExtraChanges from './ExtraChanges.vue'
import ReviewCriteria from './ReviewCriteria.vue'
import ReviewExtras from './ReviewExtras.vue'

const props = defineProps<{ ticket: Ticket; state: ReturnType<typeof useReviewOverview>; actions: boolean }>()
const emit = defineEmits<{ diff: [item: ExtraChange]; changes: [] }>()
const { changes, model, repeats, extras } = props.state
const t = useMessages()
const words = computed(() => t.value.workflow.review)
const verified = useTemplateRef('verified')
function proofs() {
  if (!verified.value) return
  verified.value.open = true
  verified.value.querySelector('summary')?.focus()
}

defineExpose({ proofs })
</script>
<template>
  <button
    v-if="!model.groups.length && !actions && model.verified.length"
    type="button"
    class="button primary"
    @click="proofs"
  >
    {{ words.showCriteria }}
  </button>
  <BugLinks :ticket="ticket" />
  <ExtraChanges :extras="extras" @diff="emit('diff', $event)" />
  <section v-if="model.open.length">
    <h2 class="section-head">{{ words.criteria }}</h2>
    <ReviewCriteria :rows="model.open" :repeats="repeats" />
  </section>
  <slot name="actions" />
  <details v-if="model.verified.length" ref="verified" class="proofs">
    <summary>{{ t.workflow.board.reviewDecision.verified }} · {{ model.verified.length }}</summary>
    <ReviewCriteria :rows="model.verified" :repeats="repeats" />
  </details>
  <details class="suggestions" v-if="extras.suggestions.length">
    <summary>{{ t.workflow.extraChanges.suggestions }} · {{ extras.suggestions.length }}</summary>
    <p v-for="(idea, index) in extras.suggestions" :key="index">{{ idea }}</p>
  </details>
  <ReviewExtras :ticket="ticket" :progress="changes.progress" @changes="emit('changes')" />
</template>
<style scoped>
.proofs,
.suggestions {
  margin-top: 16px;
}
</style>
