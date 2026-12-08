<script setup lang="ts">
/**
 * Der Stufen-Ton einer Spalte: ein Farbfeld als Knopf, das ein Popover mit den
 * sechs Tönen öffnet (Radiogruppe, Pfeiltasten wechseln). So steht je Zeile
 * ein Feld statt sechs. Esc und ein Klick daneben schließen nur das Popover.
 */
import { computed, nextTick, useId, useTemplateRef } from 'vue'
import { columnColors, type ColumnColor } from '../../../../shared/workflow/model'
import { useMessages } from '../../i18n'

const props = defineProps<{ color: ColumnColor; label: string; groupLabel: string }>()
const emit = defineEmits<{ change: [color: ColumnColor] }>()

const t = useMessages()
const id = useId()
const popover = useTemplateRef('popover')
const button = useTemplateRef('button')
/* Ein Anker je Instanz: Das Popover liegt in der obersten Ebene und richtet sich nach dem Knopf. */
const anchor = computed(() => `--config-color-${id.replace(/[^a-zA-Z0-9_-]/g, '')}`)

/** Abstand zwischen Knopf und Popover, wie `margin` im CSS. */
const GAP = 4

/**
 * Rückfall ohne CSS Anchor Positioning (Safari vor 27, WebKitGTK): Das Popover liegt in der
 * obersten Ebene, ein umgebender Block hilft nicht. Also unter dem Knopf rechtsbündig in px
 * setzen, oder darüber, wenn unten kein Platz ist. Mit Unterstützung bleibt das dem CSS überlassen.
 */
function placeWithoutAnchor(): void {
  if (CSS.supports('anchor-name', '--a')) return
  const box = popover.value
  const anchorRect = button.value?.getBoundingClientRect()
  if (!box || !anchorRect) return
  const height = box.getBoundingClientRect().height
  const below = anchorRect.bottom + GAP
  const above = anchorRect.top - GAP - height
  const fitsBelow = below + height <= window.innerHeight
  box.style.margin = '0'
  box.style.top = `${fitsBelow || above < 0 ? below : above}px`
  box.style.right = `${document.documentElement.clientWidth - anchorRect.right}px`
}

async function opened(event: ToggleEvent): Promise<void> {
  if (event.newState !== 'open') return
  placeWithoutAnchor()
  await nextTick()
  popover.value?.querySelector<HTMLInputElement>('input:checked')?.focus()
}

function choose(color: ColumnColor): void {
  emit('change', color)
}

/** Mit der Maus gewählt: erst die Wahl ankommen lassen, dann schließen. */
function closeSoon(): void {
  setTimeout(close)
}

/** Enter oder Leertaste auf einem Ton: wählen und zurück zum Knopf. Pfeiltasten wechseln nur. */
function close(): void {
  popover.value?.hidePopover()
  button.value?.focus()
}

function pick(color: ColumnColor): void {
  if (color !== props.color) choose(color)
  close()
}
</script>

<template>
  <span class="config-color">
    <button
      ref="button"
      type="button"
      class="swatch-button"
      :class="`stage-${color}`"
      :popovertarget="`${id}-colors`"
      :aria-label="label"
      :title="label"
      :style="`anchor-name: ${anchor}`"
    >
      <span class="swatch" aria-hidden="true"></span>
    </button>
    <div
      :id="`${id}-colors`"
      ref="popover"
      popover="auto"
      class="color-popover"
      :style="`position-anchor: ${anchor}`"
      @toggle="opened"
    >
      <div role="radiogroup" :aria-label="groupLabel" class="color-options">
        <label
          v-for="option in columnColors"
          :key="option"
          class="color-option"
          :class="`stage-${option}`"
          @click="($event as MouseEvent).detail > 0 && closeSoon()"
        >
          <input
            type="radio"
            :name="`${id}-color`"
            :value="option"
            :checked="props.color === option"
            @change="choose(option)"
            @keydown.enter.prevent="pick(option)"
            @keydown.space.prevent="pick(option)"
          />
          <span class="swatch" aria-hidden="true"></span>
          {{ t.workflow.colors[option] }}
        </label>
      </div>
    </div>
  </span>
</template>

<style scoped>
.config-color {
  display: inline-flex;
}

.swatch-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-m);
  cursor: pointer;
}

.swatch-button:hover {
  background: var(--hover);
  border-color: var(--line-hover);
}

.swatch {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  background: var(--stage-color);
  border-radius: var(--radius-round);
}

/* Unter dem Knopf, rechtsbündig; ohne Platz unten darüber. */
.color-popover {
  position: fixed;
  -webkit-app-region: no-drag;
  inset: auto;
  top: anchor(bottom);
  right: anchor(right);
  margin: 4px 0 0;
  padding: 4px;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  position-try-fallbacks: flip-block;
}

.color-options {
  display: flex;
  flex-direction: column;
}

.color-option {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 30px;
  padding: 0 12px 0 8px;
  font-size: var(--text-m);
  border-radius: var(--radius-s);
  cursor: pointer;
}

.color-option:hover {
  background: var(--hover);
}

/* Das Radio selbst ist unsichtbar; die Zeile zeigt Fokus und Wahl. */
.color-option input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.color-option:has(input:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.color-option:has(input:checked) {
  background: var(--selected);
}

.color-option:has(input:checked)::after {
  content: '';
  width: 8px;
  height: 4px;
  margin-inline-start: auto;
  padding-inline-start: 0;
  border-bottom: 1.5px solid currentColor;
  border-left: 1.5px solid currentColor;
  transform: translateY(-1px) rotate(-45deg);
}

@media (forced-colors: active) {
  .swatch {
    border: 1px solid CanvasText;
  }
}
</style>
