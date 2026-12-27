<script setup lang="ts">
/**
 * Die Basis jedes `<dialog>` der Oberfläche (user-interface/03): natives `<dialog>`,
 * modal per `showModal`, im Stapel der Overlays angemeldet, solange es da ist.
 * Esc (`cancel`) und das Schließen durch den Browser (`close`) melden `close`.
 * Rahmen, Klassen und Attribute gibt der Nutzer mit; sie landen am `<dialog>`.
 *
 * Eine Rückfrage (`once`) wird genau einmal beantwortet: `answer` im Slot führt
 * nur die erste Antwort aus, und ein spätes `close` des Browsers zählt danach
 * nicht mehr. Mit `required` zählt auch das Verschwinden ohne Antwort als `close`.
 */
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useOverlay } from '../../composables/use-overlay'

const props = defineProps<{
  /** Die Dateisuche ist im Stapel eine Suche, kein Dialog. */
  /** Eingebettet bleibt die Unterhaltung daneben bedienbar. */
  docked?: boolean
  kind?: 'dialog' | 'search'
  /** Läuft etwas, schließt Esc nicht, und schließt der Browser ihn trotzdem, geht er wieder auf. */
  busy?: boolean
  /** Eine Rückfrage: `close` zählt als Antwort, danach zählt nichts mehr. */
  once?: boolean
  /** Verschwindet die Rückfrage unbeantwortet, zählt das als `close`. Gilt nur mit `once`. */
  required?: boolean
  /** Beim Verschwinden bekommt das Element den Fokus zurück, das ihn vorher hatte. */
  returnFocus?: boolean
}>()
const emit = defineEmits<{ close: [] }>()
defineSlots<{
  /** `close` schließt wie Esc, `answer(run)` führt `run` aus, wenn noch nicht geantwortet wurde. */
  default(props: { close: () => void; answer: (run: () => void) => void }): unknown
}>()

const dialog = useTemplateRef('dialog')
useOverlay(props.kind ?? 'dialog', () => !props.docked)

let answered = false

function answer(run: () => void): void {
  if (answered) return
  answered = true
  run()
}

function close(): void {
  if (props.once) answer(() => emit('close'))
  else if (!answered) emit('close')
}

function escapeDock(event: KeyboardEvent) {
  if (!props.docked || event.defaultPrevented || event.isComposing) return
  event.preventDefault()
  event.stopPropagation()
  cancel()
}
function cancel(): void {
  if (!props.busy) close()
}

/** Der Browser schloss ihn, etwa nach zweimal Esc. Solange etwas läuft, bleibt er. */
function closed(): void {
  if (props.busy && !answered) dialog.value?.showModal()
  else close()
}

onMounted(() => {
  if (!props.docked) dialog.value?.showModal()
})
onBeforeUnmount(() => {
  if (props.once && props.required) close()
  // Was danach noch kommt, etwa das `close` aus der Zeile unten, gilt nicht mehr.
  answered = true
  if (props.returnFocus) dialog.value?.close()
})
</script>

<template>
  <dialog ref="dialog" :open="docked || undefined" @keydown.esc="escapeDock" @cancel.prevent="cancel" @close="closed">
    <slot :close="close" :answer="answer" />
  </dialog>
</template>
