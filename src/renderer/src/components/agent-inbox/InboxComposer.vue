<script setup lang="ts">
import InboxContinuation from './InboxContinuation.vue'
import InboxPriority from './InboxPriority.vue'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, nextTick } from 'vue'
import { authoredMessageKinds } from '../../../../shared/agent-inbox/chat-writes'
import { nameOf, type InboxThread } from '../../agent-inbox/threads'
import { kindPatch } from '../../agent-inbox/composer'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useInboxComposer } from '../../composables/use-inbox-composer'
import { useInboxChatWrites } from '../../stores/inbox-chat-writes'
import { useInboxDraftStore } from '../../stores/inbox-drafts'
import { useInboxStore } from '../../stores/inbox'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import { useInboxPopover } from '../../composables/use-inbox-popover'
import InboxActivation from './InboxActivation.vue'
import AppIcon from '../ui/AppIcon.vue'
import InboxArtifact from './InboxArtifact.vue'
import InboxReferenceChips from './InboxReferenceChips.vue'
import InboxReferencePicker from './InboxReferencePicker.vue'

const props = defineProps<{ thread: InboxThread }>()
const t = useMessages()
const words = computed(() => t.value.inbox.chatWrites)
const inbox = useInboxStore()
const store = useInboxDraftStore()
const writes = useInboxChatWrites()
const { panel, id: pickerId, triggerStyle, panelStyle, move, escape, opened, close } = useInboxPopover('top')
const editor = useTemplateRef('editor')
const advanced = ref(false)
const expanded = ref(false)
const mention = ref<number>()
const emit = defineEmits<{ jump: [id: string] }>()
const { busy, failed, all, options, draft, receivers, canSend, patch, removeRecipient, send, saveDraft, ...composer } =
  useInboxComposer(
    () => props.thread,
    () => inbox.recipients,
    {
      get: (threadId) => store.values.get(threadId),
      set: (threadId, value) => store.set(threadId, value),
      save: (threadId) => store.save(threadId),
      clear: (threadId) => store.clear(threadId),
      send: (input) => writes.send(input)
    }
  )
const quote = computed(() => props.thread.messages.find((m) => m.id === draft.value.replyTo))

const name = (id: string) => nameOf(id, inbox.recipients, t.value.inbox.owner)
const shortcut = computed(() => (api.host.id === 'darwin' ? words.value.shortcut.mac : words.value.shortcut.other))
const placeholder = computed(() =>
  words.value.toPlaceholder(
    draft.value.round ? words.value.allPlaceholder : receivers.value.map(name).join(', ') || '…'
  )
)

const continuation = computed({ get: () => draft.value.continuation, set: (value) => patch({ continuation: value }) })
const priority = computed({ get: () => draft.value.priority, set: (value) => patch({ priority: value }) })
const body = computed({ get: () => draft.value.body, set: (value) => patch({ body: value }) })
const kind = computed({ get: () => draft.value.kind, set: (value) => patch(kindPatch(value)) })
const expects = computed({ get: () => draft.value.expectsResponse, set: (value) => patch({ expectsResponse: value }) })

async function addRecipient(id: string) {
  const caret = composer.addRecipient(id, mention.value)
  close()
  await nextTick()
  editor.value?.focus({ preventScroll: true })
  if (caret !== undefined) editor.value?.setSelectionRange(caret, caret)
}

function startMention(event: Event) {
  const el = editor.value
  if (!el || !(event instanceof InputEvent) || event.isComposing || event.data !== '@') return
  mention.value = el.selectionStart - 1
  panel.value?.showPopover()
}

async function reply(message: InboxMessage, forward = false) {
  composer.reply(message, forward)
  await nextTick()
  editor.value?.focus()
}
defineExpose({ reply })

function startRound(): void {
  composer.startRound()
  close()
}

onMounted(() => void store.load(props.thread.id))
onBeforeUnmount(() => void saveDraft())

function shortcutSend(event: KeyboardEvent): void {
  if (event.isComposing || (!event.ctrlKey && !event.metaKey)) return
  event.preventDefault()
  // Eine gehaltene Taste wiederholt sonst ein gescheitertes Senden.
  if (!event.repeat) void send()
}
const choices = computed(() =>
  options.value.filter((entry) => mention.value !== undefined || !receivers.value.includes(entry))
)
const showKind = computed(() => advanced.value || kind.value !== 'message')
const showContinuation = computed(
  () => props.thread.schemaVersion === 2 && expects.value && (kind.value === 'assignment' || kind.value === 'handoff')
)
const showExpectation = computed(() => advanced.value || expects.value)
const expansionLabel = computed(() => (expanded.value ? words.value.collapse : words.value.expand))
const sendLabel = computed(() =>
  receivers.value.length > 1 ? words.value.sendMany(receivers.value.length) : words.value.send
)
</script>

