<script setup lang="ts">
/** Das Ergebnis: angelegte Dateien je Stufe und gescheiterte mit Grund aus der geschlossenen Menge des Datei-Ports; Epics ohne Platz mit eigenem Grund. */
import { computed } from 'vue'
import { fileReasonText } from '../../../../shared/file-problem'
import { useMessages } from '../../composables/use-i18n'
import type { ImportResultView } from '../../workflow/requirements-import'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ result: ImportResultView }>()
const t = useMessages()
const words = computed(() => t.value.workflow.requirementsImport)

const split = computed(() =>
  [
    words.value.preview.epics(props.result.epics),
    words.value.preview.features(props.result.features),
    words.value.preview.tickets(props.result.tickets)
  ].join(' · ')
)
const failed = computed(() =>
  props.result.failed.map((failure) => ({
    entry: failure.entry,
    reason:
      failure.reason === 'too-many-epics'
        ? words.value.result.tooManyEpics
        : fileReasonText(failure.reason, t.value.failures.file)
  }))
)
</script>

<template>
  <section class="import-section" role="status">
    <p class="import-created"><AppIcon name="check" class="small" />{{ words.result.created(result.created) }}</p>
    <p class="hint">{{ split }}</p>
    <details v-if="failed.length" class="import-problem import-failed" open>
      <summary class="import-summary failed">
        <AppIcon name="right" class="small chev import-chev" />{{ words.result.failed(failed.length) }}
      </summary>
      <ul class="import-files">
        <li v-for="file in failed" :key="file.entry">
          <code class="import-file">{{ file.entry }}</code> {{ file.reason }}
        </li>
      </ul>
    </details>
  </section>
</template>
