<script setup lang="ts">
/**
 * Entwurf (workflow-board/62, Q116): ein Schalter mit Wort, neben einer Karte wie der ⋯-Knopf (kein Knopf im Knopf).
 * Die App hat noch keinen; beim Bau wird er eine Grundkomponente unter `components/ui/`. Das Wort steht immer daneben;
 * `detail` ergänzt es (beim Epic „2/5“, wenn nur einige seiner Features den Autopilot an haben).
 */
defineProps<{ on: boolean; label: string; name: string; detail?: string | undefined; disabled?: boolean | undefined }>()
const emit = defineEmits<{ toggle: [on: boolean] }>()
</script>

<template>
  <button
    type="button"
    role="switch"
    class="autopilot-switch"
    :class="{ on }"
    :aria-checked="on"
    :aria-label="`${label} ${name}`"
    :disabled="disabled"
    @click.stop="emit('toggle', !on)"
  >
    <span class="word">{{ label }}</span>
    <span v-if="detail" class="detail">{{ detail }}</span>
    <span class="track" aria-hidden="true"><span class="knob"></span></span>
  </button>
</template>

<style scoped>
.autopilot-switch {
  position: absolute;
  right: 44px;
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

.autopilot-switch:hover {
  color: var(--text);
  background: var(--selected);
}

.autopilot-switch.on {
  color: var(--text);
}

.autopilot-switch:disabled {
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
  transition: background-color 120ms ease, border-color 120ms ease;
}

.knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 10px;
  height: 10px;
  background: var(--muted);
  border-radius: 50%;
  transition: transform 120ms ease, background-color 120ms ease;
}

.on .track {
  background: var(--primary-fill);
  border-color: var(--primary-fill);
}

.on .knob {
  background: var(--on-primary);
  transform: translateX(12px);
}

@media (prefers-reduced-motion: reduce) {
  .track,
  .knob {
    transition: none;
  }
}
</style>
