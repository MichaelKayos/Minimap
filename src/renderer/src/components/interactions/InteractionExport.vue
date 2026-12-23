<script setup lang="ts">
/**
 * „Exportieren“ im Kopf des App-Rahmens (agent-driven-interactions/24; Q35, Q40): Der Dialog nennt die gemerkten
 * Versionen (vorgewählt die gezeigte), die Formate, private Teile zum ausdrücklichen Mitnehmen (nichts vorgewählt),
 * aktiven Inhalt und die Grenzen ohne App, alles vor dem Export. „Exportieren“ fragt im Hauptprozess nach dem Ziel;
 * der Stand entsteht dort aus der gemerkten Fassung. Das Ergebnis steht als Wort im Dialog. Bei einer
 * Architekturansicht geht die gezeigte Sicht mit (I14).
 */
import { computed, ref, shallowRef, watch } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type {
  ExportFormat,
  ExportPreview,
  ExportReason,
  ExportSelection
} from '../../../../shared/interactions/export/document'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { reportError } from '../../errors/report-error'
import { useInteractionExportStore } from '../../stores/interaction-export'
import AppIcon from '../ui/AppIcon.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import InteractionExportOptions from './InteractionExportOptions.vue'

const props = defineProps<{ item: FrameItem }>()

const t = useMessages()
const exporting = useInteractionExportStore()
const shown = ref(false)
const versions = shallowRef<number[]>()
const chosen = ref(props.item.version)
const format = ref<ExportFormat>('html')
const selection = ref<ExportSelection>({ answers: false, quizKey: false, quizAttempts: false })
const preview = shallowRef<ExportPreview>()
const busy = ref(false)
const outcome = ref<{ status: 'written' | 'cancelled' } | { reason: ExportReason }>()

const outcomeWord = computed(() => {
  const done = outcome.value
  if (!done) return undefined
  return 'reason' in done
    ? t.value.interactionExport.failed[done.reason]
    : t.value.interactionExport.status[done.status]
})

/** Die gemerkten Versionen; ohne lesbaren Verlauf nur die gezeigte. */
async function readVersions(): Promise<void> {
  const read = await api.interactions
    .versions({ interactionId: props.item.interactionId })
    .catch((error: unknown) => reportError('Versionen für den Export', error))
  versions.value = read && !('reason' in read) ? read.map((entry) => entry.version) : [props.item.version]
}

async function readPreview(version: number): Promise<void> {
  preview.value = undefined
  try {
    const read = await api.interactionExport.preview({ interactionId: props.item.interactionId, version })
    if ('reason' in read) {
      outcome.value = { reason: read.reason }
      return
    }
    preview.value = read
    if (!read.formats.includes(format.value)) format.value = read.formats[0] ?? 'html'
  } catch (error) {
    reportError('Vorschau des Exports', error)
  }
}

watch(chosen, (version) => {
  if (!shown.value) return
  outcome.value = undefined
  selection.value = { answers: false, quizKey: false, quizAttempts: false }
  void readPreview(version)
})

async function show(): Promise<void> {
  shown.value = true
  chosen.value = props.item.version
  outcome.value = undefined
  versions.value = undefined
  selection.value = { answers: false, quizKey: false, quizAttempts: false }
  await Promise.all([readVersions(), readPreview(props.item.version)])
}

async function start(): Promise<void> {
  if (busy.value || !preview.value) return
  busy.value = true
  outcome.value = undefined
  try {
    const viewId = activeView()
    outcome.value = await exporting.run({
      interactionId: props.item.interactionId,
      version: chosen.value,
      format: format.value,
      selection: { ...selection.value },
      ...(viewId !== undefined && { viewId })
    })
  } catch (error) {
    reportError('Interaktion exportieren', error)
    outcome.value = { reason: 'unavailable' }
  } finally {
    busy.value = false
  }
}

/**
 * Die Sicht, die der Baustein gerade zeigt (I14): nur für die gezeigte Fassung und nur, wenn ihr Modell die Sicht
 * kennt; sonst nimmt der Export die Ausgangssicht statt `invalid_input`.
 */
function activeView(): string | undefined {
  if (chosen.value !== props.item.version) return undefined
  const viewId = exporting.views.get(props.item.interactionId)
  return props.item.architecture?.views.some((view) => view.id === viewId) ? viewId : undefined
}

function close(): void {
  if (!busy.value) shown.value = false
}
</script>

<template>
  <button type="button" class="button quiet" aria-haspopup="dialog" data-test="export-open" @click="show()">
    {{ t.interactionExport.open }}
  </button>
  <ModalDialog
    v-if="shown"
    class="modal-dialog form-dialog interaction-export"
    aria-labelledby="export-title"
    :busy="busy"
    return-focus
    @close="close"
  >
    <header class="dialog-heading">
      <h1 id="export-title">{{ t.interactionExport.title }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.interactionExport.close" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="start()">
      <InteractionExportOptions
        v-model:version="chosen"
        v-model:format="format"
        v-model:selection="selection"
        :versions="versions"
        :shown-version="item.version"
        :preview="preview"
        :busy="busy"
      />
      <LoadingNotice v-if="!preview && !outcome" :label="t.interactionExport.loading" />
      <p v-if="outcomeWord" class="outcome" role="status" data-test="export-outcome">{{ outcomeWord }}</p>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="busy" @click="close">
          {{ t.interactionExport.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary" :disabled="busy || !preview" data-test="export-start">
          {{ t.interactionExport.start }} <kbd>Enter</kbd>
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.outcome {
  margin: 0 0 12px;
}
</style>
