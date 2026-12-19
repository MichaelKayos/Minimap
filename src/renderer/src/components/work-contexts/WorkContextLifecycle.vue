<script setup lang="ts">
/**
 * Das Zustandswort im Kopf des Editors als Menü (M15, Ticket 57, 72; Clickdummy `life`, Weg 10): die
 * Aktionen, die im Zustand gelten, „Name und Verknüpfungen“ und getrennt „Endgültig löschen …“.
 * Abschließen bestätigt der Nutzer eigens (D11, `confirming`, die Frage steht im Kopf); Pausieren
 * beendet keine Session. Endgültiges Löschen fragt mit Umfang eigens nach. Tasten wie jedes Menü an
 * einem Knopf (`usePopupMenu`).
 */
import { computed, nextTick, ref, useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { usePopupMenu } from '../../composables/use-popup-menu'
import { useWorkContextLifecycleStore } from '../../stores/work-context-lifecycle'
import { useWorkContextDeletionStore } from '../../stores/work-context-deletion'
import { placeWithoutAnchor } from '../../terminal/anchor-placement'
import AppIcon from '../ui/AppIcon.vue'
import WorkContextDeletion from './WorkContextDeletion.vue'
import { lifecycleActions, type LifecycleAction } from '../../../../shared/work-contexts/lifecycle'
import type { WorkContext } from '../../../../shared/work-contexts/model'

const props = defineProps<{ context: WorkContext }>()
const emit = defineEmits<{ details: [] }>()
const confirming = defineModel<boolean>('confirming', { default: false })

const t = useMessages()
const lifecycle = useWorkContextLifecycleStore()
const deletion = useWorkContextDeletionStore()
const words = computed(() => t.value.workContextLifecycle)
const state = computed(() => props.context.state ?? 'active')
const word = computed(() => t.value.workContexts.states[state.value])
const actions = computed(() => lifecycleActions({ state: state.value, previous: props.context.previous }))
const busy = ref(false)
const deleting = computed(() => deletion.scope?.id === props.context.id)

const menuId = useId()
/** Das Menü hängt am Knopf (CSS-Anker, sonst `placeWithoutAnchor`), wie das Statuswort eines Tickets. */
const anchor = `--state-menu-${menuId.replace(/[^a-zA-Z0-9_-]/g, '')}`
const root = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
/** Die Einträge, in der Folge des Menüs. */
const entries = (): HTMLButtonElement[] => [
  ...(menu.value?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
]
const { open, hide, onToggleKey, onMenuKey } = usePopupMenu(root, toggle, {
  items: entries,
  show: (focus) => void show(focus === 'last')
})

async function show(last = false): Promise<void> {
  open.value = true
  await nextTick()
  placeWithoutAnchor(menu.value, toggle.value, { align: 'start', inset: 6 })
  const list = entries()
  list[last ? list.length - 1 : 0]?.focus()
}

const label = (action: LifecycleAction): string =>
  action === 'resume' && state.value === 'completed' ? words.value.reopen : words.value.actions[action]

async function choose(action: LifecycleAction): Promise<void> {
  hide(true)
  if (action === 'complete') {
    confirming.value = true
    return
  }
  confirming.value = false
  await guarded(() => lifecycle.setState(props.context.id, action))
}
function details(): void {
  hide(true)
  emit('details')
}
async function askDeletion(): Promise<void> {
  hide(false)
  await guarded(() => deletion.ask(props.context.id))
}
async function guarded(run: () => Promise<unknown>): Promise<void> {
  busy.value = true
  try {
    await run()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <span ref="root" class="lifecycle">
    <button
      ref="toggle"
      type="button"
      class="state-toggle"
      :disabled="busy"
      :aria-label="words.menu(word)"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      :style="`anchor-name: ${anchor}`"
      @click="open ? hide(false) : show()"
      @keydown="onToggleKey"
    >
      <span class="word">{{ word }}</span>
      <AppIcon name="down" class="chevron" />
    </button>
    <div
      v-if="open"
      :id="menuId"
      ref="menu"
      class="menu popup-menu"
      role="menu"
      :aria-label="words.state"
      :style="`position-anchor: ${anchor}`"
      @keydown="onMenuKey"
    >
      <button
        v-for="action in actions"
        :key="action"
        type="button"
        role="menuitem"
        class="menu-item"
        tabindex="-1"
        @click="choose(action)"
      >
        {{ label(action) }}
      </button>
      <button type="button" role="menuitem" class="menu-item" tabindex="-1" @click="details">
        {{ t.workContexts.editor.details }}
      </button>
      <button type="button" role="menuitem" class="menu-item danger" tabindex="-1" @click="askDeletion">
        {{ t.workContextDeletion.open }}
      </button>
    </div>
    <WorkContextDeletion
      v-if="deleting"
      :context="context"
      :busy="busy"
      @confirm="guarded(() => deletion.confirm(context.title))"
      @close="deletion.cancel()"
    />
  </span>
</template>

<style scoped>
.lifecycle {
  display: inline-flex;
}

/* Ruhig wie das Statuswort eines Tickets: erst beim Zeigen ein Rahmen. */
.state-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 24px;
  margin: -2px 0 -2px -6px;
  padding: 0 4px 0 6px;
  font: inherit;
  font-weight: 600;
  color: var(--text);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.state-toggle:hover:not(:disabled),
.state-toggle[aria-expanded='true'] {
  background: var(--hover);
  border-color: var(--line);
}

.state-toggle .chevron {
  width: 12px;
  height: 12px;
  color: var(--muted);
}

/* Unter dem Wort, links bündig; reicht der Platz nicht, darüber. */
.menu {
  position: fixed;
  z-index: 6;
  top: calc(anchor(bottom) + 4px);
  left: anchor(left);
  position-try-fallbacks: flip-block;
}

.menu-item {
  display: flex;
  padding: 0 10px;
}

.menu-item.danger {
  margin-top: 4px;
  color: var(--red);
  border-top: 1px solid var(--line);
  border-radius: 0 0 var(--radius-s) var(--radius-s);
}
</style>
