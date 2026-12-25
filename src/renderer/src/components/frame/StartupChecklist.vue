<script setup lang="ts">
import { computed } from 'vue'
import { useStartMessages } from '../../composables/use-start-i18n'
import type { LoadRow } from '../../composables/use-load-plan'
import BrandLogo from './BrandLogo.vue'

const props = defineProps<{
  label: string
  rows: readonly LoadRow[]
  inline?: boolean
  retry?: (() => void) | undefined
}>()
const messages = useStartMessages()
const t = computed(() => messages.value.environment.app.steps)
const current = computed(() => {
  const index = props.rows.findIndex((row) => row.state === 'running' || row.state === 'failed')
  return index < 0 ? props.rows.length : index + 1
})
const marks = { waiting: '', running: '', done: '✓', limited: '!', failed: '!' }
</script>
<template>
  <section class="startup-checklist" :class="{ inline }" :aria-label="label">
    <div class="checklist-body">
      <header>
        <BrandLogo v-if="!inline" /><strong>{{ label }}</strong><span>{{ current }} / {{ rows.length }}</span>
      </header>
      <ol aria-live="polite">
        <li
          v-for="row in rows"
          :key="row.id"
          :data-step="row.id"
          :data-state="row.state"
          :aria-current="row.state === 'running' ? 'step' : undefined"
        >
          <span class="mark" aria-hidden="true"
            ><i v-if="row.state === 'running'" class="spinner" /><span v-else>{{ marks[row.state] }}</span></span
          >
          <span>{{ t[row.id] }}</span><small>{{ t[row.state] }}</small>
        </li>
      </ol>
      <footer v-if="retry">
        <button class="button" type="button" @click="retry">{{ messages.start.retry }}</button>
      </footer>
      <footer v-else-if="$slots['default']"><slot /></footer>
    </div>
  </section>
</template>
<style scoped>
.startup-checklist {
  display: grid;
  place-items: center;
  position: absolute;
  inset: 0;
  z-index: 10;
  overflow: auto;
  background: var(--base);
  padding: 24px;
  color: var(--text);
  font-size: var(--text-base);
}
.inline {
  position: static;
  background: none;
  padding: 16px 0;
  place-items: start;
}
.checklist-body {
  width: min(100%, 410px);
  min-width: 0;
}
header,
li {
  display: flex;
  align-items: center;
  gap: 12px;
}
header {
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
  font-size: var(--text-l);
  overflow-wrap: anywhere;
}
header svg {
  width: 28px;
  height: 28px;
  flex: none;
}
header > span,
small {
  margin-inline-start: auto;
  white-space: nowrap;
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}
ol {
  list-style: none;
  padding: 0;
  margin: 12px 0;
}
li {
  min-height: 36px;
  color: var(--muted);
}
.mark {
  flex: none;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border: 1px solid var(--line-strong);
  border-radius: 50%;
  font-weight: 600;
  font-size: var(--text-s);
}
.spinner {
  width: 16px;
  height: 16px;
}
[data-state='running'] {
  color: var(--text);
  font-weight: 500;
}
[data-state='running'] .mark {
  border-color: transparent;
}
[data-state='running'] small,
.spinner {
  color: var(--accent);
}
[data-state='done'] .mark {
  color: var(--green);
  border-color: currentColor;
}
[data-state='limited'] small,
[data-state='limited'] .mark {
  color: var(--amber);
}
[data-state='failed'] small,
[data-state='failed'] .mark {
  color: var(--red);
}
footer {
  display: flex;
  justify-content: flex-end;
}
</style>