<template>
  <form class="composer" @submit.prevent="send" @keydown.enter="shortcutSend">
    <div v-if="quote" class="quote control-row">
      <button class="button quiet truncate" type="button" @click="emit('jump', quote.id)">
        ↪ {{ name(quote.from) }} · {{ quote.body.slice(0, 90) }}
      </button>
      <button class="button quiet" type="button" :aria-label="words.clearQuote" @click="patch({ replyTo: undefined })">
        <AppIcon name="close" />
      </button>
    </div>
    <div class="to-row control-row">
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
      <div class="add-recipient" @keydown.esc="escape">
        <button
          type="button"
          class="button"
          ref="trigger"
          :popovertarget="pickerId"
          :style="triggerStyle"
          @click="mention = undefined"
        >
          <AppIcon name="plus" />{{ words.recipient }}
        </button>
        <div
          ref="panel"
          :id="pickerId"
          class="recipient-menu"
          :style="panelStyle"
          popover="auto"
          @toggle="opened"
          @keydown.down="move"
          @keydown.up="move"
        >
          <button v-if="all.length" class="button quiet" type="button" @click="startRound">
            {{ words.allAgents }}
          </button>
          <button v-for="id in choices" :key="id" class="button quiet" type="button" @click="addRecipient(id)">
            {{ name(id) }}
          </button>
        </div>
      </div>
      <InboxReferenceChips :model-value="draft.references" @update:model-value="patch({ references: $event })" />
    </div>
    <textarea
      v-model="body"
      ref="editor"
      @input="startMention"
      :class="{ expanded }"
      :aria-label="words.message"
      :placeholder="placeholder"
      rows="2"
      :disabled="busy"
      @blur="saveDraft"
    />
    <div class="composer-foot control-row">
      <button
        class="button quiet"
        type="button"
        :aria-label="words.options"
        :aria-expanded="advanced"
        @click="advanced = !advanced"
      >
        <AppIcon name="more" />
      </button>
      <button v-if="advanced" class="button quiet" type="button" @click="expanded = !expanded">
        {{ expansionLabel }}
      </button>
      <select v-if="showKind" v-model="kind" :aria-label="words.kind">
        <option v-for="kind in authoredMessageKinds" :key="kind" :value="kind">{{ t.inbox.kinds[kind] }}</option>
      </select>
      <InboxContinuation v-if="showContinuation" v-model="continuation" />
      <InboxPriority v-model="priority" />
      <label v-if="showExpectation"><input v-model="expects" type="checkbox" />{{ words.expects }}</label>
      <InboxArtifact
        v-if="advanced"
        :thread-id="thread.id"
        @copied="patch({ references: [...draft.references, $event] })"
      />
      <InboxReferencePicker :model-value="draft.references" @update:model-value="patch({ references: $event })" />
      <span class="spacer"></span>
      <InboxActivation :to="receivers" :expects="draft.expectsResponse" :thread-id="thread.id" />
      <button class="button primary" :disabled="!canSend" type="submit">
        {{ sendLabel }} <kbd>{{ shortcut }}</kbd>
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
.caption,
label {
  color: var(--muted);
  font-size: var(--text-s);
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
  border-radius: var(--radius-round);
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
  width: 100%;
  field-sizing: content;
  min-height: 54px;
  max-height: 30vh;
  resize: vertical;
}
p {
  margin: 0;
}
.add-recipient {
  position: relative;
}
.recipient-menu {
  position: fixed;
  inset: auto;
  margin: 6px 0;
  max-height: calc(100% - 12px);
  max-width: calc(100vw - 20px);
  overflow: auto;
  overscroll-behavior: contain;
  color: var(--text);
  width: max-content;
  min-width: 145px;
  padding: 4px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
}
.recipient-menu:popover-open {
  display: grid;
}
.recipient-menu button {
  justify-content: flex-start;
  white-space: normal;
  overflow-wrap: anywhere;
}
textarea.expanded {
  min-height: 30vh;
  max-height: 50vh;
}
.quote button:first-child {
  max-width: calc(100% - 48px);
}
.composer-foot {
  flex-wrap: wrap;
}
@container inbox (max-width:560px) {
  .composer {
    padding: 8px 12px;
    gap: 6px;
    max-height: min(45vh, 360px);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  textarea:not(.expanded) {
    min-height: 38px;
    max-height: 16vh;
  }
  .composer-foot {
    gap: 4px;
  }

  kbd {
    display: none;
  }
}
</style>
