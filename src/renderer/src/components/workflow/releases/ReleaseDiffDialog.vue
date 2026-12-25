<script setup lang="ts">
/**
 * Der Diff vor jedem Schreiben an Release-Dateien (D8, D16): je betroffener Datei einer, lange gleiche Läufe gefaltet
 * und mit der ersten Änderung in Sicht. Erst der Knopf schreibt genau das Gezeigte, alle Dateien in einem Aufruf. Geht
 * es nicht, ist nichts geschrieben: Der Dialog bleibt offen, nennt den Grund und zeigt den neuen Diff, sobald der
 * Aufrufer die Änderungen auf den neuen Stand bezieht. Braucht es vorher Eingaben, ist `ReleaseStepsDialog` davor.
 */
import { computed, ref, shallowRef, watch } from 'vue'
import type { ReleaseWriteReason } from '../../../../../shared/releases/change'
import { useMessages } from '../../../composables/use-i18n'
import { useReleasesStore, type ReleaseDiff, type ReleaseWrite } from '../../../stores/releases'
import DiffBody from '../../ui/DiffBody.vue'
import WorkflowDialog from '../WorkflowDialog.vue'

const props = defineProps<{
  /** Was geschrieben wird, bezogen auf den gelesenen Stand. */
  write: ReleaseWrite
  /** Statt „Änderungen speichern“ und „Speichern“. */
  title?: string
  confirm?: string | undefined
  /** Statt „Abbrechen“ steht „Zurück“ da und meldet `back`. */
  back?: boolean
  /** Warum sich gerade nichts speichern lässt; leer, wenn doch. */
  held?: string
}>()
const emit = defineEmits<{ close: []; back: []; saved: [] }>()

interface Refusal {
  reason: ReleaseWriteReason
  fileName: string | null
  written?: string[]
}

const releases = useReleasesStore()
const t = useMessages()
const words = computed(() => t.value.workflow.releases)

/** Dasselbe Objekt, solange sich nichts anderes ergibt: Board und Dateien melden sich auch ohne Änderung neu. */
const wanted = computed<ReleaseWrite>((before) =>
  before && JSON.stringify(before) === JSON.stringify(props.write) ? before : props.write
)
const unchanged = computed(() => 'changes' in wanted.value && !wanted.value.changes.length)

const busy = ref(false)
/** Die gezeigten Diffs mit genau dem, was sie zeigen. */
const shown = shallowRef<{ write: ReleaseWrite; diffs: ReleaseDiff[] }>()
/** Warum sich kein Diff zeigen ließ, und warum das letzte „Speichern“ nicht ging. */
const unread = shallowRef<Refusal>()
const unsaved = shallowRef<Refusal>()
const refusal = computed(() => unsaved.value ?? unread.value)
const refusalText = computed(() => {
  if (!refusal.value) return ''
  const { reason, fileName, written = [] } = refusal.value
  const { common, create, save: saving } = words.value
  const failed = 'create' in wanted.value ? create.failed : saving.failed
  const text = reason === 'failed' ? failed : common.reasons[reason]
  const parts = [fileName ? `${fileName}: ${text}` : text, written.length ? saving.written(written.join(', ')) : '']
  return parts.filter(Boolean).join(' · ')
})
/** Schreiben lässt sich nur, was der Diff gerade zeigt. */
const current = computed(() => (shown.value?.write === wanted.value ? shown.value : undefined))

async function showDiffs(write: ReleaseWrite): Promise<void> {
  unread.value = undefined
  if (unchanged.value) return void (shown.value = undefined)
  const found = await releases.preview(write)
  // Inzwischen gilt ein neuer Stand; dessen Diff kommt noch.
  if (write !== wanted.value) return
  shown.value = 'diffs' in found ? { write, diffs: found.diffs } : undefined
  if ('reason' in found) unread.value = found
}
watch(wanted, showDiffs, { immediate: true })

async function save(): Promise<void> {
  if (busy.value || props.held || !current.value) return
  busy.value = true
  unsaved.value = undefined
  const result = await releases.save(current.value.write)
  busy.value = false
  // Was der Aufrufer sammelt, bleibt stehen, bis der neue Stand es enthält: So springt die Ansicht nicht kurz zurück.
  if ('reason' in result) return void (unsaved.value = result)
  emit('saved')
  emit('close')
}
</script>

<template>
  <WorkflowDialog
    :title="title ?? words.save.title"
    wide
    :busy="busy"
    return-focus
    @close="emit('close')"
    @submit="save"
  >
    <p v-if="held" class="error" role="alert">{{ held }}</p>
    <p v-else-if="refusalText" class="error" role="alert">{{ refusalText }}</p>
    <section v-for="{ fileName, diff } in shown?.diffs" :key="fileName" :aria-label="fileName">
      <p class="path">{{ fileName }}</p>
      <DiffBody
        class="release-diff"
        :label="fileName"
        :view="diff"
        :truncated="false"
        :failure="undefined"
        :words="{ binary: '', empty: words.common.unchanged, truncated: '' }"
        wrap
        fold
      />
    </section>
    <p v-if="unchanged">{{ words.common.unchanged }}</p>
    <template #actions="{ keys }">
      <button v-if="back" type="button" class="button quiet" autofocus :disabled="busy" @click="emit('back')">
        {{ words.common.back }}
      </button>
      <button v-else type="button" class="button quiet" autofocus :disabled="busy" @click="emit('close')">
        {{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
      <button type="submit" class="button primary" :disabled="busy || !!held || !current">
        {{ confirm ?? words.save.confirm }} <kbd v-if="!busy">{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
</template>

<style scoped>
.path {
  margin: 0 0 4px;
}

.release-diff {
  max-height: min(320px, 40vh);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
</style>
