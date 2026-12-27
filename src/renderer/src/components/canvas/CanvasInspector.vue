<script setup lang="ts">
/**
 * Der Inspektor rechts neben der Zeichenfläche eines Whiteboards (whiteboard-canvas/07, Spec
 * Entscheidungen 18 und 40): je nach Auswahl Board, Mehrfachauswahl, Gruppe, Element oder Verbindung,
 * mit Position und Größe, Darstellung und passenden Aktionen. Er ändert nichts selbst, er meldet nur.
 * Esc schließt ihn.
 */
import { computed, onMounted, useTemplateRef } from 'vue'
import type { Patch } from '../../../../shared/canvas/edit'
import type { Box } from '../../../../shared/canvas/geometry'
import type { CanvasEdge, CanvasNode } from '../../../../shared/canvas/model'
import { hasEditableText } from '../../../../shared/canvas/source-ref'
import { geometryOf, type InspectorSubject } from '../../canvas/inspector'
import { nodeName } from '../../canvas/interaction'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import CanvasInspectorGeometry from './CanvasInspectorGeometry.vue'
import CanvasInspectorLook from './CanvasInspectorLook.vue'

const props = defineProps<{ subject: InspectorSubject; boardName: string | undefined; editable: boolean }>()
const emit = defineEmits<{
  close: []
  geometry: [id: string, box: Box]
  nodeFields: [fields: Patch<CanvasNode>]
  nodeStyle: [key: string, value: string | undefined]
  edgeFields: [fields: Patch<CanvasEdge>]
  edgeStyle: [key: string, value: string | undefined]
  flip: []
  remove: []
  editText: [id: string]
  jump: [id: string]
  fit: []
}>()

const t = useMessages()
const texts = computed(() => t.value.whiteboardEditor.inspector)
const root = useTemplateRef<HTMLElement>('root')

const name = (node: CanvasNode | undefined): string => (node && nodeName(node)) || texts.value.untitled

/** Kopf: Art und Name des Gegenstands. */
const title = computed(() => {
  const s = props.subject
  if (s.kind === 'board') return { icon: 'canvas', kind: texts.value.board, name: props.boardName } as const
  if (s.kind === 'many')
    return {
      icon: 'layers',
      kind: texts.value.many,
      name: texts.value.manyCount(s.nodes.length + s.edges.length)
    } as const
  if (s.kind === 'edge')
    return { icon: 'arrow', kind: texts.value.edge, name: texts.value.connection(name(s.from), name(s.to)) } as const
  if (s.kind === 'group') return { icon: 'group', kind: texts.value.group, name: name(s.node) } as const
  return {
    icon: s.node.type === 'text' ? 'text' : s.node.type,
    kind: texts.value.kinds[s.node.type],
    name: name(s.node)
  } as const
})

const nodes = computed<CanvasNode[]>(() => {
  const s = props.subject
  if (s.kind === 'many') return s.nodes
  return s.kind === 'node' || s.kind === 'group' ? [s.node] : []
})
const edges = computed<CanvasEdge[]>(() => {
  const s = props.subject
  if (s.kind === 'many') return s.edges
  return s.kind === 'edge' ? [s.edge] : []
})
/** Das eine Element mit Position und Größe. */
const single = computed(() =>
  props.subject.kind === 'node' || props.subject.kind === 'group' ? props.subject.node : undefined
)
/** Was der Inspektor als Liste zum Anspringen zeigt: Mitglieder einer Gruppe, Elemente einer Mehrfachauswahl. */
const members = computed(() => {
  const s = props.subject
  if (s.kind === 'group') return s.members
  return s.kind === 'many' ? s.nodes : []
})
/** Die Verbindungen eines Elements, je mit dem Knoten am anderen Ende. */
const links = computed(() => {
  const s = props.subject
  if (s.kind !== 'node') return []
  return s.links.map(({ edge, other }) => ({ id: edge.id, other: other?.id, name: edge.label || name(other) }))
})

/** Was sich mit der Auswahl tun lässt; ohne Bearbeiten bleibt nur das Einpassen. */
const actions = computed(() => {
  const s = props.subject
  const words = texts.value
  const list: { id: string; icon: InstanceType<typeof AppIcon>['$props']['name']; label: string; run: () => void }[] =
    []
  if (s.kind === 'node' && hasEditableText(s.node) && props.editable)
    list.push({ id: 'editText', icon: 'rename', label: words.editText, run: () => emit('editText', s.node.id) })
  if (s.kind === 'edge' && props.editable)
    list.push({ id: 'flip', icon: 'swap', label: words.flip, run: () => emit('flip') })
  if (s.kind === 'many') list.push({ id: 'fit', icon: 'expand', label: words.fit, run: () => emit('fit') })
  if (props.editable) list.push({ id: 'remove', icon: 'trash', label: words.remove, run: () => emit('remove') })
  return list
})

