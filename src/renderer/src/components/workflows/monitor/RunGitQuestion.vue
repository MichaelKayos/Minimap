<script setup lang="ts">
import { computed } from 'vue'
import type { GitQuestion } from '../../../../../shared/workflows/git'
import { useMessages } from '../../../composables/use-i18n'
defineProps<{ question: GitQuestion }>()
const t = useMessages()
const l = computed(() => t.value.workflows.service)
</script>
<template>
  <div class="git">
    <strong>{{ l[question.operation] }} · {{ question.target }}</strong>
    <span>{{ l.checkout }} · {{ question.folder }}</span>
    <span>{{ l.branch }} · {{ question.branch }} · {{ question.head }}</span>
    <span>{{ l.gitTarget }} · {{ question.tip }}</span>
    <span>{{ l.changes }} · {{ question.changes }} · {{ l.conflicts }} · {{ question.conflicts }}</span>
    <span v-if="question.message">{{ l.commitMessage }} · {{ question.message }}</span>
    <strong v-if="question.blocked" role="status">{{ l.blocked }}</strong>
    <strong v-else-if="question.operation === 'cleanup'">{{ l.cleanupWarning }}</strong>
  </div>
</template>
<style scoped>
.git {
  display: grid;
  gap: 4px;
  overflow-wrap: anywhere;
  font-size: var(--text-m);
  margin-block: 10px;
}
.git span {
  color: var(--muted);
}
</style>
