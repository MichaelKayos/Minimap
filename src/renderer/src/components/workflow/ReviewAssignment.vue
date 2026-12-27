<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { Assignment, compareAssignment } from '../../../../shared/workflow/assignment'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import AssignmentDifferences from './AssignmentDifferences.vue'
import OriginalAssignment from './OriginalAssignment.vue'
const props = defineProps<{
  ticket: Ticket
  scope: { original: Assignment | null; current: Assignment | null } | undefined
  differences: ReturnType<typeof compareAssignment>
}>()
const t = useMessages()
const words = computed(() => t.value.workflow.review)
const original = computed(() => props.scope?.original)
const fold = useTemplateRef('fold')
function compare() {
  const element = fold.value
  if (!element) return
  element.open = true
  element.querySelector('summary')?.focus()
}
defineExpose({ compare })
</script>
<template>
  <section class="brief">
    <h2>{{ words.assignment }}</h2>
    <p>{{ ticket.description || ticket.title }}</p>
    <div v-for="(section, i) in ticket.sections" :key="i">
      <strong>{{ section.heading }}</strong>
      <p>{{ section.body }}</p>
    </div>
    <p v-for="reference in ticket.references" :key="reference"><code>{{ reference }}</code></p>
    <p v-if="!scope" role="status">{{ t.environment.worktree.details.reading }}</p>
    <p v-else-if="!original" class="missing">{{ words.unavailable }}</p>
    <details v-else ref="fold" class="original">
      <summary>{{ words.original }} <span v-if="original.commit">· {{ original.commit.slice(0, 8) }}</span></summary>
      <p v-if="!scope.current">{{ words.comparisonMissing }}</p>
      <AssignmentDifferences :differences="differences" />
      <OriginalAssignment :original="original" />
    </details>
  </section>
</template>
<style scoped>
.brief {
  min-width: 0;
  line-height: 1.5;
}
p {
  white-space: pre-wrap;
  margin: 4px 0 10px;
}
.original {
  margin-block: 10px;
}
.missing {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
