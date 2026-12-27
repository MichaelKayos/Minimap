<script setup lang="ts">
import InboxContinuation from './InboxContinuation.vue'
import InboxPriority from './InboxPriority.vue'
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { authoredMessageKinds, type NewChatInput } from '../../../../shared/agent-inbox/chat-writes'
import { useMessages } from '../../composables/use-i18n'
import { useInboxNewChat } from '../../composables/use-inbox-new-chat'
import { kindPatch } from '../../agent-inbox/composer'
import { useDialogsStore } from '../../stores/dialogs'
import { useInboxChatWrites } from '../../stores/inbox-chat-writes'
import { useInboxStore } from '../../stores/inbox'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import InboxReferenceChips from './InboxReferenceChips.vue'
import InboxReferencePicker from './InboxReferencePicker.vue'

import { useInboxDraftStore } from '../../stores/inbox-drafts'
import InboxAgentMark from './InboxAgentMark.vue'
import InboxActivation from './InboxActivation.vue'
const props = defineProps<{ assignment?: boolean; recipient?: string | undefined }>()
const store = useInboxDraftStore()
const slot = props.recipient ? 'new:' + props.recipient : props.assignment ? 'new:assignment' : 'new'

const query = ref('')
const key = ref(crypto.randomUUID().toString())
const ready = ref(false)
const filtered = computed(() =>
  inbox.recipients.filter((profile) =>
    [profile.id, profile.name].some((value) => value.toLowerCase().includes(query.value.toLowerCase()))
  )
)
const selection = computed(() => draft.value.to.length)
const emit = defineEmits<{ close: []; created: [id: string] }>()
const t = useMessages()
const words = computed(() => t.value.inbox.chatWrites)
const inbox = useInboxStore()
const dialogs = useDialogsStore()
const writes = useInboxChatWrites()
const title = ref('')
const draft = ref<NewChatInput>({
  body: '',
  to: props.recipient ? [props.recipient] : [],
  kind: props.assignment ? 'assignment' : 'question',
  expectsResponse: true,
  references: [],
  mode: 'addressed'
})
const kind = computed({
  get: () => draft.value.kind,
  set: (value: NewChatInput['kind']) => void Object.assign(draft.value, kindPatch(value))
})
const { busy, failed, canSend, send } = useInboxNewChat(
  { draft: () => draft.value, key: () => key.value, title: () => title.value, ready: () => ready.value },
  {
    first: () => inbox.snapshot.threads.length === 0,
    saveDraft: () => store.save(slot),
    clearDraft: () => store.clear(slot),
    create: (input) => writes.create(input),
    created: (id) => emit('created', id),
    ignoreOffered: () => writes.ignoreOffered(),
    confirm: (question) => dialogs.confirm(question),
    ignore: () => writes.ignore()
  }
)

onMounted(async () => {
  const existing = await store.load(slot)
  if (existing) {
    const { title: savedTitle, mode, ...data } = existing
    key.value = data.idempotencyKey ?? key.value
    title.value = savedTitle ?? ''
    draft.value = { ...draft.value, ...data, mode: mode ?? 'addressed' }
  }
  ready.value = true
})
watch(
  [draft, title],
  () => {
    if (!ready.value || busy.value) return
    key.value = crypto.randomUUID()
    const value = draft.value
    store.set(slot, {
      ...value,
      idempotencyKey: key.value,
      references: [...value.references],
      to: [...value.to],
      title: title.value
    })
  },
  { deep: true, flush: 'sync' }
)
onBeforeUnmount(() => {
  if (!busy.value) void store.save(slot)
})

function shortcut(event: KeyboardEvent) {
  if (event.isComposing || (!event.metaKey && !event.ctrlKey)) return
  event.preventDefault()
  if (!event.repeat) void send()
}
</script>

