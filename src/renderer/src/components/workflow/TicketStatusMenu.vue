<script setup lang="ts">
/**
 * Das Statuswort in den Ticket-Details als Menü (workflow-board/43): Es bietet die
 * Triage-Status als Wörter an, der Tracker-Wert steht im Tooltip. Die Wahl
 * schreibt nur das Statuswort; die Karte folgt dem Status in seine Spalte.
 * Geschlossene, archivierte und eingestellte Tickets zeigen kein Menü, das
 * entscheidet die Details.
 *
 * Tastatur wie ein Menü: Pfeile, Pos1/Ende, Enter oder Leertaste wählt, Esc
 * schließt und gibt den Fokus an den Knopf zurück, ein Buchstabe springt zum
 * nächsten Wort mit diesem Anfang.
 */
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { manualStatuses, type ManualStatus } from '../../../../shared/workflow/model'
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'

const props = defineProps<{ path: string; status: string; busy: boolean }>()
const workflow = useWorkflowStore()
const t = useMessages()
const menuId = useId()
const hintId = useId()
/** Das Menü hängt am Knopf (CSS-Anker), damit der rollende Bereich der Details es nicht abschneidet. */
const anchor = `--status-menu-${menuId.replace(/[^a-zA-Z0-9_-]/g, '')}`

const open = ref(false)
const root = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const items = ref<HTMLButtonElement[]>([])

const word = computed(() => (props.status ? workflow.statusLabel(props.status) : t.value.workflow.ticket.noStatus))
const choices = computed(() => manualStatuses.map((status) => ({ status, word: workflow.statusLabel(status), title: workflow.statusTitle(status) })))

async function show(focus: 'current' | 'first' | 'last'): Promise<void> {
  open.value = true
  await nextTick()
  const current = manualStatuses.findIndex((status) => status === props.status)
  const at = focus === 'last' ? items.value.length - 1 : focus === 'current' && current >= 0 ? current : 0
  items.value[at]?.focus()
}

function hide(returnFocus: boolean): void {
  if (!open.value) return
  open.value = false
  if (returnFocus) toggle.value?.focus()
}

async function choose(status: ManualStatus): Promise<void> {
  hide(true)
  if (status === props.status || props.busy) return
  await workflow.setStatus(props.path, status)
  // Der Knopf bleibt, das Wort wechselt: Der Fokus bleibt, wo er war.
  await nextTick()
  if (!toggle.value?.isConnected) return
  if (document.activeElement === document.body) toggle.value.focus()
}

function onToggleKey(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    void show('current')
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    void show('last')
  }
}

function focusItem(at: number): void {
  const count = items.value.length
  items.value[(at + count) % count]?.focus()
}

function onMenuKey(event: KeyboardEvent): void {
  const at = items.value.findIndex((item) => item === document.activeElement)
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    hide(true)
  } else if (event.key === 'Tab') {
    hide(false)
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    focusItem(at + (event.key === 'ArrowDown' ? 1 : -1))
  } else if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault()
    focusItem(event.key === 'Home' ? 0 : -1)
  } else if (event.key.length === 1 && /\S/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
    // Tippen springt zum nächsten Wort mit diesem Anfang.
    const letter = event.key.toLocaleLowerCase()
    const list = choices.value
    for (let step = 1; step <= list.length; step++) {
      const next = (at + step) % list.length
      if (list[next]!.word.toLocaleLowerCase().startsWith(letter)) {
        event.preventDefault()
        focusItem(next)
        return
      }
    }
  }
}

/** Ein Klick daneben schließt das Menü. */
function outside(event: PointerEvent): void {
  if (root.value && !root.value.contains(event.target as Node)) hide(false)
}
watch(open, (now) => {
  if (now) document.addEventListener('pointerdown', outside, true)
  else document.removeEventListener('pointerdown', outside, true)
})
watch(() => props.busy, (now) => now && hide(false))
watch(() => props.path, () => hide(false))
onBeforeUnmount(() => document.removeEventListener('pointerdown', outside, true))
</script>

