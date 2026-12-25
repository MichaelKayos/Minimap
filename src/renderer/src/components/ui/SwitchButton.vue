<script setup lang="ts">
/**
 * Ein Schalter mit Wort (`role="switch"`, workflow-board/62): das Wort steht
 * immer daneben, `detail` ergänzt es (etwa „2/5“). Klick und Leertaste melden
 * den neuen Wert; schalten tut der Aufrufer. Wo er steht, setzt der Aufrufer.
 */
const props = defineProps<{
  on: boolean
  label: string
  /** Wessen Schalter: steht im zugänglichen Namen hinter dem Wort. */
  name?: string | undefined
  detail?: string | undefined
  disabled?: boolean | undefined
  /** Das Wort sagt nur, wie er steht: Der Name ist dann allein `name`, denn den Zustand nennt schon `aria-checked`. */
  stateWord?: boolean | undefined
}>()
const emit = defineEmits<{ toggle: [on: boolean] }>()

const accessibleName = (): string =>
  [!props.stateWord && props.label, props.name, props.detail].filter(Boolean).join(' ')

function flip(): void {
  if (!props.disabled) emit('toggle', !props.on)
}

/** Die Leertaste schaltet beim Drücken; der Klick, den der Knopf sonst beim Loslassen auslöste, entfällt. */
function space(event: KeyboardEvent): void {
  event.preventDefault()
  if (!event.repeat) flip()
}
</script>

<template>
  <button
    type="button"
    role="switch"
    class="switch-button"
    :class="{ on }"
    :aria-checked="on"
    :aria-label="accessibleName()"
    :disabled="disabled"
    @click="flip"
    @keydown.space="space"
  >
    <span class="word">{{ label }}</span>
    <span v-if="detail" class="detail">{{ detail }}</span>
    <span class="track" aria-hidden="true"><span class="knob"></span></span>
  </button>
</template>

<style scoped>
.switch-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 6px;
  font: inherit;
  font-size: var(--text-s);
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.switch-button:hover:not(:disabled) {
  color: var(--text);
  background: var(--selected);
}

.switch-button.on {
  color: var(--text);
}

.switch-button:disabled {
  cursor: default;
  opacity: 0.5;
}

.detail {
  margin-left: -2px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.track {
  position: relative;
  box-sizing: border-box;
  width: 28px;
  height: 16px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
  transition:
    background-color 120ms ease,
    border-color 120ms ease;
}

.knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 10px;
  height: 10px;
  background: var(--muted);
  border-radius: 50%;
  transition:
    transform 120ms ease,
    background-color 120ms ease;
}

.on .track {
  background: var(--accent);
  border-color: var(--accent);
}

.on .knob {
  background: var(--on-accent);
  transform: translateX(12px);
}

@media (prefers-reduced-motion: reduce) {
  .track,
  .knob {
    transition: none;
  }
}
</style>