onMounted(() => root.value?.focus({ preventScroll: true }))
</script>

<template>
  <aside ref="root" class="inspector" tabindex="-1" :aria-label="texts.label" @keydown.esc.prevent.stop="emit('close')">
    <div class="top">
      <AppIcon name="panel" />
      <strong>{{ texts.label }}</strong>
      <button
        type="button"
        class="button quiet icon"
        :aria-label="texts.close"
        :title="texts.close"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <div class="body">
      <section class="title">
        <div class="kind"><AppIcon :name="title.icon" /><span>{{ title.kind }}</span></div>
        <strong>{{ title.name }}</strong>
      </section>

      <section v-if="subject.kind === 'board'">
        <h3>{{ texts.contents }}</h3>
        <dl>
          <dt>{{ texts.nodes }}</dt>
          <dd>{{ subject.nodes }}</dd>
          <dt>{{ texts.edges }}</dt>
          <dd>{{ subject.edges }}</dd>
        </dl>
      </section>

      <section v-if="single">
        <h3>{{ texts.geometry }}</h3>
        <CanvasInspectorGeometry
          :box="geometryOf(single)"
          :disabled="!editable"
          @change="emit('geometry', single.id, $event)"
        />
      </section>

      <section v-if="editable && (nodes.length || edges.length)" class="look">
        <h3>{{ texts.look }}</h3>
        <CanvasInspectorLook
          :nodes="nodes"
          :edges="edges"
          @node-fields="emit('nodeFields', $event)"
          @node-style="(key, value) => emit('nodeStyle', key, value)"
          @edge-fields="emit('edgeFields', $event)"
          @edge-style="(key, value) => emit('edgeStyle', key, value)"
        />
      </section>

      <section v-if="subject.kind !== 'board'">
        <h3>{{ texts.actions }}</h3>
        <button
          v-for="action in actions"
          :key="action.id"
          type="button"
          class="action"
          :class="{ danger: action.id === 'remove' }"
          @click="action.run()"
        >
          <AppIcon :name="action.icon" /><span>{{ action.label }}</span>
        </button>
      </section>

      <section v-if="members.length">
        <h3>{{ texts.members(members.length) }}</h3>
        <button
          v-for="member in members"
          :key="member.id"
          type="button"
          class="action"
          @click="emit('jump', member.id)"
        >
          <span>{{ name(member) }}</span><AppIcon name="right" />
        </button>
      </section>

      <section v-if="links.length">
        <h3>{{ texts.edges }}</h3>
        <button
          v-for="link in links"
          :key="link.id"
          type="button"
          class="action"
          :disabled="!link.other"
          @click="link.other && emit('jump', link.other)"
        >
          <AppIcon name="arrow" /><span>{{ link.name }}</span>
        </button>
      </section>
    </div>
  </aside>
</template>

<style scoped>
.inspector {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 292px;
  max-width: 85%;
  min-height: 0;
  overflow: hidden;
  overflow-wrap: anywhere;
  background: var(--sidebar);
  border-left: 1px solid var(--line);
}

.inspector:focus {
  outline: none;
}

.top {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 50px;
  padding: 0 12px 0 16px;
  border-bottom: 1px solid var(--line);
}

.top strong {
  flex: 1;
  font-size: var(--text-m);
}

.top > .ui-icon,
.action > .ui-icon {
  color: var(--muted);
}

.ui-icon {
  width: 16px;
  height: 16px;
  flex: none;
}

.icon {
  padding: 4px 6px;
}

.body {
  min-height: 0;
  padding: 0 16px 18px;
  overflow: auto;
  font-size: var(--text-s);
  scrollbar-width: thin;
}

.body section {
  padding: 14px 0;
}

h3 {
  margin: 0 0 9px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.title .kind {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--accent);
}

.title strong {
  display: -webkit-box;
  margin-top: 8px;
  overflow: hidden;
  font-size: var(--text-l);
  line-height: 1.4;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
}

dl {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
  margin: 0;
}

dt {
  color: var(--muted);
}

dd {
  margin: 0;
}

.action {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 33px;
  padding: 5px 3px;
  color: var(--text);
  font: inherit;
  text-align: left;
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.action span {
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.action:hover,
.action:focus-visible {
  background: var(--hover);
}

.action.danger {
  color: var(--red);
}
</style>
