<script setup lang="ts">
/** Die Kommentare eines Tickets in den Details: eingeklappt, nur lesen. Ohne Kommentare kein Abschnitt. */
import { computed } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { commentItems } from '../../workflow/workflow-notices'

const props = defineProps<{ ticket: Ticket }>()
const t = useMessages()

const comments = computed(() => commentItems(props.ticket.comments))
</script>

<template>
  <section v-if="comments.length" class="section comments">
    <details>
      <summary>{{ t.workflow.sections.commentsCount(comments.length) }}</summary>
      <ul class="comment-list">
        <li v-for="(comment, index) in comments" :key="index">{{ comment }}</li>
      </ul>
    </details>
  </section>
</template>

<style scoped>
/* Kommentare: eingeklappt, nur lesen. */
.comments summary {
  font-size: var(--text-m);
  font-weight: 600;
  cursor: pointer;
}

.comments summary::marker {
  color: var(--muted);
}

.comment-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 8px 0 0;
  padding-left: 18px;
  color: var(--muted);
  line-height: 1.5;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>
