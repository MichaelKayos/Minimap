<script setup lang="ts">
/** Das Eingabefeld unter der Inbox: Die erste Nachricht an einen Agenten beginnt eine Unterhaltung. */
import { computed, ref } from 'vue'
import { Folder } from '@lucide/vue'
import type { InboxProblem } from '../../api/inbox'
import { useConnection } from '../../composables/use-connection'
import { useInboxOrder } from '../../composables/use-inbox-order'
import { usePhone } from '../../composables/use-phone'
import { useRemoteText } from '../../composables/use-remote-text'
import ComposerChoice from '../composer/ComposerChoice.vue'
import ScreenNotice from '../frame/ScreenNotice.vue'
import StartDock from '../start/StartDock.vue'
import ContactChoice from './ContactChoice.vue'

/** Unter dieser Kennung steht der nicht abgeschickte Text. */
const DRAFT = 'inbox'
const t = useRemoteText()
const { online } = useConnection()
const { navigation, inbox, sessions, project: filter } = usePhone()
const { act, acting } = useInboxOrder()
const problem = ref<InboxProblem>()
const projects = computed(() => (inbox.list.value?.projects ?? []).filter(({ contacts }) => contacts?.length))
const picked = ref({ project: '', to: '' })
const project = computed(
  () =>
    projects.value.find(({ id }) => id === picked.value.project) ??
    projects.value.find(({ name }) => name === filter.value) ??
    projects.value[0]
)
const contacts = computed(() => project.value?.contacts ?? [])
const to = computed(() => contacts.value.find(({ address }) => address === picked.value.to) ?? contacts.value[0])
const text = computed({ get: () => sessions.draftOf(DRAFT), set: (value) => sessions.drafts.set(DRAFT, value) })
const ready = computed(() => online.value && !!text.value.trim())

async function submit(): Promise<void> {
  const target = project.value
  const agent = to.value
  if (!target || !agent || acting.value) return
  const sent = text.value
  const body = sent.trim()
  problem.value = undefined
  const { chat, reason } = await act({ kind: 'begin', to: agent.address, body }, target.id)
  problem.value = reason
  if (reason || !chat) return
  sessions.clearDraft(DRAFT, sent)
  void inbox.refresh()
  // Wer inzwischen woanders ist, findet sie in der Liste.
  const { tab, inbox: open } = navigation.route.value
  if (tab !== 'inbox' || open) return
  const [title = body] = body.split('\n')
  navigation.openInbox({ id: chat, title, agents: [agent.name], excerpt: title, project: target.name, quietMs: 0 })
}
</script>

<template>
  <template v-if="project && to">
    <ScreenNotice alert :text="problem && t.inbox.problem[problem]" />
    <StartDock v-model="text" allowed rests :ready="ready" :starting="acting" :hint="t.inbox.begin" @send="submit">
      <template #place>
        <ComposerChoice
          v-if="projects.length > 1"
          :label="t.project"
          :value="project.id"
          :shown="project.name"
          @pick="picked = { project: $event, to: '' }"
        >
          <template #icon><Folder aria-hidden="true" /></template>
          <option v-for="item in projects" :key="item.id" :value="item.id">{{ item.name }}</option>
        </ComposerChoice>
        <ContactChoice :contacts="contacts" :to="to" @pick="picked = { project: project.id, to: $event }" />
      </template>
    </StartDock>
  </template>
</template>
