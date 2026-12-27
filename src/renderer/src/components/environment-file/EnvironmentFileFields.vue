<script setup lang="ts">
/**
 * Die Felder von `ENVIRONMENT.md` im Abschnitt „Ordner“ (ADR 0038): Name, Backlog, Whiteboards, Dokumente und Einrichten, je mit
 * „ungültig“, wenn das gelesene Feld nicht taugte. Die Felder schreiben in den Entwurf; „Speichern …“ meldet `save`,
 * „Verwerfen“ `discard`. Geschrieben wird erst nach dem Diff (`SettingsEnvironmentFile.vue`).
 */
import { computed } from 'vue'
import { DEFAULT_WHITEBOARDS, DOC_KEYS, type FieldKey } from '../../../../shared/environment-file/model'
import { useMessages } from '../../composables/use-i18n'
import type { EnvironmentDraft } from '../../environment-file/environment-file-view'
import SettingsRow from '../settings/SettingsRow.vue'

const props = defineProps<{ invalid: readonly FieldKey[]; dirty: boolean }>()
const draft = defineModel<EnvironmentDraft>({ required: true })
const emit = defineEmits<{ save: []; discard: [] }>()

const t = useMessages()
const words = computed(() => t.value.environmentFile)
const label = (key: FieldKey): string =>
  props.invalid.includes(key) ? `${words.value.fields[key]} (${words.value.invalidField})` : words.value.fields[key]
</script>

<template>
  <form class="settings-fields" @submit.prevent="emit('save')">
    <SettingsRow :label="label('name')" setting="environment-name">
      <input v-model="draft.name" name="name" type="text" maxlength="200" />
    </SettingsRow>
    <SettingsRow :label="label('backlog')" setting="environment-backlog">
      <input v-model="draft.backlog" name="backlog" type="text" maxlength="400" spellcheck="false" />
    </SettingsRow>
    <SettingsRow :label="label('whiteboards')" setting="environment-whiteboards">
      <input
        v-model="draft.whiteboards"
        name="whiteboards"
        :placeholder="DEFAULT_WHITEBOARDS"
        type="text"
        maxlength="400"
        spellcheck="false"
      />
    </SettingsRow>
    <SettingsRow
      v-for="key in DOC_KEYS"
      :key="key"
      :label="`${label('docs')} › ${words.docs[key]}`"
      :setting="`environment-docs-${key}`"
    >
      <input v-model="draft.docs[key]" :name="`docs-${key}`" type="text" maxlength="400" spellcheck="false" />
    </SettingsRow>
    <SettingsRow :label="label('setup')" setting="environment-setup">
      <textarea v-model="draft.setup" name="setup" rows="3" spellcheck="false" />
    </SettingsRow>
    <div class="control-row actions">
      <button type="submit" class="button" :disabled="!dirty" aria-haspopup="dialog">{{ words.save }}</button>
      <button type="button" class="button quiet" :disabled="!dirty" @click="emit('discard')">
        {{ words.discard }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.settings-fields input,
.settings-fields textarea {
  width: min(100%, 320px);
  font-family: var(--mono);
}

.actions {
  justify-content: flex-end;
  margin-top: 8px;
}
</style>
