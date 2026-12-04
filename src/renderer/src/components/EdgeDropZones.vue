<script setup lang="ts">
import { droppedTarget, isEdgeDrag } from '../file-drag'
import { useMessages } from '../i18n'
import type { Side } from '../split-view'
import { useTerminalsStore } from '../stores/terminals'

/**
 * Die Randzonen links und rechts im Hauptbereich. Sie gibt es nur, während man
 * eine Datei oder eine Session aus dem Popup zieht. Über einer Zone halbiert sich die offene Ansicht, und die
 * Zone selbst wird zur freien Hälfte, die das Ziel markiert. Sie nehmen nur den
 * Zug aus diesem Fenster an und melden Pfad oder Session, was darin offen ist, kennen sie nicht.
 */
const terminals = useTerminalsStore()
const t = useMessages()
const sides: Side[] = ['left', 'right']

/** Erst das Abfangen erlaubt das Loslassen. */
function over(event: DragEvent, side: Side): void {
  if (!isEdgeDrag(event.dataTransfer)) return
  event.preventDefault()
  event.dataTransfer!.dropEffect = terminals.dragging === 'session' ? 'move' : 'copy'
  terminals.hoverEdge(side)
}

function leave(event: DragEvent, side: Side): void {
  if (isEdgeDrag(event.dataTransfer) && terminals.splitView.hovering === side) {
    terminals.hoverEdge(undefined)
  }
}

function dropped(event: DragEvent, side: Side): void {
  if (!isEdgeDrag(event.dataTransfer)) return
  event.preventDefault()
  const target = droppedTarget(event.dataTransfer)
  if (target === undefined) return terminals.fileDragEnded()
  terminals.dropAtEdge(side, target)
}

</script>

<template>
  <div class="zones">
    <div
      v-for="side in sides"
      :key="side"
      class="zone"
      :class="[side, { target: terminals.splitView.hovering === side }]"
      :data-zone="side"
      @dragenter="over($event, side)"
      @dragover="over($event, side)"
      @dragleave="leave($event, side)"
      @drop="dropped($event, side)"
    >
      <span v-if="terminals.splitView.hovering === side" class="label">{{ t.environment.split.openHere }}</span>
    </div>
  </div>
</template>

<style scoped>
.zones {
  position: absolute;
  inset: 0;
  z-index: 20;
  pointer-events: none;
}

.zone {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 96px;
  pointer-events: auto;
}

.left {
  left: 0;
}

.right {
  right: 0;
}

/* Die freie Hälfte: Sie hält die Ansicht halbiert, solange man darüber bleibt. */
.target {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 50%;
  box-sizing: border-box;
  background: color-mix(in srgb, var(--selected) 78%, transparent);
  border: 1px dashed var(--line-accent);
}

.label {
  color: var(--accent);
  pointer-events: none;
}

@media (max-width: 560px) {
  .zone { width: 100%; height: 14%; }
  .right { top: auto; bottom: 0; }
  .target { height: 50%; }
}
</style>
