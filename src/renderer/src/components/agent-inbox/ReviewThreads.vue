<script setup lang="ts">
import { onMounted } from 'vue'
import { useReviewChatStore } from '../../stores/review-chat'
import { useMessages } from '../../composables/use-i18n'
import ReviewWaiting from '../workflow/ReviewWaiting.vue'
const chat = useReviewChatStore()
const t = useMessages()
onMounted(() => void chat.list())
</script>
<template>
  <p v-if="chat.unavailable" class="review-threads" role="status">
    {{ t.workflow.reviewChat.unavailable }}
    <button type="button" class="button quiet" @click="chat.list()">{{ t.workflow.reviewChat.retry }}</button>
  </p>
  <details v-else-if="chat.paths.length" class="review-threads" open>
    <summary>{{ t.workflow.reviewChat.list }} · {{ chat.paths.length }}</summary>
    <div v-for="path in chat.paths" :key="path" class="row">
      <button class="button quiet" type="button" @click="chat.open(path)">{{ path }}</button>
      <ReviewWaiting :path="path" @open="chat.open(path, $event)" />
    </div>
  </details>
</template>
<style scoped>
.review-threads {
  margin: 4px var(--page-inline);
  max-height: 24%;
  overflow: auto;
  flex: none;
}
summary {
  font-size: var(--text-m);
  color: var(--muted);
  cursor: pointer;
}
.row {
  display: flex;
  gap: 4px 10px;
  align-items: baseline;
  flex-wrap: wrap;
}
.row > button {
  font-size: var(--text-m);
  min-height: 28px;
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: start;
}
</style>
