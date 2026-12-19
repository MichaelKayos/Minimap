<script setup lang="ts">
/**
 * Die Kontaktkarte (V10, Ticket 06), gebaut wie das Agentenprofil (`InboxAgentDetail.vue`): Name mit Initialen, Art
 * und Adresse, Zustand als Wort, Rolle, E-Mail, verbundener Agent, wer mit einem Agenten verbunden ist, die Datei und
 * der Profiltext als Markdown. Aktionen: Löschen, Im Editor öffnen, Bearbeiten, Neue Unterhaltung; „Agentenprofil
 * öffnen“ steht beim Agenten. Eine unlesbare Datei bietet nur Editor und Löschen.
 */
import { computed } from 'vue'
import type { AgentProfile } from '@src/shared/agent-profiles/model'
import { currentLanguage, useMessages } from '@src/renderer/src/composables/use-i18n'
import { renderMessageMarkdown } from '@src/renderer/src/preview/markdown'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import MarkdownView from '@src/renderer/src/components/preview/MarkdownView.vue'
import ContactMark from './ContactMark.vue'
import { addressOf, contactPath, type Contact, type ContactEntry, type ContactProblem } from './kontakte'
import { useContactWords } from './texte'

const props = defineProps<{
  entry: ContactEntry
  problem: ContactProblem | undefined
  profiles: AgentProfile[]
  self: string | null
  /** Bei einem Agentenkontakt die Personen, die ihn nennen; bei einer Person ihr Agentenkontakt. */
  connected: Contact[]
}>()
const emit = defineEmits<{
  close: []
  edit: []
  openFile: []
  remove: []
  openAgent: [id: string]
  open: [id: string]
  write: [address: string]
}>()
const t = useMessages()
const words = useContactWords()
const contact = computed(() => props.entry.contact)
const agent = computed(() => props.profiles.find(({ id }) => id === contact.value.agent))
const html = computed(() =>
  contact.value.body ? renderMessageMarkdown(contact.value.body, currentLanguage()) : undefined
)
const readable = computed(() => !props.entry.fault)
</script>

<template>
  <ModalDialog class="modal-dialog contact-card" aria-labelledby="contact-title" return-focus @close="emit('close')">
    <header class="dialog-heading">
      <h1 id="contact-title">
        <ContactMark :id="contact.id" :name="contact.name" :kind="contact.kind" /><span>{{ contact.name }}</span
        ><span v-if="contact.id === self" class="me">{{ words.me }}</span>
      </h1>
      <button class="button quiet close" :aria-label="t.inboxProfile.close" @click="emit('close')">
        <AppIcon name="close" />
      </button>
    </header>
    <section>
      <p class="meta">
        {{ words.kinds[contact.kind] }}<template v-if="readable"> · {{ addressOf(contact) }}</template>
        <template v-if="problem">
          · <span class="state" :data-state="problem">{{ words.problems[problem] }}</span></template
        >
      </p>
      <p v-if="entry.fault" class="fault">{{ words.faults[entry.fault] }}</p>
      <MarkdownView v-if="html" :context="{ profile: 'inbox' }" class="body" :html="html" />
      <dl>
        <template v-if="contact.role">
          <dt>{{ words.columns.role }}</dt>
          <dd>{{ contact.role }}</dd>
        </template>
        <template v-if="contact.email">
          <dt>{{ words.card.email }}</dt>
          <dd>{{ contact.email }}</dd>
        </template>
        <template v-if="contact.agent">
          <dt>{{ words.card.agent }}</dt>
          <dd class="agent">
            {{ agent?.name ?? contact.agent }}
            <span v-if="!agent" class="state" data-state="orphaned">{{ words.problems.orphaned }}</span>
            <button v-else class="button quiet small" type="button" @click="emit('openAgent', agent.id)">
              {{ words.card.openAgent }}
            </button>
          </dd>
        </template>
        <template v-if="connected.length">
          <dt>{{ words.card.connected }}</dt>
          <dd class="links">
            <button
              v-for="other in connected"
              :key="other.id"
              type="button"
              class="button quiet small"
              @click="emit('open', other.id)"
            >
              <ContactMark :id="other.id" :name="other.name" :kind="other.kind" />{{ other.name }}
            </button>
          </dd>
        </template>
        <dt>{{ words.card.file }}</dt>
        <dd class="path">{{ contactPath(contact.id) }}</dd>
      </dl>
    </section>
    <footer class="actions">
      <button class="button quiet remove" type="button" @click="emit('remove')">{{ words.card.delete }}</button>
      <button class="button" type="button" @click="emit('openFile')">{{ words.card.openInEditor }}</button>
      <button v-if="readable" class="button" type="button" @click="emit('edit')">{{ t.inboxProfile.edit }}</button>
      <button
        v-if="readable"
        class="button primary"
        type="button"
        :disabled="contact.id === self || problem === 'orphaned'"
        @click="emit('write', addressOf(contact))"
      >
        {{ t.inbox.newChat }}
      </button>
    </footer>
  </ModalDialog>
</template>

<style scoped>
.contact-card {
  width: min(520px, calc(100vw - 24px));
  overflow-wrap: anywhere;
}

h1 {
  display: flex;
  align-items: center;
  min-width: 0;
}

.me {
  flex: none;
  margin-inline-start: 8px;
  padding: 0 6px;
  color: var(--muted);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
  font-size: var(--text-s);
  font-weight: 600;
}

section {
  padding: 16px;
  overflow: auto;
  background: var(--base);
}

.meta,
.fault,
dt {
  color: var(--muted);
}

.meta {
  margin: 0 0 12px;
}

.state {
  font-weight: 600;
}

.state[data-state='faulty'] {
  color: var(--red);
}

.body {
  margin-bottom: 16px;
}

.body :deep(p) {
  margin: 0 0 6px;
}

dl {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 10px 20px;
  margin: 0;
}

dd {
  margin: 0;
}

.agent {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
}

.links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.links .button {
  padding-inline: 4px;
}

.path {
  font-family: var(--mono);
  font-size: var(--text-s);
}

/* Löschen steht abseits der übrigen Aktionen. */
.remove {
  margin-inline-end: auto;
}
</style>
