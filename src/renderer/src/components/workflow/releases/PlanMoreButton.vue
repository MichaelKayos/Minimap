<script setup lang="ts">
/** Der Knopf ⋯ einer Zeile oder Karte der Planungsfläche; er meldet, wo das Menü aufgeht. */
import { useTemplateRef } from 'vue'
import type { PlanMenuPlace } from '../../../composables/use-plan-menu'
import { useMessages } from '../../../composables/use-i18n'
import AppIcon from '../../ui/AppIcon.vue'
import './plan-item.css'

defineProps<{
  title: string
  /** Das Menü dieser Karte ist offen. */
  open: boolean
  /** Es gibt nichts zu wählen. */
  disabled?: boolean
}>()
const emit = defineEmits<{ menu: [place: PlanMenuPlace] }>()

const t = useMessages()
const button = useTemplateRef('button')

function openBelow(): void {
  if (!button.value) return
  const { left, bottom } = button.value.getBoundingClientRect()
  emit('menu', { x: left, y: bottom + 4, opener: button.value })
}

/** Rechtsklick irgendwo auf der Karte. */
function openAt({ clientX, clientY }: MouseEvent): void {
  if (button.value && !button.value.disabled) emit('menu', { x: clientX, y: clientY, opener: button.value })
}

defineExpose({ openAt })
</script>

<template>
  <button
    ref="button"
    type="button"
    class="icon-button plan-more"
    :aria-label="t.workflow.features.menu.label(title)"
    aria-haspopup="menu"
    :aria-expanded="open"
    :disabled="disabled"
    @click="openBelow"
  >
    <AppIcon name="more" />
  </button>
</template>
