<script setup lang="ts">
/** Der belegte Kontext im Kopf eines Chats: ein Kreis, der sich füllt, und die Zahl daneben (remote-control/60). */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import type { RemoteContext } from '../../../../../shared/remote'
import { useMessages } from '../../../composables/use-i18n'
import { fractionPercent } from '../../../util/format'
import { useRemoteText } from '../../composables/use-remote-text'

const props = defineProps<{
  /** Fehlt, solange ihn niemand misst; der Weg ins Archiv bleibt. */
  context: RemoteContext | undefined
  /** Dahinter lässt sich der Chat archivieren. */
  archives?: boolean
  /** Nur der Kreis, wo der Kopf den Platz braucht. */
  short?: boolean
  open: boolean
}>()
defineEmits<{ toggle: [] }>()
const t = useRemoteText()
const messages = useMessages()
const percent = computed(() => props.context && fractionPercent(props.context.fraction))
const label = computed(() => {
  const usage = [messages.value.nativeOptions.usage, percent.value].filter(Boolean).join(' ')
  return props.archives ? `${usage}, ${t.value.tree.archive(0)}` : usage
})
const button = useTemplateRef('button')
// Der Knopf zum Schließen ist fort; ohne das begänne die Tastatur wieder oben auf der Seite.
watch(
  () => props.open,
  async (open) => {
    await nextTick()
    if (!open && document.activeElement === document.body) button.value?.focus({ preventScroll: true })
  }
)
</script>

<template>
  <button
    ref="button"
    type="button"
    class="button meter"
    :class="{ filling: context?.level === 2, full: context?.level === 3, old: !context?.current }"
    :aria-label="label"
    :aria-expanded="open"
    @click="$emit('toggle')"
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6.5" opacity="0.3" />
      <circle
        v-if="context?.fraction !== undefined"
        cx="8"
        cy="8"
        r="6.5"
        pathLength="100"
        :stroke-dasharray="Math.min(100, 100 * context.fraction) + ' 100'"
        transform="rotate(-90 8 8)"
      />
    </svg>
    <span v-if="percent && !short">{{ percent }}</span>
  </button>
</template>

<style scoped>
.meter {
  gap: 6px;
  min-width: 44px;
  padding-inline: 10px;
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
}

.old {
  color: var(--muted);
}

.filling svg {
  color: var(--amber);
}

.full svg {
  color: var(--red);
}

/* Auf dem schmalsten Handy gehört der Platz dem Namen; der Kreis bleibt. */
@media (width < 360px) {
  span {
    display: none;
  }
}
</style>
