<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { authoredMessageKinds, type ChatDraft } from '../../../../shared/agent-inbox/chat-writes'
import { activationCount, activeRecipients } from '../../agent-inbox/composer'
import { INBOX_OWNER, nameOf, type InboxThread } from '../../agent-inbox/threads'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useInboxChatWrites } from '../../stores/inbox-chat-writes'
import { useInboxDraftStore } from '../../stores/inbox-drafts'
import { useInboxStore } from '../../stores/inbox'
import AppIcon from '../ui/AppIcon.vue'
import InboxReferenceChips from './InboxReferenceChips.vue'
import InboxReferencePicker from './InboxReferencePicker.vue'

const props = defineProps<{ thread: InboxThread }>()
const t = useMessages()
const words = computed(() => t.value.inbox.chatWrites)
const inbox = useInboxStore()
const store = useInboxDraftStore()
const writes = useInboxChatWrites()
const selecting = ref(false)
const busy = ref(false)
const failed = ref(false)
const all = computed(() => activeRecipients(props.thread, inbox.profiles))
const options = computed(() => [
  ...all.value,
  ...props.thread.participants.filter((id) => id.startsWith('human:') && id !== INBOX_OWNER)
])
const draft = computed<ChatDraft>(
  () =>
    store.values.get(props.thread.id) ?? {
      body: '',
      to: all.value.slice(0, 1),
      kind: 'message',
      expectsResponse: true,
      references: []
    }
)
const receivers = computed(() =>
  draft.value.round ? all.value : draft.value.to.filter((id) => options.value.includes(id))
)
const activation = computed(() => activationCount(receivers.value, draft.value.expectsResponse, inbox.profiles))
const canSend = computed(() => !busy.value && !!draft.value.body.trim() && receivers.value.length > 0)

const name = (id: string) => nameOf(id, inbox.profiles, t.value.inbox.owner)
const shortcut = computed(() => (api.host.id === 'darwin' ? words.value.shortcut.mac : words.value.shortcut.other))
const placeholder = computed(() =>
  words.value.toPlaceholder(
    draft.value.round ? words.value.allPlaceholder : receivers.value.map(name).join(', ') || '…'
  )
)

function patch(change: Partial<ChatDraft>): void {
  store.set(props.thread.id, { ...draft.value, ...change })
}

const body = computed({ get: () => draft.value.body, set: (value) => patch({ body: value }) })
const kind = computed({ get: () => draft.value.kind, set: (value) => patch({ kind: value }) })
const expects = computed({ get: () => draft.value.expectsResponse, set: (value) => patch({ expectsResponse: value }) })

function removeRecipient(id: string): void {
  patch({ to: receivers.value.filter((entry) => entry !== id), round: false })
}

function addRecipient(id: string): void {
  patch({ to: Array.from(new Set([...receivers.value, id])), round: false })
  selecting.value = false
}

function startRound(): void {
  patch({ round: true, to: all.value })
  selecting.value = false
}

async function send(): Promise<void> {
  if (!canSend.value) return
  const threadId = props.thread.id
  busy.value = true
  failed.value = false
  const result = await writes.send({ ...draft.value, to: receivers.value, threadId })
  if ('reason' in result) failed.value = true
  else await store.clear(threadId)
  busy.value = false
}

async function saveDraft(): Promise<void> {
  if (!busy.value && !(await store.save(props.thread.id))) failed.value = true
}

onMounted(() => void store.load(props.thread.id))
onBeforeUnmount(() => void saveDraft())

function shortcutSend(event: KeyboardEvent): void {
  if (event.isComposing || (!event.ctrlKey && !event.metaKey)) return
  event.preventDefault()
  void send()
}
</script>

<template>
  <form class="composer" @submit.prevent="send" @keydown.enter="shortcutSend">
    <div class="to-row">
      <span class="caption">{{ words.to }}</span>
      <span v-if="draft.round" class="chip">
        {{ words.roundChip(receivers.length) }}
        <button type="button" :aria-label="words.removeRound" @click="patch({ round: false })">
          <AppIcon name="close" />
        </button>
      </span>
      <template v-else>
        <span v-for="id in receivers" :key="id" class="chip">
          {{ name(id) }}
          <button type="button" :aria-label="words.remove(name(id))" @click="removeRecipient(id)">
            <AppIcon name="close" />
          </button>
        </span>
      </template>
      <div class="add-recipient" @keydown.esc.stop="selecting = false">
        <button type="button" class="button" :aria-expanded="selecting" @click="selecting = !selecting">
          <AppIcon name="plus" />{{ words.recipient }}
        </button>
        <div v-if="selecting" class="recipient-menu">
          <button v-if="all.length" class="button quiet" type="button" @click="startRound">
            {{ words.allAgents }}
          </button>
          <button
            v-for="id in options.filter((entry) => !receivers.includes(entry))"
            :key="id"
            class="button quiet"
            type="button"
            @click="addRecipient(id)"
          >
            {{ name(id) }}
          </button>
        </div>
      </div>
      <InboxReferenceChips :model-value="draft.references" @update:model-value="patch({ references: $event })" />
    </div>
    <textarea
      v-model="body"
      :aria-label="words.message"
      :placeholder="placeholder"
      rows="2"
      :disabled="busy"
      @blur="saveDraft"
    />
    <div class="composer-foot">
      <select v-model="kind" :aria-label="words.kind">
        <option v-for="kind in authoredMessageKinds" :key="kind" :value="kind">{{ t.inbox.kinds[kind] }}</option>
      </select>
      <label><input v-model="expects" type="checkbox" />{{ words.expects }}</label>
      <InboxReferencePicker :model-value="draft.references" @update:model-value="patch({ references: $event })" />
      <span class="spacer"></span>
      <span class="activation">{{
        draft.round ? words.roundActivation(activation) : words.activation(activation)
      }}</span>
      <button class="button primary" :disabled="!canSend" type="submit">
        {{ words.send }} <kbd>{{ shortcut }}</kbd>
      </button>
    </div>
    <p v-if="failed" role="status">{{ words.failed }}</p>
  </form>
</template>

<style scoped>
.composer {
  display: grid;
  flex: none;
  gap: 8px;
  padding: 10px var(--page-inline) 12px;
  border-top: 1px solid var(--line);
  background: var(--surface);
}
.to-row,
.composer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.caption,
.activation,
label {
  color: var(--muted);
  font-size: 12px;
}
label,
.chip {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}
.chip {
  padding-inline: 8px 4px;
  border: 1px solid var(--line);
  border-radius: 999px;
}
.chip button {
  display: grid;
  place-items: center;
  padding: 2px;
}
.chip svg {
  width: 12px;
  height: 12px;
}
.spacer {
  flex: 1;
}
textarea {
  min-width: 0;
  resize: vertical;
}
p {
  margin: 0;
}
.add-recipient {
  position: relative;
}
.recipient-menu {
  position: absolute;
  z-index: 3;
  inset-block-end: 100%;
  inset-inline-start: 0;
  display: grid;
  width: max-content;
  min-width: 145px;
  padding: 4px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
}
</style>
