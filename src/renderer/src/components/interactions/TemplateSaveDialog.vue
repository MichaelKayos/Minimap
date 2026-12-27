<script setup lang="ts">
/**
 * „Als Vorlage speichern“ mit Bereinigungsvorschau (agent-driven-interactions/23; Q41, Q48; sicherheit.md „Vorlagen
 * brauchen eine Vorschau der entfernten und verbleibenden Inhalte, inklusive eingebetteten Codes“): was bleibt, was
 * weggeht, Name und Herkunft (persönlich, Projekt, Team). Gespeichert wird genau die gezeigte Fassung; eine
 * Teamvorlage legt eine neue Datei im Repository an. Ohne Agentenverbindung.
 */
import { computed, onMounted, ref, shallowRef } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { USER_TEMPLATE_SCOPES, type UserTemplateScope } from '../../../../shared/interactions/templates'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useInteractionLibraryStore } from '../../stores/interaction-library'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import TemplateCleanup from './TemplateCleanup.vue'

const props = defineProps<{ item: FrameItem }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.library)
const library = useInteractionLibraryStore()

type Preview = Exclude<Awaited<ReturnType<typeof api.interactionLibrary.preview>>, { reason: string }>
const preview = shallowRef<Preview>()
const problem = ref<string>()
const saved = ref<{ id: string; version: number }>()
const name = ref(props.item.title ?? props.item.question.text ?? '')
const origin = ref<UserTemplateScope>('personal')
const ready = computed(() => !!preview.value && !preview.value.blocked && name.value.trim() !== '' && !library.saving)

onMounted(async () => {
  const read = await api.interactionLibrary.preview({ interactionId: props.item.interactionId })
  if ('reason' in read) problem.value = read.reason
  else preview.value = read
})

async function save(): Promise<void> {
  if (!preview.value) return
  const result = await library.save({
    interactionId: props.item.interactionId,
    version: preview.value.version,
    origin: origin.value,
    name: name.value.trim()
  })
  // Ein anderer Name mit derselben ID (I6): eigenes Wort, damit klar ist, dass ein anderer Name hilft.
  if ('reason' in result) problem.value = 'path' in result && result.path === '/name' ? 'name_taken' : result.reason
  else saved.value = result
}
</script>

<template>
  <ModalDialog
    class="modal-dialog template-dialog"
    :aria-label="words.saveTemplate"
    return-focus
    @close="emit('close')"
  >
    <header class="template-head">
      <h2>{{ words.saveTemplate }}</h2>
      <button type="button" class="button quiet square" :aria-label="words.cancel" @click="emit('close')">
        <AppIcon name="close" />
      </button>
    </header>
    <p v-if="saved" class="status" role="status" data-test="template-saved">{{ words.saved }}</p>
    <p v-if="problem" class="problem" role="alert" data-test="template-problem">
      {{ problem === 'name_taken' ? words.nameTaken : words.notSaved }}
    </p>
    <TemplateCleanup v-if="preview" :preview="preview" />
    <template v-if="preview && !preview.blocked && !saved">
      <label class="field">
        <span>{{ words.name }}</span>
        <input v-model="name" type="text" maxlength="200" data-test="template-name" />
      </label>
      <label class="field">
        <span>{{ words.originLabel }}</span>
        <select v-model="origin" data-test="template-origin">
          <option v-for="one in USER_TEMPLATE_SCOPES" :key="one" :value="one">{{ words.origins[one] }}</option>
        </select>
      </label>
      <div class="template-actions">
        <button type="button" class="button quiet" @click="emit('close')">{{ words.cancel }}</button>
        <button type="button" class="button primary" :disabled="!ready" data-test="template-save" @click="save">
          {{ words.save }}
        </button>
      </div>
    </template>
  </ModalDialog>
</template>

<style scoped>
.template-dialog {
  display: grid;
  gap: 12px;
  width: min(620px, calc(100vw - 48px));
}

.template-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.template-head h2 {
  margin: 0;
  font-size: var(--text-l);
}

.field {
  display: grid;
  gap: 4px;
}

.template-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
