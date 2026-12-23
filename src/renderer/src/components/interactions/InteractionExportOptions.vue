<script setup lang="ts">
/**
 * Die Wahl im Exportdialog (agent-driven-interactions/24): Version, Format, private Teile zum ausdrücklichen
 * Mitnehmen (nur, was die Fassung hat); darunter aktiver Inhalt und Grenzen ohne App (`InteractionExportLimits`).
 */
import { computed } from 'vue'
import type { ExportFormat, ExportPreview, ExportSelection } from '../../../../shared/interactions/export/document'
import { useMessages } from '../../composables/use-i18n'
import LoadingNotice from '../ui/LoadingNotice.vue'
import InteractionExportLimits from './InteractionExportLimits.vue'

const props = defineProps<{
  versions: number[] | undefined
  shownVersion: number
  preview: ExportPreview | undefined
  busy: boolean
}>()
const chosen = defineModel<number>('version', { required: true })
const format = defineModel<ExportFormat>('format', { required: true })
const selection = defineModel<ExportSelection>('selection', { required: true })

const SELECTABLE = ['answers', 'quizKey', 'quizAttempts'] as const

const t = useMessages()
const words = computed(() => t.value.interactionExport)
const offered = computed(() => SELECTABLE.filter((key) => props.preview?.offer[key]))
</script>

<template>
  <LoadingNotice v-if="!versions" :label="words.loading" />
  <fieldset v-else class="group">
    <legend>{{ words.versionLabel }}</legend>
    <label v-for="version in versions" :key="version" class="choice">
      <input v-model="chosen" type="radio" name="export-version" :value="version" :disabled="busy" />
      {{ words.version(version, version === shownVersion) }}
    </label>
  </fieldset>
  <template v-if="preview">
    <fieldset class="group">
      <legend>{{ words.formatLabel }}</legend>
      <label v-for="one in preview.formats" :key="one" class="choice">
        <input v-model="format" type="radio" name="export-format" :value="one" :disabled="busy" />
        {{ words.formats[one] }}
      </label>
    </fieldset>
    <fieldset v-if="offered.length" class="group" data-test="export-include">
      <legend>{{ words.includeLabel }}</legend>
      <label v-for="key in offered" :key="key" class="choice">
        <input v-model="selection[key]" type="checkbox" :disabled="busy" :data-test="`export-${key}`" />
        {{ words.include[key] }}
      </label>
    </fieldset>
    <InteractionExportLimits :preview="preview" />
  </template>
</template>

<style scoped>
.group {
  display: grid;
  gap: 2px;
  margin: 0 0 12px;
  padding: 0;
  border: 0;
}

.group legend {
  margin: 0 0 4px;
  padding: 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: normal;
}

.choice {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 2px 0;
}
</style>