<template>
  <ModalDialog
    class="modal-dialog new-inbox-chat"
    :busy="busy"
    aria-labelledby="new-inbox-chat-title"
    return-focus
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="new-inbox-chat-title">{{ t.inbox.newChat }}</h1>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <form class="chat-form" @submit.prevent="send">
      <div class="body">
        <label class="field"
          ><strong>{{ words.message }}</strong>
          <textarea v-model="draft.body" rows="6" autofocus :disabled="busy" @keydown.enter="shortcut" />
        </label>
        <fieldset class="people">
          <legend>{{ t.inbox.labels.participants }}</legend>
          <span class="selected-count" aria-live="polite">{{ words.count(selection) }}</span>
          <input
            v-if="inbox.recipients.length > 6"
            v-model="query"
            type="search"
            :aria-label="words.searchAgents"
            :placeholder="words.searchAgents"
          />
          <div class="participants">
            <label v-for="profile in filtered" :key="profile.id" class="participant">
              <input
                v-model="draft.to"
                type="checkbox"
                :value="'agent:' + profile.id"
                :disabled="busy || (profile.provider !== 'mailbox' && profile.activation === 'disabled')"
              />
              <span
                ><InboxAgentMark :id="profile.id" :mailbox="profile.provider === 'mailbox'" />{{ profile.name }}</span
              >
              <small>{{
                profile.provider === 'mailbox' ? t.inbox.view.mailbox : t.inbox.involvement[profile.activation]
              }}</small>
            </label>
            <p v-if="!filtered.length">{{ t.inbox.noMatches }}</p>
          </div>
        </fieldset>
        <div class="delivery-options">
          <label class="field"
            >{{ words.kind }}
            <select v-model="kind" :disabled="busy">
              <option v-for="kind in authoredMessageKinds" :key="kind" :value="kind">{{ t.inbox.kinds[kind] }}</option>
            </select>
          </label>
          <fieldset :disabled="busy">
            <legend>{{ t.inbox.labels.mode }}</legend>
            <div class="choice">
              <label><input v-model="draft.mode" type="radio" value="addressed" />{{ t.inbox.modes.addressed }}</label>
              <label><input v-model="draft.mode" type="radio" value="round" />{{ t.inbox.modes.round }}</label>
            </div>
          </fieldset>
          <label class="toggle"
            ><input v-model="draft.expectsResponse" type="checkbox" :disabled="busy" />{{ words.expects }}</label
          >
        </div>
        <InboxContinuation
          v-if="draft.expectsResponse && (draft.kind === 'assignment' || draft.kind === 'handoff')"
          v-model="draft.continuation"
        />
        <InboxPriority v-model="draft.priority" />
        <details>
          <summary>{{ words.more }}</summary>
          <label class="field"
            ><span>{{ words.title }} <small>{{ words.optional }}</small></span>
            <input
              v-model="title"
              type="text"
              maxlength="1000"
              :disabled="busy"
              :placeholder="words.titleFromMessage"
            />
          </label>
          <div class="field">
            <span>{{ words.references }} <small>{{ words.optional }}</small></span>
            <div class="reference-row">
              <InboxReferencePicker v-model="draft.references" inline />
              <div v-if="draft.references.length" class="chips control-row">
                <InboxReferenceChips v-model="draft.references" />
              </div>
            </div>
          </div>
        </details>
        <p v-if="failed" role="status">{{ words.failed }}</p>
      </div>
      <footer class="actions control-row">
        <InboxActivation :to="draft.to" :expects="draft.expectsResponse" />
        <button class="button" type="button" :disabled="busy" @click="emit('close')">
          {{ t.sessionDialogs.cancel }}
        </button>
        <button class="button primary" :disabled="!canSend" type="submit">
          {{ selection > 1 ? words.sendMany(selection) : words.send }}
        </button>
      </footer>
    </form>
  </ModalDialog>
</template>
<style scoped>
.new-inbox-chat {
  width: min(640px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  overflow: hidden;
  container-type: inline-size;
}
.new-inbox-chat[open],
.chat-form {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
  overflow: auto;
  background: var(--base);
  padding: 20px;
  overscroll-behavior: contain;
}
.body > * {
  flex: none;
}
.dialog-heading,
footer {
  padding: 14px 20px;
  flex: none;
}
footer {
  border-top: 1px solid var(--line);
  justify-content: flex-end;
}
.field {
  display: grid;
  gap: 6px;
  min-width: 0;
}
fieldset,
legend {
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}
legend,
.selected-count,
small,
summary,
.delivery-options .field {
  font-size: var(--text-m);
  color: var(--muted);
}
.people {
  position: relative;
}
.selected-count {
  position: absolute;
  right: 0;
  top: -18px;
}
.people input[type='search'] {
  width: 100%;
  margin-top: 8px;
}
.participants {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-content: start;
  margin-top: 8px;
  gap: 2px;
  max-height: min(160px, 24vh);
  overflow: auto;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  padding: 4px;
  background: var(--inset);
}
.participant,
.choice,
.choice label,
.toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
}
.participant {
  padding: 0 8px;
  overflow-wrap: anywhere;
  cursor: pointer;
  border-radius: var(--radius-s);
}
.participant small {
  margin-left: auto;
  text-align: right;
}
.participant:hover {
  background: var(--hover);
}
.participant:has(:checked) {
  background: var(--selected);
}
.participant:has(:disabled) {
  color: var(--muted);
}
.delivery-options {
  display: grid;
  align-items: end;
  grid-template-columns: 1fr 1.3fr auto;
  gap: 12px;
}
textarea,
input[type='text'],
input[type='search'],
select {
  min-width: 0;
  max-width: 100%;
  color: var(--text);
  background-color: var(--inset);
  padding-block: 8px;
  padding-inline-start: 10px;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  font: inherit;
}
textarea {
  resize: vertical;
  min-height: 100px;
  height: clamp(112px, 18vh, 180px);
  line-height: 1.55;
}
details {
  border-top: 1px solid var(--line);
  padding-top: 12px;
}
summary {
  cursor: pointer;
  font-weight: 600;
}
details .field {
  margin-top: 12px;
}
.reference-row {
  display: flex;
  height: 36px;
  align-items: center;
  gap: 6px;
}
.reference-row :deep(.reference-picker) {
  flex: 1;
}
.chips {
  flex-wrap: nowrap;
  gap: 6px;
  min-width: 0;
  max-width: 60%;
  white-space: nowrap;
  overflow-x: auto;
}
@container (max-width:580px) {
  .participants,
  .delivery-options {
    grid-template-columns: minmax(0, 1fr);
  }
  .body {
    padding: 14px;
  }
}
</style>
