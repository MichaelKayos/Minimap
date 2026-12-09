<script setup lang="ts">
/**
 * Das Kontextmenü im Session-Baum (sessions/42) und in der Featureliste. In der Oberfläche statt nativ:
 * So geht es mit Pfeiltasten, Pos1/Ende und Buchstaben, und Esc wie Tab geben
 * den Fokus an die Zeile zurück, aus der es kam. Gesperrte Einträge bleiben
 * erreichbar (`aria-disabled`), damit auch Tastatur und Vorleser den Grund
 * erfahren. Solange es offen ist, liegt es im Stapel der Overlays (technik/137).
 */
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useOverlay } from '../composables/use-overlay'

export interface MenuItem {
  label: string
  run: () => void
  disabled?: boolean | undefined
  /** Warum der Eintrag gesperrt ist, als Tooltip und Beschreibung. */
  title?: string | undefined
  danger?: boolean | undefined
  /** Ein Strich davor. */
  separated?: boolean | undefined
  /** Das Kürzel daneben, nur zur Anzeige. */
  key?: string | undefined
}

const props = defineProps<{ items: MenuItem[]; x: number; y: number; label: string }>()
const emit = defineEmits<{ close: [restoreFocus: boolean] }>()

const menu = useTemplateRef('menu')
useOverlay('menu')
const position = ref({ left: `${props.x}px`, top: `${props.y}px` })

const entries = (): HTMLButtonElement[] =>
  [...(menu.value?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])]

function choose(item: MenuItem): void {
  if (item.disabled) return
  emit('close', true)
  item.run()
}

function move(event: KeyboardEvent, to: (at: number, count: number) => number): void {
  const list = entries()
  if (!list.length) return
  event.preventDefault()
  const at = list.indexOf(document.activeElement as HTMLButtonElement)
  list[(to(at, list.length) + list.length) % list.length]?.focus()
}

function jump(event: KeyboardEvent): void {
  const list = entries()
  const at = list.indexOf(document.activeElement as HTMLButtonElement)
  const letter = event.key.toLocaleLowerCase()
  const order = [...list.slice(at + 1), ...list.slice(0, at + 1)]
  const found = order.find((entry) => entry.textContent?.trim().toLocaleLowerCase().startsWith(letter))
  if (!found) return
  event.preventDefault()
  found.focus()
}

const keys: Record<string, (event: KeyboardEvent) => void> = {
  ArrowDown: (event) => move(event, (at) => at + 1),
  ArrowUp: (event) => move(event, (at, count) => (at < 0 ? count - 1 : at - 1)),
  Home: (event) => move(event, () => 0),
  End: (event) => move(event, (_at, count) => count - 1)
}

function onKeydown(event: KeyboardEvent): void {
  event.stopPropagation()
  if (event.key === 'Escape' || event.key === 'Tab') {
    event.preventDefault()
    emit('close', true)
  } else if (keys[event.key]) keys[event.key]!(event)
  else if ([...event.key].length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) jump(event)
}

/** Ein Klick daneben schließt es, ohne den Fokus zurückzuholen. */
function onPointerDown(event: PointerEvent): void {
  if (!menu.value?.contains(event.target as Node)) emit('close', false)
}

onMounted(async () => {
  await nextTick()
  const box = menu.value?.getBoundingClientRect()
  if (box) {
    position.value = {
      left: `${Math.max(4, Math.min(props.x, window.innerWidth - box.width - 4))}px`,
      top: `${Math.max(4, Math.min(props.y, window.innerHeight - box.height - 4))}px`
    }
  }
  entries()[0]?.focus()
  window.addEventListener('pointerdown', onPointerDown, true)
  window.addEventListener('blur', closeQuietly)
  window.addEventListener('resize', closeQuietly)
})
onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onPointerDown, true)
  window.removeEventListener('blur', closeQuietly)
  window.removeEventListener('resize', closeQuietly)
})

function closeQuietly(): void {
  emit('close', false)
}
</script>

<template>
  <div ref="menu" class="context-menu" role="menu" :aria-label="label" :style="position" @keydown="onKeydown">
    <!-- Nach Stelle, nicht nach Text: Ändert sich ein Eintrag live („Beenden …“ wird „Fortsetzen“), bleibt der Fokus. -->
    <template v-for="(item, index) in items" :key="index">
      <div v-if="item.separated" class="separator" role="separator"></div>
      <button
        type="button"
        role="menuitem"
        tabindex="-1"
        :class="{ danger: item.danger }"
        :aria-disabled="item.disabled ? 'true' : undefined"
        :title="item.title"
        @click="choose(item)"
      >
        <span>{{ item.label }}</span>
        <kbd v-if="item.key" aria-hidden="true">{{ item.key }}</kbd>
      </button>
    </template>
  </div>
</template>

<style scoped>
.context-menu {
  position: fixed;
  -webkit-app-region: no-drag;
  z-index: 60;
  min-width: 200px;
  max-width: 320px;
  padding: 4px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

[role='menuitem'] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  min-height: 28px;
  padding: 4px 10px;
  color: var(--text);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font: inherit;
  font-size: var(--text-m);
  text-align: left;
  cursor: pointer;
}

[role='menuitem']:hover:not([aria-disabled='true']),
[role='menuitem']:focus-visible,
[role='menuitem']:focus {
  background: var(--hover);
  outline: none;
}

[role='menuitem'][aria-disabled='true'] {
  color: var(--hidden);
  cursor: default;
}

[role='menuitem'].danger:not([aria-disabled='true']) {
  color: var(--red);
}

kbd {
  color: var(--muted);
  font: var(--text-s) var(--sans);
}

.separator {
  margin: 4px 0;
  border-top: 1px solid var(--line);
}

@media (forced-colors: active) {
  [role='menuitem']:focus {
    outline: 2px solid Highlight;
  }

  [role='menuitem'][aria-disabled='true'] {
    color: GrayText;
  }
}
</style>
