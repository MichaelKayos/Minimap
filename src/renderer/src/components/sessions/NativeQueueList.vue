<script setup lang="ts">
import NativeQueueMove from './NativeQueueMove.vue'
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { removeQueued, missingAttachments, requiresChoice, type Draft } from '../../sessions/native-queue'
import { keepSelectedSkills } from '../../sessions/native-references'
import { referenceLabel } from '../../sessions/native-options'
const props = defineProps<{ draft: Draft }>()
const queue = props.draft.queue
const edit = defineModel<{ id: string; text: string } | undefined>({ required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeChat.queue)
const locked = computed(() => queue.sending || !!edit.value)
function summary(item: Draft['queue']['items'][number]) {
  const { model, effort, profile, shell } = item.options
  const labels = messages.value.nativeOptions
  const access = profile === 'approval' ? (shell ? labels.askFirst : labels.fileApproval) : labels.profiles[profile]
  return [model, effort, access, ...item.references.map(referenceLabel)].filter(Boolean).join(' · ')
}
function reason(item: Draft['queue']['items'][number]) {
  if (missingAttachments(item)) return t.value.missing
  if (requiresChoice(item, props.draft.options)) return t.value.choose
}
function begin(id: string, text: string) {
  queue.waiting = null
  edit.value = { id, text }
}
function apply() {
  const item = queue.items.find((row) => row.id === edit.value?.id)
  if (item && edit.value?.text.trim()) {
    item.text = edit.value.text
    item.references = keepSelectedSkills(item.references, item.text)
  }
  edit.value = undefined
}
</script>
<template>
  <ol>
    <li v-for="(item, index) in queue.items" :key="item.id">
      <div>{{ summary(item) }}</div>
      <div v-if="reason(item)" role="status">{{ reason(item) }}</div>
      <blockquote v-if="item.quote">{{ item.quote }}</blockquote>
      <template v-if="edit && edit.id === item.id">
        <textarea
          v-model="edit.text"
          rows="3"
          maxlength="100000"
          :aria-label="t.edit"
          @keydown.esc.stop.prevent="edit = undefined"
        />
        <button type="button" class="button apply small" :disabled="!edit.text.trim()" @click="apply">
          {{ t.apply }}
        </button>
        <button type="button" class="button quiet small" @click="edit = undefined">
          {{ messages.nativeChat.cancel }}
        </button>
      </template>
      <template v-else>
        <p>{{ item.text }}</p>
        <NativeQueueMove :draft="draft" :index="index" :locked="locked" :recover="!!reason(item)" />
        <button type="button" class="button quiet edit" :disabled="locked" @click="begin(item.id, item.text)">
          {{ t.edit }}
        </button>
        <button type="button" class="button quiet remove" :disabled="locked" @click="removeQueued(draft, index)">
          {{ t.remove }}
        </button>
      </template>
    </li>
  </ol>
</template>
<style scoped>
ol {
  max-height: 22vh;
  overflow: auto;
  margin: 4px 0;
  padding-left: 22px;
}
p,
blockquote {
  margin: 2px 0;
  white-space: pre-wrap;
  color: var(--text);
}
textarea {
  width: 100%;
  box-sizing: border-box;
}
</style>
