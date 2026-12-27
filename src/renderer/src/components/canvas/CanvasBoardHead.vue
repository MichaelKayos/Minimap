<script setup lang="ts">
/**
 * Der Kopf über der Zeichenfläche eines Whiteboards (whiteboard-canvas/07, Spec Entscheidungen 32 und
 * 40): links Boardname und „Inhalt“, rechts „…“ mit den Aktionen am Board. Kein Zurück; die
 * Seitenleiste führt zur Bibliothek.
 */
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ name: string | undefined; headingId?: string | undefined; disabled: boolean }>()
const emit = defineEmits<{ content: []; more: [x: number, y: number] }>()

const t = useMessages()

function more(event: MouseEvent): void {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  emit('more', box.left, box.bottom + 4)
}
</script>

<template>
  <div class="board-head">
    <h1 :id="headingId" class="name" :title="name">{{ name }}</h1>
    <button
      type="button"
      class="button quiet"
      :disabled="disabled"
      :title="t.whiteboardEditor.contentTitle"
      aria-haspopup="dialog"
      @click="emit('content')"
    >
      <AppIcon name="plus" />
      <span>{{ t.whiteboardEditor.content }}</span>
    </button>
  </div>
  <div class="board-head end">
    <button
      type="button"
      class="button quiet icon"
      aria-haspopup="menu"
      :aria-label="t.whiteboardEditor.more"
      :title="t.whiteboardEditor.more"
      @click="more"
    >
      <AppIcon name="more" />
    </button>
  </div>
</template>

<style scoped>
.board-head {
  /* Zwei Wurzeln: `:slotted` der Leiste erreicht sie nicht, darum fangen sie die Maus selbst. */
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
  padding: 3px;
  background: var(--sidebar);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.board-head.end {
  margin-left: auto;
}

.name {
  overflow: hidden;
  max-width: 220px;
  margin: 0;
  padding: 0 6px;
  font-size: var(--text-m);
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.board-head .button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 30px;
  padding: 4px 8px;
  font-size: var(--text-s);
}

.board-head .icon {
  padding: 4px 6px;
}

.board-head .ui-icon {
  width: 16px;
  height: 16px;
}

@container (max-width: 560px) {
  .name {
    max-width: 120px;
  }
}
</style>
