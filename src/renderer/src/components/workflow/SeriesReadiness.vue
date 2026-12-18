<script setup lang="ts">
import { watchEffect } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { useReviewOverview } from '../../composables/use-review-overview'

// Nur für die beiden Bedarfsfilter lesen. Es gilt dieselbe Entscheidung wie in der Einzelprüfung.
const props = defineProps<{ ticket: Ticket }>()
const emit = defineEmits<{ result: [ready: boolean | undefined] }>()
const { scope, changes, model, extras, notes, recheck } = useReviewOverview(props, () => false, 'preview')
function ready() {
  return (
    model.value.decision.next === 'accept' &&
    !!model.value.verified.length &&
    !notes.notes.some((n) => n.status !== 'done') &&
    !notes.error &&
    !extras.failed
  )
}
watchEffect(() => {
  const summary = changes.summary
  if (recheck.loading || !scope.value || ('reason' in summary && summary.reason === 'loading'))
    return emit('result', undefined)
  if (changes.details && !extras.ready && !extras.failed) return emit('result', undefined)
  emit('result', ready())
})
</script>
<template><slot /></template>
