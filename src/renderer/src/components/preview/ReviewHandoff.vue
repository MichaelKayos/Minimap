<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useReviewHandoff } from '../../composables/use-review-handoff'
import type { ReviewPromptSnapshot } from '../../preview/review-prompt'
import { useEditingStore } from '../../stores/editing'
import { useMarkdownHandoffStore } from '../../stores/markdown-handoff'
import { useEntryMenuStore } from '../../stores/entry-menu'
import { useNewSessionStore } from '../../stores/new-session'
import { useNoticesStore } from '../../stores/notices'

const props = defineProps<{ snapshot: ReviewPromptSnapshot; prompt: string; stale: boolean }>()
const emit = defineEmits<{ close: [] }>()
const messages = useMessages()
const labels = computed(() => messages.value.reviewHandoff)
const sessions = useEntryMenuStore()
const starts = useNewSessionStore()
const editing = useEditingStore()
const notices = useNoticesStore()
const native = useMarkdownHandoffStore()
const handoff = useReviewHandoff(
  {
    snapshot: () => props.snapshot,
    prompt: () => props.prompt,
    stale: () => props.stale,
    nativeTargets: () => native.targets,
    sessionTargets: () => sessions.handoffTargets
  },
  {
    currentReviews: (path, notes) => editing.currentReviews(path, notes),
    history: (request) => editing.history(request),
    writeText: (text) => api.clipboard.writeText(text).catch(() => undefined),
    stage: (...args) => native.stage(...args),
    startHandoff: (prompt, started) => starts.startHandoff(prompt, started),
    insertPrompt: (id, prompt) => sessions.insertPrompt(id, prompt),
    notice: (text) => notices.showNotice(text),
    close: () => emit('close')
  }
)
const { target, status, busy, locked, unsafe, available, hint, action, copy, remember, submit } = handoff
onBeforeUnmount(handoff.dispose)
</script>
<template>
  <div class="review-handoff">
    <label
      >{{ labels.target }}
      <select v-model="target" :disabled="locked">
        <option value="" disabled>{{ labels.choose }}</option>
        <option value="native:new">{{ labels.newNative }}</option>
        <option
          v-for="item in native.targets"
          :key="'native:' + item.id"
          :value="'native:' + item.id"
          :disabled="item.occupied"
        >
          {{ labels.native }} · {{ item.title }} · {{ item.id.slice(0, 8) }} {{ item.occupied ? labels.hasDraft : '' }}
        </option>
        <option value="new">{{ labels.new }}</option>
        <option v-for="item in sessions.handoffTargets" :key="item.id" :value="'session:' + item.id">
          {{ labels.terminal }} · {{ item.title }} · {{ item.id.slice(0, 8) }}
        </option>
      </select>
    </label>
    <p v-if="unsafe" role="alert">{{ labels.unsafe }}</p>
    <p v-else-if="!locked">{{ hint }}</p>
    <div class="actions">
      <button type="button" class="button handoff-copy" :disabled="locked || stale" @click="copy">
        {{ labels.copy }}
      </button>
      <button
        v-if="status === 'inserted'"
        type="button"
        class="button primary handoff-confirm"
        :disabled="busy || stale"
        @click="remember"
      >
        {{ labels.remember }}
      </button>
      <button
        v-else
        type="button"
        class="button primary handoff-submit"
        :disabled="locked || stale || unsafe || !available"
        @click="submit"
      >
        {{ action }}
      </button>
    </div>
    <p role="status" v-if="status">{{ labels[status] }}</p>
  </div>
</template>
<style scoped>
.review-handoff {
  border-top: 1px solid var(--line);
  padding-top: 12px;
  margin-top: 12px;
}
select {
  margin-top: 5px;
  width: 100%;
  display: block;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}
.actions button {
  max-width: 100%;
  white-space: normal;
  height: auto;
  min-height: 28px;
}
p {
  margin: 8px 0;
}
</style>
