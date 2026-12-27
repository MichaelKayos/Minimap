<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ExtensionTool } from '../../../../shared/sessions/native-extensions'
import type { SessionId } from '../../../../shared/brands'
import { extensionArguments } from '../../../../shared/sessions/extension-arguments'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ tool: ExtensionTool; sessionId: SessionId; disabled: boolean }>()
const emit = defineEmits<{ review: [tool: string, json: string]; propose: [prompt: string] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeExtensions)
const json = ref('{}')
const valid = computed(() => !!extensionArguments(json.value))
const reading = ref(false)
const invalid = ref(false)
const locked = computed(() => props.disabled || reading.value)
async function useReply() {
  if (locked.value) return
  reading.value = true
  const response = await api.native.snapshot(props.sessionId).catch(() => undefined)
  reading.value = false
  const turn = response && 'value' in response ? response.value.history.at(-1) : undefined
  const text =
    turn?.events
      .filter((item) => item.kind === 'text-delta')
      .map((item) => item.text)
      .join('') ?? ''
  const value = turn?.events.at(-1)?.kind === 'completed' ? extensionArguments(text) : undefined
  invalid.value = !value
  if (value) json.value = value
}
function submit() {
  if (!locked.value && valid.value) emit('review', props.tool.name, json.value)
}
</script>
<template>
  <form @submit.prevent="submit">
    <p v-if="tool.description" dir="auto">{{ tool.description }}</p>
    <pre v-if="tool.input" :aria-label="t.schema">{{ tool.input }}</pre>
    <div class="helpers">
      <button
        type="button"
        class="button quiet propose small"
        :disabled="locked"
        @click="emit('propose', t.proposal(tool.name, tool.input))"
      >
        {{ t.propose }}
      </button>
      <button type="button" class="button quiet reply small" :disabled="locked" @click="useReply">
        {{ t.useReply }}
      </button>
    </div>
    <p v-if="invalid" role="alert">{{ t.invalidReply }}</p>
    <label
      >{{ t.input
      }}<textarea
        v-model="json"
        maxlength="8192"
        rows="4"
        spellcheck="false"
        :disabled="locked"
        @input="invalid = false"
      />
    </label>
    <small>{{ valid ? t.parameters : t.reasons.invalid }}</small>
    <button class="button primary" :disabled="locked || !valid" type="submit">{{ t.review }}</button>
  </form>
</template>
<style scoped>
.helpers {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
textarea {
  font-family: var(--mono);
  resize: vertical;
}
small {
  color: var(--muted);
}
[role='alert'] {
  color: var(--red);
}
</style>
