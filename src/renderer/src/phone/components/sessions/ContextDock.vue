<script setup lang="ts">
/** Wie voll der Kontext ist, mit Zahlen, und der Weg des Chats ins Archiv (remote-control/60, 67). */
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import type { RemoteContext } from '../../../../../shared/remote'
import { currentLocale, useMessages } from '../../../composables/use-i18n'
import { fractionPercent } from '../../../util/format'
import { useRemoteText } from '../../composables/use-remote-text'
import ConfirmDock from './ConfirmDock.vue'
import ScreenDock from '../frame/ScreenDock.vue'

const props = defineProps<{
  context: RemoteContext | undefined
  /** So viele Zweige gehen mit ihm ins Archiv; fehlt, wo er sich von hier nicht archivieren lässt. */
  branches: number | undefined
  /** Gerade nicht, etwa solange der Agent arbeitet. */
  locked: boolean
}>()
defineEmits<{ close: []; archive: [] }>()
const t = useRemoteText()
const messages = useMessages()
/** Vom Handy führt kein Weg zurück; darum fragt es nach und nennt die Zweige. */
const confirming = ref(false)
const group = useTemplateRef<{ $el: HTMLElement }>('group')
const usage = computed(() => {
  if (!props.context) return messages.value.nativeOptions.measure.states.unknown
  const { used, limit, fraction, current } = props.context
  const number = new Intl.NumberFormat(currentLocale())
  return [
    t.value.context.used(number.format(used), number.format(limit)),
    fractionPercent(fraction),
    current ? undefined : messages.value.nativeOptions.measure.states['last-known']
  ]
    .filter(Boolean)
    .join(' · ')
})
// Der untere Rand hat gewechselt; ohne das begänne die Tastatur wieder oben auf der Seite.
onMounted(() => group.value?.$el.focus({ preventScroll: true }))
</script>

<template>
  <ConfirmDock
    v-if="confirming && branches !== undefined"
    :question="`${t.tree.archive(branches)}?`"
    :action="t.tree.archive(0)"
    :locked="locked"
    @cancel="confirming = false"
    @confirm="$emit('archive')"
  />
  <ScreenDock v-else ref="group" choice role="group" tabindex="-1" :aria-label="messages.nativeOptions.context">
    <p>{{ usage }}</p>
    <button type="button" class="button" @click="$emit('close')">{{ t.close }}</button>
    <button v-if="branches !== undefined" type="button" class="button" :disabled="locked" @click="confirming = true">
      {{ t.tree.archive(branches) }}
    </button>
  </ScreenDock>
</template>
