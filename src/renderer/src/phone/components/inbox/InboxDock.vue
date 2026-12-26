<script setup lang="ts">
/** Der untere Rand einer Unterhaltung: antworten, solange eine Frage offen ist, sonst an einen Agenten schreiben. */
import { computed, ref } from 'vue'
import type { InboxMove } from '../../../../../shared/inbox-view'
import type { RemoteInboxChat } from '../../../../../shared/remote/inbox'
import { useConnection } from '../../composables/use-connection'
import { answerKey } from '../../composables/use-drafts'
import { usePhone } from '../../composables/use-phone'
import { useRemoteText } from '../../composables/use-remote-text'
import { answerMove, openQuestion, recipientOf } from '../../inbox/inbox-reply'
import ScreenDock from '../frame/ScreenDock.vue'
import StartDock from '../start/StartDock.vue'
import ContactChoice from './ContactChoice.vue'

const props = defineProps<{
  chat: RemoteInboxChat
  locked: boolean
  /** Die gewählte Möglichkeit der offenen Frage. */
  option: string
  move: (move: InboxMove) => Promise<boolean>
}>()
const t = useRemoteText()
const { online, device } = useConnection()
const { navigation, sessions } = usePhone()
const question = computed(() => openQuestion(props.chat))
const picked = ref('')
const to = computed(
  () => props.chat.contacts.find(({ address }) => address === picked.value) ?? recipientOf(props.chat)
)
/** Antwort und Nachricht haben je einen eigenen Entwurf. */
const draft = computed(() => (question.value ? answerKey(question.value.id) : props.chat.row.id))
const text = computed({
  get: () => sessions.draftOf(draft.value),
  set: (value) => sessions.drafts.set(draft.value, value)
})
const next = computed<InboxMove | undefined>(() => {
  const { id } = props.chat.row
  if (question.value)
    return answerMove(id, question.value, props.option === '' ? undefined : Number(props.option), text.value)
  const body = text.value.trim()
  return to.value && body ? { kind: 'send', chat: id, to: to.value.address, body } : undefined
})
const words = computed(() => {
  if (!question.value) return { label: t.value.placeholder, hint: t.value.placeholder }
  const { decision, options } = question.value.asks
  return {
    label: t.value.reply,
    hint: decision || props.option !== '' ? t.value.inbox.note : options.length ? t.value.ownAnswer : t.value.reply,
    ...(decision && { action: t.value.inbox.decide })
  }
})
async function submit(): Promise<void> {
  if (!next.value || props.locked) return
  const key = draft.value
  const sent = text.value
  if (await props.move(next.value)) sessions.clearDraft(key, sent)
}
</script>

<template>
  <StartDock
    v-if="!device.start"
    :model-value="''"
    :allowed="false"
    :ready="false"
    :starting="false"
    @device="navigation.toSettings"
  />
  <ScreenDock v-else-if="chat.row.archived">
    <p>{{ t.inbox.archived }}</p>
    <button
      type="button"
      class="button"
      :disabled="locked || !online"
      @click="move({ kind: 'archive', chat: chat.row.id, on: false })"
    >
      {{ t.inbox.reopen }}
    </button>
  </ScreenDock>
  <ScreenDock v-else-if="!question && !to">
    <p>{{ t.inbox.noAgent }}</p>
    <button type="button" class="button" @click="navigation.openAgents()">{{ t.agents.title }}</button>
  </ScreenDock>
  <StartDock
    v-else
    :key="draft"
    v-model="text"
    allowed
    rests
    :ready="!!next && online"
    :starting="locked"
    :label="words.label"
    :hint="words.hint"
    :action="words.action"
    @send="submit"
  >
    <template v-if="!question && to && chat.contacts.length > 1" #place>
      <ContactChoice :contacts="chat.contacts" :to="to" @pick="picked = $event" />
    </template>
  </StartDock>
</template>
