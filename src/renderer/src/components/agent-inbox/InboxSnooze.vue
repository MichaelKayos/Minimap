<script setup lang="ts">
import { computed, ref } from 'vue'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { delays, dueTime } from '../../agent-inbox/due-time'
import { useInboxAttentionStore } from '../../stores/inbox-attention'
import ModalDialog from '../ui/ModalDialog.vue'
import AppIcon from '../ui/AppIcon.vue'
const props = defineProps<{
  threadId: string
  messageId: string
  /** Vertagt diese Zustellung statt der Frage. */
  deliveryId?: string | undefined
  until?: number | undefined
}>()
const attention = useInboxAttentionStore()
const t = useMessages()
const words = computed(() => t.value.inbox.searchTools)
const opened = ref(false)
const busy = ref(false)
const failed = ref(false)
const custom = ref('')
const now = ref(0)
const options = computed(() =>
  delays.map((key) => ({ key, until: dueTime(key, now.value) })).filter((item) => item.until > now.value)
)
const selected = computed(() => Date.parse(custom.value))
const formatted = computed(() =>
  props.until
    ? new Intl.DateTimeFormat(currentLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(props.until)
    : ''
)
function open() {
  now.value = Date.now()
  custom.value = ''
  failed.value = false
  opened.value = true
}
async function set(until: number | null) {
  if (busy.value) return
  busy.value = true
  const { threadId, messageId, deliveryId } = props
  failed.value = !(await attention.defer({ threadId, messageId, ...(deliveryId ? { deliveryId } : {}), until }))
  busy.value = false
  if (!failed.value) opened.value = false
}
</script>
<template>
  <div v-if="until" class="control-row waiting">
    <span>{{ words.waiting(formatted) }}</span>
    <button class="button" :disabled="busy" @click="set(null)">{{ words.wake }}</button>
    <button class="button quiet" @click="open">{{ words.change }}</button>
  </div>
  <button v-else class="button quiet defer" @click="open">{{ words.defer }}</button>
  <p v-if="failed && !opened" role="alert">{{ t.inbox.chatWrites.failed }}</p>
  <ModalDialog
    v-if="opened"
    class="modal-dialog defer-dialog"
    aria-labelledby="defer-title"
    return-focus
    :busy="busy"
    @close="opened = false"
  >
    <header class="control-row dialog-heading">
      <h1 id="defer-title">{{ words.until }}</h1>
      <button class="button quiet close" :aria-label="t.inbox.delivery.close" :disabled="busy" @click="opened = false">
        <AppIcon name="close" />
      </button>
    </header>
    <div class="presets">
      <button
        v-for="item in options"
        :key="item.key"
        :data-delay="item.key"
        class="button quiet"
        :disabled="busy"
        @click="set(item.until)"
      >
        {{ words.presets[item.key] }}
      </button>
    </div>
    <label>{{ words.date }}<input type="datetime-local" v-model="custom" :disabled="busy" step="1" /></label>
    <p v-if="failed" role="alert">{{ t.inbox.chatWrites.failed }}</p>
    <footer class="control-row">
      <button class="button" :disabled="busy" @click="opened = false">{{ t.inbox.view.cancel }}</button>
      <button class="button primary" :disabled="busy || !(selected > now)" @click="set(selected)">
        {{ words.accept }}
      </button>
    </footer>
  </ModalDialog>
</template>
<style scoped>
.waiting {
  font-size: var(--text-m);
  color: var(--muted);
  padding-block: 8px;
}
.defer-dialog {
  width: min(480px, calc(100vw - 24px));
  padding: 0;
  overflow: auto;
}
header,
footer {
  padding: 14px 20px;
}
header {
  justify-content: space-between;
  border-bottom: 1px solid var(--line);
}
footer {
  justify-content: flex-end;
  border-top: 1px solid var(--line);
}
h1 {
  font-size: var(--text-l);
  margin: 0;
}
.presets,
label {
  background: var(--base);
  display: grid;
  padding: 16px 20px;
  gap: 4px;
}
.presets {
  border-bottom: 1px solid var(--line);
}
.presets .button {
  justify-content: flex-start;
  color: var(--text);
}
label {
  font-size: var(--text-m);
  color: var(--muted);
}
input {
  padding: 8px;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}
</style>
