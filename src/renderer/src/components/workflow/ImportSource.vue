<script setup lang="ts">
/**
 * Die Quelle: Name des gewählten Ordners, „Ordner wählen …“ (Ordnerdialog des Systems), wie viel gelesen ist und
 * welche Dateien nicht gelesen wurden, mit Grund.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { ImportSourceView } from '../../workflow/requirements-import'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ source: ImportSourceView | null; reading: boolean; disabled: boolean }>()
const emit = defineEmits<{ choose: [] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.requirementsImport.source)
</script>

<template>
  <div class="field">
    <span class="caption">{{ words.label }}</span>
    <div class="import-source">
      <p class="import-path" :class="{ empty: !source }" :title="source?.name">{{ source?.name ?? words.none }}</p>
      <button
        type="button"
        class="button import-choose"
        :autofocus="!source"
        :disabled="disabled || reading"
        @click="emit('choose')"
      >
        <AppIcon name="folder" /> {{ words.choose }}
      </button>
    </div>
    <small v-if="reading" class="import-state" role="status">
      <span class="spinner small" aria-hidden="true"></span>{{ words.reading }}
    </small>
    <small v-else-if="source" class="import-state" role="status">{{ words.read(source.files) }}</small>
    <details v-if="source?.skipped.length && !reading" class="import-problem">
      <summary class="import-summary">
        <AppIcon name="right" class="small chev import-chev" />{{ words.unreadable(source.skipped.length) }}
      </summary>
      <ul class="import-files">
        <li v-for="file in source.skipped" :key="file.path">
          <code class="import-file">{{ file.path }}</code> {{ words.reasons[file.reason] }}
        </li>
      </ul>
    </details>
  </div>
</template>
