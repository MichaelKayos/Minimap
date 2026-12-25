<script setup lang="ts">
/**
 * Ein Dialog in zwei Schritten: erst die Eingaben (Slot), dann der Diff aus `ReleaseDiffDialog`. „Zurück“ führt vom Diff
 * zu den Eingaben; ihre Werte hält der Aufrufer, sie bleiben also stehen.
 */
import { useMessages } from '../../../composables/use-i18n'
import type { ReleaseWrite } from '../../../stores/releases'
import WorkflowDialog from '../WorkflowDialog.vue'
import ReleaseDiffDialog from './ReleaseDiffDialog.vue'

defineProps<{
  title: string
  /** Die Beschriftung des Knopfs, der zum Diff führt. */
  next: string
  /** Ob die Eingaben für den Diff reichen. */
  ready: boolean
  write: ReleaseWrite
  /** Statt „Speichern“ am Diff. */
  confirm?: string
  /** Ob schon die Eingaben den breiten Dialog brauchen; der Diff hat ihn immer. */
  wide?: boolean
  keepFocus?: boolean
}>()
const emit = defineEmits<{
  close: []
  /** Die Eingaben sind abgeschickt; der Aufrufer prüft sie und setzt `reviewing`. */
  review: []
  saved: []
}>()
defineSlots<{ default(): unknown }>()
/** Ob der Diff zu sehen ist, sonst die Eingaben. */
const reviewing = defineModel<boolean>('reviewing', { required: true })

const t = useMessages()
</script>

<template>
  <ReleaseDiffDialog
    v-if="reviewing"
    :write="write"
    :title="title"
    :confirm="confirm"
    back
    @back="reviewing = false"
    @saved="emit('saved')"
    @close="emit('close')"
  />
  <WorkflowDialog
    v-else
    :title="title"
    :wide="wide"
    :keep-focus="keepFocus"
    return-focus
    @close="emit('close')"
    @submit="emit('review')"
  >
    <slot />
    <template #actions="{ keys }">
      <button type="button" class="button quiet" @click="emit('close')">
        {{ t.workflow.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
      <button type="submit" class="button primary" :disabled="!ready">{{ next }} <kbd>{{ keys.submit }}</kbd></button>
    </template>
  </WorkflowDialog>
</template>
