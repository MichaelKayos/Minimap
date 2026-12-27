<script setup lang="ts">
// Szene „Neue Session“ mit Ollama: die echte Anbieterwahl (SessionTargetChoice) und die echten Knöpfe
// (NewSessionActions) im echten Dialograhmen; neu ist nur OllamaStartOptions.vue. Im echten Dialog stehen
// dazwischen noch Ordner, Vorlage und Ticket; sie ändern sich für Ollama nicht und fehlen hier.
import { computed, ref } from 'vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import SessionTargetChoice from '@src/renderer/src/components/dialogs/SessionTargetChoice.vue'
import NewSessionActions from '@src/renderer/src/components/dialogs/NewSessionActions.vue'
import { targets } from '@src/shared/provider-settings'
import type { ProviderTarget } from '@src/shared/sessions/provider-target'
import { api } from '@src/renderer/src/app/api'
import OllamaStartOptions from './OllamaStartOptions.vue'
import { modelsFor, type OllamaState } from './modelle'

const props = defineProps<{ state: OllamaState; load: boolean }>()
const emit = defineEmits<{ start: [model: string] }>()
const t = useMessages()

const ollama = { instanceId: 'ollama', kind: 'native' } as ProviderTarget
const choices: ProviderTarget[] = [targets.background, targets.claudeChat, targets.chat, targets.gemini, ollama]
const keyOf = (target: ProviderTarget): string => target.kind + ':' + target.instanceId
const kind = ref(keyOf(ollama))
const selected = computed(() => choices.find((item) => keyOf(item) === kind.value))
const isOllama = computed(() => selected.value?.instanceId === 'ollama')

const models = computed(() => modelsFor(props.state, props.load))
const model = ref('')
const think = ref(false)
const prompt = ref('Nimm Ollama in die Liste der Anbieter auf.')
const blocked = computed(() => isOllama.value && !models.value.length)

function copy(text: string): void {
  void api.clipboard.writeText(text)
}
</script>

<template>
  <ModalDialog class="modal-dialog form-dialog ollama-start" aria-labelledby="ollama-start-title">
    <header class="dialog-heading">
      <div class="heading-text">
        <h1 id="ollama-start-title">{{ t.sessionDialogs.newSession.title }}</h1>
      </div>
    </header>
    <div class="fields">
      <label class="field">
        <span class="caption"
          >{{ t.sessionDialogs.newSession.name }} <small>{{ t.sessionDialogs.newSession.optional }}</small></span
        >
        <input type="text" autocomplete="off" />
      </label>
      <SessionTargetChoice
        v-model="kind"
        :choices="choices"
        :selected="selected"
        :disabled="false"
        :key-of="keyOf"
        status=""
      />
      <OllamaStartOptions
        v-if="isOllama"
        v-model:model="model"
        v-model:think="think"
        :state="state"
        :models="models"
        @copy="copy"
      />
      <label class="field">
        <span class="caption">{{ t.sessionDialogs.newSession.prompt }}</span>
        <textarea v-model="prompt" rows="4"></textarea>
      </label>
    </div>
    <NewSessionActions
      :show-reset="false"
      :preparing="false"
      :start-blocked="blocked"
      :start-hint="undefined"
      :start-label="t.sessionDialogs.newSession.start"
      enter-shortcut="Ctrl+Enter"
      @reset="() => {}"
      @cancel="() => {}"
      @submit="emit('start', model)"
    />
  </ModalDialog>
</template>

<style scoped>
.ollama-start {
  width: min(528px, calc(100vw - 32px));
}

.fields {
  display: grid;
  gap: 14px;
  padding: 0 20px 16px;
}

textarea {
  width: 100%;
  resize: vertical;
}
</style>
