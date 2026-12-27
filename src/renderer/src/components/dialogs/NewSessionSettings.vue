<script setup lang="ts">
/**
 * Anbieterspezifische Start-Optionen im Dialog „Neue Session“; `''` steht für „Standard“.
 * Modell, Aufwand und das Profil des Starts (cli-aufrufe/31, Q16): die Profile des Wegs des Anbieters mit den Namen
 * aus dem Katalog, `full` mit seiner Warnung in Rot.
 */
import { computed } from 'vue'
import type { AgentProviderId } from '../../../../shared/agent-provider'
import type { ProfileId } from '../../../../shared/cli-calls/types'
import type { Effort, SessionModel } from '../../../../shared/new-session'
import { useMessages } from '../../composables/use-i18n'
import type { NewSessionOptions, Option } from '../../sessions/new-session-options'

const props = defineProps<{
  providerId: AgentProviderId
  options: NewSessionOptions
  pickedProfile: Option<ProfileId> | undefined
  bypass: boolean
}>()
const model = defineModel<SessionModel | ''>('model', { required: true })
const effort = defineModel<Effort | ''>('effort', { required: true })
const profile = defineModel<ProfileId | ''>('profile', { required: true })

const t = useMessages()
const modelOptions = computed(() => (props.providerId === 'gemini' ? props.options.geminiModels : props.options.models))
</script>

<template>
  <div id="new-session-options" class="options">
    <div class="pair">
      <label class="field">
        <span class="caption">{{ t.sessionDialogs.newSession.model }}</span>
        <select v-model="model">
          <option v-for="option in modelOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </label>
      <label class="field">
        <span class="caption">{{ t.sessionDialogs.newSession.effort }}</span>
        <select v-model="effort">
          <option v-for="option in options.efforts" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </label>
    </div>

    <!-- Eine Zeile über die ganze Breite; bei `full` steht die Warnung darunter, in Rot. -->
    <label class="field">
      <span class="caption">{{ t.sessionDialogs.newSession.permissionMode }}</span>
      <select v-model="profile" aria-describedby="permission-mode-note">
        <option v-for="option in options.profiles[providerId]" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
      <small v-if="pickedProfile?.warning" id="permission-mode-note" class="mode-note" :class="{ danger: bypass }">
        {{ pickedProfile.warning }}
      </small>
    </label>
  </div>
</template>

<style scoped>
.options {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.mode-note {
  color: var(--muted);
  font-size: var(--text-s);
}

.mode-note.danger {
  color: var(--red);
  font-weight: 600;
}

/* Aussehen der Felder: styles/fields.css. */
select {
  width: 100%;
}
</style>
