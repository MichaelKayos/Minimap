<script setup lang="ts">
/** Aus einer Session, die nur lesbar ist, einen neuen nativen Chat beginnen. Dieselben Felder wie auf dem Handy. */
import { reactive } from 'vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import type { Session } from '@src/shared/session'
import { remoteText } from '@src/shared/i18n/remote'
import { texte } from '../ausbau/texte'

const props = defineProps<{ session: Session }>()
const emit = defineEmits<{ close: []; start: [prompt: string, options: Record<string, unknown>] }>()
const t = useMessages()
const remote = remoteText('de')
const draft = reactive({
  prompt: '',
  // Arbeitet die Vorlage noch, bekommt der neue Chat einen eigenen Ordner.
  folder: props.session.status === 'running' ? texte.worktree.new : texte.worktree.main,
  model: 'Opus 5.6',
  access: 'approval' as 'read-only' | 'approval' | 'workspace' | 'full',
  parts: { ask: true, latest: true, files: false }
})
function submit(): void {
  const { prompt, ...options } = draft
  if (prompt.trim()) emit('start', prompt.trim(), options)
}
</script>

<template>
  <ModalDialog class="modal-dialog continue" :aria-label="t.nativeContinuation.title" @close="emit('close')">
    <form @submit.prevent="submit">
      <h2>{{ t.nativeContinuation.title }}</h2>
      <fieldset>
        <legend>{{ texte.handover }}</legend>
        <p>{{ session.title }}</p>
        <label v-for="(word, part) in texte.parts" :key="part" class="check"
          ><input v-model="draft.parts[part]" type="checkbox" />{{ word }}</label
        >
      </fieldset>
      <label
        ><span>{{ texte.prompt }}</span
        ><textarea v-model="draft.prompt" rows="4" autofocus :placeholder="remote.placeholder" />
      </label>
      <div class="row">
        <label
          ><span>{{ texte.fields.folder }}</span
          ><select v-model="draft.folder">
            <option>{{ texte.worktree.main }}</option>
            <option>{{ texte.worktree.new }}</option>
          </select>
        </label>
        <label
          ><span>{{ texte.fields.model }}</span
          ><select v-model="draft.model">
            <option v-for="model in ['Opus 5.6', 'Sonnet 5.6', 'Haiku 5.5']" :key="model">{{ model }}</option>
          </select>
        </label>
        <label
          ><span>{{ texte.fields.access }}</span
          ><select v-model="draft.access">
            <option v-for="(word, access) in t.nativeOptions.profiles" :key="access" :value="access">{{ word }}</option>
          </select>
        </label>
      </div>
      <footer>
        <button type="button" class="button quiet" @click="emit('close')">{{ t.nativeContinuation.cancel }}</button>
        <button class="button primary" :disabled="!draft.prompt.trim()">{{ texte.start }}</button>
      </footer>
    </form>
  </ModalDialog>
</template>

<style scoped>
.continue[open] {
  width: min(580px, 92vw);
  box-sizing: border-box;
  padding: 20px;
}

form {
  display: grid;
  gap: 16px;
}

h2,
p {
  margin: 0;
}

h2 {
  font-size: var(--text-l);
}

fieldset {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

fieldset p {
  flex-basis: 100%;
  color: var(--muted);
}

:is(legend, label > span) {
  display: block;
  margin-bottom: 5px;
  padding: 0;
  font-size: var(--text-m);
  font-weight: 600;
}

.check {
  display: flex;
  align-items: center;
  gap: 8px;
}

:is(textarea, select) {
  width: 100%;
}

.row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
}

footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
