<script setup lang="ts">
/**
 * Die gesammelten Züge am Fuß der Planungsfläche (D16) und der Seite eines Releases, das sie berühren: ihre Zahl,
 * „Verwerfen“ und „Speichern …“. Hängt ein Zug an einer Datei, die sich gerade nicht schreiben lässt, steht sie mit
 * ihrem Zustand da, und das Speichern ist gesperrt. Die Statuszeile ist immer eingehängt, sonst bliebe die erste
 * Ansage aus.
 */
import { computed, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useReleasePlanningStore } from '../../../stores/release-planning'
import { useWorkflowDialogsStore } from '../../../stores/workflow-dialogs'
import { heldText } from '../../../workflow/releases-view'
import AppIcon from '../../ui/AppIcon.vue'

/** Auf der Seite eines Releases dessen Datei: Dann nur, wenn eine Änderung sie berührt. */
const props = defineProps<{ fileName?: string }>()

const planning = useReleasePlanningStore()
const dialogs = useWorkflowDialogsStore()
const t = useMessages()
const words = computed(() => t.value.workflow.releases.planning)
const pending = computed(() => (props.fileName === undefined ? planning.count > 0 : planning.touches(props.fileName)))
const held = computed(() => heldText(planning.held))

// Mit den Zügen verschwinden auch „Verwerfen“ und „Speichern …“, die den Fokus hatten oder zurückbekämen: Er geht auf
// die Überschrift, nach dem Speichern erst, wenn der Dialog zu ist.
const bar = useTemplateRef('bar')
let settled = false
watch(
  [pending, () => dialogs.current],
  ([now, dialog], [before]) => {
    settled = !now && (settled || before)
    if (!settled || dialog) return
    settled = false
    if (document.activeElement === document.body)
      bar.value?.closest('.page')?.querySelector('h1')?.focus({ preventScroll: true })
  },
  { flush: 'post' }
)
</script>

<template>
  <div ref="bar" :class="['pending-changes', pending ? 'shown' : 'visually-hidden']">
    <p role="status">
      <template v-if="pending">
        <strong>{{ words.changes(planning.count) }}</strong>
        <span class="files">{{ words.files(planning.fileCount) }}</span>
        <span v-if="held" class="held"><AppIcon name="warning" />{{ held }}</span>
      </template>
    </p>
    <template v-if="pending">
      <button type="button" class="button quiet" @click="planning.discard">
        {{ t.workflow.releases.common.discard }}
      </button>
      <button
        type="button"
        class="button primary"
        :disabled="!!held || !planning.changes.length"
        @click="dialogs.show({ kind: 'save-releases' })"
      >
        {{ t.workflow.releases.common.save }}
      </button>
    </template>
  </div>
</template>

<style scoped>
.shown {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  padding: 8px 8px 8px 14px;
  background: var(--accent-bg);
  border: 1px solid var(--line-accent);
  border-radius: var(--radius-l);
}

p {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
  margin: 0;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.files {
  color: var(--muted);
  font-size: var(--text-m);
}

.held {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.held .ui-icon {
  width: 13px;
  height: 13px;
}
</style>
