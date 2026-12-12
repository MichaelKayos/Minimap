<script setup lang="ts">
import { computed, ref } from 'vue'
import { authoredMessageKinds, type NewChatInput } from '../../../../shared/agent-inbox/chat-writes'
import { activationCount } from '../../agent-inbox/composer'
import { useMessages } from '../../composables/use-i18n'
import { useDialogsStore } from '../../stores/dialogs'
import { useInboxChatWrites } from '../../stores/inbox-chat-writes'
import { useInboxStore } from '../../stores/inbox'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import InboxReferenceChips from './InboxReferenceChips.vue'
import InboxReferencePicker from './InboxReferencePicker.vue'

const emit = defineEmits<{ close: []; created: [id: string] }>()
const t = useMessages()
const words = computed(() => t.value.inbox.chatWrites)
const inbox = useInboxStore()
const dialogs = useDialogsStore()
const writes = useInboxChatWrites()
const title = ref('')
const draft = ref<NewChatInput>({
  body: '',
  to: [],
  kind: 'question',
  expectsResponse: true,
  references: [],
  mode: 'addressed'
})
const count = computed(() => activationCount(draft.value.to, draft.value.expectsResponse, inbox.profiles))
const busy = ref(false)
const failed = ref(false)
const canSend = computed(() => !busy.value && !!draft.value.body.trim() && draft.value.to.length > 0)

async function send(): Promise<void> {
  if (!canSend.value) return
  const first = inbox.snapshot.threads.length === 0
  busy.value = true
  failed.value = false
  const result = await writes.create({ ...draft.value, title: title.value.trim() || undefined })
  busy.value = false
  if ('reason' in result) {
    failed.value = true
    return
  }
  emit('created', result.id)
  await offerIgnore(first)
}

async function offerIgnore(first: boolean): Promise<void> {
  if (!first || !(await writes.ignoreOffered())) return
  const confirmed = await dialogs.confirm({
    title: words.value.ignoreTitle,
    action: words.value.ignoreAction,
    body: words.value.ignoreBody,
    name: 'chat-ignore-question'
  })
  if (confirmed) await writes.ignore()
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
      <label class="field"
        ><span>{{ words.title }} <small>{{ words.optional }}</small></span>
        <input v-model="title" type="text" maxlength="1000" :placeholder="words.titleFromMessage" />
      </label>
      <fieldset class="field">
        <legend>{{ t.inbox.labels.participants }}</legend>
        <label v-for="profile in inbox.profiles" :key="profile.id" class="participant">
          <input
            v-model="draft.to"
            type="checkbox"
            :value="'agent:' + profile.id"
            :disabled="profile.activation === 'disabled'"
          />
          <span>{{ profile.name }}</span><small>{{ t.inbox.involvement[profile.activation] }}</small>
        </label>
      </fieldset>
      <div class="pair">
        <fieldset>
          <legend>{{ t.inbox.labels.mode }}</legend>
          <label><input v-model="draft.mode" type="radio" value="addressed" />{{ t.inbox.modes.addressed }}</label>
          <label><input v-model="draft.mode" type="radio" value="round" />{{ t.inbox.modes.round }}</label>
        </fieldset>
        <label class="field"
          >{{ words.kind }}
          <select v-model="draft.kind">
            <option v-for="kind in authoredMessageKinds" :key="kind" :value="kind">{{ t.inbox.kinds[kind] }}</option>
          </select>
        </label>
      </div>
      <label class="field">{{ words.message }}<textarea v-model="draft.body" rows="5" autofocus /></label>
      <label class="toggle"><input v-model="draft.expectsResponse" type="checkbox" />{{ words.expects }}</label>
      <div class="field">
        <span>{{ words.references }} <small>{{ words.optional }}</small></span>
        <InboxReferencePicker v-model="draft.references" inline />
        <div v-if="draft.references.length" class="chips control-row">
          <InboxReferenceChips v-model="draft.references" />
        </div>
      </div>
      <p v-if="failed" role="status">{{ words.failed }}</p>
      <div class="actions control-row">
        <span class="activation">{{
          draft.mode === 'round' ? words.roundActivation(count) : words.activation(count)
        }}</span>
        <button type="button" class="button" :disabled="busy" @click="emit('close')">
          {{ t.sessionDialogs.cancel }}
        </button>
        <button type="submit" class="button primary" :disabled="!canSend">{{ words.send }}</button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.new-inbox-chat {
  width: min(520px, calc(100vw - 24px));
}
.chat-form {
  display: grid;
  gap: 12px;
  padding: 14px;
}
.field {
  display: grid;
  gap: 6px;
  min-width: 0;
}
fieldset {
  margin: 0;
  padding: 4px 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
}
legend {
  color: var(--muted);
}
small,
.activation {
  color: var(--muted);
}
.participant,
.toggle,
fieldset label {
  display: flex;
  align-items: center;
  gap: 8px;
}
.participant small {
  margin-inline-start: auto;
}
.pair {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.pair .field {
  flex: 1;
}
.activation {
  margin-inline-end: auto;
}
p {
  margin: 0;
}
</style>
