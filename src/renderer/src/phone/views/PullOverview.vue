<script setup lang="ts">
/** Beschreibung, Tickets mit ihrem Stand und die Eckdaten eines Pull Requests. */
import { computed } from 'vue'
import type { RemotePullView } from '../../../../shared/remote/pulls'
import { usePrMessages } from '../../composables/use-pr-messages'
import { useRemoteText } from '../composables/use-remote-text'
import ChatMessage from './ChatMessage.vue'

const props = defineProps<{ view: RemotePullView['view']; project: string }>()
const t = useRemoteText()
const messages = usePrMessages()
const size = computed(() => {
  const { commits, files } = props.view
  const words = t.value.pulls
  return [commits && words.commits(commits.count, commits.more), files && words.files(files.total)]
    .filter(Boolean)
    .join(', ')
})
</script>

<template>
  <section v-if="view.description.trim()">
    <h2>{{ messages.pullRequests.description }}</h2>
    <!-- Der Text der Plattform ist fremd: kleines Markdown ohne HTML, Verweise und Bilder inaktiv. -->
    <ChatMessage class="description" :text="view.description" :author="messages.pullRequests.description" />
    <p v-if="view.descriptionCut" class="quiet">{{ t.pulls.cut }}</p>
  </section>
  <section v-if="view.tickets.items.length">
    <h2>{{ t.pulls.tickets }}</h2>
    <ul class="rows">
      <li v-for="(ticket, index) in view.tickets.items" :key="index" class="pairs">
        <span>{{ ticket.name }}</span><span class="quiet">{{ ticket.state ?? t.pulls.ticketUnread }}</span>
      </li>
    </ul>
    <p v-if="view.tickets.total > view.tickets.items.length" class="quiet">
      {{ t.pulls.first(view.tickets.items.length, view.tickets.total) }}
    </p>
  </section>
  <section>
    <h2>{{ t.pulls.details }}</h2>
    <dl class="facts">
      <dt>{{ t.project }}</dt>
      <dd>{{ project }}</dd>
      <template v-if="view.assignees.length">
        <dt>{{ messages.pullRequests.assignee }}</dt>
        <dd>{{ view.assignees.join(', ') }}</dd>
      </template>
      <template v-if="view.branch">
        <dt>{{ t.pulls.branch }}</dt>
        <dd>{{ view.branch }}<template v-if="view.base"> → {{ view.base }}</template></dd>
      </template>
      <template v-if="size">
        <dt>{{ messages.pullRequests.changes }}</dt>
        <dd>{{ size }}</dd>
      </template>
    </dl>
  </section>
</template>

<style scoped>
.description {
  margin-top: 0;
}

/* Die Überschrift darüber sagt es schon. */
.description :deep(.author) {
  display: none;
}

.pairs {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 0;
}

.pairs > :first-child {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
