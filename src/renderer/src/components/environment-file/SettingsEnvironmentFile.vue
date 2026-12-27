<script setup lang="ts">
/**
 * Abschnitt „Ordner“ der Seite Einstellungen (ADR 0038): `ENVIRONMENT.md` des offenen Ordners mit ihrem Stand als
 * Wort, den Feldern zum Bearbeiten und „Öffnen“ im Editor. „Anlegen …“ und „Speichern …“ zeigen erst den Diff;
 * geschrieben wird nach Bestätigung (`use-environment-file-section.ts`). Eine ungültige Datei zeigt nur Wort und Öffnen.
 */
import { computed } from 'vue'
import { ENVIRONMENT_FILE } from '../../../../shared/environment-file/model'
import { useEnvironmentFileSection } from '../../composables/use-environment-file-section'
import { useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'
import { stateWord } from '../../environment-file/environment-file-view'
import { useEnvironmentStore } from '../../stores/environment'
import McpProjectDiff from '../mcp-server/McpProjectDiff.vue'
import EnvironmentFileFields from './EnvironmentFileFields.vue'

const t = useMessages()
const words = computed(() => t.value.environmentFile)
const environments = useEnvironmentStore()
const folder = computed(() => environments.environment?.name)
const openFile = useOpenFile()
const section = useEnvironmentFileSection()

const state = computed(() => section.state.value)
const word = computed(() => (state.value ? stateWord(state.value, words.value) : ''))
const valid = computed(() => (state.value?.state === 'valid' ? state.value : undefined))
const title = computed(() =>
  section.asking.value?.version === null ? words.value.diff.createTitle : words.value.diff.saveTitle
)
const confirmWord = computed(() =>
  section.asking.value?.version === null ? words.value.diff.create : words.value.diff.save
)
</script>

<template>
  <p v-if="!folder" class="settings-empty">{{ words.reasons['folder-not-open'] }}</p>
  <div v-else class="environment-file" data-setting="environment-file">
    <div class="settings-line">
      <span class="file">
        <code>{{ ENVIRONMENT_FILE }}</code>
        <span v-if="state" class="state" role="status" :data-state="state.state">{{ word }}</span>
      </span>
      <span class="control-row">
        <button
          v-if="state?.state === 'missing'"
          type="button"
          class="button"
          aria-haspopup="dialog"
          @click="section.create"
        >
          {{ words.create }}
        </button>
        <button v-else-if="state" type="button" class="button quiet" @click="openFile(ENVIRONMENT_FILE)">
          {{ words.open }}
        </button>
      </span>
    </div>
    <p v-if="section.refusal.value" class="refusal" role="alert">{{ words.reasons[section.refusal.value] }}</p>
    <EnvironmentFileFields
      v-if="valid"
      v-model="section.draft.value"
      :invalid="valid.invalid"
      :dirty="section.dirty.value"
      @save="section.save"
      @discard="section.discard"
    />
  </div>
  <McpProjectDiff
    v-if="section.asking.value && folder"
    :title="title"
    :path="`${folder}/${ENVIRONMENT_FILE}`"
    :confirm="confirmWord"
    :danger="false"
    :view="section.asking.value.view"
    :changed="false"
    :busy="section.busy.value"
    @confirm="section.confirm"
    @close="section.close"
  />
</template>

<style scoped>
.environment-file {
  container-type: inline-size;
}

.file {
  display: inline-flex;
  gap: 8px;
  align-items: baseline;
}

.state {
  color: var(--muted);
}

.refusal {
  margin: 4px 0;
}
</style>
