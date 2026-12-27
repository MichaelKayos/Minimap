<script setup lang="ts">
import { computed, onMounted, useTemplateRef, nextTick } from 'vue'
import type { ReviewOverview } from '../../../../shared/workflow/review-overview'
import { useMessages } from '../../composables/use-i18n'
import type { RepeatChecks } from '../../composables/use-repeat-checks'
import { useVisualReviewStore } from '../../stores/visual-review'
const visual = useVisualReviewStore()
const props = defineProps<{ row: ReviewOverview['open'][number]; repeats?: RepeatChecks | undefined }>()
const compare = useTemplateRef('compare')
onMounted(() => {
  if (visual.focus && visual.index === props.row.index && compare.value) {
    visual.focus = ''
    void nextTick(() => compare.value?.focus())
  }
})
const t = useMessages()
const words = computed(() => t.value.workflow.review)
const reference = computed(() => (props.repeats ? props.row.criterion.plan?.reference : undefined))
const label = computed(() => {
  const ref = reference.value
  return ref?.kind === 'workflow' ? ref.id + '@' + ref.version : words.value.repeat.studio
})
const issue = computed(() =>
  reference.value?.kind === 'studio' && visual.index === props.row.index ? visual.issue : undefined
)
const error = computed(() => reference.value && props.repeats?.errors.get(props.row.index))
const repeat = computed(() => {
  const running = props.repeats?.running(props.row.index)
  return {
    disabled: !props.repeats?.head || running,
    label: running ? words.value.outcome.running : words.value.repeat.one
  }
})
</script>
<template>
  <div class="check-actions" v-if="repeats && reference && reference.kind !== 'manual'">
    <button type="button" class="button quiet" @click="repeats.open(row.index)">
      {{ label }}
    </button>
    <button
      v-if="reference.kind === 'studio' && visual.available"
      ref="compare"
      type="button"
      class="button quiet compare-design"
      :data-compare="row.index"
      :disabled="visual.busy"
      @click="repeats.compare(row.index)"
    >
      {{ words.visual.compare }}
    </button>
    <button
      v-if="reference.kind === 'workflow'"
      type="button"
      class="button quiet"
      :disabled="repeat.disabled"
      @click="repeats.repeat(row.index)"
    >
      {{ repeat.label }}
    </button>
  </div>
  <p v-if="issue" role="status">
    {{ words.visual[issue] }}
  </p>
  <p v-if="error" role="status">{{ words.repeat[error] }}</p>
</template>
<style scoped>
.check-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.check-actions button {
  white-space: normal;
  overflow-wrap: anywhere;
  min-width: 0;
}
</style>
