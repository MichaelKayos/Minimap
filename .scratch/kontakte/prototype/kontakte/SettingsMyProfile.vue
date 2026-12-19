<script setup lang="ts">
/**
 * „Mein Profil“ auf der Seite Einstellungen (V7, Ticket 04 und 05): Name, Kurzname (aus dem Namen vorgeschlagen, als
 * `profileIdSchema` geprüft), Rolle, E-Mail und ein kurzer Text, für alle Ordner, nur auf diesem Rechner. Darunter die
 * Zeile „In diesem Projekt“ mit dem Stand als Wort und genau einer Aktion: „Als Kontakt im Projekt anlegen“ ohne
 * Kontakt, „Das bin ich“ bei passendem Kontakt (V9), „Kontakt aktualisieren“ bei Abweichung (V8). Schreiben nur auf
 * Klick, nach der Vorschau (E4).
 */
import { computed } from 'vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import SettingsRow from '@src/renderer/src/components/settings/SettingsRow.vue'
import {
  differences,
  findSelf,
  suggestId,
  validId,
  type ContactEntry,
  type MyProfile,
  type ProfileField
} from './kontakte'
import { useContactWords } from './texte'

const props = defineProps<{ entries: ContactEntry[]; self: string | null }>()
const profile = defineModel<MyProfile>({ required: true })
const emit = defineEmits<{ addMe: []; isMe: [id: string]; update: []; open: [id: string] }>()
const t = useMessages()
const words = useContactWords()

function change(field: keyof MyProfile, value: string) {
  profile.value = { ...profile.value, [field]: value }
}
// Der Kurzname folgt dem Namen, solange er der Vorschlag ist.
function changeName(value: string) {
  const follows = profile.value.id === suggestId(profile.value.name)
  profile.value = { ...profile.value, name: value, ...(follows && { id: suggestId(value) }) }
}
const idInvalid = computed(() => !!profile.value.id && !validId(profile.value.id))

const mine = computed(() => props.entries.find((entry) => !entry.fault && entry.contact.id === props.self)?.contact)
const found = computed(() => (mine.value ? undefined : findSelf(profile.value, props.entries)))
const changed = computed<ProfileField[]>(() => (mine.value ? differences(profile.value, mine.value) : []))
const fieldWord = (field: ProfileField) => words.value.form[field]
</script>

<template>
  <h2 class="with-action" data-setting="my-profile">
    {{ words.profile.heading }}<span class="scope">{{ t.settingsPage.allFolders }}</span>
  </h2>
  <SettingsRow :label="words.form.name" setting="profile-name">
    <input :value="profile.name" name="profile-name" autocomplete="name" @input="changeName(($event.target as HTMLInputElement).value)" />
  </SettingsRow>
  <SettingsRow :label="words.form.id" setting="profile-id" group>
    <small v-if="idInvalid" class="problem" role="status">{{ words.form.idInvalid }}</small>
    <input
      :value="profile.id"
      name="profile-id"
      class="mono"
      :aria-label="words.form.id"
      :aria-invalid="idInvalid"
      @input="change('id', ($event.target as HTMLInputElement).value)"
    />
  </SettingsRow>
  <SettingsRow :label="words.form.role" setting="profile-role">
    <input :value="profile.role" name="profile-role" @input="change('role', ($event.target as HTMLInputElement).value)" />
  </SettingsRow>
  <SettingsRow :label="words.form.email" setting="profile-email">
    <input
      :value="profile.email"
      name="profile-email"
      type="email"
      autocomplete="email"
      :placeholder="words.form.optional"
      @input="change('email', ($event.target as HTMLInputElement).value)"
    />
  </SettingsRow>
  <SettingsRow :label="words.form.body" setting="profile-body">
    <textarea
      :value="profile.body"
      name="profile-body"
      rows="3"
      @change="change('body', ($event.target as HTMLTextAreaElement).value)"
    ></textarea>
  </SettingsRow>
  <SettingsRow :label="words.profile.project" setting="profile-contact" scope="folder" group>
    <template v-if="mine">
      <span v-if="changed.length" class="state" role="status"
        >{{ words.profile.differs }} · {{ changed.map(fieldWord).join(', ') }}</span
      >
      <span v-else class="state" role="status">{{ mine.name }} · {{ words.profile.linked }}</span>
      <button v-if="changed.length" class="button" type="button" @click="emit('update')">
        {{ words.profile.update }}
      </button>
      <button v-else class="button quiet" type="button" @click="emit('open', mine.id)">
        {{ words.profile.openContact }}
      </button>
    </template>
    <template v-else-if="found">
      <span class="state" role="status">{{ words.profile.found(found.name) }}</span>
      <button class="button" type="button" @click="emit('isMe', found.id)">{{ words.profile.isMe }}</button>
    </template>
    <template v-else>
      <span class="state" role="status">{{ words.profile.none }}</span>
      <button class="button" type="button" :disabled="!validId(profile.id) || !profile.name.trim()" @click="emit('addMe')">
        {{ words.preview.titleCreate }}
      </button>
    </template>
  </SettingsRow>
</template>

<style scoped>
.mono {
  font-family: var(--mono);
}

.problem {
  color: var(--red);
  font-size: var(--text-s);
}

.state {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

/* Breite wie die Auswahlfelder der Seite; der Text etwas breiter. */
input {
  box-sizing: border-box;
  width: 200px;
  max-width: 100%;
}

textarea {
  box-sizing: border-box;
  width: 320px;
  max-width: 100%;
  resize: vertical;
  font: inherit;
}
</style>
