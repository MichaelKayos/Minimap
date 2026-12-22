<script setup lang="ts">
// Der Dialog „Zuordnung“: CI-Workflow und Labels, darunter die Änderung an ENVIRONMENT.md vor dem Schreiben.
import { computed, ref } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'

const emit = defineEmits<{ close: [] }>()
const workflows = [
  { file: 'checks.yml', name: 'Prüfungen', runs: 102 },
  { file: 'electron-e2e.yml', name: 'Electron E2E', runs: 24 },
  { file: 'flakes.yml', name: 'Flake-Lauf', runs: 14 }
]
const workflow = ref('checks.yml')
const active = ref('stage:ideation, stage:design, stage:refinement, stage:in-development')
const waiting = ref('stage:in-review, blocked')
const list = (text: string) => text.split(',').map((part) => part.trim()).filter(Boolean)
const lines = computed(() => [
  'metrics:',
  `  workflow: ${workflow.value}`,
  ...[['active', active.value] as const, ['waiting', waiting.value] as const].flatMap(([key, text]) =>
    list(text).length ? [`  ${key}:`, ...list(text).map((label) => `    - ${label}`)] : []
  )
])
</script>

<template>
  <ModalDialog class="modal-dialog form-dialog mapping" aria-labelledby="mapping-title" return-focus @close="emit('close')">
    <header class="dialog-heading">
      <h1 id="mapping-title">Zuordnung der Metriken</h1>
      <button type="button" class="button quiet close" aria-label="Dialog schließen" @click="emit('close')">
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="emit('close')">
      <div class="fields">
        <label class="field">
          <span class="caption">CI-Workflow</span>
          <select v-model="workflow" autofocus>
            <option v-for="(one, index) in workflows" :key="one.file" :value="one.file">
              {{ one.name }} ({{ one.file }}) · {{ one.runs }} Läufe auf main{{ index ? '' : ' · Vorschlag' }}
            </option>
          </select>
        </label>
        <label class="field">
          <span class="caption">Labels für Arbeit</span>
          <input v-model="active" type="text" autocomplete="off" spellcheck="false" />
        </label>
        <label class="field">
          <span class="caption">Labels für Warten</span>
          <input v-model="waiting" type="text" autocomplete="off" spellcheck="false" />
        </label>
        <div class="field">
          <span id="mapping-diff" class="caption">Änderung an ENVIRONMENT.md</span>
          <pre class="diff" tabindex="0" aria-labelledby="mapping-diff"><span v-for="line in lines" :key="line">+ {{ line }}
</span></pre>
        </div>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" @click="emit('close')">Abbrechen <kbd>Esc</kbd></button>
        <button type="submit" class="button primary confirm">In ENVIRONMENT.md speichern <kbd>Enter</kbd></button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.mapping {
  width: min(600px, calc(100vw - 24px));
}

.fields {
  display: grid;
  gap: 14px;
  padding: 14px 16px;
}

input,
select {
  width: 100%;
}

.diff {
  max-height: 200px;
  margin: 0;
  padding: 8px 12px;
  overflow: auto;
  font-family: var(--mono);
  font-size: var(--text-s);
  background: var(--diff-added-bg);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
</style>
