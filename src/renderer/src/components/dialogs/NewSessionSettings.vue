<script setup lang="ts">
/**
 * Anbieterspezifische Start-Optionen im Dialog „Neue Session“; `''` steht für „Standard“.
 * Claude: Modell, Aufwand und Berechtigungen (mit Erklärung, „Alles erlauben“ in Rot).
 * Gemini: Modell, Aufwand und Modus (`auto`, `accept-edits`, `plan`).
 */
import { computed } from 'vue'
import type { AgentProviderId, GeminiMode } from '../../../../shared/agent-provider'
import type { Effort, PermissionMode, SessionModel } from '../../../../shared/new-session'
import { useMessages } from '../../composables/use-i18n'
import type { NewSessionOptions, Option } from '../../sessions/new-session-options'

const props = defineProps<{
  providerId: AgentProviderId
  options: NewSessionOptions
  pickedMode: Option<PermissionMode> | undefined
  pickedGeminiMode: Option<GeminiMode> | undefined
  bypass: boolean
}>()
const model = defineModel<SessionModel | ''>('model', { required: true })
const effort = defineModel<Effort | ''>('effort', { required: true })
const permissionMode = defineModel<PermissionMode | ''>('permissionMode', { required: true })
const mode = defineModel<GeminiMode | ''>('mode', { required: true })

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

    <label v-if="providerId === 'gemini'" class="field">
      <span class="caption">{{ t.sessionDialogs.newSession.mode }}</span>
      <select v-model="mode" aria-describedby="gemini-mode-note">
        <option v-for="option in options.geminiModes" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
      <small v-if="pickedGeminiMode?.value" id="gemini-mode-note" class="mode-note">
        <code>{{ pickedGeminiMode.value }}</code>
        {{ pickedGeminiMode.explanation }}
      </small>
    </label>

    <!-- Eine Zeile über die ganze Breite; was die Wahl tut, steht darunter, „Alles erlauben“ in Rot. -->
    <label v-else class="field">
      <span class="caption">{{ t.sessionDialogs.newSession.permissionMode }}</span>
      <select v-model="permissionMode" aria-describedby="permission-mode-note">
        <option v-for="option in options.permissionModes" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
      <small v-if="pickedMode?.value" id="permission-mode-note" class="mode-note" :class="{ danger: bypass }">
        <code>{{ pickedMode.value }}</code>
        {{ pickedMode.explanation }}
        <template v-if="pickedMode.warning">{{ pickedMode.warning }}.</template>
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

.mode-note code {
  margin-right: 4px;
  font: var(--text-s) var(--mono);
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
