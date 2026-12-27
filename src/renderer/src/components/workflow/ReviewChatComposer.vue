<script setup lang="ts">
import { computed, ref, watch, useTemplateRef } from 'vue'
import { useReviewChatStore } from '../../stores/review-chat'
import { useCapabilitiesStore } from '../../stores/capabilities'
import { useMessages } from '../../composables/use-i18n'
const store = useReviewChatStore()
const capabilities = useCapabilitiesStore()
const t = useMessages()
const words = computed(() => t.value.workflow.reviewChat)
const area = useTemplateRef('area')
const props = defineProps<{ path: string; unavailable: boolean }>()
const thread = computed(() => store.thread(props.path))
/** Die Agenten, die eine Rückfrage bekommen können (Fähigkeit `review-threads`); ohne Anbieter keine. */
const recipients = computed(() => {
  const read = capabilities.get('review-threads')?.recipients({ participants: thread.value?.participants })
  return read && 'value' in read ? read.value : []
})
const failed = ref(false)
const draft = computed(() => store.drafts.get(props.path) ?? thread.value?.pending ?? { body: '', recipient: '' })
const body = computed({
  get: () => draft.value.body,
  set: (body: string) => store.drafts.set(props.path, { body, recipient: draft.value.recipient })
})
const recipient = computed({
  get: () => draft.value.recipient,
  set: (recipient: string) => store.drafts.set(props.path, { body: draft.value.body, recipient })
})
const busy = computed(() => store.busy.has(props.path))
const canSend = computed(
  () =>
    !props.unavailable &&
    !busy.value &&
    body.value.trim() &&
    recipients.value.some((item) => 'agent:' + item.id === recipient.value)
)
const sendFailed = computed(() => failed.value || thread.value?.pending)
watch(
  () => store.selected,
  () => {
    failed.value = false
  }
)
async function discard() {
  const active = props.path
  const done = await store.discard(active)
  if (active === props.path) failed.value = !done
}
async function send() {
  if (!canSend.value) return
  const active = props.path
  const sent = await store.send(active, recipient.value, body.value.trim())
  if (active === props.path) failed.value = !sent
}
defineExpose({ focus: () => area.value?.focus() })
</script>
<template>
  <form @submit.prevent="send">
    <label
      >{{ words.recipient
      }}<select v-model="recipient" :disabled="busy">
        <option value="">—</option>
        <option v-for="item in recipients" :key="item.id" :value="'agent:' + item.id">{{ item.name }}</option>
      </select></label
    >
    <label
      >{{ words.ask }} <span v-if="body">{{ words.draft }}</span
      ><textarea ref="area" v-model="body" :disabled="busy" maxlength="65536" rows="3" />
    </label>
    <p v-if="sendFailed" role="alert">{{ words.failed }}</p>
    <div class="actions">
      <button v-if="thread?.pending" type="button" class="button" :disabled="busy" @click="discard">
        {{ words.discard }}
      </button>
      <button type="submit" class="button primary" :disabled="!canSend">{{ words.send }}</button>
    </div>
  </form>
</template>
<style scoped>
form,
label {
  display: grid;
  gap: 5px;
  min-width: 0;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}
form {
  border-top: 1px solid var(--line);
  padding-top: 8px;
}
textarea,
select {
  box-sizing: border-box;
  min-width: 0;
  width: 100%;
  font: inherit;
  color: var(--text);
  background: var(--base);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-s);
  padding: 6px;
}
</style>
