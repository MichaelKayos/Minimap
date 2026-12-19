<script setup lang="ts">
/**
 * Die Liste „Kontakte“ auf der Inbox-Seite (V10, Ticket 06), gebaut wie das Agentenverzeichnis (`InboxDirectory.vue`):
 * Suche, Auswahl der Art, Tabelle aus `InboxDataTable`. Personen und Agenten mit Initialen, Rolle, verbundenem Agenten
 * und Zustand als Wort (*fehlerhaft*, *verwaist*, *doppelt*); der eigene Kontakt trägt „Ich“. Ohne Ich-Kontakt steht
 * „Als Kontakt im Projekt anlegen“ neben „Kontakt anlegen“, bei passendem Kontakt
 * „Das bin ich“. Leer: nur die zwei Aktionen.
 */
import { computed, ref, useTemplateRef } from 'vue'
import type { AgentProfile } from '@src/shared/agent-profiles/model'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useInboxSearchKey } from '@src/renderer/src/composables/use-inbox-search-key'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import InboxDataTable from '@src/renderer/src/components/agent-inbox/InboxDataTable.vue'
import ContactMark from './ContactMark.vue'
import { matches, ordered, problemOf, type Contact, type ContactEntry, type ContactKind } from './kontakte'
import { useContactWords } from './texte'

const props = defineProps<{
  entries: ContactEntry[]
  profiles: AgentProfile[]
  /** Die ID des Ich-Kontakts auf diesem Rechner, sonst `null`. */
  self: string | null
  /** Ohne Ich-Kontakt: ein vorhandener Kontakt mit ID oder E-Mail des Profils (V9); dann „Das bin ich“. */
  match?: Contact | undefined
  /** Ein Suchtext zum Start, etwa aus einem Sprung. */
  initialQuery?: string
}>()
const emit = defineEmits<{ open: [id: string]; create: []; addMe: []; isMe: [id: string] }>()
const t = useMessages()
const words = useContactWords()
const query = ref(props.initialQuery ?? '')
const kind = ref<ContactKind | ''>('')
const searchField = useTemplateRef('searchField')
const searchKey = useInboxSearchKey(searchField)

const profileIds = computed(() => new Set(props.profiles.map(({ id }) => id)))
const rows = computed(() =>
  ordered(props.entries, props.self).map((entry) => ({
    entry,
    contact: entry.contact,
    problem: problemOf(entry, props.entries, profileIds.value),
    agent: props.profiles.find(({ id }) => id === entry.contact.agent)?.name ?? entry.contact.agent
  }))
)
const visible = computed(() =>
  rows.value.filter(({ contact }) => (!kind.value || contact.kind === kind.value) && matches(contact, query.value))
)
</script>

<template>
  <div class="contact-list">
    <div v-if="!entries.length" class="empty">
      <button class="button" :class="{ primary: self }" type="button" @click="emit('create')">
        <AppIcon name="plus" />{{ words.newContact }}
      </button>
      <button v-if="!self" class="button primary" type="button" @click="emit('addMe')">{{ words.addMe }}</button>
    </div>
    <template v-else>
      <div class="control-row controls">
        <span class="search-field">
          <input
            ref="searchField"
            v-model="query"
            type="search"
            :aria-label="words.search"
            :placeholder="words.search"
            :aria-keyshortcuts="searchKey.shortcuts"
          />
          <kbd v-if="!query" class="key-hint field-key" aria-hidden="true">{{ searchKey.label }}</kbd>
        </span>
        <select v-model="kind" :aria-label="words.columns.contact">
          <option value="">{{ words.allKinds }}</option>
          <option value="person">{{ words.kinds.person }}</option>
          <option value="agent">{{ words.kinds.agent }}</option>
        </select>
        <button class="button" type="button" @click="emit('create')">
          <AppIcon name="plus" />{{ words.newContact }}
        </button>
        <button v-if="!self && match" class="button quiet" type="button" @click="emit('isMe', match.id)">
          {{ words.profile.isMe }} · {{ match.name }}
        </button>
        <button v-else-if="!self" class="button quiet" type="button" @click="emit('addMe')">{{ words.addMe }}</button>
      </div>
      <InboxDataTable>
        <thead>
          <tr>
            <th>{{ words.columns.contact }}</th>
            <th>{{ words.form.kind }}</th>
            <th>{{ words.columns.agent }}</th>
            <th>{{ words.columns.state }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in visible" :key="row.contact.id" :data-contact="row.contact.id">
            <td>
              <button type="button" class="name" @click="emit('open', row.contact.id)">
                <ContactMark :id="row.contact.id" :name="row.contact.name" :kind="row.contact.kind" /><span
                  class="truncate"
                  >{{ row.contact.name }}</span
                ><span v-if="row.contact.id === self" class="me">{{ words.me }}</span>
              </button>
              <small>{{ row.entry.fault ? words.faults[row.entry.fault] : row.contact.role }}</small>
            </td>
            <td>{{ words.kinds[row.contact.kind] }}</td>
            <td>{{ row.agent ?? '–' }}</td>
            <td>
              <span v-if="row.problem" class="state" :data-state="row.problem">{{ words.problems[row.problem] }}</span>
            </td>
          </tr>
        </tbody>
      </InboxDataTable>
      <p v-if="!visible.length" class="no-matches">{{ t.inbox.noMatches }}</p>
    </template>
  </div>
</template>

<style scoped>
.contact-list {
  overflow: auto;
  flex: 1;
  padding: 20px var(--page-inline);
}

.empty {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding: 48px 0;
}

input,
select {
  min-width: 0;
  max-width: 100%;
  font: inherit;
  padding-block: 8px;
  color: var(--text);
  background-color: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}

.search-field {
  flex: 1 1 152px;
  max-width: min(100%, 260px);
}

input[type='search'] {
  width: 100%;
  padding-right: 64px;
}

.name {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  font-weight: 600;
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

/* Ein Zustand ist ein Wort; der Punkt davor ist das zweite Zeichen, rot nur bei unlesbarer Datei. */
.state {
  color: var(--muted);
  font-weight: 600;
}

.state::before {
  display: inline-block;
  width: 6px;
  height: 6px;
  content: '';
  margin-right: 5px;
  border: 1px solid currentColor;
  border-radius: var(--radius-round);
}

.state[data-state='faulty'] {
  color: var(--red);
}

.no-matches {
  color: var(--muted);
}

@container inbox (max-width:900px) {
  .controls {
    gap: 6px;
    font-size: var(--text-m);
  }
  .controls .button {
    padding-inline: 7px;
    font-size: inherit;
  }
}

@container inbox (max-width:560px) {
  .contact-list {
    padding: 12px;
  }
}
</style>
