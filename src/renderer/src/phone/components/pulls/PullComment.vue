<script setup lang="ts">
/** Ein Kommentar der Plattform als reiner Text. */
import type { RemotePullView } from '../../../../../shared/remote/pulls'
import { useRemoteText } from '../../composables/use-remote-text'
import AgeWord from '../ui/AgeWord.vue'

defineProps<{ comment: NonNullable<RemotePullView['view']['comments']>['items'][number] }>()
const t = useRemoteText()
</script>

<template>
  <li>
    <p class="row-meta">
      <b>{{ comment.author }}</b><AgeWord v-if="comment.agoMs !== undefined" class="age" :ms="comment.agoMs" />
    </p>
    <p v-if="comment.place" class="place">{{ comment.place }}</p>
    <p class="body">{{ comment.body }}</p>
    <p v-if="comment.cut" class="quiet">{{ t.pulls.cut }}</p>
  </li>
</template>

<style scoped>
li {
  padding: 12px 0;
}

li p {
  margin: 0 0 6px;
}

b {
  color: var(--text);
}

.place {
  font: var(--text-m) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.body {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
