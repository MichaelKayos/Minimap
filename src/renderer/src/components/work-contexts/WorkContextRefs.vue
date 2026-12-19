<script setup lang="ts">
/**
 * Verknüpfung und Arbeitskopie eines Arbeitsstands als kurze Zeile im Kopf des Editors (M15,
 * Ticket 57, 75; Clickdummy `editor`): die erste Verknüpfung oder „Verknüpfen“, die erste
 * Arbeitskopie mit ihrem Zustand oder „Zuordnen“. Beide öffnen „Name und Verknüpfungen“ darunter.
 */
import { computed, onMounted, watch } from 'vue'
import { useCheckoutNames } from '../../composables/use-checkout-names'
import { useMessages } from '../../composables/use-i18n'
import { useCheckoutSelectionStore } from '../../stores/checkout-selection'
import { useWorkContextAssignmentsStore } from '../../stores/work-context-assignments'
import { useWorkContextLifecycleStore } from '../../stores/work-context-lifecycle'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { linkLabel } from '../../work-contexts/links'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ id: string; expanded: boolean; controls: string }>()
const emit = defineEmits<{ toggle: [] }>()

const t = useMessages()
const lifecycle = useWorkContextLifecycleStore()
const assignments = useWorkContextAssignmentsStore()
const selection = useCheckoutSelectionStore()
const board = useWorkflowStateStore()
const { nameOf } = useCheckoutNames()
watch(
  () => props.id,
  (id) => void lifecycle.loadLinks(id),
  { immediate: true }
)
onMounted(() => void assignments.load())

/** Mehr als eins: die Zahl der übrigen dahinter. */
const more = (count: number): string => (count > 1 ? ` +${count - 1}` : '')
const link = computed(() => {
  const links = lifecycle.links[props.id] ?? []
  const first = links[0]
  return first ? linkLabel(first, board) + more(links.length) : t.value.workContextLifecycle.links.add
})
const checkout = computed(() => {
  const rows = assignments.of(props.id).filter((row) => row.status !== 'replaced')
  const first = rows[0]
  if (!first) return t.value.workContextLifecycle.relink.start
  const current = first.status === 'present' && selection.isCurrent(first.path)
  const name = nameOf(first.path)
  return (current ? `${t.value.workContextAssignments.currentShort} · ${name}` : name) + more(rows.length)
})
</script>

<template>
  <div class="refs">
    <button
      type="button"
      class="button small quiet"
      :aria-expanded="expanded"
      :aria-controls="controls"
      @click="emit('toggle')"
    >
      <AppIcon name="ticket" /> <span class="truncate">{{ link }}</span>
    </button>
    <button
      type="button"
      class="button small quiet"
      :aria-expanded="expanded"
      :aria-controls="controls"
      @click="emit('toggle')"
    >
      <AppIcon name="branch" /> <span class="truncate">{{ checkout }}</span>
    </button>
  </div>
</template>

<style scoped>
.refs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
  margin-inline-start: -8px;
}

.refs .button {
  max-width: 100%;
  min-width: 0;
}
</style>
