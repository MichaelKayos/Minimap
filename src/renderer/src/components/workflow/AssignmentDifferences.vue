<script setup lang="ts">
import type { compareAssignment } from '../../../../shared/workflow/assignment'
import { useMessages } from '../../composables/use-i18n'
const t = useMessages()
defineProps<{ differences: ReturnType<typeof compareAssignment> }>()
</script>
<template>
  <div v-for="(change, i) of differences" :key="i" class="difference">
    <strong>{{ t.workflow.review.difference[change.kind] }}</strong>
    <span
      v-if="
        change.field.startsWith('plan/') || change.field.startsWith('source/') || change.field.startsWith('section/')
      "
    >
      · {{ change.field.slice(change.field.indexOf('/') + 1) }}</span
    >
    <del v-if="change.before">{{ change.before }}</del>
    <ins v-if="change.after">{{ change.after }}</ins>
  </div>
</template>
<style scoped>
.difference {
  padding-block: 8px;
  border-bottom: 1px solid var(--line);
}
del,
ins {
  display: block;
  white-space: pre-wrap;
}
del {
  color: var(--red);
}
ins {
  color: var(--green);
}
</style>