<template>
  <div ref="root" class="status-menu">
    <button
      ref="toggle"
      type="button"
      class="status-toggle"
      :disabled="busy"
      :aria-label="t.workflow.statusMenu.menu(word)"
      :title="status ? `${workflow.statusTitle(status)}\n${t.workflow.statusMenu.label}` : t.workflow.statusMenu.label"
      aria-haspopup="menu"
      :style="`anchor-name: ${anchor}`"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      @click="open ? hide(false) : show('current')"
      @keydown="onToggleKey"
    >
      <span class="word" :class="{ none: !status }">{{ word }}</span>
      <AppIcon name="right" class="chevron" />
    </button>
    <!-- Der Hinweis steht unter dem Menü, nicht darin: Ein Menü enthält nur Einträge. -->
    <div v-if="open" class="menu" :style="`position-anchor: ${anchor}`" @keydown="onMenuKey">
      <div :id="menuId" class="menu-items" role="menu" :aria-label="t.workflow.statusMenu.label" :aria-describedby="hintId">
        <button
          v-for="choice in choices"
          :key="choice.status"
          ref="items"
          type="button"
          role="menuitemradio"
          class="menu-item"
          :aria-checked="choice.status === status"
          :title="choice.title"
          tabindex="-1"
          @click="choose(choice.status)"
        >
          <AppIcon v-if="choice.status === status" name="check" class="mark" />
          <span v-else class="mark" aria-hidden="true"></span>
          <span class="item-word">{{ choice.word }}</span>
        </button>
      </div>
      <p :id="hintId" class="menu-hint">{{ t.workflow.statusMenu.hint }}</p>
    </div>
  </div>
</template>

<style scoped>
.status-menu {
  position: relative;
  display: inline-flex;
  min-width: 0;
}

/* Ruhig: das Wort wie bisher, erst beim Zeigen ein Rahmen. */
.status-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  min-height: 24px;
  margin: -2px 0 -2px -6px;
  padding: 0 4px 0 6px;
  font: inherit;
  font-weight: 600;
  color: var(--text);
  text-align: left;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.status-toggle:hover:not(:disabled),
.status-toggle[aria-expanded='true'] {
  background: var(--hover);
  border-color: var(--line);
}

.status-toggle:disabled {
  cursor: default;
  opacity: 0.6;
}

.word {
  min-width: 0;
  overflow-wrap: anywhere;
}

.word.none {
  color: var(--muted);
  font-weight: 400;
}

.chevron {
  flex: none;
  width: 12px;
  height: 12px;
  color: var(--muted);
  transform: rotate(90deg);
}

.menu {
  position: fixed;
  top: calc(anchor(bottom) + 4px);
  left: calc(anchor(left) - 6px);
  position-try-fallbacks: flip-inline, flip-block, flip-block flip-inline;
  z-index: 5;
  display: flex;
  flex-direction: column;
  width: max-content;
  min-width: 220px;
  max-width: min(320px, calc(100vw - 24px));
  padding: 4px;
  box-sizing: border-box;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.menu-items {
  display: flex;
  flex-direction: column;
}

.menu-item {
  display: grid;
  grid-template-columns: 14px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  min-height: 32px;
  padding: 0 10px 0 8px;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.menu-item:hover,
.menu-item:focus-visible {
  background: var(--hover);
}

.menu-item:focus-visible {
  outline-offset: -2px;
}

.menu-item[aria-checked='true'] .item-word {
  font-weight: 600;
}

.mark {
  width: 14px;
  height: 14px;
  color: var(--text);
}

.item-word {
  overflow-wrap: anywhere;
}

.menu-hint {
  margin: 4px 0 0;
  padding: 8px 8px 4px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  border-top: 1px solid var(--line);
}
</style>
