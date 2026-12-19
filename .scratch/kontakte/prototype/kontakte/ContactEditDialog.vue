<script setup lang="ts">
/**
 * Kontakt anlegen oder bearbeiten (Ticket 03), ein `form-dialog` wie das Agentenprofil. Felder nach dem Format im
 * Plan: Art (nur beim Anlegen), Name, Kurzname (aus dem Namen vorgeschlagen, gleich dem Dateinamen, beim Bearbeiten
 * fest), Rolle, E-Mail (optional), Agent (bei einer Person höchstens einer, E6; bei einem Agenten Pflicht) und der
 * Profiltext. Ein ungültiger oder belegter Kurzname zeigt den Grund als Wort.
 */
import { computed, ref, watch } from 'vue'
import type { AgentProfile } from '@src/shared/agent-profiles/model'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import { contactPath, suggestId, validId, type Contact, type ContactEntry, type ContactKind } from './kontakte'
import { useContactWords } from './texte'

const props = defineProps<{
  /** Ohne Kontakt legt der Dialog einen neuen an. */
  contact?: Contact | undefined
  entries: ContactEntry[]
  profiles: AgentProfile[]
}>()
const emit = defineEmits<{ close: []; save: [contact: Contact] }>()
const t = useMessages()
const words = useContactWords()
const editing = computed(() => !!props.contact)

const kind = ref<ContactKind>(props.contact?.kind ?? 'person')
const name = ref(props.contact?.name ?? '')
const id = ref(props.contact?.id ?? '')
const role = ref(props.contact?.role ?? '')
const email = ref(props.contact?.email ?? '')
const agent = ref(props.contact?.agent ?? '')
const body = ref(props.contact?.body ?? '')

// Der Kurzname folgt dem Namen, bis man ihn selbst ändert.
const ownId = ref(editing.value)
watch(name, (value) => {
  if (!ownId.value) id.value = suggestId(value)
})

const idProblem = computed(() => {
  if (editing.value || !id.value) return undefined
  if (!validId(id.value)) return words.value.form.idInvalid
  return props.entries.some((entry) => entry.contact.id === id.value) ? words.value.form.idTaken : undefined
})
const ready = computed(
  () => !!name.value.trim() && !!id.value && !idProblem.value && (kind.value === 'person' || !!agent.value)
)

function save() {
  if (!ready.value) return
  emit('save', {
    id: id.value,
    kind: kind.value,
    name: name.value.trim(),
    role: role.value.trim(),
    email: email.value.trim() || undefined,
    agent: agent.value || undefined,
    body: body.value
  })
}
</script>

<template>
  <ModalDialog class="modal-dialog form-dialog contact-edit" aria-labelledby="contact-edit-title" return-focus @close="emit('close')">
    <form @submit.prevent="save">
      <header class="dialog-heading">
        <div>
          <h1 id="contact-edit-title">{{ editing ? words.form.titleEdit : words.form.titleNew }}</h1>
          <p class="subtitle path">{{ contactPath(id || '…') }}</p>
        </div>
        <button class="button quiet close" type="button" :aria-label="t.inboxProfile.close" @click="emit('close')">
          <AppIcon name="close" />
        </button>
      </header>
      <div class="body">
        <fieldset v-if="!editing" class="field kinds">
          <legend class="caption">{{ words.form.kind }}</legend>
          <label class="toggle"><input v-model="kind" type="radio" value="person" />{{ words.kinds.person }}</label>
          <label class="toggle"><input v-model="kind" type="radio" value="agent" />{{ words.kinds.agent }}</label>
        </fieldset>
        <label class="field">
          <span class="caption">{{ words.form.name }}</span>
          <input v-model="name" name="name" autocomplete="off" required />
        </label>
        <label class="field">
          <span class="caption"
            >{{ words.form.id }} <small v-if="idProblem" class="problem" role="status">{{ idProblem }}</small></span
          >
          <input
            v-model="id"
            name="id"
            class="mono"
            autocomplete="off"
            :readonly="editing"
            :aria-invalid="!!idProblem"
            @input="ownId = true"
          />
        </label>
        <label class="field">
          <span class="caption">{{ words.form.role }}</span>
          <input v-model="role" name="role" autocomplete="off" />
        </label>
        <label v-if="kind === 'person'" class="field">
          <span class="caption">{{ words.form.email }} <small>{{ words.form.optional }}</small></span>
          <input v-model="email" name="email" type="email" autocomplete="off" />
        </label>
        <label class="field">
          <span class="caption">{{ words.form.agent }}</span>
          <select v-model="agent" name="agent">
            <option v-if="kind === 'person'" value="">{{ words.form.noAgent }}</option>
            <option v-for="profile in profiles" :key="profile.id" :value="profile.id">{{ profile.name }}</option>
          </select>
        </label>
        <label class="field">
          <span class="caption">{{ words.form.body }}</span>
          <textarea v-model="body" name="body" rows="5"></textarea>
        </label>
      </div>
      <footer class="actions">
        <button class="button quiet" type="button" @click="emit('close')">{{ t.sessionDialogs.cancel }}</button>
        <button class="button primary" type="submit" :disabled="!ready">
          {{ editing ? words.form.save : words.form.create }}
        </button>
      </footer>
    </form>
  </ModalDialog>
</template>

<style scoped>
.contact-edit {
  width: min(528px, calc(100vw - 24px));
}

form {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 34px);
}

.body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  overflow: auto;
}

.kinds {
  flex-direction: row;
  gap: 16px;
  margin: 0;
  padding: 0;
  border: 0;
}

.kinds legend {
  float: left;
  margin-inline-end: 8px;
}

.mono {
  font-family: var(--mono);
}

.problem {
  color: var(--red);
}

textarea {
  resize: vertical;
}
</style>
